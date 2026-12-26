import MiniSearch, { type Query } from 'minisearch';
import { parseYearInput, toRoman } from '../format/dates';
import { runInSlices } from '../timeline/slices';
import { eventSpan } from '../timeline/time';
import { Synonyms, type Phrase } from './synonyms';
import { latinForms } from './translit';
import type { Section, TimelineEvent } from './types';

/** Minúsculas y sin tildes: «París» y «paris» son lo mismo. */
export function normalizeTerm(term: string): string {
  return term.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/ς/g, 'σ');
}

/** Las mismas palabras se repiten mucho: se normaliza cada una una sola vez. */
const indexed = new Map<string, string[]>();
/** Contracciones de los apuntes: «dEspaña», «lAtlántico». */
const CONTRACTION = /^[dl](?=\p{Lu})/u;
/**
 * Lo que se indexa de una palabra: ella misma, si es griega o cirílica sus formas latinas, y si
 * lleva la preposición o el artículo pegados («dEspaña»), también sin ellos.
 */
function indexTerms(term: string): string[] {
  let t = indexed.get(term);
  if (t === undefined) {
    const bare = term.replace(CONTRACTION, '');
    const forms = [term, bare].flatMap((w) => [normalizeTerm(w), ...latinForms(w)]);
    t = [...new Set(forms)].filter((x) => x !== '');
    indexed.set(term, t);
  }
  return t;
}

const tokenize = MiniSearch.getDefault('tokenize') as (text: string) => string[];

const splitWords = (text: string): string[] =>
  tokenize(text)
    .map(normalizeTerm)
    .filter((w) => w !== '');

/** Parecido de un resultado encontrado por un sinónimo: menos que igual, más que un prefijo. */
const SYNONYM_QUALITY = 0.95;

export interface YearQuery {
  start: number;
  /** Final exclusivo; igual a `start` en ka y Ma, que son un instante. */
  end: number;
  /** El resto de lo escrito, sin la fecha («francia 1789» → «francia»). */
  text: string;
  /** true si se ha escrito un siglo: los resultados van en orden cronológico. */
  century?: true;
}

/** Un siglo dentro de una frase: «siglo XIII», «s. V a.C.», «siglo 13». */
const CENTURY_IN_TEXT =
  /(?:^|\s)(?:siglo\s+|s\.\s*|s\s+)([ivxlc]+|\d{1,3})(?:\s*(a\.?\s?c\.?|d\.?\s?c\.?))?(?=\s|$)/i;

/** Último siglo que se admite, para no leer «s. C» como un siglo. */
const LAST_CENTURY = { ac: 100, dc: 21 };

function romanValue(text: string): number {
  for (let n = 1; n <= LAST_CENTURY.ac; n++) if (toRoman(n) === text.toUpperCase()) return n;
  return 0;
}

/** Años de un siglo: XIII = 1201–1300; V a.C. = 500–401 a.C. (final exclusivo). */
function parseCentury(query: string): YearQuery | null {
  const match = CENTURY_IN_TEXT.exec(query);
  const name = match?.[1];
  if (!match || !name) return null;
  const n = /^\d/.test(name) ? Number(name) : romanValue(name);
  const before = /^a/i.test(match[2] ?? '');
  if (n < 1 || n > (before ? LAST_CENTURY.ac : LAST_CENTURY.dc)) return null;
  const text = `${query.slice(0, match.index)} ${query.slice(match.index + match[0].length)}`;
  const start = before ? -n * 100 : (n - 1) * 100 + 1;
  return { start, end: start + 100, text: text.trim(), century: true };
}

/** Fecha dentro de una frase: con era («300 a.C.», «45 ka») o un año de 3 o 4 cifras. */
const YEAR_IN_TEXT =
  /(?:^|\s)(-?\d[\d.,']*\s*(?:a\.?\s?c\.?|d\.?\s?c\.?|ka bp|ka|ma)|\d{3,4})(?=\s|$)/i;

/** Separa la fecha de lo escrito en el buscador; null si no hay ninguna. */
export function parseYearQuery(query: string): YearQuery | null {
  const century = parseCentury(query);
  if (century) return century;
  const whole = parseYearInput(query);
  if (whole) return { ...whole, text: '' };
  const match = YEAR_IN_TEXT.exec(query);
  const year = match?.[1] ? parseYearInput(match[1]) : null;
  if (!match || !year) return null;
  const text = `${query.slice(0, match.index)} ${query.slice(match.index + match[0].length)}`;
  return { ...year, text: text.trim() };
}

interface SearchDoc {
  id: number;
  d: string;
  o: string;
  sec: string;
}

export interface SearchHit {
  id: number;
  /** true = está en el eje (events.json); false = sin fecha (undated.json). */
  dated: boolean;
  /** Índice en su array de eventos. */
  index: number;
}

/** Resultados en el desplegable; la lista completa se abre en el panel. */
export const MAX_RESULTS = 20;

/** Distancia de edición (Levenshtein) entre dos palabras cortas. */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
    }
    prev = cur;
  }
  return prev[b.length] ?? 0;
}

/** Parecido entre lo escrito y una palabra del evento: 1 = igual, 0,9 = empieza igual, menos si hay errores. */
export function termSimilarity(query: string, term: string): number {
  if (term === query) return 1;
  if (term.startsWith(query)) return 0.9;
  let prefix = 0;
  while (prefix < query.length && query[prefix] === term[prefix]) prefix++;
  const distance = editDistance(query, term);
  return 1 - distance / Math.max(query.length, term.length) + (0.1 * prefix) / query.length;
}

/** ¿Puede ser una errata? Con 2 errores, solo si empieza igual (3 letras) o es una palabra larga. */
export function isLikelyTypo(query: string, term: string): boolean {
  if (term.startsWith(query)) return true;
  const distance = editDistance(query, term);
  const long = distance / Math.max(query.length, term.length) <= 0.2;
  return distance <= 1 || long || query.slice(0, 3) === term.slice(0, 3);
}

/** Índice de búsqueda tolerante: sin mayúsculas ni tildes, por prefijo y con errores leves. */
export class SearchIndex {
  private mini: MiniSearch<SearchDoc>;
  private where = new Map<number, { dated: boolean; index: number }>();
  private synonyms = new Synonyms(splitWords);
  private spans: { id: number; start: number; end: number }[] = [];

  /**
   * Índice completo al momento (tests). En la web se usa `SearchIndex.build`, que lo construye
   * a tandas para no bloquear la página.
   */
  constructor(
    dated: readonly TimelineEvent[],
    undated: readonly TimelineEvent[],
    sections: readonly Section[],
    deferred = false,
  ) {
    this.mini = new MiniSearch<SearchDoc>({
      fields: ['d', 'o', 'sec'],
      idField: 'id',
      processTerm: indexTerms,
      searchOptions: {
        // Lo escrito ya llega normalizado y con sus formas latinas (ver searchText).
        processTerm: (term) => term,
        boost: { d: 3 },
        prefix: true,
        // Errores leves: 1 en palabras de 4–5 letras, 2 desde 6 letras.
        fuzzy: (term) => (term.length >= 6 ? 2 : term.length >= 4 ? 1 : false),
        combineWith: 'AND',
      },
    });
    if (deferred) return;
    dated.forEach((e, i) => this.add(e, true, i, sections));
    undated.forEach((e, i) => this.add(e, false, i, sections));
  }

  private add(e: TimelineEvent, dated: boolean, index: number, sections: readonly Section[]): void {
    this.where.set(e.id, { dated, index });
    if (dated) this.spans.push({ id: e.id, ...eventSpan(e) });
    this.mini.add({ id: e.id, d: e.d, o: e.o ?? '', sec: sections[e.s]?.label ?? '' });
  }

  /** Construye el índice en tramos cortos, cediendo el turno entre ellos. */
  static async build(
    dated: readonly TimelineEvent[],
    undated: readonly TimelineEvent[],
    sections: readonly Section[],
  ): Promise<SearchIndex> {
    const index = new SearchIndex(dated, undated, sections, true);
    await runInSlices(dated.length + undated.length, (i) => {
      const isDated = i < dated.length;
      const at = isDated ? i : i - dated.length;
      index.add((isDated ? dated : undated)[at] as TimelineEvent, isDated, at, sections);
    });
    return index;
  }

  /** Los primeros `limit` resultados. */
  search(query: string, limit = MAX_RESULTS): SearchHit[] {
    return this.searchAll(query).slice(0, limit);
  }

  /** Todos los resultados: primero los de la fecha escrita (si la hay) y luego los del texto. */
  searchAll(query: string): SearchHit[] {
    if (query.trim() === '') return [];
    const year = parseYearQuery(query);
    const ids = new Set<number>();
    if (year) {
      const inYear = this.searchYear(year);
      if (year.text === '') for (const id of inYear) ids.add(id);
      else {
        const matching = new Set(this.searchText(year.text));
        for (const id of inYear) if (matching.has(id)) ids.add(id);
      }
    }
    // Una fecha sola también puede estar en la descripción («Old Poor Law de 1601»).
    for (const id of this.searchText(query, year !== null)) ids.add(id);
    const hits: SearchHit[] = [];
    for (const id of ids) {
      const place = this.where.get(id);
      if (place) hits.push({ id, ...place });
    }
    return hits;
  }

  /**
   * Eventos que tocan esa fecha: primero los que empiezan o acaban en ella y después los que
   * estaban en curso; en cada grupo, los más cortos antes. Si es un siglo, primero los que caben
   * enteros en él, por orden cronológico.
   */
  private searchYear({ start, end, century }: YearQuery): number[] {
    const instant = start === end;
    const inside = (t: number) => (instant ? t === start : t >= start && t < end);
    const endsInside = (t: number) => (instant ? t === start : t > start && t <= end);
    const found: { id: number; edge: number; length: number; start: number }[] = [];
    for (const s of this.spans) {
      const overlaps = instant ? s.start <= start && s.end >= start : s.start < end && s.end > start;
      if (!overlaps) continue;
      const starts = inside(s.start);
      const ends = endsInside(s.end);
      const whole = !century || (starts && ends);
      const edge = starts || ends ? (whole ? 0 : 1) : 2;
      found.push({ id: s.id, edge, length: s.end - s.start, start: s.start });
    }
    found.sort(
      (a, b) =>
        a.edge - b.edge ||
        (century ? a.start - b.start || a.length - b.length : a.length - b.length || a.start - b.start),
    );
    return found.map((f) => f.id);
  }

  /**
   * Por texto: primero lo más parecido (exacto > sinónimo > prefijo). Los errores leves solo se
   * admiten si tal como está escrito no sale nada: así «Aquiles» no trae «Aguas Azules».
   */
  private searchText(query: string, exact = false): number[] {
    const typed = tokenize(query).filter((word) => normalizeTerm(word) !== '');
    if (typed.length === 0) return [];
    let at = 0;
    const slots = this.synonyms.expand(typed.map(normalizeTerm)).map(({ words, others }) => ({
      // Cada palabra escrita, con sus formas latinas si es griega o cirílica.
      words: typed.slice(at, (at += words.length)).map((word) => {
        const latin = latinForms(word);
        return latin.length > 0 ? latin : [normalizeTerm(word)];
      }),
      others,
    }));
    const terms: Query = {
      combineWith: 'AND',
      queries: slots.map(({ words, others }) => ({
        combineWith: 'OR',
        queries: [
          {
            combineWith: 'AND',
            queries: words.map((forms) => ({ combineWith: 'OR', queries: forms })),
          },
          // Los sinónimos, como palabras enteras: «RU» no es «Rusia».
          ...others.map((phrase) => ({
            combineWith: 'AND' as const,
            queries: [...phrase],
            fields: phrase.length > 1 ? ['d'] : ['d', 'o', 'sec'],
            prefix: false,
            fuzzy: false,
          })),
        ],
      })),
    };
    const bySynonym = (others: readonly Phrase[], found: readonly string[]): boolean =>
      others.some((phrase) => phrase.every((w) => found.includes(w)));
    let results = this.mini.search(terms, { fuzzy: false, prefix: !exact });
    if (results.length === 0 && !exact) {
      const likely = new Map<string, boolean>();
      const matches = (form: string, term: string): boolean => {
        const key = `${form} ${term}`;
        let value = likely.get(key);
        if (value === undefined) likely.set(key, (value = isLikelyTypo(form, term)));
        return value;
      };
      results = this.mini
        .search(terms)
        .filter((r) =>
          slots.every(
            ({ words, others }) =>
              bySynonym(others, r.terms) ||
              words.every((forms) => forms.some((f) => r.terms.some((t) => matches(f, t)))),
          ),
        );
    }
    // Las mismas palabras salen en muchos eventos: cada parecido se calcula una sola vez.
    const known = new Map<string, number>();
    const similarity = (form: string, term: string): number => {
      const key = `${form} ${term}`;
      let value = known.get(key);
      if (value === undefined) known.set(key, (value = termSimilarity(form, term)));
      return value;
    };
    return results
      .map((result, order) => {
        let quality = 0;
        for (const { words, others } of slots) {
          let asTyped = 0;
          for (const forms of words) {
            let best = 0;
            for (const f of forms)
              for (const t of result.terms) best = Math.max(best, similarity(f, t));
            asTyped += best;
          }
          const synonym = bySynonym(others, result.terms) ? SYNONYM_QUALITY * words.length : 0;
          quality += Math.max(asTyped, synonym);
        }
        return { id: result.id as number, quality, order };
      })
      .sort((a, b) => b.quality - a.quality || a.order - b.order)
      .map((r) => r.id);
  }
}

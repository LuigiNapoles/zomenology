import MiniSearch from 'minisearch';
import { parseYearInput } from '../format/dates';
import { eventSpan } from '../timeline/time';
import { latinForms } from './translit';
import type { Section, TimelineEvent } from './types';

/** Minúsculas y sin tildes: «París» y «paris» son lo mismo. */
export function normalizeTerm(term: string): string {
  return term.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/ς/g, 'σ');
}

/** Las mismas palabras se repiten mucho: se normaliza cada una una sola vez. */
const indexed = new Map<string, string[]>();
/** Lo que se indexa de una palabra: ella misma y, si es griega o cirílica, sus formas latinas. */
function indexTerms(term: string): string[] {
  let t = indexed.get(term);
  if (t === undefined) {
    t = [...new Set([normalizeTerm(term), ...latinForms(term)])].filter((x) => x !== '');
    indexed.set(term, t);
  }
  return t;
}

const tokenize = MiniSearch.getDefault('tokenize') as (text: string) => string[];

export interface YearQuery {
  start: number;
  /** Final exclusivo; igual a `start` en ka y Ma, que son un instante. */
  end: number;
  /** El resto de lo escrito, sin la fecha («francia 1789» → «francia»). */
  text: string;
}

/** Fecha dentro de una frase: con era («300 a.C.», «45 ka») o un año de 3 o 4 cifras. */
const YEAR_IN_TEXT =
  /(?:^|\s)(-?\d[\d.,']*\s*(?:a\.?\s?c\.?|d\.?\s?c\.?|ka bp|ka|ma)|\d{3,4})(?=\s|$)/i;

/** Separa la fecha de lo escrito en el buscador; null si no hay ninguna. */
export function parseYearQuery(query: string): YearQuery | null {
  const whole = parseYearInput(query);
  if (whole) return { ...whole, text: '' };
  const match = YEAR_IN_TEXT.exec(query);
  const year = match?.[1] ? parseYearInput(match[1]) : null;
  if (!match || !year) return null;
  const text = `${query.slice(0, match.index)} ${query.slice(match.index + match[0].length)}`;
  return { ...year, text: text.trim() };
}

/** Documentos por tanda al construir el índice poco a poco (cada tanda es una tarea corta). */
export const INDEX_CHUNK = 400;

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

/** Índice de búsqueda tolerante: sin mayúsculas ni tildes, por prefijo y con errores leves. */
export class SearchIndex {
  private mini: MiniSearch<SearchDoc>;
  private where = new Map<number, { dated: boolean; index: number }>();
  private pending: SearchDoc[] = [];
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
    const docs: SearchDoc[] = [];
    const add = (list: readonly TimelineEvent[], isDated: boolean) => {
      list.forEach((e, index) => {
        this.where.set(e.id, { dated: isDated, index });
        if (isDated) this.spans.push({ id: e.id, ...eventSpan(e) });
        docs.push({ id: e.id, d: e.d, o: e.o ?? '', sec: sections[e.s]?.label ?? '' });
      });
    };
    add(dated, true);
    add(undated, false);
    if (deferred) this.pending = docs;
    else this.mini.addAll(docs);
  }

  /** Construye el índice a tandas de INDEX_CHUNK documentos, cediendo el turno entre tandas. */
  static async build(
    dated: readonly TimelineEvent[],
    undated: readonly TimelineEvent[],
    sections: readonly Section[],
  ): Promise<SearchIndex> {
    const index = new SearchIndex(dated, undated, sections, true);
    await index.mini.addAllAsync(index.pending, { chunkSize: INDEX_CHUNK });
    index.pending = [];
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
   * estaban en curso; en cada grupo, los más cortos antes.
   */
  private searchYear({ start, end }: YearQuery): number[] {
    const instant = start === end;
    const inside = (t: number) => (instant ? t === start : t >= start && t < end);
    const endsInside = (t: number) => (instant ? t === start : t > start && t <= end);
    const found: { id: number; edge: number; length: number; start: number }[] = [];
    for (const s of this.spans) {
      const overlaps = instant ? s.start <= start && s.end >= start : s.start < end && s.end > start;
      if (!overlaps) continue;
      const edge = inside(s.start) || endsInside(s.end) ? 0 : 1;
      found.push({ id: s.id, edge, length: s.end - s.start, start: s.start });
    }
    found.sort((a, b) => a.edge - b.edge || a.length - b.length || a.start - b.start);
    return found.map((f) => f.id);
  }

  /** Por texto: primero lo más parecido (exacto > prefijo > con errores). */
  private searchText(query: string, exact = false): number[] {
    const words = tokenize(query)
      .map((word) => {
        const latin = latinForms(word);
        return latin.length > 0 ? latin : [normalizeTerm(word)];
      })
      .map((forms) => forms.filter((f) => f !== ''))
      .filter((forms) => forms.length > 0);
    if (words.length === 0) return [];
    const results = this.mini.search(
      { combineWith: 'AND', queries: words.map((forms) => ({ combineWith: 'OR', queries: forms })) },
      exact ? { fuzzy: false, prefix: false } : {},
    );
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
        for (const forms of words) {
          let best = 0;
          for (const f of forms)
            for (const t of result.terms) best = Math.max(best, similarity(f, t));
          quality += best;
        }
        return { id: result.id as number, quality, order };
      })
      .sort((a, b) => b.quality - a.quality || a.order - b.order)
      .map((r) => r.id);
  }
}

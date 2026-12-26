import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_RESULTS,
  SearchIndex,
  editDistance,
  isLikelyTypo,
  normalizeTerm,
  parseYearQuery,
  termSimilarity,
} from '../src/data/search';
import { latinForms } from '../src/data/translit';
import type { DataFile } from '../src/data/types';
import { eventSpan } from '../src/timeline/time';

const load = (name: string) =>
  JSON.parse(readFileSync(resolve(__dirname, '../public/data', name), 'utf8')) as DataFile;
const dated = load('events.json');
const undated = load('undated.json');
const index = new SearchIndex(dated.events, undated.events, dated.sections);

const ids = (q: string) => index.search(q).map((h) => h.id);

describe('buscador', () => {
  it('normaliza mayúsculas y tildes', () => {
    expect(normalizeTerm('París')).toBe('paris');
    expect(normalizeTerm('ÁFRICA')).toBe('africa');
  });

  it('«haussmann», «Haussmann» y «hausman» encuentran el mismo evento', () => {
    const a = ids('haussmann');
    const b = ids('Haussmann');
    const c = ids('hausman');
    // Evento 7: «Nombramiento de Haussmann como Prefecto del Sena».
    for (const list of [a, b, c]) expect(list).toContain(7);
    expect(new Set(a)).toEqual(new Set(b));
    for (const id of [7, 51, 52]) expect(c).toContain(id);
    // Lo más parecido va primero: los eventos de Haussmann encabezan las tres búsquedas
    // (14707: «Georges-Eugène Haussmann (1809)…»; «Haussmannismo» es otra palabra y solo
    // entra por prefijo con la grafía correcta).
    for (const list of [a, b])
      expect(new Set(list.slice(0, 4))).toEqual(new Set([7, 51, 52, 14707]));
    for (const list of [a, b]) expect(list).toContain(2106);
    expect(new Set(c.slice(0, 4))).toEqual(new Set([7, 51, 52, 14707]));
  });

  it('distancia y parecido entre palabras', () => {
    expect(editDistance('hausman', 'haussmann')).toBe(2);
    expect(termSimilarity('paris', 'paris')).toBe(1);
    expect(termSimilarity('par', 'paris')).toBe(0.9);
    expect(termSimilarity('hausman', 'haussmann')).toBeGreaterThan(
      termSimilarity('hausman', 'hassan'),
    );
  });

  it('busca sin tildes y por prefijo', () => {
    expect(ids('paris').length).toBeGreaterThan(0);
    expect(ids('parís')).toEqual(ids('paris'));
    expect(ids('constantinop').length).toBeGreaterThan(0);
  });

  it('devuelve como mucho 20 resultados', () => {
    expect(index.search('de').length).toBeLessThanOrEqual(MAX_RESULTS);
  });

  it('incluye los eventos sin fecha, marcados como tales', () => {
    // Evento sin fecha: «Mikhail I (Михаил), príncipe de Tver…».
    const hits = index.search('Mikhail Tver');
    const hit = hits.find((h) => h.id === 927);
    expect(hit).toBeDefined();
    expect(hit?.dated).toBe(false);
  });

  it('una búsqueda vacía no devuelve nada', () => {
    expect(index.search('   ')).toEqual([]);
  });
});

const text = (id: number) => {
  const e = [...dated.events, ...undated.events].find((x) => x.id === id);
  return e?.d ?? '';
};

describe('buscar por año', () => {
  it('separa la fecha del texto', () => {
    expect(parseYearQuery('1789')).toEqual({ start: 1789, end: 1790, text: '' });
    expect(parseYearQuery('300 a.C.')).toEqual({ start: -300, end: -299, text: '' });
    expect(parseYearQuery('francia 1789')).toEqual({ start: 1789, end: 1790, text: 'francia' });
    expect(parseYearQuery('300 a.C. Egipto')).toEqual({ start: -300, end: -299, text: 'Egipto' });
    expect(parseYearQuery('45 ka')).toEqual({ start: -43_050, end: -43_050, text: '' });
    for (const none of ['haussmann', 'Luis 14', '2 guerra', ''])
      expect(parseYearQuery(none), none).toBeNull();
  });

  it('salen todos los eventos de ese año, primero los que empiezan o acaban en él', () => {
    for (const [query, year] of [
      ['1789', 1789],
      ['300 a.C.', -300],
    ] as const) {
      const hits = index.searchAll(query);
      const found = new Set(hits.map((h) => h.id));
      const spans = dated.events.map((e) => ({ id: e.id, ...eventSpan(e) }));
      const expected = spans.filter((s) => s.start < year + 1 && s.end > year);
      expect(expected.length).toBeGreaterThan(0);
      for (const s of expected) expect(found.has(s.id), `id ${s.id}`).toBe(true);
      const first = spans.find((s) => s.id === hits[0]?.id);
      const starts = first && first.start >= year && first.start < year + 1;
      const ends = first && first.end > year && first.end <= year + 1;
      expect(starts || ends).toBe(true);
    }
  });

  it('se puede combinar con texto', () => {
    // Evento 1563: «Bastille» (14|07|1789).
    expect(ids('bastille 1789')[0]).toBe(1563);
  });
});

describe('buscar por siglo', () => {
  it('entiende el siglo en romanos o en cifras', () => {
    const xiii = { start: 1201, end: 1301, text: '', century: true };
    for (const q of ['siglo XIII', 's. xiii', 's XIII', 'siglo 13', 'siglo XIII d.C.'])
      expect(parseYearQuery(q), q).toEqual(xiii);
    const v = { start: -500, end: -400, text: '', century: true };
    expect(parseYearQuery('s. V a.C.')).toEqual(v);
    expect(parseYearQuery('siglo 5 ac')).toEqual(v);
    expect(parseYearQuery('siglo XIII francia')).toEqual({ ...xiii, text: 'francia' });
    for (const none of ['s. C', 'siglo XXX', 'siglo IIX', 'los Luises', 'siglo'])
      expect(parseYearQuery(none), none).toBeNull();
  });

  it('primero los que caben enteros en el siglo, por orden cronológico', () => {
    const spans = new Map(dated.events.map((e) => [e.id, eventSpan(e)]));
    const inside = [...spans].filter(([, s]) => s.start >= 1201 && s.end <= 1301);
    const hits = index.searchAll('siglo XIII');
    expect(inside.length).toBeGreaterThan(100);
    const top = hits.slice(0, inside.length).map((h) => h.id);
    expect(new Set(top)).toEqual(new Set(inside.map(([id]) => id)));
    const starts = top.map((id) => spans.get(id)?.start ?? NaN);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });
});

describe('errores al escribir', () => {
  it('solo se admiten si tal como está escrito no sale nada', () => {
    const hits = index.searchAll('Haussmann');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => /haussmann/.test(normalizeTerm(text(h.id))))).toBe(true);
    expect(ids('Napoleom').some((id) => /Napole[oó]n/.test(text(id)))).toBe(true);
  });

  it('dos errores solo si empieza igual o es una palabra larga', () => {
    expect(isLikelyTypo('hausman', 'haussmann')).toBe(true);
    expect(isLikelyTypo('estalingrado', 'stalingrad')).toBe(true);
    expect(isLikelyTypo('aquiles', 'azules')).toBe(false);
    expect(index.searchAll('Aquiles').some((h) => /Aguas Azules/.test(text(h.id)))).toBe(false);
  });
});

describe('griego y cirílico', () => {
  it('pasa las palabras a letras latinas', () => {
    expect(latinForms('Кутузов')).toEqual(['kutuzov']);
    expect(latinForms('Михаил')).toEqual(['mikhail', 'mijail', 'mihail']);
    expect(latinForms('Ἡρακλῆς')).toContain('herakles');
    expect(latinForms('Κόρινθος')).toEqual(expect.arrayContaining(['korinthos', 'corinto']));
    expect(latinForms('Σπάρτα')).toEqual(expect.arrayContaining(['sparta', 'esparta']));
    expect(latinForms('París')).toEqual([]);
  });

  it('en letras latinas encuentra lo escrito en cirílico o griego', () => {
    // Evento 355: «Михаил Кутузов».
    expect(ids('Mikhail Kutuzov')[0]).toBe(355);
    expect(ids('Mijaíl Kutúzov')).toContain(355);
    expect(ids('esparta').some((id) => /Σπάρτα/.test(text(id)))).toBe(true);
    expect(ids('Sófocles').some((id) => /Σοφοκλῆς/.test(text(id)))).toBe(true);
  });

  it('en cirílico o griego encuentra lo escrito en letras latinas', () => {
    expect(ids('Кутузов')).toContain(355);
    const latin = (q: string, rx: RegExp) =>
      index.searchAll(q).some((h) => rx.test(text(h.id)) && !/[Ͱ-ӿἀ-῿]/.test(text(h.id)));
    expect(latin('Владимир', /Vladimir/)).toBe(true);
    expect(latin('Κόρινθος', /Corinto/)).toBe(true);
  });
});

describe('lista completa', () => {
  it('no se queda en 20, no repite y empieza igual que el desplegable', () => {
    const all = index.searchAll('guerra');
    expect(all.length).toBeGreaterThan(MAX_RESULTS);
    expect(new Set(all.map((h) => h.id)).size).toBe(all.length);
    expect(index.search('guerra')).toEqual(all.slice(0, MAX_RESULTS));
  });
});

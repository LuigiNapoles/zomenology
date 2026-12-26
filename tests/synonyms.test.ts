import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SearchIndex, normalizeTerm } from '../src/data/search';
import { Synonyms } from '../src/data/synonyms';
import type { DataFile } from '../src/data/types';

const split = (text: string) => text.trim().split(/\s+/).filter(Boolean).map(normalizeTerm);
const read = (path: string) => readFileSync(resolve(__dirname, '..', path), 'utf8');

describe('lista de sinónimos', () => {
  const s = new Synonyms(
    split,
    [
      '# comentario',
      '[ciudades]',
      'Moscú = Moskva = Москва',
      'Grande > Magno',
      'Fernando el Católico = Fernando II Aragón',
      '[nombres de pila]',
      'Luis = Louis',
    ].join('\n'),
  );
  const others = (q: string) =>
    s.expand(split(q)).map((slot) => slot.others.map((p) => p.join(' ')));

  it('«=» vale en los dos sentidos y «>» solo en uno', () => {
    expect(others('Moscú')).toEqual([['moskva', 'москва']]);
    expect(others('москва')).toEqual([['moscu', 'moskva']]);
    expect(others('grande')).toEqual([['magno']]);
    expect(others('magno')).toEqual([[]]);
  });

  it('reconoce nombres de varias palabras, con o sin «de»', () => {
    expect(s.expand(split('Fernando II de Aragón 1479')).map((x) => x.words.join(' '))).toEqual([
      'fernando ii de aragon',
      '1479',
    ]);
    expect(others('Fernando II de Aragón')).toEqual([['fernando catolico']]);
  });

  it('un nombre de pila solo cuenta si se busca algo más', () => {
    expect(others('Luis')).toEqual([[]]);
    expect(others('Luis XIV')).toEqual([['louis'], []]);
  });

  it('en el archivo real cada línea es un comentario, un título o una lista de nombres', () => {
    for (const line of read('data/sinonimos.txt').split(/\r?\n/)) {
      if (line === '' || line.startsWith('#') || /^\[[^\]]+\]$/.test(line)) continue;
      const sides = line.split('>');
      expect(sides.length, line).toBeLessThanOrEqual(2);
      const names = line.split(/[=>]/).map((n) => n.trim());
      expect(names.length, line).toBeGreaterThan(1);
      expect(names.every((n) => n !== ''), line).toBe(true);
    }
  });
});

describe('sinónimos en el buscador', () => {
  const dated = JSON.parse(read('public/data/events.json')) as DataFile;
  const undated = JSON.parse(read('public/data/undated.json')) as DataFile;
  const index = new SearchIndex(dated.events, undated.events, dated.sections);
  const byId = new Map([...dated.events, ...undated.events].map((e) => [e.id, e.d]));
  const texts = (q: string) => index.searchAll(q).map((h) => byId.get(h.id) ?? '');

  it.each([
    ['Reyes Católicos', /^Fernando II de Aragón/],
    ['Reyes Católicos', /^Isabel I, reina Castilla/],
    ['Fernando el Católico', /^Fernando II de Aragón/],
    ['Moscú', /Москва/],
    ['Aquiles', /Ἀχιλλεύς/],
    ['Luis XIV', /Louis XIV/],
    ['Louis XIV', /Luis XIV/],
    ['Juan Calvino', /Jean Cauvin/],
    ['Isabel I de Inglaterra', /Elizabeth I(?!\p{L})/u],
    ['Alemania', /Deutschland/],
    ['España', /dEspaña/],
  ])('«%s» encuentra %s', (query, expected) => {
    expect(texts(query).some((d) => expected.test(d))).toBe(true);
  });

  it('primero lo que coincide tal cual', () => {
    expect(texts('Moscú')[0]).toMatch(/Moscú/);
    expect(texts('Napoleón')[0]).toMatch(/Napole[oó]n/);
  });

  it('son palabras enteras: «Reino Unido» (RU) no trae «Rusia»', () => {
    const wrong = texts('Reino Unido').filter((d) => /Rusia/.test(d) && !/RU|UK|Reino/.test(d));
    expect(wrong).toEqual([]);
  });

  it('un nombre de pila solo no trae sus traducciones', () => {
    expect(texts('Juan').some((d) => /John/.test(d) && !/Juan/.test(d))).toBe(false);
  });
});

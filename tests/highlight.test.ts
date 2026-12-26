import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DataFile } from '../src/data/types';
import { buildHighlight } from '../src/state/highlight';
import { viewForRange } from '../src/timeline/focus';
import { prepareEvents } from '../src/timeline/prepare';
import { visibleYears, xOf } from '../src/timeline/scale';
import { buildLayout, eventCoords } from '../src/timeline/viewLayout';
import { reportText } from '../src/ui/report';

const hit = (index: number, dated = true) => ({ id: index + 100, dated, index });
const data = {
  start: Float64Array.of(-5000, 1769, 1804, 1789.5),
  end: Float64Array.of(2020, 1822, 1816, 1789.6),
};

describe('buildHighlight', () => {
  it('encuadra de la primera a la última fecha y deja fuera los eventos sin fecha', () => {
    const h = buildHighlight('napoleon', [hit(2), hit(1), hit(3, false)], data);
    expect([...(h?.events ?? [])]).toEqual([2, 1]);
    expect([h?.start, h?.end]).toEqual([1769, 1822]);
    expect(h?.marks).toEqual([1804, 1769]);
    expect(buildHighlight('x', [hit(3, false)], data)).toBeNull();
  });

  it('al buscar una fecha encuadra esa fecha, no lo que duran los eventos en curso', () => {
    const h = buildHighlight('1789', [hit(3), hit(0)], data);
    expect([h?.start, h?.end]).toEqual([1789, 1790]);
    expect(h?.marks).toEqual([1789.5, 1789]);
  });
});

describe('viewForRange', () => {
  it('se ven los dos extremos, en las dos escalas', () => {
    for (const mode of ['linear', 'log'] as const) {
      for (const [a, b] of [
        [1769, 1971],
        [-40_000, 1500],
        [-500, -400],
      ] as const) {
        const v = viewForRange(a, b, mode);
        expect(xOf(a, v, 1000)).toBeGreaterThan(0);
        expect(xOf(b, v, 1000)).toBeLessThan(1000);
        expect(xOf(b, v, 1000) - xOf(a, v, 1000)).toBeGreaterThan(850);
      }
      expect(visibleYears(viewForRange(1789, 1790, mode))).toBeCloseTo(10, 0);
    }
  });
});

describe('colocación con eventos resaltados', () => {
  const file = JSON.parse(
    readFileSync(resolve(__dirname, '../public/data/events.json'), 'utf8'),
  ) as DataFile;
  const prepared = prepareEvents(file);

  it('se colocan antes que los demás y no se pierde ninguno', () => {
    const lit = new Set<number>();
    file.events.forEach((e, i) => {
      if (/napole/i.test(e.d)) lit.add(i);
    });
    expect(lit.size).toBeGreaterThan(5);
    const view = viewForRange(1769, 1825, 'log');
    const layout = (first: ReadonlySet<number> | null) =>
      buildLayout(
        prepared,
        eventCoords(prepared, 'log'),
        view,
        1000,
        600,
        (i) => (prepared.labels[i]?.length ?? 0) * 7,
        undefined,
        first,
      ).lanes;
    const own = (lanes: ReturnType<typeof layout>) =>
      lanes.flatMap((l) => l.items).filter((it) => lit.has(it.index)).length;
    const all = (lanes: ReturnType<typeof layout>) =>
      new Set(
        lanes.flatMap((l) => [
          ...l.items.map((it) => it.index),
          ...l.bubbles.flatMap((b) => b.members),
        ]),
      );
    const plain = layout(null);
    const marked = layout(lit);
    expect(own(marked)).toBeGreaterThan(own(plain));
    const present = all(marked);
    for (const i of lit) expect(present.has(i)).toBe(all(plain).has(i));
  });
});

describe('aviso de error', () => {
  it('lleva el evento, su fecha original, la sección y el enlace', () => {
    const e = { id: 1563, d: 'Bastille', s: 0, p: 345, f: '14|07|1789' };
    const text = reportText(e, 'Moderna', 'https://ejemplo/#e1563');
    for (const part of [
      'Bastille',
      '14|07|1789',
      'Moderna',
      'página 345',
      'https://ejemplo/#e1563',
    ])
      expect(text).toContain(part);
    expect(text.endsWith('Qué está mal: ')).toBe(true);
    expect(reportText({ id: 1, d: 'x', s: 0, p: 1 }, 'S', 'u')).toContain('sin fecha');
  });
});

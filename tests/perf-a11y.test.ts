import { describe, expect, it } from 'vitest';
import { MAX_TARGETS, pickTargets, type VisibleTarget } from '../src/timeline/renderer';
import { runInSlices } from '../src/timeline/slices';
import { CharWidths, MARGIN, measureLabels } from '../src/timeline/textWidth';

describe('anchos de etiqueta por letras (Fase 7)', () => {
  it('suma los anchos de cada letra, mide cada letra una sola vez y nunca se queda corto', () => {
    const calls: string[] = [];
    const widths = new CharWidths((ch) => {
      calls.push(ch);
      return ch === 'm' ? 12 : 6;
    });
    expect(widths.width('mamá')).toBe(Math.ceil((12 + 6 + 12 + 6) * MARGIN + 1));
    expect(widths.width('mamá')).toBeGreaterThanOrEqual(36);
    expect(calls).toEqual(['m', 'a', 'á']);
    widths.reset();
    widths.width('a');
    expect(calls).toEqual(['m', 'a', 'á', 'a']);
  });

  it('recorta un nombre con «…» para que quepa', () => {
    const widths = new CharWidths(() => 6);
    expect(widths.fit('Ilustración', 200)).toBe('Ilustración');
    const cut = widths.fit('Deforestación europea', 60);
    expect(cut).toBe('Deforest…');
    expect(widths.width(cut)).toBeLessThanOrEqual(60);
    // No deja espacios ni signos sueltos antes de los puntos suspensivos.
    expect(widths.fit('Guerra (1914)', 58)).toBe('Guerra…');
    expect(widths.fit('Deforestación', 25)).toBe('');
  });

  it('mide de antemano todos los nombres, cada letra una sola vez', async () => {
    let measured = 0;
    const widths = new CharWidths(() => {
      measured++;
      return 7;
    });
    const labels = ['Σπήλαιον', 'Φράγχθι', 'abc'];
    const out = new Float32Array(3).fill(NaN);
    await measureLabels(widths, labels, out);
    expect(measured).toBe(new Set(labels.join('')).size);
    expect([...out]).toEqual(labels.map((l) => widths.width(l)));
  });

  it('reparte el trabajo en tramos cortos, sin saltarse ni repetir pasos', async () => {
    let clock = 0;
    let pauses = 0;
    const done: number[] = [];
    const step = (i: number) => {
      done.push(i);
      clock += 5;
    };
    const pause = async () => {
      pauses++;
    };
    await runInSlices(10, step, 20, pause, () => clock);
    expect(done).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pauses).toBe(2);
  });
});

describe('lista accesible de eventos visibles (Fase 7)', () => {
  const target = (index: number, x: number, lane = 0): VisibleTarget => ({
    kind: 'event',
    index,
    x,
    lane,
  });

  it('ordena de izquierda a derecha y, a igual posición, por carril', () => {
    const list = pickTargets([target(1, 300, 2), target(2, 100), target(3, 300, 1)], 1000);
    expect(list.map((t) => t.kind === 'event' && t.index)).toEqual([2, 3, 1]);
  });

  it(`como mucho ${MAX_TARGETS}: se quedan los más cercanos al centro`, () => {
    const many = Array.from({ length: 500 }, (_, i) => target(i, i * 2));
    const list = pickTargets(many, 1000);
    expect(list.length).toBe(MAX_TARGETS);
    const xs = list.map((t) => t.x);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(300);
    expect(Math.max(...xs)).toBeLessThanOrEqual(700);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
  });
});

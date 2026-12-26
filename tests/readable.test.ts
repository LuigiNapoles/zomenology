import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DataFile, TimelineEvent } from '../src/data/types';
import { formatEventDate, sourceDate } from '../src/format/readable';

const event = (f: string, e: string, fields: Partial<TimelineEvent>): TimelineEvent =>
  ({ id: 1, d: 'x', s: 0, f, e, ...fields }) as TimelineEvent;

describe('formatEventDate', () => {
  it('días y meses', () => {
    const day = event('14|07|1789', 'd.C.', { a: 1789, ma: 7, da: 14, mb: 7, db: 14 });
    expect(formatEventDate(day)).toBe('14 de julio de 1789');
    expect(formatEventDate(day, true)).toBe('14 jul 1789');
    expect(sourceDate(day)).toBe('14|07|1789');
    const month = event('07|1851', 'd.C.', { a: 1851, ma: 7, mb: 7 });
    expect(formatEventDate(month)).toBe('julio de 1851');
    const months = event('05-10|1851', 'd.C.', { a: 1851, ma: 5, mb: 10 });
    expect(formatEventDate(months)).toBe('mayo – octubre de 1851');
    const days = event('15-28|01|2020', 'd.C.', { a: 2020, ma: 1, da: 15, mb: 1, db: 28 });
    expect(formatEventDate(days)).toBe('15–28 de enero de 2020');
    const long = event('9|1379-11|1382', 'd.C.', { a: 1379, b: 1382, ma: 9, mb: 11 });
    expect(formatEventDate(long)).toBe('septiembre de 1379 – noviembre de 1382');
  });

  it('años, eras y escalas', () => {
    const bc = event('4569-4340', 'a.C.', { a: -4569, b: -4340 });
    expect(formatEventDate(bc)).toBe('4569–4340 a.C.');
    expect(sourceDate(bc)).toBeNull();
    const both = event('1000a.c-1000ad', 'a.C.–d.C.', { a: -1000, b: 1000 });
    expect(formatEventDate(both)).toBe('1000 a.C. – 1000 d.C.');
    expect(formatEventDate(event('56', 'd.C.', { a: 56 }))).toBe('56 d.C.');
    expect(formatEventDate(event('750-', 'd.C.', { a: 750, x: 1 }))).toBe('desde 750 d.C.');
    const ka = event("119'1-115'4 ka BP", 'ka BP', { a: -117_150, b: -113_450 });
    expect(formatEventDate(ka)).toBe('119,1–115,4 ka BP');
  });

  it('si no se entiende o no cuadra con el evento, enseña la original', () => {
    expect(formatEventDate(event('¿1769?', 'a.C.', { a: -1769 }))).toBe('¿1769? (a.C.)');
    expect(formatEventDate(event('s. XIV', 'd.C.', { a: 1301, b: 1400 }))).toBe('s. XIV (d.C.)');
    const wrong = event('07|1851', 'd.C.', { a: 1852, ma: 7, mb: 7 });
    expect(formatEventDate(wrong)).toBe('07|1851 (d.C.)');
    expect(sourceDate(wrong)).toBeNull();
  });

  it('en los datos reales casi todas se leen y ninguna sale vacía', () => {
    const { events } = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/events.json'), 'utf8'),
    ) as DataFile;
    expect(events.every((e) => formatEventDate(e) !== '')).toBe(true);
    const withMonth = events.filter((e) => e.ma !== undefined || e.mb !== undefined);
    const read = withMonth.filter((e) => sourceDate(e) !== null).length;
    expect(read / withMonth.length).toBeGreaterThan(0.99);
  });
});

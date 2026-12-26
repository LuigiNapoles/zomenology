import type { TimelineEvent } from '../data/types';
import { BP_REF, MONTHS_SHORT, formatNumber, formatOriginalDate } from './dates';

/**
 * Fechas de los apuntes en español corriente: «14|07|1789» → «14 de julio de 1789»,
 * «4569-4340» → «4569–4340 a.C.». El texto se lee por piezas y se compara con los años, meses y
 * días del evento; si algo no se entiende o no coincide, se enseña la fecha original.
 */

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

type Era = 'a.C.' | 'd.C.' | 'ka BP' | 'Ma';

interface Piece {
  /** «m.», «n.», «c.», «fl. c.»… */
  prefix: string;
  /** Números tal como están escritos, sin la era: [año], [mes, año] o [día, mes, año]. */
  parts: string[];
  /** Era escrita en la propia pieza. */
  era: Era | null;
}

interface DateFields {
  y: number | undefined;
  m: number | undefined;
  d: number | undefined;
}

const PREFIX = /^((?:n|m|fl)\.)?\s*(c\.)?\s*/i;
const ERA = /\s*(a\.?\s?c\.?|b\.?\s?c\.?|d\.?\s?c\.?|a\.?\s?d\.?|ka(?:\s?bp)?|ma)$/i;
/** Año, con alternativas («1500/1400») y decimales («44'9», «2,58»). */
const YEAR = /^\d[\d.,']*(?:\/\d[\d.,']*)*$/;

function eraOf(text: string): Era {
  const t = text.toLowerCase().replace(/[.\s]/g, '');
  if (t === 'ma') return 'Ma';
  if (t.startsWith('ka')) return 'ka BP';
  return t === 'ac' || t === 'bc' ? 'a.C.' : 'd.C.';
}

function readPiece(text: string): Piece | null {
  const [head = '', kind = '', circa = ''] = PREFIX.exec(text) ?? [];
  let body = text.slice(head.length).trim();
  const eraMatch = ERA.exec(body);
  if (eraMatch) body = body.slice(0, eraMatch.index).trim();
  let parts = body.split('|').map((p) => p.trim());
  if (parts.length === 1 && /^\d{1,2}\/\d{1,2}\/\d{3,4}$/.test(body)) parts = body.split('/');
  if (parts.length > 3 || !YEAR.test(parts[parts.length - 1] ?? '')) return null;
  if (parts.slice(0, -1).some((p) => !/^\d{1,2}$/.test(p))) return null;
  const prefix = [kind, circa].filter((p) => p !== '').join(' ');
  return {
    prefix: prefix.toLowerCase(),
    parts,
    era: eraMatch?.[1] ? eraOf(eraMatch[1]) : null,
  };
}

/** «13.800» = 13800; «44'9» y «2,58» = decimales. */
function toNumber(text: string): number {
  const t = text.replace(/'/g, ',');
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
}

function toYear(n: number, era: Era): number {
  if (era === 'Ma') return -n * 1e6;
  if (era === 'ka BP') return BP_REF - n * 1000;
  return era === 'a.C.' ? -n : n;
}

/** ¿Alguna de las alternativas de «1500/1400» es el año guardado? */
function sameYear(text: string, era: Era, year: number | undefined): boolean {
  if (year === undefined) return false;
  return text
    .split('/')
    .some((t) => Math.abs(toYear(toNumber(t), era) - year) <= 1e-6 * Math.abs(year) + 0.5);
}

function sameDate(parts: readonly string[], era: Era, want: DateFields): boolean {
  const year = parts[parts.length - 1] ?? '';
  const month = parts.length >= 2 ? Number(parts[parts.length - 2]) : undefined;
  const day = parts.length === 3 ? Number(parts[0]) : undefined;
  return sameYear(year, era, want.y) && month === want.m && day === want.d;
}

function yearText(text: string, era: Era): string {
  const decimals = era === 'Ma' || era === 'ka BP' ? 6 : 0;
  return text
    .split('/')
    .map((t) => {
      const n = toNumber(t);
      return era === 'Ma' || era === 'ka BP' || n >= 10_000 ? formatNumber(n, decimals) : String(n);
    })
    .join('/');
}

/** Día, mes y año, los que haya, ya escritos: «14 de julio de 1789» o «14 jul 1789». */
function dateText(day: string | null, month: string | null, year: string | null, short: boolean) {
  const out: string[] = [];
  if (day !== null) out.push(String(Number(day)));
  if (month !== null) {
    const i = Number(month) - 1;
    out.push((short ? MONTHS_SHORT[i] : MONTHS[i]) ?? month);
  }
  if (year !== null) out.push(year);
  return out.join(short ? ' ' : ' de ');
}

function defaultEras(era: string | undefined): [Era, Era] | null {
  const names = (era ?? '').split(/\s*[–→]\s*/);
  const known = names.filter((n): n is Era => ['a.C.', 'd.C.', 'ka BP', 'Ma'].includes(n));
  const [first, last = first] = known;
  return first && last && known.length === names.length ? [first, last] : null;
}

function readable(e: TimelineEvent, short: boolean): string | null {
  const eras = defaultEras(e.e);
  if (e.f === undefined || !eras) return null;
  let text = e.f.trim();
  let open = '';
  if (e.x === 1 && /[-–]$/.test(text)) {
    text = text.slice(0, -1).trim();
    open = 'desde ';
  } else if (e.x === 2 && /^[-–]/.test(text)) {
    text = text.slice(1).trim();
    open = 'hasta ';
  }
  const pieces = text.split(/\s*[-–]\s*/).map(readPiece);
  const first = pieces[0];
  const last = pieces[pieces.length - 1];
  if (pieces.length > 2 || !first || !last) return null;
  const start: DateFields = { y: e.a, m: e.ma, d: e.da };
  const end: DateFields = { y: e.b ?? e.a, m: e.mb, d: e.db };
  const eraEnd = last.era ?? eras[1];
  const yearEnd = last.parts[last.parts.length - 1] ?? '';
  // «d.C.» solo hace falta en los años de menos de 4 cifras.
  const suffix = (era: Era, year: string) =>
    era !== 'd.C.' || toNumber(year.split('/')[0] ?? '') < 1000 ? ` ${era}` : '';
  const write = (p: Piece, era: Era) => {
    const n = p.parts.length;
    const year = yearText(p.parts[n - 1] ?? '', era);
    return dateText(
      n === 3 ? (p.parts[0] ?? null) : null,
      n >= 2 ? (p.parts[n - 2] ?? null) : null,
      year,
      short,
    );
  };
  const withPrefix = (p: Piece, body: string) => (p.prefix ? `${p.prefix} ${body}` : body);
  const endText = write(last, eraEnd) + suffix(eraEnd, yearEnd);

  if (pieces.length === 1) {
    const fits =
      open === 'desde ' ? sameDate(last.parts, eraEnd, start) : sameDate(last.parts, eraEnd, end);
    return fits ? open + withPrefix(last, endText) : null;
  }
  if (open || !sameDate(last.parts, eraEnd, end)) return null;

  // Primera parte completa: «9|1379-11|1382», «756-10|1870».
  const eraStart = first.era ?? (last.era && !e.e?.match(/[–→]/) ? last.era : eras[0]);
  if (sameDate(first.parts, eraStart, start)) {
    const yearStart = first.parts[first.parts.length - 1] ?? '';
    const own =
      eraStart === eraEnd ? '' : eraStart === 'd.C.' ? suffix(eraStart, yearStart) : ` ${eraStart}`;
    const simple = first.parts.length === 1 && last.parts.length === 1 && !own && !last.prefix;
    // Tras un «a.C.», el final lleva siempre su era: «1000 a.C. – 1000 d.C.».
    const endFull =
      eraStart === 'a.C.' && eraEnd === 'd.C.' ? `${write(last, eraEnd)} d.C.` : endText;
    return `${withPrefix(first, write(first, eraStart) + own)}${simple ? '–' : ' – '}${withPrefix(last, endFull)}`;
  }
  if (first.era || last.prefix) return null;
  // Meses del mismo año: «05-10|1851»; días y meses: «12|03-06|04|1930».
  const samePlusYear = [...first.parts, yearEnd];
  if (samePlusYear.length === last.parts.length && sameDate(samePlusYear, eraEnd, start)) {
    const [a = '', b] = first.parts;
    const startText =
      b === undefined ? dateText(null, a, null, short) : dateText(a, b, null, short);
    return `${withPrefix(first, startText)} – ${endText}`;
  }
  // Días del mismo mes: «15-28|01|2020».
  const month = last.parts[1];
  if (first.parts.length === 1 && last.parts.length === 3 && month !== undefined) {
    if (sameDate([first.parts[0] ?? '', month, yearEnd], eraEnd, start)) {
      return `${withPrefix(first, String(Number(first.parts[0])))}–${endText}`;
    }
  }
  return null;
}

/** Fecha para leer; `short` abrevia los meses («14 jul 1789»), para las listas. */
export function formatEventDate(e: TimelineEvent, short = false): string {
  return readable(e, short) ?? formatOriginalDate(e.f, e.e);
}

/** Fecha tal como está en los apuntes, solo si la ficha la ha reescrito (con mes o día). */
export function sourceDate(e: TimelineEvent): string | null {
  if (e.f === undefined || (e.ma === undefined && e.mb === undefined)) return null;
  return readable(e, false) === null ? null : e.f;
}

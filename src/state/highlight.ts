import { parseYearQuery, type SearchHit } from '../data/search';
import type { PreparedEvents } from '../timeline/prepare';

/** Resultados de una búsqueda resaltados en el eje: los demás eventos se atenúan. */
export interface Highlight {
  query: string;
  /** Índices en events.json. */
  events: ReadonlySet<number>;
  /** Fechas para las marcas del minimapa. */
  marks: readonly number[];
  /** Lo que hay que encuadrar para verlos todos (o la fecha buscada). */
  start: number;
  end: number;
}

/** null si ningún resultado está en el eje (solo hay eventos sin fecha). */
export function buildHighlight(
  query: string,
  hits: readonly SearchHit[],
  data: Pick<PreparedEvents, 'start' | 'end'>,
): Highlight | null {
  const events = new Set<number>();
  for (const hit of hits) if (hit.dated) events.add(hit.index);
  if (events.size === 0) return null;
  // Al buscar una fecha también salen los eventos en curso, que pueden venir de muy atrás:
  // se encuadra la fecha buscada, no todo lo que duran.
  const year = parseYearQuery(query);
  let start = Infinity;
  let end = -Infinity;
  const marks: number[] = [];
  for (const i of events) {
    const from = data.start[i] as number;
    marks.push(year ? Math.max(from, year.start) : from);
    start = Math.min(start, from);
    end = Math.max(end, data.end[i] as number);
  }
  return year
    ? { query, events, marks, start: year.start, end: year.end }
    : { query, events, marks, start, end };
}

import {
  MIN_TIME_SPAN,
  REF_YEAR,
  clampView,
  toCoord,
  viewAround,
  visibleYears,
  type ScaleMode,
  type View,
} from './scale';

/**
 * Vista centrada en un evento.
 * - Periodo: que ocupe más o menos el 60 % de la pantalla.
 * - Punto: se mantiene el zoom, salvo que sea tan amplio que no se vea nada alrededor
 *   (como máximo, la mitad de su antigüedad o 10 años).
 */
export function viewForEvent(start: number, end: number, point: boolean, view: View): View {
  const t = (start + end) / 2;
  const years = point
    ? Math.min(visibleYears(view), Math.max(10, (REF_YEAR - t) * 0.5))
    : (end - start) / 0.6;
  return viewAround(t, Math.max(years, MIN_TIME_SPAN), view.mode);
}

/** Años que se enseñan como poco al encuadrar una búsqueda. */
const MIN_RANGE_YEARS = 10;

/** Vista que encuadra de `start` a `end` con un poco de margen a los lados. */
export function viewForRange(start: number, end: number, mode: ScaleMode): View {
  if (end - start < MIN_RANGE_YEARS) return viewAround((start + end) / 2, MIN_RANGE_YEARS, mode);
  const u0 = toCoord(start, mode);
  const u1 = toCoord(end, mode);
  return clampView({ mode, center: (u0 + u1) / 2, span: (u1 - u0) * 1.1 });
}

import { runInSlices } from './slices';

/**
 * Ancho aproximado de un texto sumando el ancho de cada carácter, que se mide una sola vez.
 * Medir las 10.000 etiquetas una a una con measureText bloqueaba el móvil más de medio segundo;
 * así cuesta unos milisegundos. El interletraje (kerning) casi siempre estrecha el texto,
 * de modo que la suma no se queda corta; el margen cubre los pocos casos en que sí.
 */
export class CharWidths {
  private widths = new Map<string, number>();

  /** `measure` mide un texto con la tipografía de las etiquetas. */
  constructor(private measure: (text: string) => number) {}

  /** Olvida lo medido (al cambiar o cargarse la tipografía). */
  reset(): void {
    this.widths.clear();
  }

  width(text: string): number {
    let total = 0;
    for (const ch of text) {
      let w = this.widths.get(ch);
      if (w === undefined) {
        w = this.measure(ch);
        this.widths.set(ch, w);
      }
      total += w;
    }
    return Math.ceil(total * MARGIN + 1);
  }

  /** Recorta `text` con «…» para que quepa en `max` píxeles; '' si no caben MIN_CUT letras. */
  fit(text: string, max: number): string {
    if (this.width(text) <= max) return text;
    const room = (max - 1) / MARGIN - this.width('…');
    let total = 0;
    let kept = '';
    for (const ch of text) {
      total += this.widths.get(ch) ?? 0;
      if (total > room) break;
      kept += ch;
    }
    kept = kept.replace(/[\s.,;:(…-]+$/, '');
    return kept.length >= MIN_CUT ? `${kept}…` : '';
  }
}

/** Letras mínimas de un nombre recortado. */
export const MIN_CUT = 4;

/** Margen de seguridad sobre la suma de anchos. */
export const MARGIN = 1.01;

/**
 * Mide de antemano todos los nombres y guarda sus anchos en `out`, en tramos cortos que ceden el
 * turno entre sí: medir las letras griegas, cirílicas o hebreas obliga al navegador a buscar otra
 * tipografía, y hacerlo todo de golpe bloquearía la página.
 */
export function measureLabels(
  widths: CharWidths,
  labels: readonly string[],
  out: Float32Array,
): Promise<void> {
  return runInSlices(labels.length, (i) => {
    out[i] = widths.width(labels[i] ?? '');
  });
}

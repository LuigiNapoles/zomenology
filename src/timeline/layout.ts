import { MIN_SEPARATION, clusterOverflow, type Bubble, type OverflowItem } from './cluster';

/** Alto de cada fila de un carril. */
export const ROW_HEIGHT = 20;
/** Margen arriba y abajo de cada carril. */
export const LANE_PADDING = 3;
/** Filas con las que se empieza a colocar cada carril; si sobra alto, puede tener más. */
export const BASE_ROWS = 8;
/** Vueltas como mucho para repartir el alto entre los carriles. */
const MAX_PASSES = 4;
/** Separación entre el marcador y su etiqueta a la derecha. */
export const LABEL_GAP = 4;
/** Margen interior de la etiqueta dentro de una barra. */
export const INSIDE_PAD = 6;
/** Trozo visible de una barra desde el que se escribe dentro el nombre, aunque sea recortado. */
export const MIN_INSIDE = 60;

export interface LayoutItemInput {
  index: number;
  lane: number;
  /** Extensión del marcador en píxeles (incluida la cola de los rangos abiertos). */
  x0: number;
  x1: number;
  /** Centro del marcador. */
  center: number;
  bar: boolean;
  /** Ancho de la etiqueta (icono + texto); 0 si no tiene. */
  labelWidth: number;
  /** El marcador se ve en pantalla (si no, está en el margen de la ventana). */
  onScreen?: boolean;
}

/** none = sin etiqueta; inside = dentro de la barra (recortada si no cabe); right = a la derecha. */
export type LabelMode = 'none' | 'inside' | 'right';

export interface PlacedItem {
  index: number;
  row: number;
  label: LabelMode;
  /** Extensión ocupada en la fila (marcador + etiqueta), en píxeles. */
  x0: number;
  x1: number;
}

export interface LaneLayout {
  lane: number;
  top: number;
  height: number;
  /** Filas con eventos (la de burbujas va debajo, si existe). */
  eventRows: number;
  /** Índice de la fila de burbujas o −1. */
  bubbleRow: number;
  items: PlacedItem[];
  bubbles: Bubble[];
}

export interface LayoutOptions {
  /** Alto disponible para los carriles. */
  height: number;
  /** Ancho de la pantalla: las barras más anchas que ella solo usan la mitad de las filas. */
  screenWidth?: number;
  /** Ventana horizontal considerada, en píxeles (puede salirse de la pantalla). */
  winLeft: number;
  winRight: number;
  /** Desplazamiento para alinear los huecos de agrupación entre recálculos. */
  originPx?: number;
}

/**
 * Cuántas filas tienen ocupado cada píxel. Si en un píxel lo están todas, nada que lo pise cabe
 * ya en ninguna, y se descarta sin mirar fila por fila: con la cronología entera a la vista son
 * casi todos los eventos.
 */
class Coverage {
  private base: number;
  private counts: Uint16Array;

  constructor(
    private rows: number,
    winLeft: number,
    winRight: number,
  ) {
    this.base = Math.floor(winLeft);
    this.counts = new Uint16Array(Math.max(0, Math.ceil(winRight) - this.base) + 1);
  }

  /** Ocupa [a, b] y su separación en una fila; `prevEnd` y `nextStart` son sus vecinos en ella. */
  add(a: number, b: number, prevEnd: number, nextStart: number): void {
    const from = Math.max(Math.floor(a - MIN_SEPARATION) + 1, Math.ceil(prevEnd + MIN_SEPARATION));
    const to = Math.min(Math.ceil(b + MIN_SEPARATION) - 1, Math.floor(nextStart - MIN_SEPARATION));
    const last = Math.min(to - this.base, this.counts.length - 1);
    for (let p = Math.max(from - this.base, 0); p <= last; p++) {
      this.counts[p] = (this.counts[p] as number) + 1;
    }
  }

  /** true = seguro que [a, b] no cabe en ninguna fila (basta mirar sus primeros píxeles). */
  isFull(a: number, b: number): boolean {
    const first = Math.max(Math.ceil(a) - this.base, 0);
    const last = Math.min(Math.floor(b) - this.base, this.counts.length - 1, first + 15);
    for (let p = first; p <= last; p++) if ((this.counts[p] as number) >= this.rows) return true;
    return false;
  }
}

/** Intervalos ocupados de una fila, ordenados y sin solapes. */
class Row {
  private starts: number[] = [];
  private ends: number[] = [];

  isFree(a: number, b: number): boolean {
    // Primer intervalo cuyo final supera a − separación.
    let lo = 0;
    let hi = this.ends.length;
    const limit = a - MIN_SEPARATION;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((this.ends[mid] as number) > limit) hi = mid;
      else lo = mid + 1;
    }
    return lo === this.starts.length || (this.starts[lo] as number) >= b + MIN_SEPARATION;
  }

  insert(a: number, b: number, coverage: Coverage): void {
    let lo = 0;
    let hi = this.starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((this.starts[mid] as number) < a) lo = mid + 1;
      else hi = mid;
    }
    coverage.add(a, b, this.ends[lo - 1] ?? -Infinity, this.starts[lo] ?? Infinity);
    this.starts.splice(lo, 0, a);
    this.ends.splice(lo, 0, b);
  }
}

interface LanePlacement {
  placed: PlacedItem[];
  overflow: LayoutItemInput[];
  /** Colocados sin nombre, o con él recortado, por falta de sitio en las filas. */
  cramped: LayoutItemInput[];
  rowsUsed: number;
}

/**
 * Coloca los eventos de un carril en `rows` filas, en orden de prioridad.
 * Cada evento entra con etiqueta si cabe; si no, las barras la llevan dentro recortada y los
 * demás, solo el marcador; si tampoco, va a burbuja.
 * Las barras más anchas que la pantalla (`wideFrom` px) solo pueden usar la mitad de las filas,
 * para que los periodos muy largos no tapen los eventos de la época que se está viendo.
 */
export function placeLane(
  items: readonly LayoutItemInput[],
  rows: number,
  winLeft: number,
  winRight: number,
  wideFrom = Infinity,
  screenWidth = Infinity,
): LanePlacement {
  // Con un eje muy bajo puede no haber ninguna fila: entonces todo va a las burbujas.
  const wideRows = Math.min(rows, Math.max(1, Math.floor(rows / 2)));
  const rowList = Array.from({ length: rows }, () => new Row());
  const coverage = new Coverage(rows, winLeft, winRight);
  const placed: PlacedItem[] = [];
  const overflow: LayoutItemInput[] = [];
  const cramped: LayoutItemInput[] = [];
  let rowsUsed = 0;

  const tryPlace = (a: number, b: number, maxRows: number): number => {
    for (let r = 0; r < maxRows; r++) {
      const row = rowList[r] as Row;
      if (row.isFree(a, b)) {
        row.insert(a, b, coverage);
        return r;
      }
    }
    return -1;
  };

  const place = (item: LayoutItemInput, limit: number): boolean => {
    if (coverage.isFull(item.x0, item.x1)) return false;
    let row = -1;
    let label: LabelMode = 'none';
    let x1 = item.x1;
    // Lo que se ve de la barra en la pantalla (en el margen, en la ventana).
    const seenLeft = item.onScreen === false ? winLeft : Math.max(winLeft, 0);
    const seenRight = item.onScreen === false ? winRight : Math.min(winRight, screenWidth);
    const seen = Math.min(item.x1, seenRight) - Math.max(item.x0, seenLeft);
    const canCut = item.bar && item.labelWidth > 0 && seen >= MIN_INSIDE;
    if (item.labelWidth > 0) {
      const visible = Math.min(item.x1, winRight) - Math.max(item.x0, winLeft);
      if (item.bar && visible >= item.labelWidth + 2 * INSIDE_PAD) {
        label = 'inside';
      } else if (canCut && item.x1 + LABEL_GAP >= seenRight) {
        // A la derecha quedaría fuera de la pantalla.
        label = 'inside';
      } else {
        label = 'right';
        x1 = item.x1 + LABEL_GAP + item.labelWidth;
      }
      row = tryPlace(item.x0, x1, limit);
    }
    if (row < 0) {
      label = canCut ? 'inside' : 'none';
      x1 = item.x1;
      row = tryPlace(item.x0, x1, limit);
      if (row >= 0 && item.labelWidth > 0) cramped.push(item);
    }
    if (row < 0) return false;
    rowsUsed = Math.max(rowsUsed, row + 1);
    placed.push({ index: item.index, row, label, x0: item.x0, x1 });
    return true;
  };

  // 1) Los periodos más anchos que la pantalla, en la mitad de las filas; 2) el resto;
  // 3) los periodos anchos que no cupieron, en las filas que hayan quedado libres.
  const deferred: LayoutItemInput[] = [];
  for (const item of items) {
    const wide = item.bar && item.x1 - item.x0 >= wideFrom;
    if (wide && !place(item, wideRows)) deferred.push(item);
  }
  for (const item of items) {
    const wide = item.bar && item.x1 - item.x0 >= wideFrom;
    if (!wide && !place(item, rows)) overflow.push(item);
  }
  for (const item of deferred) {
    if (!place(item, rows)) overflow.push(item);
  }
  return { placed, overflow, cramped, rowsUsed };
}

interface LaneResult {
  /** Máximo de filas con el que se colocó. */
  cap: number;
  /** Con más filas enseñaría más: hay eventos en pantalla escondidos en burbujas o sin nombre. */
  wantsMore: boolean;
  placement: LanePlacement;
  eventRows: number;
  /** Filas totales, incluida la de burbujas. */
  rows: number;
}

/** Coloca un carril con un máximo de `cap` filas, reservando la última para burbujas si hace falta. */
function layoutLane(
  items: readonly LayoutItemInput[],
  cap: number,
  winLeft: number,
  winRight: number,
  screenWidth: number,
): LaneResult {
  const full = placeLane(items, cap, winLeft, winRight, screenWidth, screenWidth);
  if (full.overflow.length === 0) {
    const wantsMore = full.cramped.some((it) => it.onScreen !== false);
    return { cap, wantsMore, placement: full, eventRows: full.rowsUsed, rows: full.rowsUsed };
  }
  const reduced = placeLane(items, cap - 1, winLeft, winRight, screenWidth, screenWidth);
  return {
    cap,
    wantsMore: reduced.overflow.some((it) => it.onScreen !== false),
    placement: reduced,
    eventRows: reduced.rowsUsed,
    rows: reduced.rowsUsed + 1,
  };
}

/**
 * Reparte `budget` filas entre carriles que piden `demands` (Infinity = todas las que haya):
 * el mayor tope común que cabe; las filas sueltas van a los primeros carriles que las pidan.
 */
export function shareRows(demands: readonly number[], budget: number): number[] {
  const caps = demands.map(() => 0);
  let left = budget;
  let open = demands.map((_, i) => i).filter((i) => (demands[i] as number) > 0);
  while (left > 0 && open.length > 0) {
    const share = Math.floor(left / open.length);
    if (share === 0) {
      for (const i of open.slice(0, left)) caps[i] = (caps[i] as number) + 1;
      break;
    }
    for (const i of open) {
      const extra = Math.min(share, (demands[i] as number) - (caps[i] as number));
      caps[i] = (caps[i] as number) + extra;
      left -= extra;
    }
    open = open.filter((i) => (caps[i] as number) < (demands[i] as number));
  }
  return caps;
}

function toOverflow(item: LayoutItemInput): OverflowItem {
  return {
    index: item.index,
    center: item.center,
    x0: item.x0,
    x1: item.x1,
    short: !item.bar || item.x1 - item.x0 < 24,
  };
}

/**
 * Reparte los eventos visibles en los 12 carriles: apila en filas, decide etiquetas,
 * agrupa en burbujas lo que no cabe y ajusta el número de filas al alto disponible.
 * `items` debe venir en orden de prioridad. Los carriles sin eventos no aparecen (plegados).
 */
export function layoutLanes(
  items: readonly LayoutItemInput[],
  laneCount: number,
  options: LayoutOptions,
): LaneLayout[] {
  const { height, winLeft, winRight, originPx = 0 } = options;
  const screenWidth = options.screenWidth ?? Infinity;
  // Primero lo que se ve en pantalla y después el margen, cada grupo en orden de prioridad.
  const byLane: LayoutItemInput[][] = Array.from({ length: laneCount }, () => []);
  for (const item of items) if (item.onScreen !== false) byLane[item.lane]?.push(item);
  for (const item of items) if (item.onScreen === false) byLane[item.lane]?.push(item);
  // Un carril sin nada en pantalla se pliega.
  const lanes = byLane
    .map((list, lane) => ({ lane, list }))
    .filter((l) => l.list.some((item) => item.onScreen !== false));
  if (lanes.length === 0) return [];

  const budget = Math.max(
    lanes.length,
    Math.floor((height - lanes.length * 2 * LANE_PADDING) / ROW_HEIGHT),
  );
  let results = lanes.map((l) => layoutLane(l.list, BASE_ROWS, winLeft, winRight, screenWidth));
  // Se reparte el alto según lo que pide cada carril. Al dar más filas a uno puede que no las
  // use todas, y entonces se vuelven a repartir las que sobran.
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const caps = shareRows(
      results.map((r) => (r.wantsMore ? Infinity : r.rows)),
      budget,
    );
    let changed = false;
    results = results.map((r, i) => {
      const cap = caps[i] as number;
      const fits = r.rows <= cap && (!r.wantsMore || r.cap === cap);
      if (fits) return r;
      changed = true;
      return layoutLane(lanes[i]?.list ?? [], cap, winLeft, winRight, screenWidth);
    });
    if (!changed) break;
  }

  let top = 0;
  return results.map((r, i) => {
    const lane = lanes[i]?.lane ?? 0;
    const overflow = r.placement.overflow;
    const bubbles =
      overflow.length > 0 ? clusterOverflow(overflow.map(toOverflow), 24, originPx) : [];
    const height = r.rows * ROW_HEIGHT + 2 * LANE_PADDING;
    const laneLayout: LaneLayout = {
      lane,
      top,
      height,
      eventRows: r.eventRows,
      bubbleRow: overflow.length > 0 ? r.rows - 1 : -1,
      items: r.placement.placed,
      bubbles,
    };
    top += height;
    return laneLayout;
  });
}

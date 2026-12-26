import type { SearchHit } from '../data/search';
import type { ThemeMode } from '../themes/theme';
import { DEFAULT_FILTERS, type Filters } from './filters';
import type { Highlight } from './highlight';
import {
  clampView,
  fullView,
  lerpView,
  panBy,
  switchMode,
  travelView,
  zoomAt,
  type ScaleMode,
  type View,
} from '../timeline/scale';

/** Duración de las animaciones de botones y saltos. */
export const ANIMATION_MS = 250;
/** Duración del viaje de «Sorpréndeme». */
export const TRAVEL_MS = 1600;

type Listener = () => void;

/**
 * Lo que muestra el panel: la ficha de un evento del eje (índice en events.json), la de un
 * evento sin fecha (índice en undated.json), la lista de una burbuja o la de una búsqueda.
 */
export type Selection =
  | { kind: 'event'; index: number }
  | { kind: 'undated'; index: number }
  | { kind: 'list'; members: number[] }
  | { kind: 'results'; query: string; hits: readonly SearchHit[] }
  | null;

function easeOutCubic(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Estado único de la aplicación: vista del eje, ancho, selección y filtros. */
export class Store {
  view: View;
  selection: Selection = null;
  filters: Filters = DEFAULT_FILTERS;
  /** Búsqueda resaltada en el eje; sigue al abrir y cerrar fichas, hasta quitarla. */
  highlight: Highlight | null = null;
  /** Modo claro u oscuro. */
  theme: ThemeMode = 'light';
  /** Barra lateral plegada (solo iconos). */
  sidebarCollapsed = false;
  /** Ancho del eje en píxeles CSS. */
  width = 1;
  private listeners = new Set<Listener>();
  private animation = 0;

  constructor(
    view: View = fullView('log'),
    filters: Filters = DEFAULT_FILTERS,
    theme: ThemeMode = 'light',
    sidebarCollapsed = false,
  ) {
    this.view = view;
    this.filters = filters;
    this.theme = theme;
    this.sidebarCollapsed = sidebarCollapsed;
  }

  setTheme(theme: ThemeMode): void {
    this.theme = theme;
    this.emit();
  }

  setSidebarCollapsed(collapsed: boolean): void {
    this.sidebarCollapsed = collapsed;
    this.emit();
  }

  setFilters(filters: Filters): void {
    this.filters = filters;
    this.emit();
  }

  setHighlight(highlight: Highlight | null): void {
    this.highlight = highlight;
    this.emit();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  setWidth(width: number): void {
    if (width > 0 && width !== this.width) {
      this.width = width;
      this.emit();
    }
  }

  /** Cambia la vista al instante (gestos) y cancela cualquier animación. */
  setView(view: View): void {
    this.cancelAnimation();
    this.view = clampView(view);
    this.emit();
  }

  /** Cambia la vista con animación ease-out (botones, teclado y saltos). */
  animateTo(target: View, ms = ANIMATION_MS): void {
    this.animate(target, ms, (from, to, k) => lerpView(from, to, easeOutCubic(k)));
  }

  /** Viaje por el eje: se aleja, se desplaza y se acerca (Sorpréndeme). */
  travelTo(target: View, ms = TRAVEL_MS): void {
    this.animate(target, ms, travelView);
  }

  private animate(target: View, ms: number, path: (from: View, to: View, k: number) => View) {
    this.cancelAnimation();
    const to = clampView(target);
    if (ms <= 0 || prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      this.view = to;
      this.emit();
      return;
    }
    const from = this.view.mode === to.mode ? this.view : switchMode(this.view, to.mode);
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      this.view = k >= 1 ? to : clampView(path(from, to, k));
      this.emit();
      this.animation = k < 1 ? requestAnimationFrame(step) : 0;
    };
    this.animation = requestAnimationFrame(step);
  }

  cancelAnimation(): void {
    if (this.animation) {
      cancelAnimationFrame(this.animation);
      this.animation = 0;
    }
  }

  zoom(factor: number, anchorX = this.width / 2, animate = false): void {
    const target = zoomAt(this.view, factor, anchorX, this.width);
    if (animate) this.animateTo(target);
    else this.setView(target);
  }

  pan(dx: number, animate = false): void {
    const target = panBy(this.view, dx, this.width);
    if (animate) this.animateTo(target);
    else this.setView(target);
  }

  select(selection: Selection): void {
    this.selection = selection;
    this.emit();
  }

  setMode(mode: ScaleMode): void {
    this.setView(switchMode(this.view, mode));
  }
}

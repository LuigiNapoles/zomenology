import { useEffect, useState } from 'preact/hooks';
import { formatNumber } from '../format/dates';
import type { Store } from '../state/store';
import { viewForRange } from '../timeline/focus';

/** Sobre el eje, mientras hay una búsqueda resaltada: qué se resalta, encuadrarlo y quitarlo. */
export function HighlightBar({ store }: { store: Store }) {
  const [highlight, setHighlight] = useState(store.highlight);
  useEffect(() => store.subscribe(() => setHighlight(store.highlight)), [store]);
  if (!highlight) return null;
  const count = highlight.events.size;
  return (
    <div class="highlight-bar" role="group" aria-label="Búsqueda resaltada en el eje">
      <span class="highlight-text" role="status">
        <span class="label-full">Resaltado: </span>
        <strong>«{highlight.query}»</strong> · {formatNumber(count, 0)}{' '}
        {count === 1 ? 'evento' : 'eventos'}
      </span>
      <button
        type="button"
        onClick={() =>
          store.animateTo(viewForRange(highlight.start, highlight.end, store.view.mode))
        }
      >
        Encuadrar
      </button>
      <button type="button" class="highlight-clear" onClick={() => store.setHighlight(null)}>
        Quitar
      </button>
    </div>
  );
}

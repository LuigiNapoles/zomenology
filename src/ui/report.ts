import type { TimelineEvent } from '../data/types';

/** Aviso de error ya escrito: qué evento es, qué dice y dónde está; falta contar qué está mal. */
export function reportText(e: TimelineEvent, section: string, link: string): string {
  return [
    'Aviso de error en Zomenology',
    `Evento: ${e.d}`,
    `Fecha en los apuntes: ${e.f ?? 'sin fecha'}`,
    `Sección: ${section} (página ${e.p} del PDF)`,
    `Enlace: ${link}`,
    '',
    'Qué está mal: ',
  ].join('\n');
}

/**
 * En el móvil abre el menú de compartir (WhatsApp, correo…); en el PC copia el texto.
 * Devuelve lo que ha pasado; «failed» si no se pudo ni compartir ni copiar.
 */
export async function sendReport(
  text: string,
): Promise<'shared' | 'cancelled' | 'copied' | 'failed'> {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

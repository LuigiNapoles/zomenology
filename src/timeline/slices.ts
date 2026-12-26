/**
 * Lo que puede durar un tramo de trabajo antes de ceder el turno. Una «tarea larga» son 50 ms, y
 * Lighthouse cuenta cada tramo como si el móvil fuera 4 veces más lento que el PC que lo mide.
 */
export const SLICE_MS = 10;

/**
 * Cede el turno al navegador, para que pueda pintar y atender toques. Con un mensaje y no con
 * setTimeout, que espera al menos 4 ms cada vez: con cientos de pausas, el buscador tardaba en un
 * móvil el doble en estar listo.
 */
export const nextTurn = (): Promise<void> =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

/**
 * Hace `step(0)` … `step(count - 1)` en tramos cortos de tiempo, cediendo el turno entre ellos:
 * en un PC rápido van muchos pasos por tramo y en un móvil lento, pocos, sin bloquear la página.
 */
export async function runInSlices(
  count: number,
  step: (i: number) => void,
  budgetMs = SLICE_MS,
  pause: () => Promise<void> = nextTurn,
  now: () => number = () => performance.now(),
): Promise<void> {
  let since = now();
  for (let i = 0; i < count; i++) {
    step(i);
    if (now() - since >= budgetMs && i < count - 1) {
      await pause();
      since = now();
    }
  }
}

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DataFile } from '../src/data/types';

const root = resolve(__dirname, '..');

function descriptions(): Map<number, string> {
  const all = ['events.json', 'undated.json'].flatMap(
    (name) =>
      (JSON.parse(readFileSync(resolve(root, 'public/data', name), 'utf8')) as DataFile).events,
  );
  return new Map(all.map((e) => [e.id, e.d]));
}

/** data/ids_publicados.txt: «id huella» por línea (lo escribe scripts/ids_publicados.py). */
function published(): { id: number; print: string }[] {
  return readFileSync(resolve(root, 'data/ids_publicados.txt'), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line !== '')
    .map((line) => {
      const [id = '', print = ''] = line.split(' ');
      return { id: Number(id), print };
    });
}

const fingerprint = (text: string): string =>
  createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 8);

// Los enlaces compartidos (#e42) y data/wikipedia.csv dependen del id de cada evento.
describe('enlaces a eventos ya publicados', () => {
  const now = descriptions();
  const before = published();

  it('siguen existiendo', () => {
    const missing = before.filter((e) => !now.has(e.id)).map((e) => e.id);
    expect(missing, 'revísalos y ejecuta «py scripts/ids_publicados.py»').toEqual([]);
  });

  it('siguen llevando al mismo evento', () => {
    // Retocar descripciones es normal; si cambian muchas a la vez, los ids se han renumerado.
    const changed = before.filter((e) => {
      const text = now.get(e.id);
      return text !== undefined && fingerprint(text) !== e.print;
    });
    expect(changed.length / before.length).toBeLessThan(0.1);
  });
});

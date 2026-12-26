import list from '../../data/sinonimos.txt?raw';

/** Un nombre partido en palabras ya normalizadas. */
export type Phrase = readonly string[];

/** Un trozo de lo escrito y los otros nombres con los que también vale. */
export interface Slot {
  words: Phrase;
  others: readonly Phrase[];
}

/** Título de la lista cuyos nombres solo cuentan si se busca algo más («Luis XIV»). */
const FIRST_NAMES = '[nombres de pila]';

/** Palabras que no distinguen un nombre: «Fernando II de Aragón» = «Fernando II Aragón». */
const FILLER = new Set(['de', 'del', 'd', 'la', 'las', 'el', 'los', 'y']);

const significant = (words: Phrase): string[] => words.filter((w) => !FILLER.has(w));

/** Clave de un nombre: sin palabras de relleno, salvo que se quede en una sola («El Cid»). */
function keyOf(words: Phrase): string {
  const main = significant(words);
  return (main.length >= 2 ? main : words).join(' ');
}

/** Otros nombres de lo que se busca, leídos de `data/sinonimos.txt`. */
export class Synonyms {
  private others = new Map<string, Phrase[]>();
  /** Claves que solo se amplían acompañadas de otra palabra. */
  private firstNames = new Map<string, Phrase[]>();
  private longest = 1;

  /** `split` parte un texto en palabras normalizadas, igual que el buscador. */
  constructor(split: (text: string) => string[], text: string = list) {
    let target = this.others;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (line === '' || line.startsWith('#')) continue;
      if (line.startsWith('[')) {
        target = line === FIRST_NAMES ? this.firstNames : this.others;
        continue;
      }
      const [left = '', right] = line.split('>');
      const names = (side: string) => side.split('=').map(split).filter((p) => p.length > 0);
      const from = names(left);
      const to = right === undefined ? from : names(right);
      for (const name of from) this.add(target, name, to);
    }
  }

  private add(target: Map<string, Phrase[]>, name: Phrase, to: readonly Phrase[]): void {
    const key = keyOf(name);
    const known = target.get(key) ?? [];
    for (const other of to) {
      const otherKey = keyOf(other);
      if (otherKey === key || known.some((k) => keyOf(k) === otherKey)) continue;
      const main = significant(other);
      known.push(main.length > 0 ? main : other);
    }
    target.set(key, known);
    this.longest = Math.max(this.longest, name.length);
  }

  /** Parte lo escrito en trozos, con el nombre conocido más largo primero. */
  expand(words: Phrase): Slot[] {
    const slots: Slot[] = [];
    const alone = significant(words).length < 2;
    let i = 0;
    while (i < words.length) {
      let slot: Slot = { words: words.slice(i, i + 1), others: [] };
      for (let n = Math.min(this.longest + 2, words.length - i); n >= 1; n--) {
        const part = words.slice(i, i + n);
        const ends = [part[0], part[n - 1]];
        if (significant(part).length >= 2 && ends.some((w) => FILLER.has(w ?? ''))) continue;
        const key = keyOf(part);
        const found = this.others.get(key) ?? [];
        const names = alone ? [] : (this.firstNames.get(key) ?? []);
        if (found.length + names.length === 0) continue;
        slot = { words: part, others: [...found, ...names] };
        break;
      }
      slots.push(slot);
      i += slot.words.length;
    }
    return slots;
  }
}

/**
 * Griego y cirílico en letras latinas, para que el buscador encuentre «Кутузов» al escribir
 * «Kutuzov» y al revés. De cada palabra salen varias formas, porque en los apuntes y en español
 * conviven varias costumbres («Mikhail», «Mijaíl», «Mihail»). La primera es la más habitual.
 */

/** [común, a la española, a la serbia o búlgara]; con una sola forma, vale para las tres. */
const CYRILLIC: Record<string, readonly string[]> = {
  а: ['a'],
  б: ['b'],
  в: ['v'],
  г: ['g'],
  ґ: ['g'],
  д: ['d'],
  е: ['e'],
  ё: ['yo', 'io', 'e'],
  ж: ['zh', 'zh', 'z'],
  з: ['z'],
  и: ['i'],
  й: ['y', 'i', 'j'],
  к: ['k'],
  л: ['l'],
  м: ['m'],
  н: ['n'],
  о: ['o'],
  п: ['p'],
  р: ['r'],
  с: ['s'],
  т: ['t'],
  у: ['u'],
  ф: ['f'],
  х: ['kh', 'j', 'h'],
  ц: ['ts', 'ts', 'c'],
  ч: ['ch', 'ch', 'c'],
  ш: ['sh', 'sh', 's'],
  щ: ['shch', 'sch', 'sht'],
  ъ: ['', '', 'a'],
  ы: ['y', 'i', 'y'],
  ь: [''],
  э: ['e'],
  ю: ['yu', 'iu', 'ju'],
  я: ['ya', 'ia', 'ja'],
  і: ['i'],
  ї: ['yi', 'i', 'i'],
  є: ['ye', 'ie', 'e'],
  ў: ['u'],
  ѣ: ['e'],
  ј: ['j', 'y', 'j'],
  љ: ['lj', 'li', 'lj'],
  њ: ['nj', 'ñ', 'nj'],
  ћ: ['c', 'ch', 'c'],
  ђ: ['dj', 'dj', 'd'],
  џ: ['dz', 'dz', 'dz'],
};

const GREEK: Record<string, string> = {
  α: 'a',
  β: 'b',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'e',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'ph',
  χ: 'ch',
  ψ: 'ps',
  ω: 'o',
};

const HAS_CYRILLIC = /\p{Script=Cyrillic}/u;
const HAS_GREEK = /\p{Script=Greek}/u;
/** Espíritu áspero: la «h» inicial de Ἡρακλῆς. */
const ROUGH = /\u0314/;

function strip(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function cyrillic(word: string): string[] {
  const letters = [...word.normalize('NFC').toLowerCase()];
  return [0, 1, 2].map((k) =>
    strip(
      letters
        .map((c) => {
          const forms = CYRILLIC[c] ?? CYRILLIC[strip(c)];
          return forms ? (forms[k] ?? forms[0] ?? '') : c;
        })
        .join(''),
    ),
  );
}

function greek(word: string): string[] {
  const decomposed = word.normalize('NFD').toLowerCase();
  const base = strip(decomposed);
  // El espíritu va sobre la primera vocal (o la segunda, en un diptongo).
  const rough = ROUGH.test(decomposed.slice(0, 5)) && !base.startsWith('ρ') ? 'h' : '';
  const plain = base
    .replace(/ου/g, 'ou')
    .replace(/([αεη])υ/g, '$1u')
    .replace(/γ(?=[γκχξ])/g, 'n');
  const latin = rough + [...plain].map((c) => GREEK[c] ?? c).join('');
  // A la española: Κόρινθος → corinto, Φίλιππος → filipo, Πτολεμαῖος → ptolemeo.
  const spanish = latin
    .replace(/ch/g, 'q')
    .replace(/k/g, 'c')
    .replace(/q/g, 'c')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/ou/g, 'u')
    .replace(/y/g, 'i')
    .replace(/ai/g, 'e')
    .replace(/([^s])\1/g, '$1')
    .replace(/^s(?=[ptcfm])/, 'es')
    .replace(/(..)os$/, '$1o');
  // Como suena en griego moderno: Κρήτη → kriti.
  const modern = [...base.replace(/ου/g, 'u').replace(/[οε]ι|η|υ/g, 'i').replace(/αι/g, 'e')]
    .map((c) => (c === 'β' ? 'v' : c === 'φ' ? 'f' : (GREEK[c] ?? c)))
    .join('');
  return [latin, spanish, modern];
}

/** Formas latinas de una palabra en griego o cirílico; vacío si ya está en letras latinas. */
export function latinForms(word: string): string[] {
  let forms: string[] = [];
  if (HAS_CYRILLIC.test(word)) forms = cyrillic(word);
  else if (HAS_GREEK.test(word)) forms = greek(word);
  return [...new Set(forms)].filter((f) => f !== '');
}

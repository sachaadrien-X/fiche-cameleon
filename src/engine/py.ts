/**
 * Petits équivalents de la sémantique Python utilisée par la spécification (prototype/moteur_v4.py).
 * Le port doit produire EXACTEMENT les mêmes faits : ces helpers évitent les écarts subtils JS/Python.
 */

/** Véracité Python : None, False, 0, "", [], {} sont faux (en JS, [] et {} sont vrais). */
export function truthy(x: unknown): boolean {
  if (x === null || x === undefined || x === false || x === 0 || x === "") return false;
  if (Array.isArray(x)) return x.length > 0;
  if (typeof x === "object") return Object.keys(x as object).length > 0;
  if (typeof x === "number" && Number.isNaN(x)) return true;
  return true;
}

/** str() Python pour les valeurs JSON. */
export function pyStr(x: unknown): string {
  if (x === null || x === undefined) return "None";
  if (x === true) return "True";
  if (x === false) return "False";
  if (typeof x === "number") return Number.isInteger(x) && !String(x).includes("e") ? String(x) : String(x);
  return String(x);
}

export function isDict(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Longueur en points de code (len() Python). */
export function pyLen(s: string): number {
  return [...s].length;
}

/** round() Python (arrondi au pair sur les vraies égalités). */
export function pyRound(x: number, nd = 0): number {
  const m = 10 ** nd;
  const y = x * m;
  const r = Math.round(y);
  const exactTie = Math.abs(y % 1) === 0.5;
  const v = exactTie && r % 2 !== 0 ? r - 1 : r;
  return v / m;
}

const W = "[\\p{L}\\p{N}_]";
/** \b de Python (Unicode) : en JS, \b ne connaît que l'ASCII (« º », « é » seraient des non-mots). */
const B = `(?:(?<=${W})(?!${W})|(?<!${W})(?=${W}))`;

/** Compile une regex écrite en syntaxe Python (\b Unicode). Drapeau "u" toujours présent. */
export function rx(src: string, flags = ""): RegExp {
  return new RegExp(src.replaceAll("\\b", B), flags.includes("u") ? flags : flags + "u");
}

/** re.findall : tableau des groupes (ou du match entier sans groupe). */
export function findall(re: RegExp, s: string): string[][] {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  return [...s.matchAll(g)].map((m) => (m.length > 1 ? m.slice(1).map((x) => x ?? "") : [m[0]]));
}

/** re.fullmatch */
export function fullmatch(src: string, s: string, flags = ""): boolean {
  return rx(`^(?:${src})$`, flags).test(s);
}

/** Tri Python des chaînes (par point de code). */
export function pySorted(xs: string[]): string[] {
  return [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

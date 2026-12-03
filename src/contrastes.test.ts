/** CDC §7 / F3.3 : chaque paire couleur/fond des 3 paliers respecte WCAG 2.1 AA. Lit directement src/index.css. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");

function variables(selecteur: string): Record<string, string> {
  const i = css.indexOf(selecteur);
  const bloc = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
  return Object.fromEntries([...bloc.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const PALIERS = ['[data-palier="quotidien"]', '[data-palier="polyvalent"]', '[data-palier="technique"]', ".carte-claire {"];
// [premier plan, fond, ratio minimal] — 4,5 texte courant ; 3 éléments d'interface (focus, bord du bouton).
const PAIRES: [string, string, number][] = [
  ["texte", "fond", 4.5], ["texte", "carte", 4.5], ["texte-2", "fond", 4.5], ["texte-2", "carte", 4.5],
  ["lien", "fond", 4.5], ["lien", "carte", 4.5], ["accent-texte", "accent-fond", 4.5], ["cta-texte", "cta-fond", 4.5],
  ["cta-texte", "cta-fond-survol", 4.5], ["focus", "fond", 3], ["focus", "carte", 3], ["cta-fond", "fond", 3],
];

describe("contrastes de la charte", () => {
  for (const sel of PALIERS) {
    const base: Record<string, string> = { ...variables(":root,"), ...(sel === ".carte-claire {" ? { fond: "#ffffff" } : {}), ...variables(sel) };
    it.each(PAIRES)(`${sel} : %s sur %s ≥ %s:1`, (avant, fond, min) => {
      expect(base[avant], avant).toBeDefined();
      expect(base[fond], fond).toBeDefined();
      expect(contraste(base[avant], base[fond])).toBeGreaterThanOrEqual(min);
    });
  }
  it("interdits mesurés au CDC §7 restent interdits", () => {
    expect(contraste("#3643BA", "#1A2A34")).toBeLessThan(3); // cobalt sur ardoise
    expect(contraste("#D70321", "#1A2A34")).toBeLessThan(3); // rouge sur ardoise
    expect(contraste("#D70321", "#FFFFFF")).toBeGreaterThanOrEqual(4.5); // rouge seulement sur carte claire
    expect(contraste("#FFFFFF", "#D70321")).toBeGreaterThanOrEqual(4.5); // badge de remise
  });
});

/**
 * Port TypeScript = spécification Python, à l'identique.
 * Référence : src/engine/__golden__/golden.json, produit par `npm run golden` (prototype/export_golden.py).
 */
import { describe, expect, it } from "vitest";
import golden from "./__golden__/golden.json";
import { adapter, type Faits } from "./adapter";
import { axes, composer, marges, recommanderTaille, transaction } from "./engine";
import type { Mode, Niveau } from "./config";
import { readFileSync } from "node:fs";

type G = typeof golden;
const VUES: [Niveau, Mode][] = [["debutant", "standard"], ["neutre", "standard"], ["expert", "standard"], ["neutre", "epure"]];

function proche(a: unknown, b: unknown, chemin = "$"): void {
  if (typeof a === "number" && typeof b === "number") {
    expect(Math.abs(a - b), `${chemin}: ${a} ≠ ${b}`).toBeLessThan(1e-9);
  } else if (Array.isArray(a) && Array.isArray(b)) {
    expect(a.length, `${chemin} (longueur)`).toBe(b.length);
    a.forEach((x, i) => proche(x, b[i], `${chemin}[${i}]`));
  } else if (a && b && typeof a === "object" && typeof b === "object") {
    expect(Object.keys(a).sort(), chemin).toEqual(Object.keys(b).sort());
    for (const k of Object.keys(a)) proche((a as never)[k], (b as never)[k], `${chemin}.${k}`);
  } else {
    expect(a, chemin).toEqual(b);
  }
}

const valeurs = (F: Faits) => Object.fromEntries(Object.entries(F).map(([k, f]) => [k, f.valeur]));
const depuisValeurs = (vals: Record<string, unknown>): Faits =>
  Object.fromEntries(Object.entries(vals).map(([k, x]) => [k, { valeur: x, chemin: "fixture", methode: "calibration" }])) as Faits;

function compareSorties(F: Faits, ref: G["fixtures"][number]) {
  proche(axes(F), ref.axes, "axes");
  proche(marges(F), ref.marges, "marges");
  for (const [n, m] of VUES) {
    const c = composer(F, n, m);
    expect(c.page, `page ${n}/${m}`).toEqual((ref.pages as Record<string, string[]>)[`${n}/${m}`]);
    const tr = (ref.trace as Record<string, { bloc: string; eligible: boolean; score: number | null; retenu: boolean; raison: string; marginal: boolean }[]>)[`${n}/${m}`];
    tr.forEach((t, i) => {
      const u = c.trace[i];
      expect(u.bloc).toBe(t.bloc);
      expect([u.eligible, u.retenu, u.raison, u.marginal], `${t.bloc} ${n}/${m}`).toEqual([t.eligible, t.retenu, t.raison, t.marginal]);
      if (t.score === null) expect(u.score).toBeNull();
      else expect(Math.abs((u.score ?? -9) - t.score), `${t.bloc} score`).toBeLessThan(0.0011);
    });
  }
  const tx = transaction(F);
  proche([tx.options, tx.exclues, tx.cta, tx.livraison], [ref.transaction.options, ref.transaction.exclues, ref.transaction.cta, ref.transaction.livraison], "transaction");
}

describe("golden : produits réels (JSON fournis)", () => {
  for (const [nom, ref] of Object.entries(golden.reels)) {
    it(`${nom} : faits, axes, pages, trace, transaction`, () => {
      const raw = JSON.parse(readFileSync(new URL(`../../data/source/${nom}`, import.meta.url), "utf8"));
      const F = adapter(raw, ref.avis_demo);
      proche(valeurs(F), ref.faits, "faits");
      compareSorties(F, ref as never);
    });
  }
});

describe("golden : fixtures de calibration", () => {
  golden.fixtures.forEach((ref) => {
    it(String(ref.faits.nom), () => compareSorties(depuisValeurs(ref.faits), ref as never));
  });
});

describe("golden : 300 JSON aléatoires passés par l'adaptateur", () => {
  it("faits et pages identiques à la spécification", () => {
    golden.aleatoires.forEach((ref, i) => {
      const F = adapter(ref.raw, ref.avis_demo);
      proche(valeurs(F), ref.faits, `aléatoire ${i}`);
      for (const [n, m] of VUES) expect(composer(F, n, m).page, `aléatoire ${i} ${n}/${m}`).toEqual((ref.pages as Record<string, string[]>)[`${n}/${m}`]);
    });
  });
});

describe("golden : calculateur de taille", () => {
  it("14 cas, avec achetabilité et délai", () => {
    const raw = JSON.parse(readFileSync(new URL("../../data/source/velo.json", import.meta.url), "utf8"));
    const F = adapter(raw);
    for (const ref of golden.taille) {
      const { cm, ...attendu } = ref;
      expect(recommanderTaille(cm, F.guide.valeur, F.variantes.valeur), `${cm} cm`).toEqual(attendu);
    }
  });
});

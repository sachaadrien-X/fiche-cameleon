/** Contrats, invariants stricts et cas métier sur les vrais JSON (CDC §5.8). */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import golden from "./__golden__/golden.json";
import { adapter, type Faits, v } from "./adapter";
import { NIVEAUX, type Niveau } from "./config";
import { contrats, invariants } from "./contrats";
import { composer, page, transaction } from "./engine";

const lire = (nom: string) => JSON.parse(readFileSync(new URL(`../../data/source/${nom}`, import.meta.url), "utf8"));
const velo = () => lire("velo.json");
const pages = (F: Faits) => Object.fromEntries((Object.keys(NIVEAUX) as Niveau[]).map((n) => [n, page(F, n)])) as Record<Niveau, string[]>;
const fixture = (vals: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(vals).map(([k, x]) => [k, { valeur: x, chemin: "fixture", methode: "calibration" }])) as Faits;

const reels: [string, Faits][] = [
  ["Chaussettes RS 100", adapter(lire("chaussettes.json"), 12)],
  ["Vélo GRVL AF", adapter(velo(), 10)],
];
const tous: [string, Faits][] = [...reels, ...golden.fixtures.map((f): [string, Faits] => [String(f.faits.nom), fixture(f.faits)])];

describe("contrats et invariants", () => {
  it.each(tous)("%s : contrats respectés", (nom, F) => expect(contrats(nom, pages(F))).toEqual([]));
  it.each(tous)("%s : invariants stricts", (_nom, F) => expect(invariants(F)).toEqual([]));
  it("invariants sur les 300 JSON aléatoires", () => {
    const err = golden.aleatoires.flatMap((r) => invariants(adapter(r.raw, r.avis_demo)));
    expect(err).toEqual([]);
  });
});

describe("achetabilité réelle", () => {
  const tv = transaction(reels[1][1]);
  it("XXL (availability vraie, ni magasin ni livraison) exclu ; 5 tailles achetables", () => {
    expect(tv.options.map(([, t]) => t)).toEqual(["XS", "S", "M", "L", "XL"]);
    expect(tv.exclues.map(([, t]) => t)).toEqual(["XXL"]);
  });
  it("délais par taille", () => {
    expect(Object.fromEntries(tv.livraison.map(([[, t], d]) => [t, d]))).toEqual({ XS: "magasin seulement", S: "11 j", M: "2 j", L: "11 j", XL: "2 j" });
  });
  it("tout épuisé : aucune option, CTA indisponible, page composée", () => {
    const raw = velo();
    for (const m of raw.models) for (const s of m.skus) s.availability = false;
    const F = adapter(raw);
    expect(transaction(F).options).toEqual([]);
    expect(transaction(F).cta).toMatch(/^Indisponible/);
    expect(page(F).slice(0, 5)).toEqual(["Galerie", "TitrePrixNote", "ChoixVariante", "DisponibiliteLivraison", "CTA"]);
  });
});

describe("sensations fidèles à la source", () => {
  it("vélo de route 28 mm avec passage de 50 mm : pas de « pneus larges »", () => {
    const raw = velo();
    for (const f of raw.functionalities) f.functionalityValue = String(f.functionalityValue ?? "").replace("45x700", "28x700");
    expect(v(adapter(raw), "sensations").map((s) => s.id)).not.toContain("pneus_larges");
  });
  it("chaque citation existe mot pour mot dans le JSON", () => {
    const src = JSON.stringify(velo()) + JSON.stringify(lire("chaussettes.json"));
    for (const [, F] of reels) for (const s of v(F, "sensations")) expect(src.includes(JSON.stringify(s.citation).slice(1, -1)), s.citation).toBe(true);
  });
});

describe("trace", () => {
  it("chaque bloc dit pourquoi il est retenu ou écarté", () => {
    const tr = Object.fromEntries(composer(reels[1][1]).trace.map((t) => [t.bloc, t.raison]));
    expect(tr.AvisParThemes).toBe("retenu"); // v4.2 : la taille ne prend plus de place de contenu
    expect(tr.TestsQualite).toMatch(/^hors budget/);
    expect(tr.CalculateurTailleCycliste).toBe("retenu");
    expect(tr.GuideTaille).toMatch(/^donnée absente/);
    expect(tr.AccessoiresCites).toBe("retenu");
  });
  it("promotion neutre : sans previousPrice, mêmes pages", () => {
    const raw = velo();
    for (const m of raw.models) for (const s of m.skus) { s.price = s.previousPrice ?? s.price; delete s.previousPrice; delete s.discountRate; }
    const F2 = adapter(raw, 10);
    for (const n of Object.keys(NIVEAUX) as Niveau[]) expect(page(F2, n)).toEqual(page(reels[1][1], n));
  });
  it("JSON dégradés : jamais de plantage", () => {
    for (const raw of [{}, null, { models: "x" }, { functionalities: null, reviews: [] }, { models: [{ skus: [{ price: "12,5" }] }] }]) {
      expect(() => page(adapter(raw))).not.toThrow();
    }
  });
});

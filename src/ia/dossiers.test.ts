/**
 * Dossiers envoyés au modèle (un par historique de démo et par produit).
 * `IA_EXPORT=1 npx vitest run src/ia/dossiers.test.ts` réécrit src/ia/dossiers.json ; sinon le test vérifie qu'il est à jour.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRODUITS } from "../data/produits";
import { composer } from "../engine/engine";
import { PROFILS, aDesDonnees, detecter } from "../profil/profil";
import { questions } from "../ui/suggestions";
import { dossier, empreinte, texteDossier, verifier } from "./ia";
import cache from "./cache.json";

const CHEMIN = new URL("./dossiers.json", import.meta.url);

export function tousLesDossiers() {
  const out: Record<string, { texte: string; empreinte: string }> = {};
  for (const prof of PROFILS) for (const p of PRODUITS) {
    const page = composer(p.faits, "neutre", "standard").page;
    const toutes = questions(p, page, null, "neutre", null, undefined, { tout: true });
    const d = detecter(prof, p, toutes.map((q) => q.id));
    if (!aDesDonnees(d) || !d.interets.length) continue;
    const reps = questions(p, page, d.contexte?.id ?? null, d.niveau?.niveau ?? "neutre", null, undefined, { tout: true });
    const x = dossier(p, d, reps);
    const t = texteDossier(x);
    out[x.cle] = { texte: t, empreinte: empreinte(t) };
  }
  return out;
}

describe("dossiers IA", () => {
  const calcules = tousLesDossiers();
  it("dossiers.json à jour", () => {
    if (process.env.IA_EXPORT) writeFileSync(CHEMIN, JSON.stringify(calcules, null, 2) + "\n");
    expect(JSON.parse(readFileSync(CHEMIN, "utf8"))).toEqual(calcules);
  });
  it("chaque texte en cache correspond à son dossier et passe la vérification", () => {
    for (const [cle, e] of Object.entries(cache as Record<string, { texte: string; empreinte: string }>)) {
      expect(calcules[cle], cle).toBeDefined();
      expect(e.empreinte, cle).toBe(calcules[cle].empreinte);
      expect(verifier(e.texte, calcules[cle].texte).problemes, cle).toEqual([]);
    }
  });
});

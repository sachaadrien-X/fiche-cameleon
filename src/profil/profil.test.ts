import { describe, expect, it } from "vitest";
import { PRODUITS } from "../data/produits";
import { composer } from "../engine/engine";
import { questions } from "../ui/suggestions";
import { PROFILS, detecter, profilParId } from "./profil";

const velo = PRODUITS.find((p) => p.id === "velo-grvl-af")!;
const chaussettes = PRODUITS.find((p) => p.id === "chaussettes-rs100")!;
const dispo = (p: typeof velo) => questions(p, composer(p.faits, "neutre", "standard").page, null, "neutre", null, undefined, { tout: true }).map((q) => q.id);

describe("détection d'après l'historique (démo)", () => {
  it("sans historique : rien n'est détecté", () => {
    const d = detecter(profilParId("aucun"), velo, dispo(velo));
    expect([d.interets.length, d.contexte, d.niveau, d.taille]).toEqual([0, null, null, null]);
  });
  it("cycliste sur route : réponses déjà lues, terrain, niveau, stature, chacun avec son origine", () => {
    const d = detecter(profilParId("route"), velo, dispo(velo));
    expect(d.interets.map((i) => i.question)).toEqual(["pression", "poids", "transmission"]);
    expect(d.interets[0].origine).toContain("Vélo de route");
    expect(d.contexte?.id).toBe("chemin");
    expect(d.niveau?.niveau).toBe("expert");
    expect(d.taille?.stature).toBe(178);
  });
  it("un historique vélo ne déborde pas sur les chaussettes", () => {
    const d = detecter(profilParId("route"), chaussettes, dispo(chaussettes));
    expect([d.interets.length, d.taille]).toEqual([0, null]);
  });
  it("joueur de tennis : taille déjà commandée, sport, niveau débutant", () => {
    const d = detecter(profilParId("tennis"), chaussettes, dispo(chaussettes));
    expect(d.taille?.taille).toBe("39/42");
    expect(d.contexte?.id).toBe("tennis");
    expect(d.niveau?.niveau).toBe("debutant");
  });
  it("jamais un intérêt sans réponse dans la fiche, et déterministe", () => {
    for (const prof of PROFILS) for (const p of PRODUITS) {
      const ids = dispo(p);
      const a = detecter(prof, p, ids);
      expect(a.interets.every((i) => ids.includes(i.question))).toBe(true);
      expect(detecter(prof, p, ids)).toEqual(a);
    }
  });
});

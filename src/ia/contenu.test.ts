import { describe, expect, it } from "vitest";
import { PRODUITS, THEMES_AVIS } from "../data/produits";
import lectureCache from "./lecture.json";
import avisCache from "./avis-ia.json";
import resumeCache from "./resume.json";
import { ficheTexte } from "./fiche";
import { cleResume, resumeVerifie, verifierResume, type EntreeResume } from "./resume";
import { cleLecture, lectureVerifiee, sections, verifierSection, type EntreeLecture } from "./lecture";
import { analyseVerifiee, trier, verifierAnalyse, verifierSynthese, type Analyse, type AvisSource, type EntreeAvis } from "./avis";

const velo = PRODUITS.find((p) => p.id === "velo-grvl-af")!;
const chaussettes = PRODUITS.find((p) => p.id === "chaussettes-rs100")!;
const THEMES = Object.keys(THEMES_AVIS);

describe("lecture adaptée : cache", () => {
  for (const p of PRODUITS) for (const n of ["debutant", "expert"] as const) {
    it(`${p.id} ${n} : à jour et vérifié`, () => {
      const src = sections(p.raw);
      const l = lectureVerifiee(src, (lectureCache as Record<string, EntreeLecture>)[cleLecture(p.id, n)], n);
      expect(l, "cache absent ou périmé : npm run ia:contenu").not.toBeNull();
      expect(l!.sections.length / src.length).toBeGreaterThanOrEqual(0.8);
    });
  }
});

describe("lecture adaptée : pièges refusés", () => {
  const src = sections(velo.raw);
  const freins = src.find((s) => /frein/i.test(s.titre) && /160/.test(s.texte))!;
  it("accepte une réécriture fidèle", () =>
    expect(verifierSection({ id: freins.id, titre: "Le freinage", texte: "Des freins à disque hydrauliques (commandés par un liquide) avec des disques de 160 mm." }, freins).ok).toBe(true));
  it("refuse un chiffre absent de la section", () =>
    expect(verifierSection({ id: freins.id, titre: "Le freinage", texte: "Des disques de 180 mm." }, freins).ok).toBe(false));
  it("refuse une marque absente de la section", () =>
    expect(verifierSection({ id: freins.id, titre: "Le freinage", texte: "Des freins Shimano hydrauliques." }, freins).ok).toBe(false));
  it("refuse un texte sans accents", () =>
    expect(verifierSection({ id: freins.id, titre: "Le freinage", texte: "Un arret sur et rapide a l avant." }, freins).ok).toBe(false));
  it("refuse une promesse", () =>
    expect(verifierSection({ id: freins.id, titre: "Le freinage", texte: "Le freinage idéal pour tous les terrains." }, freins).ok).toBe(false));
});

describe("avis : analyse IA", () => {
  for (const p of [velo, chaussettes]) it(`${p.id} : cache à jour, toutes les analyses vérifiées`, () => {
    const a = analyseVerifiee(p.avis, (avisCache as Record<string, EntreeAvis>)[p.id], THEMES);
    expect(a, "cache absent ou périmé : npm run ia:contenu").not.toBeNull();
    expect(a!.ecartees).toBe(0);
    expect(a!.syntheses.length).toBeGreaterThan(0);
  });
  const avis = velo.avis[0];
  const base: Analyse = { id: avis.id, themes: ["polyvalence"], profil: "debutant", usages: ["chemin"], points_forts: [], points_faibles: [], taille: "", utilite: 2 };
  it("refuse un extrait inventé", () => expect(verifierAnalyse({ ...base, points_forts: ["très léger"] }, avis, THEMES).ok).toBe(false));
  it("refuse un thème hors liste", () => expect(verifierAnalyse({ ...base, themes: ["couleur"] }, avis, THEMES).ok).toBe(false));
  it("refuse une utilité hors échelle", () => expect(verifierAnalyse({ ...base, utilite: 7 }, avis, THEMES).ok).toBe(false));
  it("refuse une synthèse qui cite un avis hors thème ou un chiffre inventé", () => {
    const m = new Map<string, Analyse>([[avis.id, base], [velo.avis[1].id, { ...base, id: velo.avis[1].id, themes: ["freinage"] }]]);
    expect(verifierSynthese({ theme: "polyvalence", phrase: "Polyvalent sur chemins.", avis: [avis.id, velo.avis[1].id] }, velo.avis, m).ok).toBe(false);
    m.set(velo.avis[1].id, { ...base, id: velo.avis[1].id });
    expect(verifierSynthese({ theme: "polyvalence", phrase: "Utilisé sur 200 km de chemins.", avis: [avis.id, velo.avis[1].id] }, velo.avis, m).ok).toBe(false);
  });
});

describe("avis : tri", () => {
  const A = (id: string): AvisSource => ({ id, note: 4, texte: id, themes: [], niveau: "neutre" });
  const an = (id: string, x: Partial<Analyse>): [string, Analyse] => [id, { id, themes: [], profil: "inconnu", usages: [], points_forts: [], points_faibles: [], taille: "", utilite: 1, ...x }];
  const avis = [A("a"), A("b"), A("c")];
  const m = new Map([an("a", { utilite: 3 }), an("b", { profil: "debutant" }), an("c", { usages: ["chemin"], profil: "confirme" })]);
  it("débutant : l'avis d'un débutant passe devant", () =>
    expect(trier(avis, m, { niveau: "debutant", usage: null, themes: [] })[0].avis.id).toBe("b"));
  it("expert sur chemins : le confirmé qui parle de chemins passe devant, avec ses raisons", () => {
    const t = trier(avis, m, { niveau: "expert", usage: "chemin", themes: [] });
    expect(t[0].avis.id).toBe("c");
    expect(t[0].raisons.join(" ")).toMatch(/confirmé.*chemins/);
  });
  it("sans analyse : ordre d'origine conservé", () =>
    expect(trier(avis, null, { niveau: "neutre", usage: null, themes: [] }).map((x) => x.avis.id)).toEqual(["a", "b", "c"]));
});

describe("résumé du produit à la demande", () => {
  for (const p of PRODUITS) for (const n of ["debutant", "neutre", "expert"] as const) {
    it(`${p.id} ${n} : à jour et vérifié`, () =>
      expect(resumeVerifie(ficheTexte(p.raw), (resumeCache as Record<string, EntreeResume>)[cleResume(p.id, n)], n), "npm run ia:contenu resume").not.toBeNull());
  }
  const f = ficheTexte(velo.raw);
  const base = { points: ["Freins à disque hydrauliques de 160 mm.", "Cadre en aluminium.", "Poids du vélo complet à 10,88 kg en taille M."], citations: ["Poids du vélo complet à 10,88 kg en taille M"] };
  it("accepte un résumé fidèle", () => expect(verifierResume(base, f).ok).toBe(true));
  it("refuse un chiffre inventé", () => expect(verifierResume({ ...base, points: [...base.points, "Pèse 9 kg."] }, f).ok).toBe(false));
  it("refuse une promesse", () => expect(verifierResume({ ...base, points: [...base.points, "Idéal sur tous les terrains."] }, f).ok).toBe(false));
  it("refuse une citation inventée", () => expect(verifierResume({ ...base, citations: ["Le vélo le plus léger du marché"] }, f).ok).toBe(false));
  it("refuse un prix", () => expect(verifierResume({ ...base, points: [...base.points, "Vendu 3 €."] }, f).ok).toBe(false));
  it("débutant : refuse le jargon non expliqué", () => expect(verifierResume({ ...base, points: [...base.points, "Cassette 11/44."] }, f, "debutant").ok).toBe(false));
});

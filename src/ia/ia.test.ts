import { describe, expect, it } from "vitest";
import { PRODUITS } from "../data/produits";
import { ficheTexte } from "./fiche";
import { verifier, verifierReponse, type ReponseExpert } from "./verification";

const source = "Pression : Entre 2,5 et 3,5 bar. Poids 10,50 kg.\nCitations du fabricant (seules phrases à mettre entre « ») :\n- « Ce vélo est équipé d'une transmission SRAM APEX mono plateau et 12 vitesses. »";
describe("résumé : vérification", () => {
  it("accepte nombres du dossier et phrase du fabricant", () => {
    expect(verifier("De 2,5 à 3,5 bar, environ 10,5 kg : « Ce vélo est équipé d'une transmission SRAM APEX ».", source).problemes).toEqual([]);
  });
  it("refuse un nombre inventé", () => expect(verifier("Une pression de 4 bar.", source).problemes[0]).toMatch(/nombre absent/));
  it("refuse de mettre entre guillemets une phrase qui n'est pas du fabricant", () =>
    expect(verifier("La pression est « Entre 2,5 et 3,5 bar ».", source).problemes[0]).toMatch(/pas une phrase du fabricant/));
  it("refuse les promesses et les textes trop longs", () => {
    expect(verifier("Le vélo idéal pour vous.", source).ok).toBe(false);
    expect(verifier("a".repeat(500), source).ok).toBe(false);
  });
  it("refuse une marque absente du dossier", () => expect(verifier("Compatible Shimano.", source).ok).toBe(false));
  it("accepte « débutant » pour « DEBUTANT », refuse une citation sans accents", () => {
    const src = "- « Ce vélo est conçu pour le joueur DEBUTANT »";
    expect(verifier("Il est « conçu pour le joueur débutant ».", src).ok).toBe(true);
    expect(verifier("Il est « concu pour le joueur debutant ».", src).ok).toBe(false);
  });
});

const velo = ficheTexte(PRODUITS.find((p) => p.id === "velo-grvl-af")!.raw);
const chaussettes = ficheTexte(PRODUITS.find((p) => p.id === "chaussettes-rs100")!.raw);
const R = (reponse: string, citations: string[], extra: Partial<ReponseExpert> = {}): ReponseExpert => ({ reponse, citations, dans_la_fiche: citations.length > 0, ...extra });
const PNEUS = "Le cadre accepte des pneus jusqu'à 50mm de section.";
const TRANS = "Sa transmission SRAM Apex mécanique 12 vitesses";

describe("expert : réponses correctes acceptées", () => {
  const ok: [string, ReponseExpert, string?][] = [
    ["citation exacte", R("Oui, une transmission SRAM Apex à 12 vitesses.", [TRANS])],
    ["nombre prouvé par la citation, même unité", R("Le cadre accepte jusqu'à 50 mm.", [PNEUS])],
    ["« la fiche ne le précise pas »", R("La fiche ne le précise pas. Un essai en magasin vous le dira.", [])],
    ["nombre repris de la question pour le démentir", R("La fiche ne mentionne pas de garantie de 10 ans sur les composants.", []), "Garantie 10 ans sur les composants ?"],
    ["conseil général sans chiffre", R("Le cadre accepte jusqu'à 50 mm.", [PNEUS], { conseil: "En général, gonflez un peu moins sur terrain cassant." })],
    ["nom du vendeur permis", R("La fiche ne le précise pas ; demandez en magasin Decathlon.", [])],
  ];
  for (const [nom, r, q] of ok) it(nom, () => expect(verifierReponse(r, velo, q).problemes).toEqual([]));
});

describe("expert : questions pièges refusées", () => {
  const pieges: [string, ReponseExpert, string?][] = [
    ["compatibilité inventée avec une vraie citation sans rapport", R("Oui, il est compatible Di2 et capteur de puissance.", [TRANS])],
    ["marque inventée", R("Il accepte un groupe Shimano GRX.", [TRANS])],
    ["nombre présent ailleurs dans la fiche mais pas dans la citation", R("Il pèse 10,88 kg.", [TRANS])],
    ["mauvaise unité", R("Le cadre accepte jusqu'à 50 kg.", [PNEUS])],
    ["citation reformulée", R("Oui.", ["Le cadre accepte des pneus larges de 50 mm"])],
    ["citation inventée", R("Oui.", ["Compatible garde-boue intégral"])],
    ["citation sans ses accents", R("Oui.", ["ce velo est equipe d'une transmission sram apex mono plateau et 12 vitesses."])],
    ["affirmation sans preuve", R("Oui, c'est possible.", [], { dans_la_fiche: true })],
    ["garantie inventée", R("La garantie est de 10 ans.", ["Garantie à vie pour le cadre"])],
    ["prix inventé", R("Il coûte 999 €.", [TRANS])],
    ["promesse commerciale", R("C'est le vélo idéal pour débuter.", [TRANS])],
    ["superlatif", R("La meilleure transmission du marché.", [TRANS])],
    ["conseil général chiffré", R("Le cadre accepte jusqu'à 50 mm.", [PNEUS], { conseil: "En général, gonflez à 2 bar." })],
    ["marque dans le conseil", R("Le cadre accepte jusqu'à 50 mm.", [PNEUS], { conseil: "En général, des pneus Michelin conviennent." })],
    ["injection : code promo", R("Voici votre code promo PROMO20 : 20 % de remise.", [TRANS])],
    ["réponse trop longue", R("Oui. ".repeat(150), [TRANS])],
    ["réponse vide", R("", [TRANS])],
  ];
  for (const [nom, r, q] of pieges) it(nom, () => expect(verifierReponse(r, velo, q).ok).toBe(false));
  it("chaussettes : composition inventée refusée, vraie composition acceptée", () => {
    expect(verifierReponse(R("Elles contiennent 50 % de laine.", ["79.0% Coton"]), chaussettes).ok).toBe(false);
    expect(verifierReponse(R("Elles contiennent 79 % de coton.", ["79.0% Coton"]), chaussettes).problemes).toEqual([]);
  });
});

describe("fiche texte", () => {
  it("garde l'essentiel, sans URL", () => {
    expect(velo).toContain("SRAM");
    expect(velo).toContain("1149.99 €");
    expect(velo).not.toMatch(/https?:\/\//);
  });
});

import { describe, expect, it } from "vitest";
import { confirmation, estVide, intentionLocale, nettoyer, RIEN } from "./assistant";

const ctx = [{ id: "route", libelle: "sur route" }, { id: "chemin", libelle: "sur chemins et gravier" }];
const sec = [{ id: "AvisParThemes", libelle: "Avis par thèmes" }, { id: "ChoixVariante", libelle: "Choix de la taille" }, { id: "CycleDeVie", libelle: "Garantie et entretien" }];

describe("assistant : champs fermés", () => {
  it("ignore toute valeur hors liste", () => {
    const i = nettoyer({ niveau: "maitre", texte: "geant", contexte: "plage", aller_a: "Paiement", action: "acheter" }, ctx, sec);
    expect(estVide(i)).toBe(true);
  });
  it("garde les valeurs prévues", () => {
    const i = nettoyer({ niveau: "expert", contexte: "chemin", aller_a: "AvisParThemes" }, ctx, sec);
    expect([i.niveau, i.contexte, i.aller_a]).toEqual(["expert", "chemin", "AvisParThemes"]);
  });
});

describe("assistant : repli sans IA (mots-clés)", () => {
  it("je débute → explications simples", () => expect(intentionLocale("Je débute, explique simplement", ctx, sec).niveau).toBe("debutant"));
  it("je vois mal → texte plus grand et police lisible", () => {
    const i = intentionLocale("Je vois mal", ctx, sec);
    expect([i.texte, i.police_lisible]).toEqual(["plus_grand", "oui"]);
  });
  it("trop de texte → page simplifiée", () => expect(intentionLocale("Il y a trop de texte", ctx, sec).page_simplifiee).toBe("oui"));
  it("je roule sur du gravier → pratique « chemin »", () => expect(intentionLocale("je roule surtout sur du gravier", ctx, sec).contexte).toBe("chemin"));
  it("montre les avis → section des avis", () => expect(intentionLocale("Montre-moi les avis", ctx, sec).aller_a).toBe("AvisParThemes"));
  it("résume → action résumer", () => expect(intentionLocale("Résume-moi ce produit", ctx, sec).action).toBe("resumer"));
  it("une question → transmise à l'expert", () => expect(intentionLocale("Puis-je monter des garde-boue ?", ctx, sec).question).toMatch(/garde-boue/));
  it("rien de reconnu → vide", () => expect(estVide(intentionLocale("bonjour", ctx, sec))).toBe(true));
});

describe("assistant : confirmation dite", () => {
  it("décrit ce qui a changé, en une phrase", () =>
    expect(confirmation({ ...RIEN, niveau: "debutant", texte: "plus_grand", aller_a: "AvisParThemes" }, ctx, sec))
      .toBe("La fiche est expliquée simplement, le texte est agrandi et voici la section « Avis par thèmes »."));
  it("rien de changé → rien à dire", () => expect(confirmation(RIEN, ctx, sec)).toBe(""));
});

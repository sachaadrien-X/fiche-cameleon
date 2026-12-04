/** Libellés lus dans le JSON : noms d'accessoires, cotes, titres, terrains. */
import { describe, expect, it } from "vitest";
import velo from "../../data/source/velo.json";
import { GROUPES_TERRAIN, libelleProduit, nomAccessoire, phrase, specsParTaille } from "./savoir";
import { PRODUITS } from "../data/produits";

const raw = velo as unknown as Record<string, unknown>;

describe("libellés lisibles", () => {
  it("noms d'accessoires lus dans la phrase du fabricant", () => {
    const refs = PRODUITS.find((p) => p.id === "velo-grvl-af")!.faits.refs_citees.valeur;
    expect(refs.map(([r, c]) => nomAccessoire(c, r))).toEqual(["Valves", "Liquide préventif", "Stickers de protection transparents"]);
    expect(nomAccessoire("Voir 1234567.", "1234567")).toBe("Accessoire réf. 1234567");
  });
  it("cotes par taille sans ambiguïté ni ligne du guide", () => {
    expect(specsParTaille(raw).map((r) => r.attribut)).toEqual(["Largeur du cintre", "Longueur de potence", "Longueur de manivelle", "Hauteur · tige de selle", "Poids (approx.)"]);
  });
  it("titres : accents rétablis, noms propres conservés", () => {
    expect(phrase("ROUES ALUMINIUM ADAPTEES A LA PRATIQUE OFFROAD", raw)).toBe("Roues aluminium adaptées à la pratique offroad");
    expect(phrase("TRANSMISSION SRAM APEX 1x12 VITESSES", raw)).toBe("Transmission SRAM Apex 1x12 vitesses");
    expect(libelleProduit("Chaussettes de sport hautes rs 100 blanche lot de 3")).toBe("Chaussettes de sport hautes RS 100 blanche lot de 3");
    expect(libelleProduit("Porte-bidon vélo 500 Noir")).toBe("Porte-bidon vélo 500 Noir");
  });
  it("terrains : 4 groupes, chacun couvert par un contexte du vélo", () => {
    const ctx = PRODUITS.find((p) => p.id === "velo-grvl-af")!.faits.contextes.valeur;
    expect(GROUPES_TERRAIN.filter((g) => g.membres.some((m) => ctx.includes(m))).map((g) => g.id)).toEqual(["route", "chemin", "technique", "cyclotourisme"]);
  });
});

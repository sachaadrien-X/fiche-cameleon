/** Piste 4 : les réponses aux questions suggérées sont lues dans la fiche, jamais inventées. */
import { describe, expect, it } from "vitest";
import { PRODUITS } from "../data/produits";
import { NIVEAUX, type Niveau } from "../engine/config";
import { composer } from "../engine/engine";
import { questions } from "./suggestions";

const niveaux = Object.keys(NIVEAUX) as Niveau[];

describe("questions suggérées", () => {
  for (const p of PRODUITS) {
    const src = JSON.stringify(p.raw);
    const page = composer(p.faits).page;
    const ctxs = [null, ...p.faits.contextes.valeur];
    it(`${p.id} : citations et lignes présentes mot pour mot dans le JSON`, () => {
      for (const n of niveaux) for (const c of ctxs) for (const t of [null, "M"]) {
        for (const q of questions(p, page, c, n, t)) {
          if (q.citation) expect(src.includes(JSON.stringify(q.citation).slice(1, -1)), q.citation).toBe(true);
          for (const l of q.liste ?? []) expect(src.includes(JSON.stringify(l).slice(1, -1)), l).toBe(true);
          for (const [, val] of q.tableau ?? []) expect(src.includes(val), val).toBe(true);
        }
      }
    });
    it(`${p.id} : au plus 6 questions, identifiants uniques, déterministe`, () => {
      for (const n of niveaux) {
        const a = questions(p, page, null, n, null);
        expect(a.length).toBeLessThanOrEqual(6);
        expect(new Set(a.map((q) => q.id)).size).toBe(a.length);
        expect(questions(p, page, null, n, null)).toEqual(a);
      }
    });
  }
  it("vélo : la lecture technique fait remonter les questions techniques", () => {
    const p = PRODUITS.find((x) => x.id === "velo-grvl-af")!;
    const page = composer(p.faits).page;
    const exp = questions(p, page, null, "expert", null).map((q) => q.signal);
    const deb = questions(p, page, null, "debutant", null).map((q) => q.signal);
    expect(exp[3]).toBe("technique");
    expect(deb[3]).toBe("pedagogie");
  });
  it("vélo : la pression suit le terrain choisi, avec la plage du fabricant", () => {
    const p = PRODUITS.find((x) => x.id === "velo-grvl-af")!;
    const q = questions(p, composer(p.faits).page, "route", "neutre", null).find((x) => x.id === "pression")!;
    expect(q.question).toBe("Quelle pression pour rouler sur route ?");
    expect(q.reponse).toContain("2,5 et 3,5 bar");
    expect(q.conseil).toBeTruthy();
  });
  it("chaussettes : prix à la paire calculé depuis le lot", () => {
    const p = PRODUITS.find((x) => x.id === "chaussettes-rs100")!;
    const q = questions(p, composer(p.faits).page, null, "neutre", null).find((x) => x.id === "lot")!;
    expect(q.reponse).toMatch(/^3 paires, soit 1,26/); // sans choix : 1er coloris achetable (blanc, 3,79 €), pas le noir épuisé
    const q2 = questions(p, composer(p.faits).page, null, "neutre", null, "962376").find((x) => x.id === "lot")!;
    expect(q2.reponse).toMatch(/^3 paires, soit 1,00/); // coloris noir choisi : 3 € le lot
  });
});

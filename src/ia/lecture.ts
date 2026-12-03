/**
 * Lecture adaptée : l'IA RÉÉCRIT le contenu de la fiche selon le niveau, section par section.
 * - débutant : « expliqué simplement » (ce que ça change à l'usage, jargon expliqué) ;
 * - expert : « fiche technique condensée » (matériaux, cotes, standards, chiffres exacts).
 *
 * Garde-fous, comme pour le résumé : chaque section réécrite est vérifiée contre SA section d'origine
 * (nombres, noms, citations, promesses, longueur). Une section refusée n'est pas affichée :
 * c'est le texte du fabricant qui reste. Le niveau est choisi par le moteur ou par l'internaute, jamais par l'IA.
 * Fonctions pures, sans import de données (partagées par la page, les tests et les scripts Node).
 */
import { empreinte, francaisDegrade, verifier, type Verdict } from "./verification.ts";

export type Section = { id: string; titre: string; texte: string };
export type NiveauLecture = "debutant" | "expert";
export type SectionReecrite = { id: string; titre: string; texte: string };
export type EntreeLecture = { modele: string; empreinte: string; sections: SectionReecrite[] };

type Raw = Record<string, unknown>;
const propre = (s: unknown) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

/** Sections de la fiche, dans l'ordre du fabricant : bénéfices puis caractéristiques (le guide des tailles a son propre bloc). */
export function sections(raw: Raw): Section[] {
  const b = ((raw.productBenefits ?? []) as Raw[]).map((x, i) => ({ id: `b${i}`, titre: propre(x.productBenefitLabel), texte: propre(x.productBenefitValue) }));
  const f = ((raw.functionalities ?? []) as Raw[])
    .map((x, i) => ({ id: `f${i}`, titre: propre(x.functionalityTitle), texte: propre(x.functionalityValue) }))
    .filter((x) => !/choisir la taille/i.test(x.titre));
  return [...b, ...f].filter((x) => x.texte);
}

export const texteSections = (s: Section[]) => s.map((x) => `[${x.id}] ${x.titre}\n${x.texte}`).join("\n\n");
export const cleLecture = (produit: string, niveau: NiveauLecture) => `${produit}|${niveau}`;

export const LONGUEUR_SECTION = 260;

/** Jargon et codes techniques : pour un débutant, chacun doit être expliqué entre parenthèses juste après. */
const JARGON = /(?<![\p{L}])(tubeless(?: ready)?|center ?lock|flat ?mount|flare|cassette|axe traversant|drop|reach|manivelles?|potence|d[ée]railleur|mono ?plateau|BSA|DUB|\d+T|\d+\/\d+T?|\d+x\d+C?)(?![\p{L}\d])/giu;
export function jargonNonExplique(t: string): string[] {
  const out: string[] = [];
  for (const m of t.matchAll(JARGON)) {
    const suite = t.slice(m.index! + m[0].length, m.index! + m[0].length + 25);
    if (!/^\s*(?:\S+\s*){0,2}\(/u.test(suite)) out.push(m[0]);
  }
  return out;
}

/** Une section réécrite ne peut s'appuyer que sur sa section d'origine. */
export function verifierSection(r: SectionReecrite, src: Section, niveau?: NiveauLecture): Verdict {
  const source = `${src.titre}\n${src.texte}`;
  const v = verifier(`${r.titre}. ${r.texte}`, source);
  const problemes = [...v.problemes];
  if (r.texte.length > LONGUEUR_SECTION) problemes.push(`section trop longue : ${r.texte.length} caractères`);
  if (!r.titre.trim()) problemes.push("titre vide");
  if (francaisDegrade(`${r.titre}. ${r.texte}`)) problemes.push("français sans accents ni apostrophes");
  if (niveau === "debutant") for (const j of jargonNonExplique(`${r.titre}. ${r.texte}`)) problemes.push(`jargon non expliqué pour un débutant : ${j}`);
  return { ok: problemes.length === 0, problemes };
}

export type Lecture = { modele: string; sections: (SectionReecrite & { origine: Section })[]; ecartees: number };

/** Ce qui s'affiche : seulement les sections vérifiées, pour une fiche inchangée depuis la génération. */
export function lectureVerifiee(src: Section[], e: EntreeLecture | undefined, niveau?: NiveauLecture): Lecture | null {
  if (!e || e.empreinte !== empreinte(texteSections(src))) return null;
  const ok: Lecture["sections"] = [];
  let ecartees = 0;
  for (const s of src) {
    const r = e.sections.find((x) => x.id === s.id);
    if (r && verifierSection(r, s, niveau).ok) ok.push({ ...r, origine: s });
    else ecartees++;
  }
  return ok.length ? { modele: e.modele, sections: ok, ecartees } : null;
}

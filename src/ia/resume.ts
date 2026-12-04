/**
 * Résumé du produit, à la demande : 3 à 5 points écrits par l'IA d'après la seule fiche, pour le niveau du lecteur,
 * avec 1 à 3 phrases du fabricant recopiées mot pour mot.
 * Garde-fous (comme le reste de l'IA) : chaque nombre, nom de marque ou de référence d'un point figure dans la fiche ;
 * aucune promesse commerciale ; chaque citation est retrouvée dans la fiche ; français correct exigé.
 * Un résumé refusé n'est pas affiché : la page dit que l'IA ne peut pas résumer ce produit pour le moment.
 * Fonctions pures, sans import de données (partagées par la page, les tests et les scripts Node).
 */
import { citationDans, empreinte, francaisDegrade, verifier, type Verdict } from "./verification.ts";
import { jargonNonExplique } from "./lecture.ts";

export type NiveauResume = "debutant" | "neutre" | "expert";
export type Resume = { points: string[]; citations: string[] };
export type EntreeResume = Resume & { modele: string; empreinte: string };

export const cleResume = (produit: string, niveau: NiveauResume) => `${produit}|${niveau}`;
export const LONGUEUR_POINT = 200;

export function verifierResume(r: Resume, fiche: string, niveau?: NiveauResume): Verdict {
  const p: string[] = [];
  if (r.points.length < 3 || r.points.length > 5) p.push(`${r.points.length} points (3 à 5 attendus)`);
  for (const x of r.points) {
    p.push(...verifier(x, fiche).problemes);
    if (x.length > LONGUEUR_POINT) p.push(`point trop long : ${x.length} caractères`);
    if (francaisDegrade(x)) p.push(`français sans accents ni apostrophes : « ${x.slice(0, 40)}… »`);
    if (/[«»"]/.test(x)) p.push("pas de guillemets dans un point (les citations ont leur champ)");
    const cap = x.match(/(?<![\p{L}])\p{Lu}{4,}(?![\p{L}])/u);
    if (cap && !/^(SRAM|APEX|GRVL|DUB|BSA|UV)$/.test(cap[0])) p.push(`mot entier en capitales : ${cap[0]}`);
    if (/€|\bprix\b/i.test(x)) p.push("pas de prix dans le résumé (il est dans le panneau d'achat)");
    if (niveau === "debutant") for (const j of jargonNonExplique(x)) p.push(`jargon non expliqué pour un débutant : ${j}`);
  }
  if (!r.citations.length) p.push("aucune phrase du fabricant à l'appui");
  for (const c of r.citations) if (!citationDans(c, fiche)) p.push(`citation absente de la fiche : « ${c} »`);
  return { ok: p.length === 0, problemes: p };
}

/** Ce qui s'affiche : un résumé vérifié, pour une fiche inchangée depuis la génération. */
export function resumeVerifie(fiche: string, e: EntreeResume | undefined, niveau?: NiveauResume): (Resume & { modele: string }) | null {
  if (!e || e.empreinte !== empreinte(fiche)) return null;
  return verifierResume(e, fiche, niveau).ok ? { points: e.points, citations: e.citations, modele: e.modele } : null;
}

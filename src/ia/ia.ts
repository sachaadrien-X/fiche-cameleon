/**
 * IA encadrée : elle ne choisit rien, elle REFORMULE un dossier de faits en 2 phrases.
 *
 * 1. `dossier()` rassemble, de façon déterministe, ce que la fiche dit sur ce qui intéresse l'internaute
 *    (réponses lues dans le JSON, mot pour mot) et d'où vient cet intérêt (historique de démo).
 * 2. Le modèle reçoit ce dossier et rien d'autre (scripts/ia-generer.mjs) ; sa sortie est mise en cache (cache.json).
 * 3. `verifier()` contrôle le texte avant affichage : chaque nombre et chaque citation doit figurer dans le dossier,
 *    pas de superlatif commercial, longueur bornée, dossier inchangé depuis la génération (empreinte).
 * 4. Si un contrôle échoue ou qu'aucun texte n'existe, on affiche le texte de l'équipe (`texteEquipe`). Jamais d'IA non vérifiée.
 */
import type { Produit } from "../data/produits";
import type { Detection } from "../profil/profil";
import type { Question } from "../ui/suggestions";
import cache from "./cache.json";
import { empreinte, verifier, type Verdict } from "./verification";

export { empreinte, verifier, LONGUEUR_MAX, type Verdict } from "./verification";

export type Dossier = { cle: string; produit: string; historique: string; faits: string[]; citations: string[] };

/** Ligne de fait : la question, la réponse de la fiche, la citation éventuelle, l'origine de l'intérêt. */
function ligne(q: Question, origine: string): string {
  const morceaux = [`${q.question} → ${q.reponse}`];
  if (q.citation) morceaux.push(`(phrase du fabricant : ${q.citation})`);
  if (q.liste?.length) morceaux.push(q.liste.join(" ; "));
  if (q.tableau?.length) morceaux.push(q.tableau.map(([a, b]) => `${a} : ${b}`).join(" ; "));
  return `${morceaux.join(" ")} (intérêt : ${origine.replace(/«\s?|\s?»/g, '"')})`;
}

export function dossier(p: Produit, d: Detection, reponses: Question[]): Dossier {
  const faits = d.interets
    .map((i) => { const q = reponses.find((x) => x.id === i.question); return q ? ligne(q, i.origine) : null; })
    .filter((x): x is string => !!x);
  // Seules les phrases du fabricant (mot pour mot) peuvent être mises entre guillemets ; les réponses de l'équipe non.
  const citations = d.interets.map((i) => reponses.find((x) => x.id === i.question)?.citation).filter((x): x is string => !!x);
  return { cle: `${d.profil.id}|${p.id}`, produit: String(p.raw.webLabel ?? p.libelle), historique: d.profil.resume, faits, citations };
}

export const texteDossier = (x: Dossier) =>
  [`Produit : ${x.produit}`, `Historique (démo) : ${x.historique}`, "Faits de la fiche :", ...x.faits.map((f) => `- ${f}`),
    "Citations du fabricant (seules phrases à mettre entre « ») :", ...x.citations.map((c) => `- « ${c} »`)].join("\n");

/** Texte de l'équipe, sans IA : toujours disponible. */
export function texteEquipe(d: Detection, reponses: Question[]): string {
  const vus = d.profil.vus.map((v) => v.nom);
  const sujets = d.interets.map((i) => reponses.find((q) => q.id === i.question)?.question.replace(/\s*\?$/, "").toLowerCase()).filter(Boolean);
  if (!sujets.length) return "";
  const debut = vus.length ? `Vous avez regardé « ${vus[0]} »` : "D'après vos recherches";
  return `${debut} : voici, pour ce produit, les réponses qui vous intéressaient (${sujets.join(", ")}).`;
}

export type Entree = { texte: string; modele: string; empreinte: string };
export type Resume = { texte: string; origine: "ia" | "equipe"; modele?: string; verdict?: Verdict };

export function resume(x: Dossier, d: Detection, reponses: Question[]): Resume | null {
  const equipe = texteEquipe(d, reponses);
  const e = (cache as Record<string, Entree>)[x.cle];
  const source = texteDossier(x);
  if (e && e.empreinte === empreinte(source)) {
    const verdict = verifier(e.texte, source);
    if (verdict.ok) return { texte: e.texte, origine: "ia", modele: e.modele, verdict };
  }
  return equipe ? { texte: equipe, origine: "equipe" } : null;
}

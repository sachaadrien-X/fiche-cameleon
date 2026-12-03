/**
 * Tri intelligent des avis, en deux temps :
 * 1. L'IA LIT chaque avis et en extrait des étiquettes fermées (thèmes, profil de l'auteur, usage, taille)
 *    et des extraits recopiés mot pour mot (points forts, points faibles), plus une note d'utilité de 0 à 3.
 *    Elle rédige aussi une synthèse par thème, appuyée sur au moins 2 avis.
 * 2. Le TRI est déterministe (`trier`) : il croise ces étiquettes avec ce que la page sait de l'internaute
 *    (niveau, terrain ou sport choisi, intérêts de l'historique de démo). Chaque avis dit pourquoi il est là.
 * Garde-fous : un extrait doit figurer dans l'avis ; une étiquette hors liste est refusée ; une synthèse ne peut
 * citer que des avis du thème et ne contient aucun nombre ni nom absent de ces avis. Un avis dont l'analyse
 * est refusée garde seulement les étiquettes de l'équipe.
 */
import { citationDans, empreinte, francaisDegrade, verifier, type Verdict } from "./verification.ts";

export type AvisSource = { id: string; note: number; texte: string; themes: string[]; niveau: string };
export type Profil = "debutant" | "confirme" | "inconnu";
export const PROFILS_AUTEUR: Profil[] = ["debutant", "confirme", "inconnu"];
export const USAGES = ["route", "chemin", "technique", "cyclotourisme", "trajets", "tennis", "padel", "badminton", "squash", "autre"] as const;
export type Analyse = {
  id: string; themes: string[]; profil: Profil; usages: string[];
  points_forts: string[]; points_faibles: string[]; taille: string; utilite: number;
};
export type Synthese = { theme: string; phrase: string; avis: string[] };
export type EntreeAvis = { modele: string; empreinte: string; analyses: Analyse[]; syntheses: Synthese[] };

export const texteAvis = (a: AvisSource[]) => a.map((x) => `[${x.id}] (note ${x.note}/5) ${x.texte}`).join("\n");
export const empreinteAvis = (a: AvisSource[]) => empreinte(texteAvis(a));

export function verifierAnalyse(x: Analyse, a: AvisSource | undefined, themes: string[]): Verdict {
  const p: string[] = [];
  if (!a) return { ok: false, problemes: [`avis inconnu : ${x.id}`] };
  for (const t of x.themes) if (!themes.includes(t)) p.push(`thème hors liste : ${t}`);
  if (!PROFILS_AUTEUR.includes(x.profil)) p.push(`profil hors liste : ${x.profil}`);
  for (const u of x.usages) if (!(USAGES as readonly string[]).includes(u)) p.push(`usage hors liste : ${u}`);
  for (const e of [...x.points_forts, ...x.points_faibles, ...(x.taille ? [x.taille] : [])])
    if (!citationDans(e, a.texte)) p.push(`extrait absent de l'avis : « ${e} »`);
  if (!Number.isInteger(x.utilite) || x.utilite < 0 || x.utilite > 3) p.push(`utilité hors échelle : ${x.utilite}`);
  return { ok: p.length === 0, problemes: p };
}

export function verifierSynthese(s: Synthese, avis: AvisSource[], analyses: Map<string, Analyse>): Verdict {
  const p: string[] = [];
  const cites = s.avis.map((id) => avis.find((a) => a.id === id));
  if (s.avis.length < 2) p.push("moins de 2 avis à l'appui");
  for (const [i, a] of cites.entries()) {
    if (!a) p.push(`avis inconnu : ${s.avis[i]}`);
    else if (!analyses.get(a.id)?.themes.includes(s.theme)) p.push(`l'avis ${a.id} ne parle pas de ${s.theme}`);
  }
  const source = cites.filter(Boolean).map((a) => a!.texte).join("\n");
  const v = verifier(s.phrase, source);
  p.push(...v.problemes);
  if (/[«»"]/.test(s.phrase)) p.push("pas de guillemets dans une synthèse");
  if (s.phrase.length > 180) p.push("synthèse trop longue");
  if (francaisDegrade(s.phrase)) p.push("français sans accents ni apostrophes");
  return { ok: p.length === 0, problemes: p };
}

export type AnalyseVerifiee = { modele: string; analyses: Map<string, Analyse>; syntheses: Synthese[]; ecartees: number };

export function analyseVerifiee(avis: AvisSource[], e: EntreeAvis | undefined, themes: string[]): AnalyseVerifiee | null {
  if (!e || e.empreinte !== empreinteAvis(avis)) return null;
  const analyses = new Map<string, Analyse>();
  let ecartees = 0;
  for (const x of e.analyses) {
    if (verifierAnalyse(x, avis.find((a) => a.id === x.id), themes).ok) analyses.set(x.id, x);
    else ecartees++;
  }
  const syntheses = e.syntheses.filter((s) => verifierSynthese(s, avis, analyses).ok);
  return { modele: e.modele, analyses, syntheses, ecartees };
}

/* ---------- Tri ---------- */
export type ContexteTri = { niveau: "debutant" | "neutre" | "expert"; usage: string | null; themes: string[] };
export type AvisTrie = { avis: AvisSource; analyse?: Analyse; score: number; raisons: string[] };

const PROFIL_DU_NIVEAU = { debutant: "debutant", expert: "confirme", neutre: null } as const;
/** « parle des chemins », « parle de tennis » : tournure complète, pour éviter « de les ». */
export const PARLE_DE: Record<string, string> = {
  route: "parle de la route", chemin: "parle des chemins", technique: "parle du terrain technique", cyclotourisme: "parle du voyage chargé",
  trajets: "parle des trajets", tennis: "parle de tennis", padel: "parle de padel", badminton: "parle de badminton", squash: "parle de squash",
};
export const LIBELLE_USAGE: Record<string, string> = {
  route: "route", chemin: "chemins", technique: "terrain technique", cyclotourisme: "voyage chargé", trajets: "trajets",
  tennis: "tennis", padel: "padel", badminton: "badminton", squash: "squash",
};

/** Usage de l'avis correspondant au terrain ou au sport choisi sur la page (identifiant de groupe ou nom de sport). */
export function usageDe(contexte: string | null): string | null {
  if (!contexte) return null;
  const c = contexte.toLowerCase();
  return (USAGES as readonly string[]).includes(c) ? c : null;
}

/**
 * Score = utilité (0 à 3, lue par l'IA) + 3 si l'auteur a le profil du lecteur + 2 si l'avis parle de son usage
 * + 1 par thème qui l'intéresse. À score égal, l'ordre d'origine. Sans analyse vérifiée : étiquettes de l'équipe.
 */
export function trier(avis: AvisSource[], analyses: Map<string, Analyse> | null, ctx: ContexteTri): AvisTrie[] {
  const profilVoulu = PROFIL_DU_NIVEAU[ctx.niveau];
  return avis.map((a, rang) => {
    const x = analyses?.get(a.id);
    const raisons: string[] = [];
    let score = 0;
    if (x) {
      score += x.utilite;
      if (x.utilite >= 2) raisons.push("avis détaillé");
      if (profilVoulu && x.profil === profilVoulu) { score += 3; raisons.push(profilVoulu === "debutant" ? "écrit par un débutant" : "écrit par un pratiquant confirmé"); }
      if (ctx.usage && x.usages.includes(ctx.usage)) { score += 2; raisons.push(PARLE_DE[ctx.usage] ?? `parle de ${ctx.usage}`); }
      const communs = x.themes.filter((t) => ctx.themes.includes(t));
      if (communs.length) { score += communs.length; raisons.push("sujet qui vous intéresse"); }
    } else if (profilVoulu && (a.niveau === ctx.niveau)) {
      score += 1;
    }
    return { avis: a, analyse: x, score, raisons, rang };
  }).sort((p, q) => q.score - p.score || p.rang - q.rang).map(({ rang: _r, ...r }) => r);
}

/** Intérêts de l'historique (identifiants de questions) traduits en thèmes d'avis. */
export const THEME_DE_QUESTION: Record<string, string> = {
  poids: "poids", transmission: "transmission", freinage: "freinage", pneus: "pneus", pression: "pneus",
  taille: "taille", entretien: "lavage", lot: "prix", prix: "prix",
};

/**
 * Historique de l'internaute (démo) et détection déterministe de ce qui l'intéresse.
 *
 * Règles :
 * - aucune vraie donnée n'est lue : les historiques sont simulés, étiquetés « démo », et désactivés par défaut ;
 * - pas de recommandation d'autres articles : l'historique sert seulement à remonter des informations de CETTE fiche ;
 * - chaque élément détecté garde son origine (« votre recherche « … » »), affichée à côté de l'adaptation ;
 * - même historique et même produit → même détection (pas d'IA ici : l'IA ne fait que reformuler, voir src/ia).
 */
import { v } from "../engine/adapter";
import type { Niveau } from "../engine/config";
import type { Produit } from "../data/produits";
import { GROUPES_TERRAIN } from "../blocks/savoir";

export type Categorie = "velo" | "chaussettes";
/** Une fiche déjà consultée, avec les réponses que l'internaute y a ouvertes (identifiants de questions suggérées). */
export type Vu = { nom: string; categorie: Categorie; questions: string[] };
export type Commande = { nom: string; categorie: Categorie; taille: string; date: string; stature?: number };
export type Profil = {
  id: string;
  libelle: string;
  resume: string;
  recherches: string[];
  vus: Vu[];
  commandes: Commande[];
};

export const PROFILS: Profil[] = [
  { id: "aucun", libelle: "Aucun historique", resume: "La page ne lit que votre navigation sur cette fiche.", recherches: [], vus: [], commandes: [] },
  {
    id: "route",
    libelle: "Cycliste sur route",
    resume: "A commandé un vélo de route, a regardé un autre vélo de route et y a lu les réponses sur la pression et le poids ; cherche un vélo pour les chemins.",
    recherches: ["vélo gravel pour les chemins"],
    vus: [{ nom: "Vélo de route", categorie: "velo", questions: ["pression", "poids", "transmission"] }],
    commandes: [{ nom: "Vélo de route", categorie: "velo", taille: "M", date: "mars 2025", stature: 178 }],
  },
  {
    id: "tennis",
    libelle: "Joueur de tennis débutant",
    resume: "A commandé des chaussettes de tennis en 39/42, a regardé des chaussettes de running et y a lu les réponses sur le lot et l'entretien.",
    recherches: ["chaussettes tennis débutant confortables"],
    vus: [{ nom: "Chaussettes de running", categorie: "chaussettes", questions: ["lot", "entretien"] }],
    commandes: [{ nom: "Chaussettes de tennis", categorie: "chaussettes", taille: "39/42", date: "septembre 2025" }],
  },
];

export const profilParId = (id: string | null) => PROFILS.find((p) => p.id === id) ?? PROFILS[0];

export function categorieDe(p: Produit): Categorie {
  return v(p.faits, "pression") ? "velo" : "chaussettes";
}

export type Interet = { question: string; origine: string };
export type Detection = {
  profil: Profil;
  /** Réponses de cette fiche à remonter, dans l'ordre (au plus 3). */
  interets: Interet[];
  contexte: { id: string; origine: string } | null;
  niveau: { niveau: Niveau; origine: string } | null;
  taille: { taille: string; stature?: number; origine: string } | null;
};

/** Mots d'une recherche → question de la fiche (liste fermée). */
const MOTS: [RegExp, string][] = [
  [/pression|pneu/i, "pression"],
  [/poids|l[ée]ger/i, "poids"],
  [/transmission|vitesse|d[ée]railleur/i, "transmission"],
  [/frein/i, "freins"],
  [/taille|cadre/i, "taille"],
  [/lot|paires?/i, "lot"],
  [/entretien|lavage|laver/i, "entretien"],
  [/garantie/i, "garantie"],
  [/confort|d[ée]butant/i, "pour-qui"],
];
const TECHNIQUES = new Set(["transmission", "freins", "cotes"]);

/**
 * `disponibles` : identifiants des questions que la fiche sait réellement répondre (voir ui/suggestions).
 * Un intérêt sans réponse dans la fiche n'est jamais remonté.
 */
export function detecter(profil: Profil, produit: Produit, disponibles: string[]): Detection {
  const cat = categorieDe(produit);
  const vus = profil.vus.filter((x) => x.categorie === cat);
  const commandes = profil.commandes.filter((x) => x.categorie === cat);
  const interets: Interet[] = [];
  const ajouter = (question: string, origine: string) => {
    if (disponibles.includes(question) && !interets.some((i) => i.question === question)) interets.push({ question, origine });
  };
  for (const vu of vus) for (const q of vu.questions) ajouter(q, `vous aviez ouvert cette réponse sur « ${vu.nom} »`);
  for (const r of profil.recherches) for (const [re, q] of MOTS) if (re.test(r)) ajouter(q, `votre recherche « ${r} »`);

  // Terrain (vélo) ou sport (autres produits) cité dans une recherche, parmi ceux du fabricant.
  const ctx = v(produit.faits, "contextes");
  let contexte: Detection["contexte"] = null;
  for (const r of profil.recherches) {
    const t = r.toLowerCase();
    const trouve = cat === "velo"
      ? GROUPES_TERRAIN.find((g) => g.membres.some((m) => ctx.includes(m)) && [g.id, ...g.membres].some((m) => new RegExp(`\\b${m}s?\\b`).test(t)))?.id
      : ctx.find((c) => t.includes(c.toLowerCase()));
    if (trouve) { contexte = { id: trouve, origine: `votre recherche « ${r} »` }; break; }
  }

  let niveau: Detection["niveau"] = null;
  const debutant = profil.recherches.find((r) => /d[ée]butant/i.test(r));
  const tech = vus.find((x) => x.questions.some((q) => TECHNIQUES.has(q)));
  if (debutant) niveau = { niveau: "debutant", origine: `votre recherche « ${debutant} »` };
  else if (tech) niveau = { niveau: "expert", origine: `vous aviez ouvert des réponses techniques sur « ${tech.nom} »` };

  let taille: Detection["taille"] = null;
  const c = commandes[0];
  if (c) {
    const tailles = new Set(((produit.raw.models ?? []) as { skus: { size: unknown }[] }[]).flatMap((m) => m.skus.map((s) => String(s.size))));
    if (c.stature) taille = { taille: c.taille, stature: c.stature, origine: `votre commande de ${c.date} (${c.nom}, taille ${c.taille}, ${c.stature} cm)` };
    else if (tailles.has(c.taille)) taille = { taille: c.taille, origine: `votre commande de ${c.date} (${c.nom})` };
  }

  return { profil, interets: interets.slice(0, 3), contexte, niveau, taille };
}

export const aDesDonnees = (d: Detection | null): d is Detection =>
  !!d && (d.interets.length > 0 || !!d.contexte || !!d.niveau || !!d.taille);

/**
 * Assistant « Adapter la page » : l'internaute dit (ou tape) ce qu'il veut, l'IA le TRADUIT en réglages
 * pris dans des listes fermées (niveau, page simplifiée, taille du texte, police, pratique, section à montrer,
 * résumé, question sur le produit). La page vérifie chaque champ, applique les réglages par les mêmes
 * commandes que le menu « Affichage », et le moteur recompose la page comme d'habitude : l'IA ne choisit jamais
 * les blocs. Sans IA (quota, hors ligne), `intentionLocale` reconnaît les demandes courantes par mots-clés.
 * La phrase de confirmation, lue à voix haute, est construite ici à partir de ce qui a été appliqué.
 * Fonctions pures (partagées par la page, les tests et le serveur).
 */
export type Oui = "oui" | "non" | "inchange";
export type Intention = {
  niveau: "debutant" | "neutre" | "expert" | "inchange";
  page_simplifiee: Oui;
  texte: "plus_grand" | "plus_petit" | "normal" | "inchange";
  police_lisible: Oui;
  contexte: string; // identifiant de la liste fournie, ou ""
  aller_a: string; // identifiant de section, ou ""
  action: "aucune" | "resumer" | "lire_page";
  question: string; // question sur le produit à transmettre à l'expert, ou ""
};
export const RIEN: Intention = { niveau: "inchange", page_simplifiee: "inchange", texte: "inchange", police_lisible: "inchange", contexte: "", aller_a: "", action: "aucune", question: "" };

export type Choix = { id: string; libelle: string };

/** Ne garde que des valeurs prévues : un champ hors liste est ignoré, jamais appliqué. */
export function nettoyer(x: Partial<Record<keyof Intention, unknown>>, contextes: Choix[], sections: Choix[]): Intention {
  const dans = <T extends string>(v: unknown, l: readonly T[], d: T): T => (l.includes(v as T) ? (v as T) : d);
  return {
    niveau: dans(x.niveau, ["debutant", "neutre", "expert", "inchange"] as const, "inchange"),
    page_simplifiee: dans(x.page_simplifiee, ["oui", "non", "inchange"] as const, "inchange"),
    texte: dans(x.texte, ["plus_grand", "plus_petit", "normal", "inchange"] as const, "inchange"),
    police_lisible: dans(x.police_lisible, ["oui", "non", "inchange"] as const, "inchange"),
    contexte: contextes.some((c) => c.id === x.contexte) ? String(x.contexte) : "",
    aller_a: sections.some((c) => c.id === x.aller_a) ? String(x.aller_a) : "",
    action: dans(x.action, ["aucune", "resumer", "lire_page"] as const, "aucune"),
    question: typeof x.question === "string" ? x.question.trim().slice(0, 300) : "",
  };
}

export const estVide = (i: Intention) => JSON.stringify(i) === JSON.stringify(RIEN);

const sansAccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Mots-clés de chaque section (en plus de son libellé). */
const MOTS_SECTION: Record<string, RegExp> = {
  AvisParThemes: /\bavis\b|clients?|commentaires?|notes?\b/,
  AccessoiresCites: /accessoires?|recommand|aller avec|tubeless|valves?|stickers?/,
  CycleDeVie: /repar|entretien|seconde vie|durer|garantie|recycl|revend/,
  TestsQualite: /tests?\b|qualite|lavages?/,
  Glossaire: /lexique|vocabulaire|mots? techniques?|glossaire/,
  ReglagesUsage: /pression|charge|reglages?/,
  Composants: /composants?|pieces?|transmission|freins?/,
  SpecsParTaille: /cotes?|geometrie/,
  ChoixVariante: /\btailles?\b|pointure|quelle taille/,
};

/** Repli sans IA : les demandes les plus courantes, reconnues par mots-clés. */
export function intentionLocale(phrase: string, contextes: Choix[], sections: Choix[]): Intention {
  const t = sansAccent(phrase);
  const i: Intention = { ...RIEN };
  if (/debut|novice|simple|simplement|pas (?:tres )?technique|comprends? (?:rien|pas)|explique|facile|connais (?:rien|pas)/.test(t)) i.niveau = "debutant";
  else if (/expert|technique|specs?|caracteristiques|detail|pro\b|confirme|connaisseur|chiffres/.test(t)) i.niveau = "expert";
  else if (/\bstandard\b|niveau normal/.test(t)) i.niveau = "neutre";
  if (/moins de texte|trop de texte|plus court|l'essentiel|essentiel|simplifi|rapide|presse/.test(t)) i.page_simplifiee = "oui";
  else if (/tout voir|toute la page|page complete|plus de texte|plus d'infos/.test(t)) i.page_simplifiee = "non";
  if (/plus (?:gros|grand)|agrandi|grossi|vois mal|malvoyant|mal voyant|lunettes|lire mieux|zoom/.test(t)) i.texte = "plus_grand";
  else if (/plus petit|reduis|trop gros/.test(t)) i.texte = "plus_petit";
  else if (/taille normale|texte normal/.test(t)) i.texte = "normal";
  if (/dyslex|police|lisible|vois mal|malvoyant|mal voyant/.test(t)) i.police_lisible = "oui";
  for (const c of contextes) {
    const mots = sansAccent(c.libelle).split(/[^a-z0-9]+/).filter((m) => m.length > 3 && !["terrain", "surtout"].includes(m));
    if (mots.some((m) => new RegExp(`\\b${m}`).test(t)) || new RegExp(`\\b${sansAccent(c.id)}\\b`).test(t)) { i.contexte = c.id; break; }
  }
  for (const s of sections) {
    if (MOTS_SECTION[s.id]?.test(t) && /montre|voir|affiche|ou sont|aller|parle|lis|veux/.test(t)) { i.aller_a = s.id; break; }
  }
  if (/resum|en bref|en gros|l'essentiel du produit/.test(t)) i.action = "resumer";
  else if (/lis(?:-moi)? (?:la|cette) (?:page|fiche)|lecture a voix|a voix haute/.test(t)) i.action = "lire_page";
  if (estVide(i) && /\?\s*$|^(?:est-ce|est ce|combien|quel|quelle|comment|pourquoi|puis-je|peut-on|ca|c'est)/.test(t)) i.question = phrase.trim().slice(0, 300);
  return i;
}

/** Ce qui a vraiment changé, dit en une phrase (construite ici, jamais par l'IA). */
export function confirmation(i: Intention, contextes: Choix[], sections: Choix[]): string {
  const faits: string[] = [];
  if (i.niveau === "debutant") faits.push("la fiche est expliquée simplement");
  if (i.niveau === "expert") faits.push("la fiche affiche les détails techniques");
  if (i.niveau === "neutre") faits.push("la fiche revient au niveau standard");
  if (i.page_simplifiee === "oui") faits.push("la page est réduite à l'essentiel");
  if (i.page_simplifiee === "non") faits.push("la page complète est affichée");
  if (i.texte === "plus_grand") faits.push("le texte est agrandi");
  if (i.texte === "plus_petit") faits.push("le texte est réduit");
  if (i.texte === "normal") faits.push("le texte reprend sa taille normale");
  if (i.police_lisible === "oui") faits.push("une police plus lisible est activée");
  if (i.police_lisible === "non") faits.push("la police habituelle est rétablie");
  const c = contextes.find((x) => x.id === i.contexte);
  if (c) faits.push(`les conseils sont ajustés pour : ${c.libelle}`);
  const s = sections.find((x) => x.id === i.aller_a);
  if (s) faits.push(`voici la section « ${s.libelle} »`);
  if (!faits.length) return "";
  const p = faits.join(", ").replace(/, ([^,]*)$/, " et $1");
  return p.charAt(0).toUpperCase() + p.slice(1) + ".";
}

/** Connaissances fermées rédigées par l'équipe, et lectures pures du JSON. Aucune promesse inventée. */
import { lignes } from "./contexte";

/**
 * Terrains regroupés (4 choix clairs au lieu de 8) : chaque groupe n'apparaît que si l'un de ses
 * contextes figure dans la fiche. `id` = contexte représentatif, utilisé pour les conseils.
 */
export const GROUPES_TERRAIN: { id: string; libelle: string; dans: string; membres: string[] }[] = [
  { id: "route", libelle: "sur route", dans: "sur route", membres: ["route"] },
  { id: "chemin", libelle: "sur chemins et gravier", dans: "sur chemins et gravier", membres: ["chemin", "gravier", "gravel"] },
  { id: "technique", libelle: "en terrain technique", dans: "en terrain technique", membres: ["sous bois", "boue", "rocaille"] },
  { id: "cyclotourisme", libelle: "en voyage chargé", dans: "en voyage chargé", membres: ["cyclotourisme"] },
];

/** Conseils généraux de pression selon le terrain : toujours relatifs à la plage du fabricant. */
export const CONSEIL_CONTEXTE: Record<string, string> = {
  route: "Sur route, visez plutôt le haut de la plage du fabricant.",
  gravier: "Sur gravier, le milieu de la plage est un bon point de départ.",
  gravel: "En gravel, le milieu de la plage est un bon point de départ.",
  chemin: "Sur chemins et gravier, le milieu de la plage est un bon point de départ.",
  cyclotourisme: "Chargé pour le voyage, restez dans la moitié haute de la plage.",
  "sous bois": "En sous-bois, le bas de la plage améliore l'adhérence.",
  boue: "Dans la boue, le bas de la plage améliore l'adhérence.",
  rocaille: "Sur la rocaille, ne descendez pas sous le minimum : risque de pincement.",
  technique: "En terrain technique (boue, sous-bois, rocaille), le bas de la plage améliore l'adhérence, sans descendre sous le minimum.",
};

/** Glossaire fermé (mêmes termes que GLOSSAIRE dans l'adaptateur). */
export const DEFINITIONS: Record<string, string> = {
  tubeless: "pneu monté sans chambre à air, avec un liquide qui colmate les petites crevaisons.",
  centerlock: "fixation du disque de frein sur le moyeu par un écrou central.",
  flare: "le bas du cintre s'écarte vers l'extérieur, pour plus de contrôle.",
  cassette: "ensemble des pignons à l'arrière ; plus il y a de dents, plus la vitesse est facile.",
  "axe traversant": "axe de roue vissé dans le cadre, plus rigide qu'un blocage rapide.",
  drop: "hauteur entre le haut et le bas du cintre.",
  reach: "avancée du cintre vers l'avant.",
  manivelle: "bras qui relie la pédale au pédalier.",
  potence: "pièce qui relie le cintre au tube de direction.",
  "dérailleur": "mécanisme qui fait passer la chaîne d'un pignon à l'autre.",
};

type Fonc = { functionalityTitle?: string; functionalityValue?: string };
export const TAILLES = ["XS", "S", "M", "L", "XL", "XXL"];

/** Lignes « taille - valeur » des fonctionnalités, regroupées par attribut (≥ 3 tailles). */
export function specsParTaille(raw: Record<string, unknown>): { attribut: string; valeurs: Record<string, string> }[] {
  const out: { attribut: string; valeurs: Record<string, string> }[] = [];
  for (const f of ((raw.functionalities ?? []) as Fonc[])) {
    let attribut = f.functionalityTitle ?? "";
    let objet = ""; // dernière ligne-titre (« Tige de selle B'TWIN… ») pour préciser « Hauteur »
    let courant: Record<string, string> = {};
    const pousser = () => { if (Object.keys(courant).length >= 3) out.push({ attribut: libelleCote(attribut, objet), valeurs: courant }); courant = {}; };
    for (const l of lignes(f.functionalityValue)) {
      const m = l.match(/^((?:XXS|XS|S|M|L|XL|XXL)(?:\/(?:XXS|XS|S|M|L|XL|XXL))*)\s*[-:]\s*(\d.*)$/u);
      if (m) for (const t of m[1].split("/")) courant[t] = m[2].replace(/\s*Kg$/i, " kg");
      else {
        pousser();
        attribut = l.replace(/\s*:\s*$/, "");
        if (!l.includes(":")) objet = l;
      }
    }
    pousser();
  }
  return out.filter((r) => !/choisir la taille|entre 2 tailles/i.test(r.attribut));
}

/** Libellé de cote court et non ambigu : « Hauteur » → « Hauteur · tige de selle ». */
function libelleCote(attribut: string, objet: string): string {
  if (/\bpèse\b/i.test(attribut)) return "Poids (approx.)";
  const a = attribut.replace(/\s+selon (?:les tailles de|la taille du) vélo$/i, "");
  if (!/\s/.test(a) && objet) return `${a} · ${objet.split(/\s+/).slice(0, 3).join(" ").toLowerCase()}`;
  return a;
}

/** Accents manquants dans les titres en capitales du JSON (liste fermée, mots entiers). */
const ACCENTS: Record<string, string> = {
  velo: "vélo", velos: "vélos", a: "à", adaptees: "adaptées", adaptee: "adaptée", adapte: "adapté", adaptes: "adaptés",
  legere: "légère", leger: "léger", securite: "sécurité", systeme: "système", reglage: "réglage", reglages: "réglages",
  caracteristiques: "caractéristiques", equipement: "équipement", tete: "tête", poignees: "poignées", proteger: "protéger",
};
/** Codes de gamme en majuscules (« rs 100 » → « RS 100 »), sans toucher aux mots courants. */
export function libelleProduit(t: string): string {
  // Mot entier seulement : « vélo 500 » ne doit pas devenir « véLO 500 » (\b ignore les lettres accentuées).
  return t.replace(/(?<!\p{L})([a-z]{2,4})\s(\d{2,4})\b/gu, (m, a: string, n: string) => (/^(velo|lot|de|du|pour)$/.test(a) ? m : `${a.toUpperCase()} ${n}`));
}

/**
 * Titre en capitales → casse de phrase, en gardant les noms propres tels que la fiche les écrit ailleurs
 * (« TRANSMISSION SRAM APEX » → « Transmission SRAM Apex »).
 */
export function phrase(t: string, raw?: Record<string, unknown>): string {
  const corpus = raw ? [
    ...((raw.functionalities ?? []) as Fonc[]).map((f) => f.functionalityValue ?? ""),
    ...((raw.productBenefits ?? []) as { productBenefitValue?: string }[]).map((b) => b.productBenefitValue ?? ""),
    String(raw.webLabel ?? ""), String(raw.catchline ?? ""),
  ].join(" ") : "";
  const formes = new Map<string, Map<string, number>>();
  for (const m of corpus.matchAll(/[\p{L}\d]+/gu)) {
    const w = m[0];
    const k = w.toLowerCase();
    if (!formes.has(k)) formes.set(k, new Map());
    formes.get(k)!.set(w, (formes.get(k)!.get(w) ?? 0) + 1);
  }
  const forme = (w: string) => {
    const k = w.toLowerCase();
    const f = formes.get(k);
    if (!f || f.has(k)) return k; // mot courant : écrit en minuscules quelque part
    return [...f.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };
  const out = t.replace(/[\p{L}\d]+/gu, (w) => { const f = forme(w); return ACCENTS[f] ?? f; });
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function fonctionnalite(raw: Record<string, unknown>, motif: RegExp): Fonc | undefined {
  return ((raw.functionalities ?? []) as Fonc[]).find((f) => motif.test(f.functionalityTitle ?? ""));
}

/** Texte de garantie lisible : les lignes non numériques, sinon « N an(s) ». */
export function garantieTexte(g: unknown): string | null {
  if (g === undefined || g === null || g === "") return null;
  const t = lignes(g).filter((l) => !/^\d+$/.test(l)).join(" ");
  if (t) return t;
  const n = Number(String(g).trim());
  return Number.isFinite(n) ? `${n} an${n > 1 ? "s" : ""}` : null;
}

/**
 * Nom d'un accessoire cité, lu dans la phrase du fabricant (« … avec les valves ref 8551979 » → « Valves »).
 * Repli : « Accessoire réf. N ».
 */
export function nomAccessoire(citation: string, ref: string): string {
  const avant = citation.slice(0, citation.indexOf(ref)).replace(/\s*(?:ref\.?|réf\.?|référence)?\s*:?\s*$/i, "");
  const m = avant.match(/^.*\b(?:les|le|la|des|du|l')\s+([^,.;:()]{3,48})$/i); // dernier article avant la référence
  const nom = m?.[1].replace(/\s+(?:suivants?|suivantes?)$/i, "").trim();
  return nom ? nom.charAt(0).toUpperCase() + nom.slice(1) : `Accessoire réf. ${ref}`;
}

/** Première phrase de la fiche (fonctionnalités, mot pour mot) qui correspond au motif, sans puce de liste. */
export function phraseDeLaFiche(raw: Record<string, unknown>, motif: RegExp): string | null {
  const f = (raw.functionalities ?? []) as { functionalityValue?: string }[];
  for (const x of f) {
    for (const l of String(x.functionalityValue ?? "").split("\n")) {
      const t = l.trim().replace(/^[-•]\s*/, "");
      if (motif.test(t)) return t;
    }
  }
  return null;
}

/* ---------- Réparabilité : ce que la fiche documente ---------- */
/** Phrase de la fiche (ligne ou phrase, mot pour mot) qui contient le motif. */
function preuve(raw: Record<string, unknown>, motif: RegExp): string | null {
  const l = phraseDeLaFiche(raw, motif);
  if (!l) return null;
  if (l.length <= 140) return l;
  return l.split(/(?<=[.!?])\s+/).find((p) => motif.test(p)) ?? l;
}
/** Standards de pièces reconnus dans la fiche. Le nom est de l'équipe ; la preuve est la phrase du fabricant. */
const STANDARDS: { nom: string; motif: RegExp }[] = [
  { nom: "Boîtier de pédalier fileté BSA", motif: /\bBSA\b/ },
  { nom: "Disques à fixation Center Lock", motif: /center\s?lock/i },
  { nom: "Étriers de frein Flat Mount", motif: /flat\s?mount/i },
  { nom: "Chaîne et cassette 12 vitesses", motif: /^Cha[iî]ne .*12/i },
  { nom: "Tige de selle de diamètre 27,2", motif: /27,2/ },
  { nom: "Roues au format 700", motif: /\b700\b/ },
];
export function piecesStandard(raw: Record<string, unknown>): { nom: string; preuve: string }[] {
  return STANDARDS.map((s) => ({ nom: s.nom, preuve: preuve(raw, s.motif) })).filter((x): x is { nom: string; preuve: string } => !!x.preuve);
}
export type Critere = { nom: string; ok: boolean; detail: string; citation?: string };
/** Critères inspirés de l'indice de réparabilité (documentation, pièces, garantie). Pas un indice officiel. */
export function criteresReparabilite(raw: Record<string, unknown>): Critere[] {
  const doc = preuve(raw, /entretien|nettoyer|lubrifi|laver/i) ?? (typeof raw.maintenanceAdv === "string" ? lignes1(raw.maintenanceAdv) : null);
  const g = garantieTexte(raw.guarantee);
  const std = piecesStandard(raw);
  const dispo = preuve(raw, /pi[eè]ces? d[ée]tach[ée]es/i);
  return [
    { nom: "Conseils d'entretien", ok: !!doc, detail: doc ? "Écrits dans la fiche" : "Absents de la fiche", citation: doc ?? undefined },
    { nom: "Garantie", ok: !!g, detail: g ?? "Non précisée" },
    { nom: "Pièces de standards répandus", ok: std.length >= 2, detail: std.length ? `${std.length} repérées dans la fiche` : "Aucune repérée" },
    { nom: "Durée de disponibilité des pièces détachées", ok: !!dispo, detail: dispo ? "Précisée" : "La fiche ne la précise pas", citation: dispo ?? undefined },
    { nom: "Prix des pièces détachées", ok: false, detail: "La fiche ne le précise pas" },
  ];
}
const lignes1 = (s: string) => s.split(/(?<=[.!?])\s+/)[0];

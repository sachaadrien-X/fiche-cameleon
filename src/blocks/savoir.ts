/** Connaissances fermées rédigées par l'équipe, et lectures pures du JSON. Aucune promesse inventée. */
import { lignes } from "./contexte";

/** Conseils généraux de pression selon le terrain : toujours relatifs à la plage du fabricant. */
export const CONSEIL_CONTEXTE: Record<string, string> = {
  route: "Sur route, visez plutôt le haut de la plage du fabricant.",
  gravier: "Sur gravier, le milieu de la plage est un bon point de départ.",
  gravel: "En gravel, le milieu de la plage est un bon point de départ.",
  chemin: "Sur chemin de terre, le milieu de la plage est un bon point de départ.",
  cyclotourisme: "Chargé pour le voyage, restez dans la moitié haute de la plage.",
  "sous bois": "En sous-bois, le bas de la plage améliore l'adhérence.",
  boue: "Dans la boue, le bas de la plage améliore l'adhérence.",
  rocaille: "Sur la rocaille, ne descendez pas sous le minimum : risque de pincement.",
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
    let courant: Record<string, string> = {};
    const pousser = () => { if (Object.keys(courant).length >= 3) out.push({ attribut, valeurs: courant }); courant = {}; };
    for (const l of lignes(f.functionalityValue)) {
      const m = l.match(/^((?:XXS|XS|S|M|L|XL|XXL)(?:\/(?:XXS|XS|S|M|L|XL|XXL))*)\s*[-:]\s*(\d.*)$/u);
      if (m) for (const t of m[1].split("/")) courant[t] = m[2];
      else { pousser(); attribut = l.replace(/\s*:\s*$/, ""); }
    }
    pousser();
  }
  return out.filter((r) => !/choisir la taille|entre 2 tailles/i.test(r.attribut));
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
  const out = t.replace(/[\p{L}\d]+/gu, forme);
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

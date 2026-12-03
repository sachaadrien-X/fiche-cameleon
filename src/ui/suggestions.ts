/**
 * Questions suggérées (piste 4) : chaque réponse est lue dans la fiche, jamais inventée.
 * Déterministe : mêmes faits, même contexte, même niveau → mêmes questions dans le même ordre.
 * Ce qu'on clique est aussi un signal de lecture (technique ou pédagogique).
 */
import { nombre, skuAchetable, v } from "../engine/adapter";
import type { Niveau } from "../engine/config";
import type { Produit } from "../data/produits";
import { lignes, type Signal } from "../blocks/contexte";
import { CONSEIL_CONTEXTE, DEFINITIONS, GROUPES_TERRAIN, fonctionnalite, garantieTexte, phrase, specsParTaille } from "../blocks/savoir";

export type Question = {
  id: string;
  question: string;
  /** Réponse courte, en clair. */
  reponse: string;
  /** Phrase du fabricant, mot pour mot, quand la réponse en cite une. */
  citation?: string;
  /** Tableau court (attribut, valeur). */
  tableau?: [string, string][];
  /** Lignes de la fiche, telles quelles. */
  liste?: string[];
  /** Conseil général de l'équipe (étiqueté comme tel). */
  conseil?: string;
  action?: "taille";
  signal: Signal | null;
  source: string;
};

const nb = (x: number) => x.toLocaleString("fr-FR");
const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** `exclure` : réponses déjà remontées ailleurs (bloc « D'après votre visite ») ; `tout` : sans la limite de 6. */
export function questions(p: Produit, page: string[], contexte: string | null, niveau: Niveau, taille: string | null, modele?: string,
  options: { exclure?: string[]; tout?: boolean } = {}): Question[] {
  const F = p.faits;
  const raw = p.raw;
  const neutres: Question[] = [];
  const techniques: Question[] = [];
  const pedagogiques: Question[] = [];

  const guide = v(F, "guide");
  if (page.includes("CalculateurTailleCycliste") && guide.length) {
    neutres.push({
      id: "taille", question: "Quelle taille choisir ?", signal: null, action: "taille", source: F.guide.chemin,
      reponse: "Le cadre dépend de votre taille : " + guide.map(([t, a, b]) => `${t} de ${a} à ${b} cm`).join(", ") + ". Entre deux tailles, le fabricant conseille la plus petite.",
    });
  }
  const pr = v(F, "pression");
  if (pr && pr[0] !== null && pr[1] !== null) {
    neutres.push({
      id: "pression", question: contexte && CONSEIL_CONTEXTE[contexte] ? `Quelle pression pour rouler ${GROUPES_TERRAIN.find((g) => g.id === contexte)?.dans ?? contexte} ?` : "Quelle pression de pneus ?",
      reponse: `Entre ${nb(pr[0])} et ${nb(pr[1])} ${pr[2]}, d'après le fabricant.`,
      conseil: contexte ? CONSEIL_CONTEXTE[contexte] : undefined, signal: null, source: F.pression.chemin,
    });
  }
  const charge = v(F, "charge_max");
  if (charge) {
    neutres.push({ id: "charge", question: "Quel poids peut-il porter ?", reponse: `${charge} kg au maximum, cycliste et équipement compris.`, signal: null, source: F.charge_max.chemin });
  }
  const poids = fonctionnalite(raw, /^POIDS/i);
  if (poids) {
    const parTaille = lignes(poids.functionalityValue).map((l) => l.match(/^(XXS|XS|S|M|L|XL|XXL)\s*:\s*(.+)$/)).filter(Boolean) as RegExpMatchArray[];
    const choisi = parTaille.find((m) => m[1] === taille);
    if (parTaille.length) {
      neutres.push({
        id: "poids", question: "Combien pèse-t-il ?", signal: null, source: "functionalities[POIDS…]",
        reponse: choisi ? `Environ ${choisi[2].replace(/\s*Kg$/i, " kg")} en taille ${taille}.` : `De ${parTaille[0][2].replace(/\s*Kg$/i, " kg")} (${parTaille[0][1]}) à ${parTaille[parTaille.length - 1][2].replace(/\s*Kg$/i, " kg")} (${parTaille[parTaille.length - 1][1]}), selon la taille.`,
      });
    }
  }
  // Lot et prix lus sur le coloris affiché (les prix varient d'un coloris à l'autre).
  type Sku = { size?: unknown; price?: unknown; itemQuantity?: unknown };
  // Sans coloris choisi : le premier achetable, comme la page à l'ouverture (jamais un coloris épuisé).
  const mod = (raw.models ?? []).find((m: { modelId: unknown }) => String(m.modelId) === modele)
    ?? (raw.models ?? []).find((m: { skus: Sku[] }) => m.skus?.some(skuAchetable)) ?? raw.models?.[0];
  const sku: Sku | undefined = mod?.skus?.find((s: Sku) => String(s.size) === taille) ?? mod?.skus?.find(skuAchetable) ?? mod?.skus?.[0];
  const lot = nombre(sku?.itemQuantity);
  const prix = nombre(sku?.price);
  if (lot && lot > 1 && prix) {
    neutres.push({ id: "lot", question: "Combien de paires dans le lot ?", reponse: `${lot} paires, soit ${eur(prix / lot)} la paire.`, signal: null, source: "models[].skus[].itemQuantity" });
  }
  const ctx = v(F, "contextes");
  if (contexte && !pr && ctx.includes(contexte)) {
    neutres.push({ id: "sport", question: `Adapté au ${contexte} ?`, reponse: `Oui : le ${contexte} fait partie des sports indiqués par le fabricant.`, signal: null, source: F.contextes.chemin });
  }
  const designe = String(raw.designedFor ?? "").trim();
  if (designe && !pr) {
    neutres.push({ id: "pour-qui", question: "Pour quelle pratique ?", reponse: "D'après le fabricant :", citation: designe, signal: null, source: "designedFor" });
  }
  const g = garantieTexte(raw.guarantee);
  if (g) neutres.push({ id: "garantie", question: "Quelle est la garantie ?", reponse: g.endsWith(".") ? g : g + ".", signal: null, source: "guarantee" });
  if (raw.maintenanceAdv) {
    neutres.push({ id: "entretien", question: "Comment l'entretenir ?", reponse: lignes(raw.maintenanceAdv).join(" "), signal: null, source: "maintenanceAdv" });
  }

  // Pédagogie : un mot du jargon réellement présent dans la fiche.
  for (const t of v(F, "jargon").slice(0, 2)) {
    pedagogiques.push({ id: `mot-${t}`, question: `« ${t.charAt(0).toUpperCase() + t.slice(1)} », ça veut dire quoi ?`, reponse: DEFINITIONS[t].charAt(0).toUpperCase() + DEFINITIONS[t].slice(1), signal: "pedagogie", source: "glossaire fermé · terme repéré dans functionalities" });
  }

  // Technique : composants et cotes, lus tels quels.
  const trans = fonctionnalite(raw, /TRANSMISSION/i);
  if (trans) {
    const l = lignes(trans.functionalityValue).filter((x) => !/^(XXS|XS|S|M|L|XL|XXL)(\/\w+)*\s*-/.test(x) && !/:\s*$/.test(x));
    techniques.push({ id: "transmission", question: "Quelle transmission ?", reponse: phrase(trans.functionalityTitle ?? "Transmission", raw) + ".", citation: l[0], liste: l.slice(1, 6), signal: "technique", source: "functionalities[TRANSMISSION…]" });
  }
  const freins = fonctionnalite(raw, /FREIN/i);
  if (freins) {
    techniques.push({ id: "freins", question: "Quels freins ?", reponse: phrase(freins.functionalityTitle ?? "Freinage", raw) + ".", liste: lignes(freins.functionalityValue).filter((x) => x.length < 70).slice(0, 4), signal: "technique", source: "functionalities[FREINAGE…]" });
  }
  const cotes = specsParTaille(raw);
  if (cotes.length) {
    const t = taille ?? "M";
    const rows = cotes.filter((r) => r.valeurs[t]).map((r): [string, string] => [r.attribut, r.valeurs[t]]);
    if (rows.length) techniques.push({ id: "cotes", question: `Les cotes en taille ${t} ?`, reponse: taille ? `Valeurs du fabricant pour la taille ${t}.` : `Valeurs du fabricant pour la taille ${t} ; choisissez une taille pour l'adapter.`, tableau: rows.slice(0, 6), signal: "technique", source: "functionalities[] (lignes « taille - valeur »)" });
  }

  // Ordre : 3 questions pratiques, puis celles qui correspondent à la lecture, au plus 6.
  const [d, rest] = [neutres.slice(0, 3), neutres.slice(3)];
  const suite = niveau === "expert" ? [...techniques, ...rest, ...pedagogiques]
    : niveau === "debutant" ? [...pedagogiques, ...rest, ...techniques]
      : [...pedagogiques.slice(0, 1), ...techniques.slice(0, 1), ...rest, ...pedagogiques.slice(1), ...techniques.slice(1)];
  const liste = [...d, ...suite].filter((q) => !options.exclure?.includes(q.id));
  return options.tout ? liste : liste.slice(0, 6);
}

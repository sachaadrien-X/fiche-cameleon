/**
 * Adaptateur : JSON Decathlon -> faits tracés {valeur, chemin, méthode}.
 * Port fidèle de `adapter()` dans prototype/moteur_v4.py (CDC §5.3). Ne plante jamais.
 */
import { findall, fullmatch, isDict, pyLen, pyRound, pySorted, pyStr, rx, truthy } from "./py";

export type Fait<T> = { valeur: T; chemin: string; methode: string };
export type Pression = [number | null, number | null, string];
export type Variante = {
  modele: unknown;
  taille: unknown;
  sku: string;
  achetable: boolean;
  magasins: number;
  livraison_jours: number | null;
};
export type Sensation = { id: string; definition: string; citation: string; chemin: string };
export type TypeGuide =
  | "stature" | "capacite" | "mensuration" | "pointure_exacte" | "pointure_large" | "taille_lettre" | "unique" | "autre";

export type Faits = {
  nom: Fait<string>;
  prix_ref: Fait<number | null>;
  variantes: Fait<Variante[]>;
  n_fonctionnalites: Fait<number>;
  n_specs: Fait<number>;
  type_guide: Fait<TypeGuide>;
  guide: Fait<[string, number, number][]>;
  specs_par_taille: Fait<boolean>;
  garantie_annees: Fait<number | null>;
  notice: Fait<boolean>;
  entretien_technique: Fait<boolean>;
  pression: Fait<Pression | null>;
  charge_max: Fait<number | null>;
  refs_citees: Fait<[string, string][]>;
  contextes: Fait<string[]>;
  tests_labo: Fait<boolean>;
  n_avis: Fait<number>;
  n_avis_texte: Fait<number>;
  co2_coherent: Fait<boolean | null>;
  benefices: Fait<number>;
  sensations: Fait<Sensation[]>;
  jargon: Fait<string[]>;
};
export type CleFait = keyof Faits;

type Json = Record<string, unknown>;

export const TERRAINS = ["route", "gravier", "chemin", "sous bois", "boue", "rocaille", "sentier", "trail", "piste"];
export const UNIT_NUM_SRC = "(\\d+(?:[.,]\\d+)?)\\s?(mm|kg|g|bar|psi|º|°|T|cm|Wh|km|%|L)\\b";
export const LETTRE = "(?:XXS|X{0,3}S|M|X{0,3}L|[2-4]XL)";
export const GUIDE_STATURE_SRC = `\\b(${LETTRE})\\s*(?::|\\(|-)?\\s*(\\d{3})\\s*(?:-|à)\\s*(\\d{3})\\s*cm`;
export const GLOSSAIRE = ["tubeless", "centerlock", "flare", "cassette", "axe traversant", "drop", "reach", "manivelle", "potence", "dérailleur"];

const UNIT_NUM = rx(UNIT_NUM_SRC);
const GUIDE_STATURE = rx(GUIDE_STATURE_SRC, "i");

/**
 * Table fermée SENSATIONS (F4.4) : définition fermée + citation mot pour mot du fabricant.
 * Aucune promesse de performance inventée. Toute modification change l'empreinte (CDC §5.8).
 */
export type RegleSensation = {
  id: string;
  declencheur: string;
  exclure: string | null;
  condition: ((n: number) => boolean) | null;
  support: string | null;
  definition: string;
};
export const SENSATIONS: RegleSensation[] = [
  { id: "pneus_larges", declencheur: "pneus?\\b[^\\n]*?\\b([3-6]\\d)\\s?x\\s?700|700\\s?x\\s?([3-6]\\d)\\b",
    exclure: "jusqu|max|accepte|compatible|minimum", condition: (n) => n >= 40, support: null,
    definition: "Pneus de {n} mm de section : plus larges qu'un pneu de route courant (25 à 32 mm)." },
  { id: "freins_hydrauliques", declencheur: "freins? (?:à disques? )?hydrauliques?", exclure: null, condition: null,
    support: "[^.\\n]*(?:puissant|précis|dosable)[^.\\n]*",
    definition: "Freins hydrauliques : un liquide transmet l'effort du levier jusqu'aux plaquettes." },
  { id: "mono_plateau", declencheur: "mono ?plateau|\\b1x1[0-3]\\b", exclure: null, condition: null, support: null,
    definition: "Un seul plateau à l'avant : toutes les vitesses se passent avec une seule manette." },
  { id: "fourche_carbone", declencheur: "fourche[^.\\n]{0,30}carbone", exclure: null, condition: null,
    support: "[^.\\n]*(?:rigidit|dynamisme|vibration|confort)[^.\\n]*",
    definition: "Fourche en carbone : matériau composite, plus léger que l'acier à rigidité égale." },
  { id: "cintre_flare", declencheur: "\\bflare\\b", exclure: null, condition: null,
    support: "[^.\\n]*(?:confortable|maniabilit|contrôle)[^.\\n]*",
    definition: "Flare : le bas du cintre s'écarte vers l'extérieur." },
  { id: "bouclette", declencheur: "bouclette", exclure: null, condition: null,
    support: "[^.\\n]*(?:confort|amorti|résistance)[^.\\n]*",
    definition: "Bouclette : tricot en petites boucles, plus épais aux endroits renforcés." },
];

function fait<T>(valeur: T, chemin: string, methode = "lu"): Fait<T> {
  return { valeur, chemin, methode };
}

/** Nombre robuste : 12.5, "12,50", null -> number | null. */
export function nombre(x: unknown): number | null {
  if (x === null || x === undefined || typeof x === "boolean") return null;
  const s = pyStr(x).replaceAll(",", ".").replaceAll("€", "").trim();
  if (s === "" || !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
  return Number(s);
}

export function skuAchetable(s: Json): boolean {
  return truthy(s.availability) && (truthy(s.availableInStores) || truthy(s.minimumDeliveryCosts));
}

function delaiJours(s: Json): number | null {
  const couts = Array.isArray(s.minimumDeliveryCosts) ? (s.minimumDeliveryCosts as Json[]) : [];
  const d = couts
    .filter((x) => isDict(x) && x.fulfillmentType === "USER_DELIVERY")
    .map((x) => x.durationFromMinutes)
    .filter((x): x is number => x !== null && x !== undefined);
  return d.length ? pyRound(Math.min(...d) / 1440) : null;
}

export function parseGarantie(g: unknown): number | null {
  if (!truthy(g)) return null;
  const s = pyStr(g).toLowerCase();
  if (rx("garantie\\s+(?:à|a)\\s+vie").test(s)) return 99; // « durée de vie … à vie » ne compte pas
  let m = s.match(rx("(\\d+)\\s*ans?\\b"));
  if (m) return parseInt(m[1], 10);
  m = s.match(/^\s*(\d+)\s*$/u);
  return m ? parseInt(m[1], 10) : null;
}

/** Classe d'abord par les VALEURS de taille ; le texte libre ne sert qu'au guide stature et aux mensurations. */
export function typeDeGuide(taillesBrutes: unknown[], textes: string): TypeGuide {
  const tailles = taillesBrutes.map((t) => pyStr(t).trim()).filter((t) => t);
  if (tailles.length <= 1) return "unique";
  if (new Set(findall(GUIDE_STATURE, textes).map((g) => g[0].toUpperCase())).size >= 2) return "stature";
  if (tailles.every((t) => fullmatch("\\d+(?:[.,]\\d+)?\\s*(?:l|litres?|places?|p)", t, "i"))) return "capacite";
  if (tailles.every((t) => fullmatch("\\d{2,3}\\s*-\\s*\\d{2,3}(?:\\s*cm)?", t, "i"))
    || rx("tour de (tête|taille|poitrine)[^.]{0,30}\\d{2}\\s*(-|à)\\s*\\d{2}\\s*cm").test(textes.toLowerCase())) return "mensuration";
  if (tailles.every((t) => fullmatch("\\d{2}(?:[.,]5| [12]/3)?", t))) return "pointure_exacte";
  if (tailles.every((t) => fullmatch("\\d{2}/\\d{2}", t))) return "pointure_large";
  if (tailles.every((t) => fullmatch(`${LETTRE}(?:/${LETTRE})?`, t, "i"))) return "taille_lettre";
  return "autre";
}

export function parsePression(txt: string): Pression | null {
  let m = txt.match(rx("mini\\s*:\\s*([\\d,.]+)\\s*bar.*?maxi\\s*:\\s*([\\d,.]+)\\s*bar", "is"));
  if (m) return [nombre(m[1]), nombre(m[2]), "bar"];
  m = txt.match(rx("(\\d+(?:[.,]\\d+)?)\\s*(?:-|à)\\s*(\\d+(?:[.,]\\d+)?)\\s*bar", "i"));
  if (m) return [nombre(m[1]), nombre(m[2]), "bar"];
  m = txt.match(rx("(\\d{2})\\s*(?:-|à)\\s*(\\d{2,3})\\s*psi", "i"));
  if (m) return [pyRound(parseInt(m[1], 10) * 0.0689476, 2), pyRound(parseInt(m[2], 10) * 0.0689476, 2), "psi→bar"];
  return null;
}

export function extraireSensations(blocsTexte: [string, string][]): Sensation[] {
  const trouve = new Map<string, Sensation>();
  for (const [chemin, texte] of blocsTexte) {
    for (const r of SENSATIONS) {
      if (trouve.has(r.id)) continue;
      for (const ligne of texte.split("\n")) {
        const m = ligne.match(rx(r.declencheur, "i"));
        if (!m || (r.exclure && rx(r.exclure, "i").test(ligne))) continue;
        const groupes = m.slice(1);
        const g = groupes.find((x) => truthy(x));
        const n = groupes.length && g !== undefined ? parseInt(g, 10) : null;
        if (r.condition && (n === null || !r.condition(n))) continue;
        let citation = ligne.trim();
        if (r.support) {
          const s = texte.match(rx(r.support, "i"));
          if (!s) continue;
          citation = s[0].trim();
        }
        trouve.set(r.id, { id: r.id, definition: r.definition.replace("{n}", pyStr(n)), citation, chemin });
        break;
      }
    }
  }
  return [...trouve.values()];
}

export function adapter(rawIn: unknown, avisDemo = 0): Faits {
  const raw: Json = isDict(rawIn) ? rawIn : {};
  const models = (truthy(raw.models) && Array.isArray(raw.models) ? raw.models : []) as unknown[];
  const skus: [number, number, Json][] = [];
  models.forEach((m, mi) => {
    const ms = isDict(m) && Array.isArray(m.skus) ? (m.skus as unknown[]) : [];
    ms.forEach((s, si) => skus.push([mi, si, isDict(s) ? s : {}]));
  });
  const achetables = skus.filter(([, , s]) => skuAchetable(s));
  const pool = achetables.length ? achetables : skus;
  let prixRef: Fait<number | null> = fait<number | null>(null, "models[].skus[].price", "absent");
  if (pool.length) {
    let best = pool[0];
    for (const x of pool) if ((nombre(x[2].price) || 1e9) < (nombre(best[2].price) || 1e9)) best = x;
    const [mi, si, ref] = best;
    const p = nombre(ref.price);
    const pp = nombre(ref.previousPrice);
    const promo = pp !== null && p !== null && pp > p; // previousPrice incohérent (<= prix) ignoré
    prixRef = fait(promo ? pp : p, `models[${mi}].skus[${si}]` + (promo ? ".previousPrice" : ".price"), "SKU achetable le moins cher");
  }
  const variantes: Variante[] = skus.map(([mi, si, s]) => ({
    modele: isDict(models[mi]) ? ((models[mi] as Json).modelId ?? null) : null,
    taille: s.size ?? null,
    sku: truthy(s.skuId) ? pyStr(s.skuId) : `${mi}.${si}`,
    achetable: skuAchetable(s),
    magasins: Array.isArray(s.availableInStores) ? s.availableInStores.length : 0,
    livraison_jours: delaiJours(s),
  }));

  const liste = (x: unknown) => (truthy(x) && Array.isArray(x) ? x : []);
  const fonc = liste(raw.functionalities).filter(isDict);
  const ben = liste(raw.productBenefits).filter(isDict);
  const blocsTexte: [string, string][] = [
    ...fonc.map((f, i): [string, string] => [`functionalities[${i}]`, truthy(f.functionalityValue) ? pyStr(f.functionalityValue) : ""]),
    ...ben.map((b, i): [string, string] => [`productBenefits[${i}]`, truthy(b.productBenefitValue) ? pyStr(b.productBenefitValue) : ""]),
  ];
  const textes = blocsTexte.map(([, t]) => t);
  const struct = liste(raw.structurationValues)
    .filter(isDict)
    .map((x) => pyStr(x.structurationValueLabel ?? ""))
    .filter((l) => !l.toLowerCase().includes("concern"));
  const tout = textes.join("\n");
  const specs = new Set<string>();
  for (const t of [...textes, ...struct]) for (const [n, u] of findall(UNIT_NUM, t)) specs.add(n.replaceAll(",", ".") + "\u0000" + u);
  const tailles = pySorted([...new Set(skus.filter(([, , s]) => truthy(s.size)).map(([, , s]) => pyStr(s.size)))]);

  const lexique = " " + (tout + " " + (truthy(raw.labTests) ? pyStr(raw.labTests) : "")).toLowerCase() + " ";
  const terrains = TERRAINS.filter((t) => rx(`\\b${t}\\b`).test(lexique));
  const disciplines = liste(raw.sportDisciplines)
    .filter((d) => isDict(d) && truthy(d.name))
    .map((d) => pyStr((d as Json).name).toLowerCase());
  const pression = parsePression(tout);
  const charge = (truthy(raw.usageRestriction) ? pyStr(raw.usageRestriction) : "").match(rx("(\\d{2,3})\\s*kg", "i"));
  const refs: [string, string][] = [];
  for (const phrase of tout.split(/(?<=[.\n])/u)) for (const [r] of findall(rx("\\b(\\d{7})\\b"), phrase)) refs.push([r, phrase.trim()]);
  const specsTaille = new Map<string, string[]>();
  for (const [t, val] of findall(rx(`\\b(${LETTRE})(?:/${LETTRE})?\\s*[-:]\\s*(\\d[\\d.,]*)`), tout)) {
    const k = t.toUpperCase();
    specsTaille.set(k, [...(specsTaille.get(k) ?? []), val]);
  }
  const guide = findall(GUIDE_STATURE, tout).map(([t, a, b]): [string, number, number] => [t.toUpperCase(), parseInt(a, 10), parseInt(b, 10)]);
  const ci = raw.climateImpactKgCO2e;
  let co2: boolean | null = null;
  if (isDict(ci) && truthy(nombre(ci.total))) {
    const total = nombre(ci.total) as number;
    const etapes = ["endOfLife", "production", "transport", "use"].reduce((acc, k) => acc + (nombre(ci[k]) || 0), 0);
    co2 = Math.abs(etapes - total) < 0.05 * total;
  }
  const reviews: Json = isDict(raw.reviews) ? raw.reviews : {};

  return {
    nom: fait(raw.webLabel === undefined ? "?" : pyStr(raw.webLabel), "webLabel"),
    prix_ref: prixRef,
    variantes: fait(variantes, "models[].skus[]", "availability ET (availableInStores OU minimumDeliveryCosts)"),
    n_fonctionnalites: fait(fonc.length, "functionalities", "compté"),
    n_specs: fait(specs.size, "functionalities+productBenefits+structurationValues", "regex nombre+unité, dédupliqué"),
    type_guide: fait(typeDeGuide(tailles, tout), "models[].skus[].size (+ functionalities)", "classé par valeurs de taille"),
    guide: fait(guide, "functionalities", "regex stature"),
    specs_par_taille: fait([...specsTaille.values()].filter((x) => x.length >= 2).length >= 3, "functionalities", "≥2 valeurs pour ≥3 tailles"),
    garantie_annees: fait(parseGarantie(raw.guarantee), "guarantee", "parsé"),
    notice: fait(truthy(raw.notice), "notice"),
    entretien_technique: fait(pyLen(truthy(raw.maintenanceAdv) ? pyStr(raw.maintenanceAdv) : "") > 100 || truthy(raw.storageAdv), "maintenanceAdv|storageAdv"),
    pression: fait(pression, "functionalities", "regex bar|psi"),
    charge_max: fait(charge ? parseInt(charge[1], 10) : null, "usageRestriction", "regex"),
    refs_citees: fait(refs, "functionalities", "7 chiffres + phrase source"),
    contextes: fait(pySorted([...new Set([...disciplines, ...terrains])]), "sportDisciplines + lexique terrains", "union"),
    tests_labo: fait(truthy(raw.labTests), "labTests"),
    n_avis: fait((reviews.count as number) || 0, "reviews.count"),
    n_avis_texte: fait(avisDemo, "data/enriched (DÉMO)", "jeu de démonstration étiqueté"),
    co2_coherent: fait(co2, "climateImpactKgCO2e", "Σ étapes ≈ total à 5 %"),
    benefices: fait(ben.length, "productBenefits", "compté"),
    sensations: fait(extraireSensations(blocsTexte), "functionalities", "table fermée + citation"),
    jargon: fait(GLOSSAIRE.filter((g) => tout.toLowerCase().includes(g)), "functionalities", "glossaire fermé"),
  };
}

export function v<K extends CleFait>(F: Faits, k: K): Faits[K]["valeur"] {
  return F[k].valeur;
}

export function nAchetables(F: Faits): number {
  return v(F, "variantes").filter((x) => x.achetable).length;
}

/**
 * Importer n'importe quelle fiche produit Decathlon dans la page caméléon.
 *
 * Decathlon protège ses pages contre la lecture par des robots (défi Cloudflare) : notre serveur ne peut pas
 * les télécharger, et on ne contourne pas cette protection. La lecture se fait donc DANS LE NAVIGATEUR de
 * l'internaute, sur la page qu'il a lui-même ouverte, par un favori « Voir en Caméléon » (bookmarklet).
 * Le favori envoie à notre page le flux de données de la page (Next.js) et ses données structurées (ld+json) ;
 * ce module en extrait les variantes et les convertit au format des JSON du défi, que le moteur lit tel quel.
 * Fonctions pures, testées (src/import/decathlon.test.ts).
 */
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export type Envoi = { type: "cameleon-import"; url: string; rsc: string; ld: string[] };
export const TAILLE_MAX_ENVOI = 4_000_000;

/** Fin de l'objet qui commence en `k` (accolades comptées hors chaînes), ou -1. */
function finObjet(t: string, k: number): number {
  let e = 0, chaine = false;
  for (let j = k; j < t.length; j++) {
    const ch = t[j];
    if (chaine) { if (ch === "\\") j++; else if (ch === '"') chaine = false; continue; }
    if (ch === '"') chaine = true;
    else if (ch === "{") e++;
    else if (ch === "}") { e--; if (e === 0) return j; }
  }
  return -1;
}

/**
 * Plus petit objet JSON valide qui englobe la position `pos`. On remonte d'accolade ouvrante en accolade ouvrante :
 * une accolade située dans une chaîne de texte donne un morceau illisible ou trop court, et elle est écartée.
 */
export function objetAutour(t: string, pos: number): string | null {
  let essais = 0;
  for (let k = t.lastIndexOf("{", pos); k >= 0 && essais < 5000; k = t.lastIndexOf("{", k - 1), essais++) {
    const fin = finObjet(t, k);
    if (fin < pos) continue;
    const o = t.slice(k, fin + 1);
    try { JSON.parse(o); return o; } catch { /* accolade dans une chaîne : on remonte encore */ }
  }
  return null;
}

/** Les variantes (une par taille et coloris) présentes dans le flux de la page : chacune porte la fiche complète. */
export function variantes(rsc: string): Json[] {
  const out: Json[] = [];
  const vus = new Set<string>();
  for (let i = rsc.indexOf('"catchline"'); i >= 0; i = rsc.indexOf('"catchline"', i + 11)) {
    const o = objetAutour(rsc, i);
    if (!o) continue;
    try {
      const x = JSON.parse(o);
      if (x && typeof x === "object" && x.skuId && !vus.has(x.skuId)) { vus.add(x.skuId); out.push(x); }
    } catch { /* morceau illisible : ignoré */ }
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const def = (x: unknown): any => (x === "$undefined" || x === undefined || x === null ? undefined : x);
const texte = (x: unknown) => (typeof def(x) === "string" ? String(x).replace(/[ \t]{2,}/g, " ").trim() : "");
const liste = (x: unknown): Json[] => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);

function prix(v: Json): { price?: number; previousPrice?: number } {
  for (const o of liste(v.offers)) for (const f of liste(o.fixedPrices)) for (const t of liste(f.typeTargets)) {
    const m = t?.currencies?.main;
    if (typeof m?.valueWithTaxes === "number") {
      const ref = typeof m.referenceValueWithTaxes === "number" && m.referenceValueWithTaxes > m.valueWithTaxes ? m.referenceValueWithTaxes : undefined;
      return { price: m.valueWithTaxes, previousPrice: ref };
    }
  }
  return {};
}

function avisLd(ld: string[]): { notation: number; count: number } | undefined {
  for (const s of ld) {
    try {
      const x = JSON.parse(s);
      for (const o of Array.isArray(x) ? x : [x]) {
        const a = o?.aggregateRating;
        if (a && Number(a.reviewCount) > 0) return { notation: Number(a.ratingValue), count: Number(a.reviewCount) };
      }
    } catch { /* ld+json illisible */ }
  }
  return undefined;
}

/** Identifiants lus dans l'adresse : /p/<nom>/<supermodèle>/<…>m<modèle>. */
export function lireUrl(url: string): { supermodel: string; modele: string } | null {
  const m = url.match(/\/p\/(?:[^/]+\/)?[^/]*\/(?:X)?(\d+)\/(?:[a-z0-9]*m)?(\d+)?/i) ?? url.match(/\/(\d{5,7})\/[a-z0-9]*m(\d+)/i);
  return m ? { supermodel: m[1], modele: m[2] ?? "" } : null;
}

export const estUrlDecathlon = (u: string) => /^https:\/\/(?:www\.)?decathlon\.[a-z.]{2,6}\/p\//i.test(u.trim());

/** Conversion au format des JSON du défi (mêmes noms de champs que data/source/*.json). */
export function versFormatDefi(e: Pick<Envoi, "url" | "rsc" | "ld">): Json | null {
  const toutes = variantes(e.rsc);
  if (!toutes.length) return null;
  const ids = lireUrl(e.url);
  // Le flux contient aussi les produits suggérés par Decathlon : on ne garde que ceux du produit ouvert (même itemGroupId).
  const ouvert = toutes.find((v) => String(v.modelId) === ids?.modele) ?? toutes.find((v) => String(v.itemGroupId) === ids?.supermodel) ?? toutes[0];
  const vs = toutes.filter((v) => v.itemGroupId === undefined || String(v.itemGroupId) === String(ouvert.itemGroupId ?? ""));
  const ref = ouvert;
  const parModele = new Map<string, Json[]>();
  for (const v of vs) parModele.set(String(v.modelId), [...(parModele.get(String(v.modelId)) ?? []), v]);
  const g = def(ref.globalGuarantee);
  const sports = liste(ref.sports);
  return {
    supermodelId: Number(ids?.supermodel) || ids?.supermodel || String(ref.itemGroupId ?? ref.modelId),
    url: e.url.replace(/^https:\/\/[^/]+\//, ""),
    webLabel: texte(ref.title),
    brandLabel: texte(def(ref.brand)?.name),
    catchline: texte(ref.catchline),
    designedFor: texte(ref.designedFor),
    description: texte(ref.description),
    productBenefits: liste(ref.productAdvantages).map((a) => ({ productBenefitLabel: texte(a.name), productBenefitValue: texte(a.description) })),
    functionalities: liste(ref.technicalInfos).map((t) => ({ functionalityTitle: texte(t.name), functionalityValue: texte(t.description) })),
    structurationValues: liste(ref.characteristics).flatMap((c) => liste(c.values).map((v) => ({
      structurationValueStructurationTypeId: String(c.id ?? ""), structurationTypeLabel: texte(c.name), structurationValueId: String(v.id ?? ""), structurationValueLabel: texte(v.name),
    }))),
    sports: sports.map((s) => ({ sportId: Number(s.id), sportLabel: texte(s.name) })),
    sportDisciplines: sports.map((s) => ({ id: String(s.id), name: texte(s.name).charAt(0).toUpperCase() + texte(s.name).slice(1) })),
    labTests: texte(ref.test),
    careInstructions: liste(ref.careInstructions).map((c) => ({ id: String(c.id ?? ""), name: texte(c.name) })),
    maintenanceAdv: liste(ref.careInstructions).map((c) => texte(c.name)).join("\n"),
    storageAdv: texte(ref.storageAdvice),
    usageRestriction: texte(ref.useRestriction),
    guarantee: [texte(def(g)?.value), texte(ref.partsGuarantee)].filter(Boolean).join("\n"),
    notice: texte(ref.notice),
    reviews: avisLd(e.ld),
    models: [...parModele.entries()].map(([modelId, l]) => ({
      modelId,
      webLabel: texte(l[0].title),
      colors: (Array.isArray(l[0].colors) ? l[0].colors : []).map((c: unknown, k: number) => (typeof c === "string"
        ? { colorId: String(k), colorLabel: c, colorHexa: "" }
        : { colorId: String((c as Json)?.id ?? k), colorLabel: texte((c as Json)?.name ?? (c as Json)?.label), colorHexa: texte((c as Json)?.hexa ?? (c as Json)?.hexaCode) })),
      medias: { images: { product: liste(l[0].images).filter((i) => texte(i.url)).map((i) => ({ url: texte(i.url) })), context: [] } },
      skus: l.map((v) => ({
        skuId: String(v.skuId),
        skuCode: texte(v.providerSkuCode) || String(v.skuId),
        size: texte(v.sizeLabel) || "Taille unique",
        sizeValueLabel: texte(v.sizeLabel) || "Taille unique",
        ...prix(v),
        availability: v.isAvailable === true,
        availableOnline: v.isAvailable === true,
        availableInStores: (Array.isArray(v.storesWithStock) ? v.storesWithStock : []).map(String),
      })),
    })),
    _import: { source: e.url, le: new Date().toISOString().slice(0, 10) },
  };
}

/** Code du favori « Voir en Caméléon », pour une page caméléon publiée à `origine`. */
export function codeFavori(origine: string): string {
  const js = `(()=>{if(!/decathlon\\.[a-z.]+$/.test(location.hostname)||!/\\/p\\//.test(location.pathname)){alert("Ouvrez d'abord une fiche produit Decathlon, puis cliquez sur ce favori.");return}`
    + `const r=[...document.scripts].map(s=>s.textContent).filter(t=>t.startsWith("self.__next_f.push([1,")).map(t=>{try{return JSON.parse(t.slice(22,t.lastIndexOf("])")))}catch(e){return""}}).join("");`
    + `const ld=[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent);`
    + `const o=${JSON.stringify(origine)};const w=window.open(o+"/importer","cameleon");if(!w){alert("Autorisez l'ouverture d'une fenêtre pour ce site.");return}`
    + `const d={type:"cameleon-import",url:location.href,rsc:r,ld:ld};const f=e=>{if(e.source===w&&e.data==="cameleon-pret"){w.postMessage(d,o);removeEventListener("message",f)}};addEventListener("message",f)})()`;
  return `javascript:${encodeURIComponent(js)}`;
}

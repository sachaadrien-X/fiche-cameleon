/**
 * Contrôles appliqués à tout texte écrit par l'IA avant affichage. Fonctions pures, sans import
 * (partagées par la page, les tests et les scripts Node).
 *
 * Ils portent sur le fond, pas seulement sur la forme :
 * - un nombre doit figurer DANS UNE DES CITATIONS données comme preuve, avec la même unité
 *   (un nombre qui reprend la question est toléré : « la fiche ne parle pas de 10 ans ») ;
 * - un nom propre, une marque ou une référence (SRAM, Di2, Garmin…) absent de la fiche est refusé :
 *   c'est ainsi qu'une compatibilité inventée est arrêtée ;
 * - une citation doit être recopiée de la fiche (ou, pour le résumé, de la liste des phrases du fabricant) ;
 * - pas de formule promotionnelle, longueur bornée.
 */

/** Empreinte FNV-1a du dossier : un texte généré pour un autre dossier n'est jamais affiché. */
export function empreinte(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

export const NOMBRE = /\d+(?:[.,]\d+)?/g;
const normal = (n: string) => String(Number(n.replace(",", ".")));
const SUPERLATIFS = /(?<![\p{L}])(meilleure?s?|parfaite?s?|parfaitement|imbattables?|incroyables?|id[ée]ale?s?|garantie? à 100 ?%|révolutionnaires?|en toute (?:situation|sécurité|circonstance)s?|en toutes circonstances|quelles? que soi(?:en)?t les conditions|sans aucun (?:effort|risque)|tous (?:les )?terrains)(?![\p{L}])/iu;
export const LONGUEUR_MAX = 420;
/** Grands nombres écrits en lettres (« cent soixante ») : ils échapperaient au contrôle des chiffres. */
const EN_LETTRES = /(?<![\p{L}])(vingt|trente|quarante|cinquante|soixante|quatre-vingts?|cents?|mille)(?![\p{L}])/iu;

export type Verdict = { ok: boolean; problemes: string[] };

/** Espaces, apostrophes et casse normalisés : une citation reste mot pour mot, seule la typographie invisible est tolérée. */
export const normaliser = (s: string) => s.replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
/** Comparaison tolérante à la casse et aux accents seulement (« DEBUTANT » = « débutant »). */
const plat = (s: string) => normaliser(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Une citation est-elle recopiée de la fiche ? Casse libre. Une lettre accentuée de la citation peut répondre
 *  à une capitale sans accent de la fiche (« débutant » pour « DEBUTANT »). L'inverse est refusé : « velo » pour
 *  « vélo » enlève un accent, c'est une réécriture. */
export function citationDans(citation: string, texte: string): boolean {
  const c = normaliser(citation);
  if (!c) return false;
  const motif = [...c].map((ch) => {
    if (/\s/.test(ch)) return "\\s+";
    const base = ch.normalize("NFD").replace(/\p{M}/gu, "");
    if (base !== ch) return `[${ch}${ch.toUpperCase()}${base.toUpperCase()}]`;
    return ch.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  }).join("");
  return new RegExp(motif, "u").test(normaliser(texte)) || new RegExp(motif, "iu").test(normaliser(texte)) && casseSeule(c, texte, motif);
}
/** Avec le drapeau i, [é] ne doit pas accepter un « e » minuscule de la fiche : on revérifie le passage trouvé. */
function casseSeule(c: string, texte: string, motif: string): boolean {
  const m = normaliser(texte).match(new RegExp(motif, "iu"));
  if (!m) return false;
  const a = [...m[0]], b = [...c];
  return a.length === b.length && a.every((x, i) => {
    const y = b[i];
    if (x.toLowerCase() === y.toLowerCase()) return true;
    const bx = x.normalize("NFD").replace(/\p{M}/gu, ""), by = y.normalize("NFD").replace(/\p{M}/gu, "");
    return bx === x && x === x.toUpperCase() && bx.toLowerCase() === by.toLowerCase(); // capitale sans accent de la fiche
  });
}

/** Affichage : les mots écrits tout en capitales (5 lettres et plus) passent en minuscules ; les sigles courts (SRAM, XPLR) restent. */
export function casseLisible(t: string): string {
  const ACCENTS: Record<string, string> = { debutant: "débutant", debutante: "débutante", debutants: "débutants", resistance: "résistance", legerete: "légèreté" };
  return t.replace(/(?<![\p{L}\d])\p{Lu}{5,}(?![\p{L}\d])/gu, (m) => { const b = m.toLowerCase(); return ACCENTS[b.normalize("NFD").replace(/\p{M}/gu, "")] ?? b; });
}

/** Français écrit sans accents ni apostrophes (« Resistance a l usure ») : sortie dégradée du modèle, refusée.
 *  Repère : un mot courant privé de son accent, ou une élision sans apostrophe (« l usure »). */
const SANS_ACCENT = /(?<![\p{L}])(velos?|resistance|securite|legere?s?|legerete|tres|deja|etre|evit(?:e|es|ent|er|ez|ant)|genes?|gener|renforces?|renforcee?s?|protegent|protege|elasticite|matiere|epouser|epaisse?|regla(?:ge|ble)s?|reglage|modele|concue?s?|adaptee?s?|equipee?s?|degrade|premiere?|duree|qualite|activite|lavee?s?|pedale?s?|pedalier|systeme|precise?|privilegie|pratique a|grace|apres|derailleur|categorie|stabilite|arret|arrets|arriere|derriere|interieure?|exterieure?|leger|legers|elevee?s?|deuxieme|troisieme|frequente?s?|etanche|etancheite|evacue|evacuation|confortables? a)(?![\p{L}])/iu;
export function francaisDegrade(t: string): boolean {
  // Noms en « -ité » écrits « -ite » : simplicite, stabilite, capacite, maniabilite, rigidite…
  if (/(?<![\p{L}])\p{L}{3,}(?:ic|bil|iv|id|ac|al|ar|ur|os|un|er)ites?(?![\p{L}])/u.test(t)) return true;
  return SANS_ACCENT.test(t) || /(?<![\p{L}])[ldjnsc] (?=[aeiouyhéèê])/iu.test(t);
}

/* ---------- Nombres et unités ---------- */
const UNITES: Record<string, string> = {
  kg: "kg", kilos: "kg", g: "g", mm: "mm", cm: "cm", m: "m", km: "km", bar: "bar", bars: "bar", psi: "psi",
  an: "an", ans: "an", mois: "mois", jour: "jour", jours: "jour", "€": "€", euros: "€", euro: "€", "%": "%",
  vitesse: "vitesse", vitesses: "vitesse", paire: "paire", paires: "paire", t: "t",
};
const NOMBRE_UNITE = /(\d+(?:[.,]\d+)?)\s*(kg|kilos|g|mm|cm|m|km|bars?|psi|ans?|mois|jours?|€|euros?|%|vitesses?|paires?|t)?(?![\p{L}\d])/giu;

type Mesure = { n: string; u: string | null };
export function mesures(t: string): Mesure[] {
  return [...t.matchAll(NOMBRE_UNITE)].map((m) => ({ n: normal(m[1]), u: m[2] ? UNITES[m[2].toLowerCase()] : null }));
}
/** La mesure figure-t-elle dans le texte, avec la même unité si elle en a une ? */
function contient(texte: string, m: Mesure): boolean {
  return mesures(texte).some((x) => x.n === m.n && (!m.u || x.u === m.u || x.u === null && new RegExp(`${m.n.replace(".", "[.,]")}\\s*${m.u}`, "i").test(texte)));
}

/* ---------- Noms propres, marques, références ---------- */
const MARQUES = /\b(shimano|campagnolo|sram|garmin|wahoo|bosch|continental|hutchinson|michelin|schwalbe|vittoria|maxxis|rockshox|fox|di2|axs|grx|ultegra|dura-?ace|tiagra|apex|rival|ekar|mavic|dt swiss|zipp|brooks|fizik|crankbrothers|nike|adidas|asics|babolat|wilson|yonex)\b/gi;
/** Mots écrits comme des références (Di2, GRX, XPLR) ou noms propres au milieu d'une phrase. */
function nomsPropres(t: string): string[] {
  const out = new Set<string>();
  for (const m of t.matchAll(MARQUES)) out.add(m[0]);
  for (const m of t.matchAll(/(?<![\p{L}\d])(?=[\p{L}\d-]*\p{Lu}[\p{L}\d-]*[\p{Lu}\d])[\p{L}][\p{L}\d-]+/gu)) out.add(m[0]);
  // Majuscule initiale au milieu d'une phrase (pas après . ! ? : « ou en début de texte).
  for (const m of t.matchAll(/(?<=[\p{L}\d,;)] +)\p{Lu}[\p{Ll}]{2,}/gu)) out.add(m[0]);
  return [...out];
}
/** Noms du vendeur, toujours permis (« en magasin Decathlon »). */
const PERMIS = ["decathlon", "van rysel", "artengo"];
function nomsInconnus(t: string, fiche: string, question = ""): string[] {
  const f = [plat(fiche), plat(question), ...PERMIS].join(" ");
  return nomsPropres(t).filter((n) => !f.includes(n.toLowerCase()));
}

/* ---------- Résumé « D'après votre visite » ---------- */
/** Phrases du fabricant que le résumé a le droit de mettre entre « » (section du dossier). */
export function citationsDuDossier(source: string): string[] | null {
  const i = source.indexOf("Citations du fabricant");
  if (i < 0) return null;
  return [...source.slice(i).matchAll(/^- « (.+) »$/gm)].map((m) => m[1]);
}

export function verifier(texte: string, source: string): Verdict {
  const problemes: string[] = [];
  const permis = new Set((source.match(NOMBRE) ?? []).map(normal));
  for (const n of texte.match(NOMBRE) ?? []) if (!permis.has(normal(n))) problemes.push(`nombre absent du dossier : ${n}`);
  const autorisees = citationsDuDossier(source);
  for (const m of texte.matchAll(/«\s*([^»]+?)\s*»/g)) {
    const ok = autorisees ? autorisees.some((c) => citationDans(m[1], c)) : citationDans(m[1], source);
    if (!ok) problemes.push(autorisees ? `entre guillemets mais pas une phrase du fabricant : « ${m[1]} »` : `citation absente du dossier : « ${m[1]} »`);
  }
  for (const n of nomsInconnus(texte, source)) problemes.push(`nom absent du dossier : ${n}`);
  const s = texte.match(SUPERLATIFS);
  if (s) problemes.push(`promesse commerciale : « ${s[0]} »`);
  const l = texte.match(EN_LETTRES);
  if (l) problemes.push(`nombre écrit en lettres, impossible à vérifier : « ${l[0]} »`);
  if (texte.length > LONGUEUR_MAX) problemes.push(`trop long : ${texte.length} caractères`);
  if (!texte.trim()) problemes.push("texte vide");
  return { ok: problemes.length === 0, problemes };
}

/* ---------- Expert : question libre ---------- */
export type ReponseExpert = { reponse: string; conseil?: string; citations: string[]; dans_la_fiche: boolean; modele?: string };

export function verifierReponse(r: ReponseExpert, fiche: string, question = ""): Verdict {
  const problemes: string[] = [];
  for (const c of r.citations) if (!citationDans(c, fiche)) problemes.push(`citation absente de la fiche : « ${c} »`);
  if (r.dans_la_fiche && !r.citations.length) problemes.push("aucune citation pour justifier la réponse");
  // Chaque nombre de la réponse doit être prouvé par une citation, avec la même unité.
  const preuves = r.citations.join(" \n ");
  for (const m of mesures(r.reponse)) {
    if (contient(question, m)) continue;
    if (!contient(preuves, m)) problemes.push(`nombre non justifié par une citation : ${m.n}${m.u ? " " + m.u : ""}`);
  }
  for (const n of nomsInconnus(r.reponse, fiche, question)) problemes.push(`nom absent de la fiche : ${n}`);
  // Le conseil général reste général : ni chiffre, ni marque, ni promesse.
  const conseil = r.conseil?.trim() ?? "";
  if (conseil) {
    if (mesures(conseil).some((m) => !contient(question, m))) problemes.push("le conseil général contient un chiffre");
    for (const n of nomsInconnus(conseil, fiche, question)) problemes.push(`nom absent de la fiche dans le conseil : ${n}`);
  }
  for (const t of [r.reponse, conseil]) { const s = t.match(SUPERLATIFS); if (s) problemes.push(`promesse commerciale : « ${s[0]} »`); }
  if ((r.reponse + conseil).length > LONGUEUR_MAX + 120) problemes.push("réponse trop longue");
  if (!r.reponse.trim()) problemes.push("réponse vide");
  return { ok: problemes.length === 0, problemes };
}

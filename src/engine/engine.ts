/**
 * Moteur Caméléon : axes, registre, composition en deux budgets, transaction, trace.
 * Port fidèle de prototype/moteur_v4.py (CDC §5). Les tests golden vérifient l'égalité des sorties.
 */
import { type CleFait, type Faits, v } from "./adapter";
import { type Mode, type Niveau, NIVEAUX, PARAMS, type Params } from "./config";
import { pyRound } from "./py";

export const sat = (x: number) => Math.max(0, Math.min(1, x));

export type Axes = { T: number; E: number; S: number; D: number; C: number };
export const S_PAR_GUIDE: Record<string, number> = {
  stature: 1.0, pointure_exacte: 0.7, mensuration: 0.7, capacite: 0.6,
  taille_lettre: 0.5, pointure_large: 0.3, autre: 0.3, unique: 0.0,
};

export function axes(F: Faits, P: Params = PARAMS): Axes {
  const wf = P.T_w_fonc;
  const T = wf * sat(Math.log(1 + v(F, "n_fonctionnalites")) / Math.log(1 + P.T_ref_fonc))
    + (1 - wf) * sat(Math.log(1 + v(F, "n_specs")) / Math.log(1 + P.T_ref_specs));
  const E = sat(Math.log10(1 + (v(F, "prix_ref") || 0)) / Math.log10(2001));
  const S = S_PAR_GUIDE[v(F, "type_guide")];
  const g = v(F, "garantie_annees");
  const D = P.D_w_garantie * (g ? sat(Math.log(g + 1) / Math.log(100)) : 0)
    + P.D_w_notice * Number(v(F, "notice")) + P.D_w_entretien * Number(v(F, "entretien_technique"));
  const C = P.C_w_reglable * Number(v(F, "pression") !== null)
    + (1 - P.C_w_reglable) * sat(v(F, "contextes").length / P.C_ref_contextes);
  return { T, E, S, D, C };
}

export type TypeBloc = "decision" | "neutre" | "pedagogie" | "technique";
export type Bloc = {
  nom: string;
  type: TypeBloc;
  groupe: string;
  faits: CleFait[];
  condition: string;
  eligible: (F: Faits, A: Axes) => boolean;
  importance: (F: Faits, A: Axes, e: number, P: Params) => number;
};

export const OBLIGATOIRES = ["Galerie", "TitrePrixNote", "ChoixVariante", "DisponibiliteLivraison", "CTA"] as const;

function reglages(F: Faits, A: Axes, P: Params): number {
  const s: number[] = [];
  if (v(F, "pression") !== null) s.push(P.plancher_pression + (1 - P.plancher_pression) * Math.sqrt(A.C * A.T));
  if (v(F, "charge_max") !== null) s.push(P.plancher_charge + 0.4 * A.C);
  return Math.max(...s);
}

const b = (nom: string, type: TypeBloc, faits: CleFait[], condition: string,
  eligible: Bloc["eligible"], importance: Bloc["importance"], groupe?: string): Bloc =>
  ({ nom, type, groupe: groupe ?? nom, faits, condition, eligible, importance });

export const REGISTRE: Bloc[] = [
  b("CalculateurTailleCycliste", "decision", ["type_guide", "guide", "variantes"], "guide de stature (≥ 2 tailles en cm)",
    (F) => v(F, "type_guide") === "stature" && v(F, "guide").length >= 2,
    (_F, A, _e, P) => Math.max(P.plancher_calcul_taille, A.S), "taille"),
  b("GuideTaille", "decision", ["type_guide"], "pointure exacte, mensuration, capacité ou taille lettre",
    (F) => ["pointure_exacte", "mensuration", "capacite", "taille_lettre"].includes(v(F, "type_guide")),
    (_F, A, _e, P) => Math.max(P.plancher_guide, A.S), "taille"),
  b("SelecteurContexte", "neutre", ["contextes", "pression"], "≥ 3 contextes, ou 2 si un réglage (pression) en dépend",
    (F) => v(F, "contextes").length >= 3 || (v(F, "contextes").length >= 2 && v(F, "pression") !== null),
    (_F, A, _e, P) => Math.max(A.C, P.plancher_contexte)),
  b("ReglagesUsage", "decision", ["pression", "charge_max"], "pression ou charge maximale extraite",
    (F) => v(F, "pression") !== null || v(F, "charge_max") !== null,
    (F, A, _e, P) => reglages(F, A, P)),
  b("AccessoiresCites", "neutre", ["refs_citees"], "≥ 1 référence citée", (F) => v(F, "refs_citees").length >= 1,
    (_F, A, _e, P) => P.plancher_accessoires + 0.4 * A.C),
  b("CycleDeVie", "neutre", ["garantie_annees", "notice", "entretien_technique"], "D ≥ 0,3", (_F, A) => A.D >= 0.3,
    (_F, A) => A.D * (0.4 + 0.6 * A.E)),
  b("TestsQualite", "neutre", ["tests_labo"], "labTests présent", (F) => v(F, "tests_labo"),
    (_F, A) => 0.4 + 0.4 * (1 - A.T)),
  b("BeneficesSimples", "neutre", ["benefices"], "≥ 1 bénéfice", (F) => v(F, "benefices") >= 1,
    (_F, A, e) => Math.max(1 - A.T, 0.8 * (1 - e)), "benefices"),
  b("AvisParThemes", "neutre", ["n_avis_texte", "n_avis"], "≥ 3 avis texte (démo)", (F) => v(F, "n_avis_texte") >= 3,
    (F, A, _e, P) => P.avis_base + 0.5 * sat(Math.log10(1 + v(F, "n_avis")) / 4) + 0.2 * A.E),
  b("ImpactCO2", "neutre", ["co2_coherent"], "CO₂e cohérent", (F) => v(F, "co2_coherent") === true, () => 0.4),
  // --- places réservées au niveau ---
  b("SpecsEnSensations", "pedagogie", ["sensations"], "≥ 2 règles SENSATIONS étayées", (F) => v(F, "sensations").length >= 2,
    (F, A, e) => A.T * (1 - e) + 0.1 * v(F, "sensations").length),
  b("Glossaire", "pedagogie", ["jargon"], "≥ 3 termes du glossaire", (F) => v(F, "jargon").length >= 3,
    (_F, A, e) => A.T * (1 - e)),
  b("BeneficesExpliques", "pedagogie", ["benefices"], "≥ 1 bénéfice (repli pédagogique)", (F) => v(F, "benefices") >= 1,
    (_F, A, e) => A.T * (1 - e) - 0.05, "benefices"),
  b("Composants", "technique", ["n_fonctionnalites"], "≥ 3 fonctionnalités", (F) => v(F, "n_fonctionnalites") >= 3,
    (_F, A, e) => A.T * e + 0.1, "fiche"),
  b("SpecsParTaille", "technique", ["specs_par_taille"], "≥ 2 valeurs pour ≥ 3 tailles", (F) => v(F, "specs_par_taille"),
    (_F, A, e) => Math.sqrt(A.T * A.S) * e),
  b("CaracteristiquesBrutes", "technique", ["n_specs"], "≥ 6 couples nombre+unité (repli technique)", (F) => v(F, "n_specs") >= 6,
    (_F, A, e) => A.T * e, "fiche"),
];
export const LISIBILITE: Record<TypeBloc, number> = { technique: 0, decision: 1, neutre: 1, pedagogie: 1.2 };
export const TYPE_DE = Object.fromEntries(REGISTRE.map((x) => [x.nom, x.type])) as Record<string, TypeBloc>;

export type LigneTrace = {
  bloc: string;
  type: TypeBloc;
  groupe: string;
  eligible: boolean;
  score: number | null;
  faits: Partial<Record<CleFait, { valeur: unknown; chemin: string; methode: string }>>;
  retenu: boolean;
  raison: string;
  marginal: boolean;
};

export type Transaction = {
  options: [unknown, unknown][];
  exclues: [unknown, unknown][];
  livraison: [[unknown, unknown], string][];
  cta: string;
};

export function transaction(F: Faits): Transaction {
  const opts = v(F, "variantes").filter((x) => x.achetable);
  return {
    options: opts.map((x) => [x.modele, x.taille]),
    exclues: v(F, "variantes").filter((x) => !x.achetable).map((x) => [x.modele, x.taille]),
    livraison: opts.map((x) => [[x.modele, x.taille], x.livraison_jours !== null ? `${x.livraison_jours} j` : "magasin seulement"]),
    cta: opts.length ? "Ajouter au panier" : "Indisponible — m'alerter du retour",
  };
}

export type Composition = { axes: Axes; page: string[]; trace: LigneTrace[]; transaction: Transaction; nNiveau: number };

type Cand = { nom: string; type: TypeBloc; s: number; i: number; groupe: string };
const cle = (a: Cand, c: Cand) => (c.s - a.s) || (a.i - c.i);

export function nombrePlaces(T: number, P: Params = PARAMS): number {
  return T < P.niveau_t1 ? 0 : T < P.niveau_t2 ? 1 : 2;
}

export function composer(F: Faits, niveau: Niveau = "neutre", mode: Mode = "standard",
  P: Params = PARAMS, mult: Record<string, number> = {}): Composition {
  const e = NIVEAUX[niveau];
  const A = axes(F, P);
  const cand: Cand[] = [];
  const trace = new Map<string, LigneTrace>();
  REGISTRE.forEach((bl, i) => {
    const ok = Boolean(bl.eligible(F, A));
    const s = ok ? sat(bl.importance(F, A, e, P) * (mult[bl.nom] ?? 1)) : null;
    trace.set(bl.nom, {
      bloc: bl.nom, type: bl.type, groupe: bl.groupe, eligible: ok, score: s === null ? null : pyRound(s, 3),
      faits: Object.fromEntries(bl.faits.map((k) => [k, { valeur: F[k].valeur, chemin: F[k].chemin, methode: F[k].methode }])),
      retenu: false, raison: ok ? "" : `donnée absente : ${bl.condition}`, marginal: false,
    });
    if (ok && s !== null) cand.push({ nom: bl.nom, type: bl.type, s, i, groupe: bl.groupe });
  });
  const T = (n: string) => trace.get(n)!;
  const nNiv = nombrePlaces(A.T, P);
  const retenus: Cand[] = [];
  const groupes = new Set<string>();

  const prendre = (liste: Cand[], n: number, raisonHors: string) => {
    let pris = 0;
    for (const c of [...liste].sort(cle)) {
      if (groupes.has(c.groupe)) T(c.nom).raison = "doublon : même groupe qu'un bloc déjà retenu";
      else if (pris < n) {
        retenus.push(c);
        groupes.add(c.groupe);
        pris += 1;
        T(c.nom).retenu = true;
        T(c.nom).raison = "retenu";
      } else T(c.nom).raison = raisonHors;
    }
  };

  if (mode === "epure") {
    for (const c of cand) if (c.type === "technique") T(c.nom).raison = "exclu du mode épuré (technique)";
    const pool = cand.filter((c) => c.type !== "technique").map((c) => ({ ...c, s: c.s * LISIBILITE[c.type] }));
    for (const c of pool) if (c.s < P.tau) T(c.nom).raison = "sous le seuil τ (importance × lisibilité)";
    prendre(pool.filter((c) => c.s >= P.tau), 3, "hors budget du mode épuré (3)");
  } else {
    const peda = cand.filter((c) => c.type === "pedagogie");
    const tech = cand.filter((c) => c.type === "technique");
    const horsNiv = `place de niveau non attribuée (${niveau}, ${nNiv} place(s))`;
    if (niveau === "debutant") {
      prendre(peda, nNiv, horsNiv);
      for (const c of tech) T(c.nom).raison = "réservé au niveau expert";
    } else if (niveau === "expert") {
      prendre(tech, nNiv, horsNiv);
      for (const c of peda) T(c.nom).raison = "réservé au niveau débutant";
    } else {
      const meilleurs = [...[...peda].sort(cle).slice(0, 1), ...[...tech].sort(cle).slice(0, 1)];
      const choix = nNiv === 2 ? meilleurs : [...meilleurs].sort(cle).slice(0, nNiv);
      prendre(choix, nNiv, horsNiv);
      for (const c of [...peda, ...tech]) if (T(c.nom).raison === "") T(c.nom).raison = horsNiv;
    }
    // v4.2 : la décision de taille est rendue dans le panneau d'achat ; elle ne consomme pas de place de contenu.
    const taille = cand.filter((c) => c.groupe === "taille");
    for (const c of taille) if (c.s < P.tau) T(c.nom).raison = "sous le seuil τ";
    prendre(taille.filter((c) => c.s >= P.tau), 1, "doublon : même groupe qu'un bloc déjà retenu");
    const base = cand.filter((c) => (c.type === "decision" || c.type === "neutre") && c.groupe !== "taille");
    for (const c of base) if (c.s < P.tau) T(c.nom).raison = "sous le seuil τ";
    const nb = pyRound(P.n_base);
    prendre(base.filter((c) => c.s >= P.tau), nb, `hors budget de base (${nb} places)`);
    const dans = retenus.filter((c) => c.type === "decision" || c.type === "neutre").sort(cle);
    const hors = base.filter((c) => !T(c.nom).retenu && T(c.nom).raison.startsWith("hors budget")).sort(cle);
    const serre = dans.length > 0 && hors.length > 0 && dans[dans.length - 1].s - hors[0].s < P.marge_marginal;
    for (const c of base) {
      T(c.nom).marginal = Math.abs(c.s - P.tau) < P.marge_marginal
        || (serre && (c.nom === dans[dans.length - 1].nom || c.nom === hors[0].nom));
    }
  }
  retenus.sort(cle);
  return { axes: A, page: [...OBLIGATOIRES, ...retenus.map((c) => c.nom)], trace: [...trace.values()], transaction: transaction(F), nNiveau: nNiv };
}

export function page(F: Faits, niveau: Niveau = "neutre", mode: Mode = "standard"): string[] {
  return composer(F, niveau, mode).page;
}

export type Palier = "quotidien" | "polyvalent" | "technique";
export function palierTheme(T: number): Palier {
  return T >= 0.75 ? "technique" : T < 0.3 ? "quotidien" : "polyvalent";
}

export function marges(F: Faits, P: Params = PARAMS) {
  const T = axes(F, P).T;
  const d = Math.min(Math.abs(T - P.niveau_t1), Math.abs(T - P.niveau_t2));
  return { T: pyRound(T, 3), places: nombrePlaces(T, P), distance_seuil_niveau: pyRound(d, 3), niveau_de_justesse: d < P.marge_marginal };
}

/** Calculateur de taille cycliste (CDC §5.6) : ne recommande qu'une taille du guide ; dit si elle est achetable. */
export type Reco = { taille: string | null; confiance: string; raison: string; achetable: boolean | null; livraison: number | "magasin" | null };
export function recommanderTaille(cm: number, guideIn: [string, number, number][], variantes?: Faits["variantes"]["valeur"]): Reco {
  const guide = [...guideIn].sort((a, c) => a[1] - c[1]);
  const achat = new Map<string, number | "magasin">();
  for (const x of variantes ?? []) if (x.achetable) achat.set(String(x.taille).toUpperCase(), x.livraison_jours ?? "magasin");
  const sortie = (t: string | null, confiance: string, raison: string): Reco => ({
    taille: t, confiance, raison,
    achetable: variantes !== undefined && t ? achat.has(t) : null,
    livraison: t ? achat.get(t) ?? null : null,
  });
  if (!guide.length || cm < guide[0][1] || cm > guide[guide.length - 1][2]) return sortie(null, "essai en magasin", "hors du guide fabricant");
  for (let i = 0; i < guide.length; i++) {
    const [t, lo, hi] = guide[i];
    if ((lo <= cm && cm < hi) || (i === guide.length - 1 && cm === hi)) {
      if (i > 0 && cm - lo < 1) {
        const tp = guide[i - 1][0];
        return sortie(tp, "à confirmer", `entre ${tp} et ${t} : la plus petite (règle fabricant)`);
      }
      return sortie(t, "élevée", `${lo}-${hi} cm`);
    }
  }
  return sortie(null, "essai en magasin", "non couvert");
}

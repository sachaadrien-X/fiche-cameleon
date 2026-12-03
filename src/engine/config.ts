/** Paramètres du moteur (= engine.config.json du CDC). Gelés par l'empreinte (CDC §5.8). */
export const PARAMS = {
  tau: 0.4,
  n_base: 5,
  niveau_t1: 0.4,
  niveau_t2: 0.7,
  T_w_fonc: 0.5,
  T_ref_fonc: 20,
  T_ref_specs: 80,
  D_w_garantie: 0.6,
  D_w_notice: 0.2,
  D_w_entretien: 0.2,
  C_w_reglable: 0.6,
  C_ref_contextes: 4,
  plancher_calcul_taille: 0.6,
  plancher_guide: 0.5,
  plancher_pression: 0.5,
  plancher_charge: 0.45,
  plancher_contexte: 0.5,
  plancher_accessoires: 0.4,
  avis_base: 0.3,
  marge_marginal: 0.05,
};
export type Params = typeof PARAMS;

export const NIVEAUX = { debutant: 0.2, neutre: 0.5, expert: 0.85 } as const;
export type Niveau = keyof typeof NIVEAUX;
export type Mode = "standard" | "epure";

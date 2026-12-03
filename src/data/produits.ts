/** Catalogue de la démo : les 2 JSON fournis, passés tels quels dans l'adaptateur. */
import chaussettes from "../../data/source/chaussettes.json";
import velo from "../../data/source/velo.json";
import avis from "../../data/enriched/avis.json";
import { adapter, type Faits } from "../engine/adapter";

export type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type AvisDemo = { id: string; note: number; themes: string[]; niveau: string; texte: string };

export type Produit = { id: string; libelle: string; raw: Raw; faits: Faits; avis: AvisDemo[] };

const avisDe = (id: string) => ((avis as Record<string, unknown>)[id] as AvisDemo[] | undefined) ?? [];
export const THEMES_AVIS = avis._themes as Record<string, string>;

function produit(id: string, libelle: string, raw: Raw): Produit {
  const a = avisDe(String(raw.supermodelId));
  return { id, libelle, raw, faits: adapter(raw, a.length), avis: a };
}

export const PRODUITS: Produit[] = [
  produit("chaussettes-rs100", "Chaussettes RS 100", chaussettes as Raw),
  produit("velo-grvl-af", "Vélo gravel GRVL AF", velo as Raw),
];

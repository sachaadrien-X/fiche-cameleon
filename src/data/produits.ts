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

/* ---------- Produits importés depuis une fiche Decathlon (src/import/decathlon.ts) ---------- */
const CLE_IMPORTS = "cameleon-importes";
export const estImporte = (id: string) => id.startsWith("dkt-");
const libelleCourt = (t: string) => t.split(",")[0].split(" ").slice(0, 4).join(" ");

function chargerImportes(): Produit[] {
  try {
    const l = JSON.parse(sessionStorage.getItem(CLE_IMPORTS) ?? "[]") as Raw[];
    return l.map((raw) => produit(`dkt-${raw.supermodelId}`, libelleCourt(String(raw.webLabel ?? "Produit importé")), raw));
  } catch { return []; }
}
let importes: Produit[] = typeof sessionStorage === "undefined" ? [] : chargerImportes();

/** Ajoute (ou remplace) un produit importé ; gardé pour l'onglet en cours seulement (sessionStorage). */
export function ajouterImporte(raw: Raw): Produit {
  const p = produit(`dkt-${raw.supermodelId}`, libelleCourt(String(raw.webLabel ?? "Produit importé")), raw);
  importes = [...importes.filter((x) => x.id !== p.id), p].slice(-5);
  try { sessionStorage.setItem(CLE_IMPORTS, JSON.stringify(importes.map((x) => x.raw))); } catch { /* stockage plein : gardé en mémoire */ }
  return p;
}
export const tousProduits = (): Produit[] => [...PRODUITS, ...importes];
export const trouverProduit = (id: string): Produit | undefined => tousProduits().find((p) => p.id === id);

/** Ce que les appels à l'IA envoient pour désigner le produit : son identifiant, et sa fiche s'il est importé. */
export const identiteIA = (p: Produit): { produit: string; raw?: Raw } => (estImporte(p.id) ? { produit: p.id, raw: p.raw } : { produit: p.id });

import { createContext, useContext } from "react";
import type { Niveau } from "../engine/config";
import type { Composition } from "../engine/engine";
import type { Produit } from "../data/produits";
import type { Detection } from "../profil/profil";

export type Selection = { modele: string; taille: string | null };
/** Ce que la lecture révèle : ouvrir un détail technique, ou demander une explication. */
export type Signal = "technique" | "pedagogie";

export type Ctx = {
  produit: Produit;
  /** Niveau effectif : choisi dans les réglages, ou déduit de la lecture (jamais demandé sur la page). */
  niveau: Niveau;
  composition: Composition;
  selection: Selection;
  setSelection: (s: Selection) => void;
  contexte: string | null;
  setContexte: (c: string | null) => void;
  /** `origine` : bloc où le signal est né ; l'ajout éventuel s'insère juste après. */
  signaler: (s: Signal, origine?: string) => void;
  /** Ce que l'historique (démo, avec accord) a permis de détecter ; null sans historique. */
  detection: Detection | null;
};

export const FicheCtx = createContext<Ctx | null>(null);
/** Bloc englobant (fourni par chaque chapitre) : sert d'ancre aux ajouts nés d'une lecture. */
export const OrigineCtx = createContext<string>("");
export function useFiche(): Ctx {
  const c = useContext(FicheCtx);
  if (!c) throw new Error("FicheCtx manquant");
  return c;
}

/** Textes par niveau, rédigés par l'équipe à partir des faits (pas d'IA dans cette version). */
export function parNiveau(niveau: Niveau, t: { debutant: string; neutre: string; expert: string }): string {
  return t[niveau];
}

export const fmtPrix = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export const lignes = (s: unknown) => String(s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

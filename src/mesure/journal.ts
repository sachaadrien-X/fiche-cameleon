/**
 * Journal de mesure LOCAL (plan : docs/plan-de-mesure.md). Rien n'est envoyé : les événements restent
 * en mémoire, dans l'onglet, et s'affichent dans « Coulisses ». Ils montrent ce qu'un vrai test A/B compterait.
 * Aucune donnée personnelle : seulement le type d'événement, le produit et un détail technique court.
 */
import { useSyncExternalStore } from "react";

export type TypeEvenement =
  | "ajout_panier" | "taille_choisie" | "adaptation" | "expert_affichee" | "expert_ecartee" | "expert_sans_reponse" | "historique" | "lecture_ia" | "resume_ia" | "question_vocale" | "assistant";
export type Evenement = { t: number; type: TypeEvenement; produit: string; detail?: string };

const MAX = 50;
let evenements: Evenement[] = [];
const abonnes = new Set<() => void>();

export function noter(type: TypeEvenement, produit: string, detail?: string) {
  evenements = [{ t: Date.now(), type, produit, detail }, ...evenements].slice(0, MAX);
  abonnes.forEach((f) => f());
}
export function vider() { evenements = []; abonnes.forEach((f) => f()); }

export function useJournal(): Evenement[] {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => evenements);
}

export const LIBELLE_EVENEMENT: Record<TypeEvenement, string> = {
  ajout_panier: "Ajout au panier (démo)",
  taille_choisie: "Taille choisie",
  adaptation: "Page adaptée au niveau",
  expert_affichee: "Réponse de l'expert affichée",
  expert_ecartee: "Réponse de l'expert écartée par la vérification",
  expert_sans_reponse: "Expert indisponible ou refus",
  historique: "Historique de démo changé",
  lecture_ia: "Fiche réécrite par IA pour le niveau",
  resume_ia: "Résumé IA demandé",
  question_vocale: "Question posée à la voix",
  assistant: "Page adaptée par l'assistant",
};

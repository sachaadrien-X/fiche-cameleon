/**
 * Préférences de lecture (taille du texte, interlignage, police lisible), partagées entre « Affichage »
 * et l'assistant : une seule source, appliquée au document et gardée dans le navigateur.
 */
import { useSyncExternalStore } from "react";

export type Prefs = { taille: number; interligne: number; lisible: boolean };
export const DEFAUT: Prefs = { taille: 16, interligne: 1.5, lisible: false };
export const TAILLE_MIN = 14, TAILLE_MAX = 24;

function lire(): Prefs {
  try { return { ...DEFAUT, ...JSON.parse(localStorage.getItem("cameleon-prefs") ?? "{}") }; } catch { return DEFAUT; }
}
let prefs: Prefs = typeof window === "undefined" ? DEFAUT : lire();
const abonnes = new Set<() => void>();

function appliquer(p: Prefs) {
  const r = document.documentElement.style;
  r.setProperty("--taille-base", `${p.taille}px`);
  r.setProperty("--interligne", String(p.interligne));
  document.body.classList.toggle("police-lisible", p.lisible);
  localStorage.setItem("cameleon-prefs", JSON.stringify(p));
}
if (typeof window !== "undefined") queueMicrotask(() => appliquer(prefs));

export const prefsActuelles = () => prefs;
export function changerPrefs(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p, taille: Math.min(TAILLE_MAX, Math.max(TAILLE_MIN, p.taille ?? prefs.taille)) };
  appliquer(prefs);
  abonnes.forEach((f) => f());
}
export function usePrefs(): Prefs {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => prefs);
}

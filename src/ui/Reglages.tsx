/**
 * « Affichage » : réglages de confort, rangés hors de la fiche.
 * Niveau de détail (secours de la déduction automatique), page simplifiée, résumé audio (F3.5), typographie (F3.6).
 */
import { useEffect, useRef, useState } from "react";
import type { Mode, Niveau } from "../engine/config";
import { useFiche } from "../blocks/contexte";
import { PROFILS } from "../profil/profil";

export type PrefNiveau = "auto" | Niveau;
type Prefs = { taille: number; interligne: number; lisible: boolean };
const DEFAUT: Prefs = { taille: 16, interligne: 1.5, lisible: false };
const NIVEAUX: { id: PrefNiveau; lib: string; aide: string }[] = [
  { id: "auto", lib: "Automatique", aide: "La fiche s'adapte à ce que vous ouvrez." },
  { id: "debutant", lib: "Explications simples", aide: "Moins de jargon, plus de repères." },
  { id: "neutre", lib: "Standard", aide: "L'essentiel et quelques détails." },
  { id: "expert", lib: "Détails techniques", aide: "Composants et cotes affichés d'emblée." },
];

function lire(): Prefs {
  try { return { ...DEFAUT, ...JSON.parse(localStorage.getItem("cameleon-prefs") ?? "{}") }; } catch { return DEFAUT; }
}

export function Reglages({ pref, setPref, mode, setMode, blocs, historique, setHistorique }: {
  pref: PrefNiveau; setPref: (p: PrefNiveau) => void; mode: Mode; setMode: (m: Mode) => void; blocs: string[];
  historique: string; setHistorique: (h: string) => void;
}) {
  const [p, setP] = useState<Prefs>(lire);
  const { produit } = useFiche();
  const [parle, setParle] = useState<"arret" | "lecture" | "pause">("arret");
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty("--taille-base", `${p.taille}px`);
    r.setProperty("--interligne", String(p.interligne));
    document.body.classList.toggle("police-lisible", p.lisible);
    localStorage.setItem("cameleon-prefs", JSON.stringify(p));
  }, [p]);
  useEffect(() => () => speechSynthesis?.cancel(), [produit]);
  // Fermeture par Échap et clic extérieur.
  useEffect(() => {
    const fermer = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent && e.key === "Escape") { d.open = false; d.querySelector("summary")?.focus(); }
      if (e instanceof MouseEvent && !d.contains(e.target as Node)) d.open = false;
    };
    addEventListener("keydown", fermer);
    addEventListener("click", fermer);
    return () => { removeEventListener("keydown", fermer); removeEventListener("click", fermer); };
  }, []);

  const audio = typeof window !== "undefined" && "speechSynthesis" in window;
  function lecture() {
    if (parle === "pause") { speechSynthesis.resume(); setParle("lecture"); return; }
    const r = produit.raw.reviews as { notation: number; count: number } | undefined;
    const prix = produit.faits.prix_ref.valeur;
    const texte = [
      produit.raw.webLabel + ".",
      typeof prix === "number" ? `Prix de référence : ${prix.toLocaleString("fr-FR")} euros.` : "",
      r ? `Noté ${r.notation.toLocaleString("fr-FR")} sur 5 par ${r.count} clients.` : "",
      `La fiche présente : ${blocs.join(", ")}.`,
    ].join(" ");
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = "fr-FR";
    u.onend = () => setParle("arret");
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setParle("lecture");
  }

  return (
    <details ref={ref} className="relative">
      <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full px-3 text-sm font-semibold hover:bg-gris-fond [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="font-serif text-base leading-none">Aa</span>
        <span className="hidden sm:inline">Affichage</span>
        <span className="sr-only sm:hidden">Affichage</span>
      </summary>
      <div className="carte-claire absolute right-0 z-40 mt-2 max-h-[calc(100vh-6rem)] w-[min(20rem,calc(100vw-2rem))] space-y-5 overflow-y-auto rounded-xl border p-5 shadow-xl" style={{ borderColor: "var(--bord)" }}>
        <fieldset>
          <legend className="text-sm font-semibold">Niveau de détail</legend>
          <div className="mt-2 space-y-1">
            {NIVEAUX.map((n) => (
              <label key={n.id} className="flex cursor-pointer gap-3 rounded-lg p-2 hover:bg-gris-fond has-[:checked]:bg-gris-fond">
                <input type="radio" name="niveau" checked={pref === n.id} onChange={() => setPref(n.id)} className="mt-1 h-4 w-4 accent-[#3643BA]" />
                <span><span className="block text-sm font-semibold">{n.lib}</span><span className="block text-xs discret">{n.aide}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
          Page simplifiée (3 sections)
          <input type="checkbox" checked={mode === "epure"} onChange={(e) => setMode(e.target.checked ? "epure" : "standard")} className="h-5 w-5 accent-[#3643BA]" />
        </label>
        {audio && (
          <div role="group" aria-label="Résumé audio" className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondaire !px-4 !py-2 text-sm" onClick={lecture} disabled={parle === "lecture"}>{parle === "pause" ? "Reprendre" : "Écouter le résumé"}</button>
            {parle !== "arret" && <button type="button" className="btn-secondaire !px-4 !py-2 text-sm" onClick={() => { if (parle === "lecture") { speechSynthesis.pause(); setParle("pause"); } else { speechSynthesis.cancel(); setParle("arret"); } }}>{parle === "lecture" ? "Pause" : "Arrêter"}</button>}
          </div>
        )}
        <div className="space-y-3 text-sm">
          <label className="block">Taille du texte <span className="discret">· {p.taille} px</span>
            <input type="range" min={14} max={24} step={1} value={p.taille} onChange={(e) => setP({ ...p, taille: +e.target.value })} className="mt-1 w-full accent-[#3643BA]" />
          </label>
          <label className="block">Interlignage <span className="discret">· {p.interligne.toLocaleString("fr-FR")}</span>
            <input type="range" min={1.3} max={2} step={0.1} value={p.interligne} onChange={(e) => setP({ ...p, interligne: +e.target.value })} className="mt-1 w-full accent-[#3643BA]" />
          </label>
          <label className="flex items-center justify-between gap-3">Police plus lisible <input type="checkbox" checked={p.lisible} onChange={(e) => setP({ ...p, lisible: e.target.checked })} className="h-5 w-5 accent-[#3643BA]" /></label>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">Personnaliser avec mon historique <span className="font-normal discret">· démo</span></legend>
          <p className="mt-1 text-xs discret">Recherches, fiches vues, commandes. Désactivé par défaut ; ici l'historique est simulé, rien n'est lu ni envoyé.</p>
          <div className="mt-2 space-y-1">
            {PROFILS.map((h) => (
              <label key={h.id} className="flex cursor-pointer gap-3 rounded-lg p-2 hover:bg-gris-fond has-[:checked]:bg-gris-fond">
                <input type="radio" name="historique" checked={historique === h.id} onChange={() => setHistorique(h.id)} className="mt-1 h-4 w-4 accent-[#3643BA]" />
                <span><span className="block text-sm font-semibold">{h.id === "aucun" ? "Désactivé" : h.libelle}</span><span className="block text-xs discret">{h.resume}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="button" className="lien text-sm" onClick={() => { setP(DEFAUT); setPref("auto"); setMode("standard"); setHistorique("aucun"); }}>Tout réinitialiser</button>
      </div>
    </details>
  );
}

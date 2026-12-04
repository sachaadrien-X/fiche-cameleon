/**
 * Assistant « Adapter la page » : un petit bouton en bas de l'écran. L'internaute dit (micro) ou tape ce qu'il
 * veut (« je débute », « je vois mal », « moins de texte », « je roule sur chemins », « montre les avis »,
 * « résume-moi le produit », ou une question). L'IA traduit la demande en réglages (src/ia/assistant.ts),
 * la page les vérifie et les applique, puis dit à voix haute ce qui a changé. Un clic sur « Annuler » rétablit tout.
 * Sans IA disponible, les demandes courantes sont reconnues par mots-clés.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useFiche } from "../blocks/contexte";
import { identiteIA } from "../data/produits";
import { ouvrirBloc } from "../blocks/commun";
import { GROUPES_TERRAIN } from "../blocks/savoir";
import { v } from "../engine/adapter";
import type { Mode, Niveau } from "../engine/config";
import { confirmation, estVide, intentionLocale, nettoyer, type Choix, type Intention } from "../ia/assistant";
import { ficheTexte } from "../ia/fiche";
import resumes from "../ia/resume.json";
import { cleResume, resumeVerifie, type EntreeResume, type NiveauResume } from "../ia/resume";
import { casseLisible, verifierReponse, type ReponseExpert } from "../ia/verification";
import { noter } from "../mesure/journal";
import { changerPrefs, DEFAUT, prefsActuelles, type Prefs } from "./affichage";
import { LIBELLES } from "./libelles";
import type { PrefNiveau } from "./Reglages";
import { dicteeDisponible, dicter, lectureDisponible, lireAVoixHaute } from "./voix";

type Retour = { demande: string; dit: string; lignes: string[]; citations: string[]; source: "ia" | "local"; avant: Sauvegarde | null };
type Sauvegarde = { pref: PrefNiveau; mode: Mode; contexte: string | null; prefs: Prefs };

const EXEMPLES = ["Je débute, explique simplement", "Je vois mal, agrandis le texte", "Il y a trop de texte", "Montre-moi les avis", "Résume-moi ce produit"];

export function Assistant({ pref, choisirNiveau, mode, setMode, blocs, affiches }: {
  pref: PrefNiveau; choisirNiveau: (n: PrefNiveau) => void; mode: Mode; setMode: (m: Mode) => void;
  /** Sections que le moteur peut afficher (page complète) ; `affiches` : celles visibles maintenant. */
  blocs: string[]; affiches: string[];
}) {
  const { produit, niveau, contexte, setContexte } = useFiche();
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [attente, setAttente] = useState(false);
  const [retour, setRetour] = useState<Retour | null>(null);
  const [ecoute, setEcoute] = useState(false);
  const [erreurMicro, setErreurMicro] = useState("");
  const [voix, setVoix] = useState(() => localStorage.getItem("cameleon-voix") !== "non");
  const [dictee, setDictee] = useState(false);
  const arret = useRef<(() => void) | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const fiche = useMemo(() => ficheTexte(produit.raw), [produit]);

  useEffect(() => { setDictee(dicteeDisponible()); }, []);
  useEffect(() => { localStorage.setItem("cameleon-voix", voix ? "oui" : "non"); }, [voix]);
  useEffect(() => { setRetour(null); }, [produit.id]);
  useEffect(() => {
    if (!ouvert) return;
    champ.current?.focus();
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    addEventListener("keydown", echap);
    return () => removeEventListener("keydown", echap);
  }, [ouvert]);

  // Listes fermées proposées à l'IA : les pratiques du produit et les sections présentes sur la page.
  const contextes: Choix[] = useMemo(() => {
    const ctx = v(produit.faits, "contextes") as string[];
    return v(produit.faits, "pression")
      ? GROUPES_TERRAIN.filter((g) => g.membres.some((m) => ctx.includes(m))).map((g) => ({ id: g.id, libelle: g.libelle }))
      : ctx.map((c) => ({ id: c, libelle: c }));
  }, [produit]);
  const sections: Choix[] = useMemo(() => [
    { id: "ChoixVariante", libelle: "Choix de la taille" },
    ...blocs.filter((b) => LIBELLES[b]).map((b) => ({ id: b, libelle: LIBELLES[b] })),
  ], [blocs]);

  function dire(t: string) { if (voix && t) lireAVoixHaute(t); }

  function appliquer(i: Intention) {
    if (i.niveau !== "inchange") choisirNiveau(i.niveau as Niveau);
    if (i.page_simplifiee !== "inchange") setMode(i.page_simplifiee === "oui" ? "epure" : "standard");
    const p = prefsActuelles();
    if (i.texte === "plus_grand") changerPrefs({ taille: Math.max(p.taille + 2, 18) });
    if (i.texte === "plus_petit") changerPrefs({ taille: p.taille - 2 });
    if (i.texte === "normal") changerPrefs({ taille: DEFAUT.taille });
    if (i.police_lisible !== "inchange") changerPrefs({ lisible: i.police_lisible === "oui" });
    if (i.contexte) setContexte(i.contexte);
    if (i.aller_a) {
      // Section masquée par la page simplifiée : on réaffiche la page complète pour pouvoir la montrer.
      if (i.aller_a !== "ChoixVariante" && !affiches.includes(i.aller_a) && i.page_simplifiee !== "oui") setMode("standard");
      setTimeout(() => ouvrirBloc(i.aller_a), 150);
      setTimeout(() => {
        const el = document.getElementById(`bloc-${i.aller_a}`) ?? document.querySelector(`[data-bloc='${i.aller_a}']`);
        el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      }, 550);
    }
  }

  async function interroger(q: string): Promise<{ texte: string; citations: string[] }> {
    try {
      const res = await fetch("/api/expert", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...identiteIA(produit), question: q, niveau }) });
      if (res.status === 429) return { texte: "L'IA ne peut pas répondre tout de suite : trop de demandes depuis cet appareil. Réessayez dans quelques minutes.", citations: [] };
      if (!res.ok) return { texte: "L'IA ne peut pas répondre à cette question pour le moment.", citations: [] };
      const r = (await res.json()) as ReponseExpert;
      if (!verifierReponse(r, fiche, q).ok) return { texte: "L'IA ne peut pas répondre à cette question de façon sûre : sa réponse n'a pas passé la vérification.", citations: [] };
      if (!r.dans_la_fiche) return { texte: "L'IA ne peut pas répondre à cette question : la fiche produit ne donne pas cette information.", citations: [] };
      return { texte: casseLisible(r.reponse), citations: r.citations.map(casseLisible) };
    } catch {
      return { texte: "L'IA ne peut pas répondre pour le moment : le service n'est pas joignable.", citations: [] };
    }
  }

  function texteDeLaPage(): string {
    const r = produit.raw.reviews as { notation: number; count: number } | undefined;
    const prix = produit.faits.prix_ref.valeur;
    return [
      `${produit.raw.webLabel}.`,
      typeof prix === "number" ? `Prix : ${prix.toLocaleString("fr-FR")} euros.` : "",
      r ? `Noté ${r.notation.toLocaleString("fr-FR")} sur 5 par ${r.count} clients.` : "",
      `La page présente : ${sections.slice(1).map((s) => s.libelle).join(", ")}.`,
    ].join(" ");
  }

  async function envoyer(demande: string) {
    const d = demande.trim();
    if (!d || attente) return;
    setAttente(true);
    setRetour(null);
    let i: Intention;
    let source: Retour["source"] = "ia";
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...identiteIA(produit), phrase: d, contextes, sections }) });
      if (!res.ok) throw new Error(String(res.status));
      i = nettoyer(await res.json(), contextes, sections);
      if (estVide(i)) { const l = intentionLocale(d, contextes, sections); if (!estVide(l)) { i = l; source = "local"; } }
    } catch {
      i = intentionLocale(d, contextes, sections);
      source = "local";
    }
    const avant: Sauvegarde = { pref, mode, contexte, prefs: prefsActuelles() };
    appliquer(i);
    const lignes: string[] = [];
    let citations: string[] = [];
    const conf = confirmation(i, contextes, sections);
    if (conf) lignes.push(conf);
    if (i.action === "resumer") {
      const n = (i.niveau !== "inchange" ? i.niveau : niveau) as NiveauResume;
      const r = resumeVerifie(fiche, (resumes as Record<string, EntreeResume>)[cleResume(produit.id, n)], n);
      if (r) { lignes.push("En résumé :", ...r.points); citations = r.citations.map(casseLisible); }
      else lignes.push("L'IA ne peut pas résumer ce produit pour le moment.");
    }
    if (i.action === "lire_page") lignes.push(texteDeLaPage());
    if (i.question) {
      const r = await interroger(i.question);
      lignes.push(r.texte);
      citations = r.citations;
    }
    if (!lignes.length) lignes.push("Je n'ai pas compris ce qu'il faut changer. Essayez par exemple : « je débute », « agrandis le texte », « moins de texte » ou « montre les avis ».");
    const dit = [...lignes, ...citations.map((c) => `La fiche indique : ${c}`)].join(" ");
    const change = estVide({ ...i, action: "aucune", question: "" }) === false;
    setRetour({ demande: d, dit, lignes, citations, source, avant: change ? avant : null });
    noter("assistant", produit.id, `${source} : ${conf || i.action || "question"}`.slice(0, 120));
    setPhrase("");
    setAttente(false);
    dire(dit);
  }

  function annuler() {
    const a = retour?.avant;
    if (!a) return;
    choisirNiveau(a.pref);
    setMode(a.mode);
    setContexte(a.contexte);
    changerPrefs(a.prefs);
    setRetour({ ...retour!, lignes: ["C'est annulé : la page est revenue comme avant."], citations: [], avant: null, dit: "" });
    dire("C'est annulé.");
  }

  function micro() {
    if (ecoute) { arret.current?.(); return; }
    setErreurMicro("");
    if (lectureDisponible()) speechSynthesis.cancel();
    setEcoute(true);
    arret.current = dicter({
      partiel: (t) => setPhrase(t),
      fin: (t) => { setEcoute(false); arret.current = null; if (t.trim()) { noter("question_vocale", produit.id, "assistant"); void envoyer(t); } },
      erreur: (m) => { setEcoute(false); setErreurMicro(m); },
    });
  }

  return (
    <div className="fixed bottom-24 right-3 z-40 flex flex-col items-end gap-3 sm:right-6 lg:bottom-6" data-assistant>
      {ouvert && (
        <div id={`${id}-p`} role="dialog" aria-labelledby={`${id}-t`} aria-modal="false"
          className="apparition carte-claire w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl border p-5 shadow-2xl" style={{ borderColor: "var(--bord)" }}>
          <div className="flex items-start justify-between gap-3">
            <h2 id={`${id}-t`} className="text-lg font-semibold leading-tight">Adapter la page</h2>
            <button type="button" className="-mr-2 -mt-1 flex h-11 w-11 items-center justify-center rounded-full hover:bg-gris-fond" aria-label="Fermer l'assistant" onClick={() => setOuvert(false)}>✕</button>
          </div>
          <p className="mt-1 text-sm discret">Dites ou écrivez comment vous voulez lire cette fiche, ou posez une question sur le produit.</p>

          <form className="mt-4 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void envoyer(phrase); }}>
            {dictee && (
              <button type="button" onClick={micro} aria-pressed={ecoute} aria-label={ecoute ? "Arrêter la dictée" : "Parler à l'assistant"}
                className={`flex h-12 w-12 flex-none items-center justify-center rounded-full border ${ecoute ? "micro-actif" : ""}`} style={{ borderColor: "var(--bord)" }}>
                <svg aria-hidden="true" viewBox="0 0 20 20" className="h-6 w-6"><rect x="7" y="2" width="6" height="11" rx="3" fill="currentColor" /><path d="M4 9a6 6 0 0 0 12 0M10 15v3M7 18h6" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
              </button>
            )}
            <label htmlFor={`${id}-c`} className="sr-only">Votre demande</label>
            <input ref={champ} id={`${id}-c`} value={phrase} onChange={(e) => setPhrase(e.target.value)} maxLength={300} autoComplete="off"
              placeholder={ecoute ? "Je vous écoute…" : "ex. je débute, texte plus gros…"} className="champ min-w-0 flex-1" />
            <button type="submit" className="btn-secondaire !px-4 !py-2.5 text-sm" disabled={!phrase.trim() || attente}>{attente ? "…" : "OK"}</button>
          </form>
          {ecoute && <p className="mt-2 text-sm font-semibold" role="status">Je vous écoute… la demande part à la fin de la phrase.</p>}
          {erreurMicro && <p className="mt-2 text-sm" role="alert">{erreurMicro}</p>}

          {!retour && !attente && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Exemples de demandes">
              {EXEMPLES.map((x) => <li key={x}><button type="button" className="puce text-xs" onClick={() => void envoyer(x)}>{x}</button></li>)}
            </ul>
          )}

          <div aria-live="polite" className="mt-4">
            {attente && <p className="text-sm discret">J'adapte la page…</p>}
            {retour && (
              <div className="reponse apparition">
                <p className="text-xs discret">Vous : « {retour.demande} »</p>
                {retour.lignes.map((l, k) => <p key={k} className={k === 0 ? "mt-1 font-semibold" : "mt-1 text-sm"}>{l}</p>)}
                {retour.citations.map((c) => <p key={c} className="citation mt-2 text-sm">« {c} »</p>)}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  {retour.avant && <button type="button" className="lien" onClick={annuler}>Annuler</button>}
                  {retour.dit && lectureDisponible() && <button type="button" className="lien" onClick={() => lireAVoixHaute(retour.dit)}>Réécouter</button>}
                  <span className="text-xs discret">{retour.source === "ia" ? "Compris par l'IA, appliqué et vérifié par la page" : "Compris sans IA (mots-clés)"}</span>
                </div>
              </div>
            )}
          </div>

          {lectureDisponible() && (
            <label className="mt-4 flex items-center justify-between gap-3 text-sm">Réponses à voix haute
              <input type="checkbox" checked={voix} onChange={(e) => { setVoix(e.target.checked); if (!e.target.checked) speechSynthesis.cancel(); }} className="h-5 w-5 accent-[#3643BA]" />
            </label>
          )}
          {dictee && <p className="mt-2 text-xs discret">Micro : reconnaissance vocale du navigateur (sur Chrome, le son est traité par Google). Rien n'est enregistré par la page.</p>}
        </div>
      )}
      <button type="button" aria-expanded={ouvert} aria-controls={ouvert ? `${id}-p` : undefined} onClick={() => setOuvert(!ouvert)}
        className="flex h-14 items-center gap-2 rounded-full bg-cobalt px-5 font-semibold text-white shadow-xl hover:brightness-110">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5"><rect x="7" y="2" width="6" height="11" rx="3" fill="currentColor" /><path d="M4 9a6 6 0 0 0 12 0M10 15v3M7 18h6" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
        {ouvert ? "Fermer" : <><span className="sm:hidden">Adapter</span><span className="hidden sm:inline">Adapter la page</span></>}
      </button>
    </div>
  );
}

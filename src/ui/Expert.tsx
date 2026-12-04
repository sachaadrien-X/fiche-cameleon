/**
 * « Demander à l'expert » : question libre, réponse de l’IA d’après la seule fiche (skill expert-produit),
 * affichée seulement si elle passe la vérification (citations mot pour mot, nombres présents dans la fiche).
 * Disponible avec le serveur de développement et une clé d'API ; sinon la page le dit et garde les questions suggérées.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { noter } from "../mesure/journal";
import { useFiche } from "../blocks/contexte";
import { identiteIA } from "../data/produits";
import { Etiquette } from "../blocks/commun";
import { ficheTexte } from "../ia/fiche";
import { casseLisible, verifierReponse, type ReponseExpert, type Verdict } from "../ia/verification";
import { Ecouter, PasDeReponse } from "./ResumeIA";
import { dicteeDisponible, dicter } from "./voix";

type Etat =
  | { t: "repos" }
  | { t: "attente"; question: string }
  | { t: "reponse"; question: string; r: ReponseExpert }
  | { t: "ecartee"; question: string; verdict: Verdict }
  | { t: "indisponible" | "erreur" | "refus" | "limite"; question: string };

export function Expert() {
  const { produit, niveau } = useFiche();
  const id = useId();
  const [question, setQuestion] = useState("");
  const [etat, setEtat] = useState<Etat>({ t: "repos" });
  const fiche = useMemo(() => ficheTexte(produit.raw), [produit]);
  const requete = useRef(0);
  const [micro, setMicro] = useState<"repos" | "ecoute">("repos");
  const [erreurMicro, setErreurMicro] = useState("");
  const arretMicro = useRef<(() => void) | null>(null);
  const [dictee, setDictee] = useState(false);
  useEffect(() => { setDictee(dicteeDisponible()); return () => arretMicro.current?.(); }, []);

  function ecouter() {
    if (micro === "ecoute") { arretMicro.current?.(); return; }
    setErreurMicro("");
    setMicro("ecoute");
    arretMicro.current = dicter({
      partiel: (t) => setQuestion(t),
      fin: (t) => {
        setMicro("repos");
        arretMicro.current = null;
        if (t.trim()) { noter("question_vocale", produit.id); void envoyer(t.trim()); }
      },
      erreur: (m) => { setMicro("repos"); setErreurMicro(m); },
    });
  }

  async function demander(e: React.FormEvent) {
    e.preventDefault();
    await envoyer(question.trim());
  }

  async function envoyer(q: string) {
    if (!q || etat.t === "attente") return;
    const n = ++requete.current;
    setEtat({ t: "attente", question: q });
    try {
      const res = await fetch("/api/expert", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...identiteIA(produit), question: q, niveau }) });
      if (n !== requete.current) return;
      if (res.status === 429) { noter("expert_sans_reponse", produit.id, "limite"); return setEtat({ t: "limite", question: q }); }
      if (res.status === 404 || res.status === 503) { noter("expert_sans_reponse", produit.id, "indisponible"); return setEtat({ t: "indisponible", question: q }); }
      const corps = await res.json();
      if (!res.ok) { noter("expert_sans_reponse", produit.id, corps.erreur ?? String(res.status)); return setEtat({ t: corps.erreur === "refus" ? "refus" : "erreur", question: q }); }
      const r = corps as ReponseExpert;
      const verdict = verifierReponse(r, fiche, q);
      noter(verdict.ok ? "expert_affichee" : "expert_ecartee", produit.id, verdict.ok ? (r.dans_la_fiche ? "dans la fiche" : "hors fiche") : verdict.problemes[0]);
      setEtat(verdict.ok ? { t: "reponse", question: q, r } : { t: "ecartee", question: q, verdict });
    } catch {
      if (n === requete.current) setEtat({ t: "indisponible", question: q });
    }
  }

  return (
    <div className="mt-8">
      <form onSubmit={demander} className="flex flex-wrap items-end gap-3">
        <label htmlFor={`${id}-q`} className="w-full text-sm font-semibold">Une autre question ? Demandez à l'expert</label>
        <input id={`${id}-q`} value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={300} autoComplete="off"
          placeholder={produit.id === "velo-grvl-af" ? "ex. Puis-je monter des garde-boue ?" : produit.id === "chaussettes-rs100" ? "ex. Est-ce qu'elles conviennent au padel ?" : "ex. Comment l'entretenir ?"}
          className="champ min-w-0 flex-1" aria-describedby={`${id}-aide`} />
        {dictee && (
          <button type="button" onClick={ecouter} aria-pressed={micro === "ecoute"}
            aria-label={micro === "ecoute" ? "Arrêter la dictée" : "Poser la question à la voix"}
            className={`btn-secondaire !px-3 !py-2.5 text-sm ${micro === "ecoute" ? "micro-actif" : ""}`}>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5"><rect x="7" y="2" width="6" height="11" rx="3" fill="currentColor" /><path d="M4 9a6 6 0 0 0 12 0M10 15v3M7 18h6" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
          </button>
        )}
        <button type="submit" className="btn-secondaire !py-2.5 text-sm" disabled={!question.trim() || etat.t === "attente"}>
          {etat.t === "attente" ? "Réponse…" : "Demander"}
        </button>
        <p id={`${id}-aide`} className="w-full text-xs discret">Réponse rédigée par IA d'après la seule fiche produit, vérifiée avant affichage. N'indiquez pas d'informations personnelles.
          {dictee && " Micro : la dictée utilise la reconnaissance vocale du navigateur (sur Chrome, le son est traité par Google) ; la page n'enregistre rien."}</p>
        {micro === "ecoute" && <p className="w-full text-sm font-semibold" role="status">Je vous écoute… parlez, la question part à la fin de la phrase.</p>}
        {erreurMicro && <p className="w-full text-sm" role="alert">{erreurMicro}</p>}
      </form>

      <div aria-live="polite" className="mt-4">
        {etat.t === "attente" && <p className="text-sm discret">L'expert lit la fiche…</p>}
        {etat.t === "reponse" && (
          <div className="reponse apparition">
            <p className="font-semibold">{etat.question}</p>
            {!etat.r.dans_la_fiche && <p className="mt-1 font-semibold">L'IA ne peut pas répondre à cette question : la fiche produit ne donne pas cette information.</p>}
            {(etat.r.dans_la_fiche || !/ne (?:le |la |les )?pr[ée]cise pas\.?$/i.test(etat.r.reponse.trim())) && <p className="mt-1">{casseLisible(etat.r.reponse)}</p>}
            {etat.r.citations.map((c) => <p key={c} className="citation mt-2">« {casseLisible(c)} »</p>)}
            {etat.r.conseil?.trim() && <p className="mt-2 text-sm">{etat.r.conseil.trim()} <Etiquette>Conseil général</Etiquette></p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs discret">
              <Etiquette>{etat.r.dans_la_fiche ? "Réponse IA · vérifiée" : "Information absente de la fiche"}</Etiquette>
              <Ecouter texte={[etat.r.dans_la_fiche ? "" : "L'IA ne peut pas répondre à cette question : la fiche ne donne pas cette information.", casseLisible(etat.r.reponse), ...etat.r.citations.map((c) => `La fiche indique : ${casseLisible(c)}`), etat.r.conseil?.trim() ?? ""].filter(Boolean).join(" ")} libelle="Écouter la réponse" />
              <details className="inline">
                <summary className="lien cursor-pointer">Comment c'est vérifié</summary>
                <span className="mt-1 block max-w-prose">
                  {etat.r.dans_la_fiche
                    ? "Chaque citation a été retrouvée dans la fiche, et chaque chiffre de la réponse figure dans une citation, avec la même unité. Aucune marque absente de la fiche."
                    : "La fiche ne contient pas l'information : rien n'est affirmé sur le produit."}
                  {" "}Le conseil général, s'il y en a un, ne contient ni chiffre ni marque. Rédigé par {etat.r.modele}.
                </span>
              </details>
            </div>
          </div>
        )}
        {etat.t === "ecartee" && (
          <PasDeReponse quoi="répondre à cette question de façon sûre" raison={`« ${etat.question} » : la réponse proposée n'a pas passé la vérification (chiffres, noms et citations comparés à la fiche), elle n'est donc pas affichée.`}
            suite="Essayez de reformuler, ou choisissez une des questions ci-dessus, lues directement dans la fiche." />
        )}
        {etat.t === "indisponible" && <PasDeReponse quoi="répondre pour le moment" raison="L'expert IA n'est pas joignable sur cette version de la page." suite="Les questions ci-dessus restent lues directement dans la fiche." />}
        {etat.t === "refus" && <PasDeReponse quoi="répondre à cette question" raison={`« ${etat.question} » ne porte pas sur ce produit : l'expert ne répond qu'à partir de la fiche.`} suite="Posez une question sur ce produit : taille, usage, entretien, caractéristiques…" />}
        {etat.t === "limite" && <PasDeReponse quoi="répondre tout de suite" raison="Beaucoup de questions ont été posées depuis cet appareil : l'expert IA est limité pour rester gratuit." suite="Réessayez dans quelques minutes ; les questions ci-dessus restent lues directement dans la fiche." />}
        {etat.t === "erreur" && <PasDeReponse quoi="répondre pour le moment" raison="Le service n'a pas répondu." suite="Réessayez dans un instant." />}
      </div>
    </div>
  );
}

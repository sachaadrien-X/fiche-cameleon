/**
 * « Demander à l'expert » : question libre, réponse de l’IA d’après la seule fiche (skill expert-produit),
 * affichée seulement si elle passe la vérification (citations mot pour mot, nombres présents dans la fiche).
 * Disponible avec le serveur de développement et une clé d'API ; sinon la page le dit et garde les questions suggérées.
 */
import { useId, useMemo, useRef, useState } from "react";
import { noter } from "../mesure/journal";
import { useFiche } from "../blocks/contexte";
import { Etiquette } from "../blocks/commun";
import { ficheTexte } from "../ia/fiche";
import { casseLisible, verifierReponse, type ReponseExpert, type Verdict } from "../ia/verification";

type Etat =
  | { t: "repos" }
  | { t: "attente"; question: string }
  | { t: "reponse"; question: string; r: ReponseExpert }
  | { t: "ecartee"; question: string; verdict: Verdict }
  | { t: "indisponible" | "erreur" | "refus"; question: string };

export function Expert() {
  const { produit, niveau } = useFiche();
  const id = useId();
  const [question, setQuestion] = useState("");
  const [etat, setEtat] = useState<Etat>({ t: "repos" });
  const fiche = useMemo(() => ficheTexte(produit.raw), [produit]);
  const requete = useRef(0);

  async function demander(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || etat.t === "attente") return;
    const n = ++requete.current;
    setEtat({ t: "attente", question: q });
    try {
      const res = await fetch("/api/expert", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ produit: produit.id, question: q, niveau }) });
      if (n !== requete.current) return;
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
          placeholder={produit.faits.pression.valeur ? "ex. Puis-je monter des garde-boue ?" : "ex. Est-ce qu'elles conviennent au padel ?"}
          className="champ min-w-0 flex-1" aria-describedby={`${id}-aide`} />
        <button type="submit" className="btn-secondaire !py-2.5 text-sm" disabled={!question.trim() || etat.t === "attente"}>
          {etat.t === "attente" ? "Réponse…" : "Demander"}
        </button>
        <p id={`${id}-aide`} className="w-full text-xs discret">Réponse rédigée par IA d'après la seule fiche produit, vérifiée avant affichage. N'indiquez pas d'informations personnelles.</p>
      </form>

      <div aria-live="polite" className="mt-4">
        {etat.t === "attente" && <p className="text-sm discret">L'expert lit la fiche…</p>}
        {etat.t === "reponse" && (
          <div className="reponse apparition">
            <p className="font-semibold">{etat.question}</p>
            <p className="mt-1">{casseLisible(etat.r.reponse)}</p>
            {etat.r.citations.map((c) => <p key={c} className="citation mt-2">« {casseLisible(c)} »</p>)}
            {etat.r.conseil?.trim() && <p className="mt-2 text-sm">{etat.r.conseil.trim()} <Etiquette>Conseil général</Etiquette></p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs discret">
              <Etiquette>{etat.r.dans_la_fiche ? "Réponse IA · vérifiée" : "La fiche ne le précise pas"}</Etiquette>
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
          <div className="reponse apparition">
            <p className="font-semibold">{etat.question}</p>
            <p className="mt-1">La réponse de l'IA n'a pas passé la vérification, elle n'est donc pas affichée. Essayez de reformuler, ou utilisez les questions ci-dessus, lues directement dans la fiche.</p>
            <details className="mt-2 text-xs discret"><summary className="lien cursor-pointer">Pourquoi</summary><ul className="mt-1 list-disc pl-5">{etat.verdict.problemes.map((p) => <li key={p}>{p}</li>)}</ul></details>
          </div>
        )}
        {etat.t === "indisponible" && <p className="text-sm">L'expert IA n'est pas disponible sur cette version (aucune clé d'API configurée). Les questions ci-dessus restent lues dans la fiche.</p>}
        {etat.t === "refus" && <p className="text-sm">L'expert ne peut pas répondre à cette question. Elle doit porter sur ce produit.</p>}
        {etat.t === "erreur" && <p className="text-sm">L'expert n'a pas pu répondre. Réessayez dans un instant.</p>}
      </div>
    </div>
  );
}

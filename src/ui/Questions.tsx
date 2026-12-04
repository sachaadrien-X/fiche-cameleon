/** Piste 4 : questions suggérées en puces, réponses lues dans la fiche. */
import { useId, useMemo, useState } from "react";
import { useFiche } from "../blocks/contexte";
import { Etiquette } from "../blocks/commun";
import { questions, type Question } from "./suggestions";
import { Expert } from "./Expert";
import { ResumeIA } from "./ResumeIA";
import { casseLisible } from "../ia/verification";

export function Questions() {
  const { produit, composition, contexte, niveau, selection, signaler, detection } = useFiche();
  // Les réponses déjà remontées par « D'après votre visite » ne sont pas proposées deux fois.
  const exclure = useMemo(() => detection?.interets.map((i) => i.question) ?? [], [detection]);
  const liste = useMemo(() => questions(produit, composition.page, contexte, niveau, selection.taille, selection.modele, { exclure }),
    [produit, composition.page, contexte, niveau, selection.taille, selection.modele, exclure]);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const id = useId();
  const q = liste.find((x) => x.id === ouverte) ?? null;

  function choisir(qid: string) {
    const x = liste.find((y) => y.id === qid)!;
    if (ouverte !== qid && x.signal) signaler(x.signal, "Questions");
    setOuverte(ouverte === qid ? null : qid);
  }

  return (
    <section aria-labelledby={`${id}-t`} className="chapitre" data-bloc="Questions">
      <h2 id={`${id}-t`} className="titre-chapitre">Vous vous demandez peut-être</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {liste.map((x) => (
          <li key={x.id}>
            <button type="button" className="choix" aria-expanded={ouverte === x.id} aria-controls={`${id}-r`} onClick={() => choisir(x.id)}>
              {x.question}
            </button>
          </li>
        ))}
      </ul>
      <div id={`${id}-r`} aria-live="polite" className="mt-5">
        {q && (
          <div key={q.id} className="reponse apparition">
            <p className="font-semibold">{q.question}</p>
            <CorpsReponse q={q} />
            {q.action === "taille" && (
              <button type="button" className="btn-secondaire mt-3 text-sm" onClick={() => {
                const el = document.querySelector<HTMLInputElement>("[data-saisie-taille]");
                el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
                el?.focus({ preventScroll: true });
              }}>Calculer ma taille</button>
            )}
            <p className="mt-3 text-xs discret">{q.source.startsWith("glossaire") ? "Définition de l'équipe, terme repéré dans la fiche" : "D'après la fiche produit"}</p>
          </div>
        )}
      </div>
      <ResumeIA />
      <Expert />
    </section>
  );
}

/** Réponse lue dans la fiche : texte, citation mot pour mot, liste ou tableau, conseil général étiqueté. */
export function CorpsReponse({ q }: { q: Question }) {
  return (
    <>
    <p className="mt-1">{q.reponse}</p>
    {q.citation && <p className="citation mt-2">« {casseLisible(q.citation)} »</p>}
    {q.liste && <ul className="mt-2 space-y-0.5 text-sm">{q.liste.map((l) => <li key={l}>{l}</li>)}</ul>}
    {q.tableau && (
      <table className="mt-2 w-full max-w-md text-left text-sm tabular-nums">
        <tbody>{q.tableau.map(([a, b]) => <tr key={a} style={{ borderTop: "1px solid var(--bord)" }}><th scope="row" className="py-1 pr-4 font-normal discret">{a}</th><td className="font-semibold">{b}</td></tr>)}</tbody>
      </table>
    )}
    {q.conseil && <p className="mt-2 text-sm">{q.conseil} <Etiquette>Conseil général</Etiquette></p>}
    </>
  );
}

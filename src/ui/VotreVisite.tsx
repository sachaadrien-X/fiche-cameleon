/**
 * « D'après votre visite » : remonte, en tête de fiche, les réponses de CE produit qui correspondent
 * à ce que l'internaute a déjà regardé ou cherché (historique de démo, avec accord).
 * Pas de recommandation d'autres articles. Chaque élément dit d'où il vient.
 * Résumé en 2 phrases rédigé par IA, affiché seulement s'il passe la vérification ; sinon texte de l'équipe.
 */
import { useId, useMemo } from "react";
import { useFiche } from "../blocks/contexte";
import { Etiquette } from "../blocks/commun";
import { composer } from "../engine/engine";
import { aDesDonnees } from "../profil/profil";
import { dossier, resume } from "../ia/ia";
import { casseLisible } from "../ia/verification";
import { CorpsReponse } from "./Questions";
import { VenirDeLaRoute } from "./VenirDeLaRoute";
import { questions } from "./suggestions";

const NOM_NIVEAU = { debutant: "explications simples", neutre: "standard", expert: "détails techniques" } as const;

export function VotreVisite({ desactiver }: { desactiver: () => void }) {
  const { produit, composition, contexte, niveau, selection, detection } = useFiche();
  const id = useId();
  // Réponses affichées : lues pour la sélection en cours (coloris, taille, terrain).
  const reponses = useMemo(() => questions(produit, composition.page, contexte, niveau, selection.taille, selection.modele, { tout: true }),
    [produit, composition.page, contexte, niveau, selection.taille, selection.modele]);
  // Dossier de l'IA : construit avec les paramètres fixes de la génération (src/ia/dossiers.test.ts), pour que l'empreinte corresponde.
  const res = useMemo(() => {
    if (!detection?.interets.length) return null;
    const reps = questions(produit, composer(produit.faits, "neutre", "standard").page, detection.contexte?.id ?? null,
      detection.niveau?.niveau ?? "neutre", null, undefined, { tout: true });
    return resume(dossier(produit, detection, reps), detection, reps);
  }, [produit, detection]);
  if (!aDesDonnees(detection)) return null;

  const repris = [
    detection.contexte && contexte === detection.contexte.id && { lib: "pratique ajustée", origine: detection.contexte.origine },
    detection.niveau && { lib: `niveau « ${NOM_NIVEAU[detection.niveau.niveau]} »`, origine: detection.niveau.origine },
    detection.taille && { lib: "taille proposée près du choix de taille", origine: detection.taille.origine },
  ].filter(Boolean) as { lib: string; origine: string }[];

  return (
    <section aria-labelledby={`${id}-t`} className="chapitre" data-bloc="VotreVisite">
      <p className="surtitre mb-2">D'après votre visite</p>
      <h2 id={`${id}-t`} className="titre-chapitre">Ce qui vous intéressait, sur ce produit</h2>

      {res && (
        <div className="mt-4">
          <p className="text-lg leading-relaxed">{casseLisible(res.texte)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {res.origine === "ia" ? <Etiquette>Résumé IA · vérifié</Etiquette> : <Etiquette>Texte de l'équipe</Etiquette>}
            {res.origine === "ia" && (
              <details className="inline">
                <summary className="lien cursor-pointer">Comment c'est vérifié</summary>
                <p className="mt-2 max-w-prose discret">
                  Rédigé par {res.modele} à partir des seuls faits ci-dessous. Avant l'affichage, chaque nombre et chaque citation
                  ont été retrouvés dans la fiche, sans formule promotionnelle. Si un contrôle échoue, c'est le texte de l'équipe qui s'affiche.
                  L'IA ne choisit ni ce qui apparaît ni dans quel ordre : c'est le moteur.
                </p>
              </details>
            )}
          </div>
        </div>
      )}

      {detection.interets.length > 0 && (
        <ul className="mt-6 space-y-4">
          {detection.interets.map((i) => {
            const q = reponses.find((x) => x.id === i.question);
            if (!q) return null;
            return (
              <li key={i.question} className="reponse">
                <h3 className="font-semibold">{q.question}</h3>
                <CorpsReponse q={q} />
              </li>
            );
          })}
        </ul>
      )}
      {detection.interets.length > 0 && (
        <p className="mt-3 text-xs discret">
          Réponses tirées de la fiche produit, remontées car {[...new Set(detection.interets.map((i) => i.origine))].join(" ; ")}.
        </p>
      )}

      <VenirDeLaRoute />

      {repris.length > 0 && (
        <ul className="mt-5 space-y-1 text-sm">
          {repris.map((r) => <li key={r.lib}><span className="font-semibold">{r.lib.charAt(0).toUpperCase() + r.lib.slice(1)}</span> <span className="discret">· {r.origine}</span></li>)}
        </ul>
      )}

      <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs discret">
        <Etiquette ton="demo">Démo</Etiquette>
        <span>Historique simulé « {detection.profil.libelle} » : aucune vraie donnée n'est lue ni envoyée.</span>
        <button type="button" className="lien" onClick={desactiver}>Ne plus utiliser l'historique</button>
      </p>
    </section>
  );
}

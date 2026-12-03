/**
 * « Vous venez de la route ? » : affiché seulement si l'historique (démo) montre un vélo de route regardé
 * et que la fiche est celle d'un vélo. Deux colonnes qui ne se mélangent pas :
 * - « Sur ce vélo » : phrase de la fiche, mot pour mot (si la phrase n'est pas trouvée, la ligne disparaît) ;
 * - « Sur un vélo de route, en général » : repère général de l'équipe, sans IA, sans chiffre du produit.
 * Pas de recommandation d'un autre article.
 */
import { useId } from "react";
import { useFiche } from "../blocks/contexte";
import { Etiquette } from "../blocks/commun";
import { phraseDeLaFiche } from "../blocks/savoir";
import { categorieDe } from "../profil/profil";

const LIGNES: { sujet: string; motif: RegExp; repere: string }[] = [
  { sujet: "Pneus", motif: /cadre accepte des pneus/i, repere: "Pneus souvent plus étroits, pensés pour l'asphalte : moins d'accroche sur les chemins." },
  { sujet: "Transmission", motif: /transmission .*mono plateau/i, repere: "Souvent deux plateaux à l'avant : des écarts plus fins entre les vitesses." },
  { sujet: "Cintre", motif: /flare/i, repere: "Cintre généralement sans évasement : position plus regroupée." },
  { sujet: "Pédales", motif: /pédales automatiques/i, repere: "Beaucoup de cyclistes sur route roulent déjà avec des pédales automatiques." },
];

export function VenirDeLaRoute() {
  const { produit, detection } = useFiche();
  const id = useId();
  const route = detection?.profil.vus.some((x) => x.categorie === "velo" && /route/i.test(x.nom));
  if (!route || categorieDe(produit) !== "velo") return null;
  const lignes = LIGNES.map((l) => ({ ...l, fiche: phraseDeLaFiche(produit.raw, l.motif) })).filter((l) => l.fiche);
  if (lignes.length < 2) return null;
  return (
    <div className="mt-8" data-bloc="VenirDeLaRoute">
      <h3 id={`${id}-t`} className="font-semibold">Vous venez de la route ? Ce qui change ici</h3>
      <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-labelledby={`${id}-t`}>
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="discret text-xs">
              <th scope="col" className="py-2 pr-4 font-normal">Sujet</th>
              <th scope="col" className="py-2 pr-4 font-normal">Sur ce vélo · phrase de la fiche</th>
              <th scope="col" className="py-2 font-normal">Sur un vélo de route, en général</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.sujet} className="align-top" style={{ borderTop: "1px solid var(--bord)" }}>
                <th scope="row" className="py-3 pr-4 font-semibold">{l.sujet}</th>
                <td className="py-3 pr-4">« {l.fiche} »</td>
                <td className="py-3 discret">{l.repere}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs discret">
        <Etiquette>Repère général de l'équipe</Etiquette>
        <span>La colonne de droite n'est pas une donnée de ce produit ni d'un autre article : c'est un repère d'usage, écrit sans IA.</span>
      </p>
    </div>
  );
}

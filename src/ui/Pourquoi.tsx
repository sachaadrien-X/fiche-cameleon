/** F5.1 « Comment cette page a été composée » : axes, blocs retenus ou écartés, raison, faits et chemins JSON. */
import { marges } from "../engine/engine";
import { useFiche } from "../blocks/contexte";
import { LIBELLES } from "./libelles";
import { LIBELLE_EVENEMENT, useJournal, vider } from "../mesure/journal";
import type { PrefNiveau } from "./Reglages";

const AXES: Record<string, string> = {
  T: "Technicité", E: "Engagement (prix)", S: "Criticité de la taille", D: "Cycle de vie", C: "Contexte d'usage",
};
const NOM_NIVEAU = { debutant: "explications simples", neutre: "standard", expert: "détails techniques" } as const;

export function Pourquoi({ pref, ajoutes }: { pref: PrefNiveau; ajoutes: string[] }) {
  const { composition, produit, niveau, detection } = useFiche();
  const m = marges(produit.faits);
  const journal = useJournal();
  return (
    <section className="chapitre" aria-labelledby="pq-titre">
      <details className="accordeon" id="pourquoi">
        <summary><span id="pq-titre" className="text-base">Coulisses : comment cette page a été composée</span></summary>
        <div className="space-y-8 pb-4 text-sm">
          <section aria-labelledby="pq-axes">
            <h3 id="pq-axes" className="font-semibold">Ce que le moteur a lu dans le produit</h3>
            <ul className="mt-3 space-y-2">
              {Object.entries(composition.axes).map(([k, x]) => (
                <li key={k} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3rem] items-center gap-3">
                  <span>{AXES[k]}</span>
                  <span className="h-1.5 rounded-full bg-gris-fond" aria-hidden="true"><span className="block h-1.5 rounded-full bg-cobalt" style={{ width: `${Math.round(x * 100)}%` }} /></span>
                  <span className="tabular-nums">{x.toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3">
              Niveau de détail : <strong>{NOM_NIVEAU[niveau]}</strong>{" "}
              {pref === "auto" ? <>(déduit de votre lecture{detection?.niveau ? " et de votre historique" : ""} ; jamais demandé)</> : <>(choisi dans Affichage)</>}
              {" "}· places réservées au niveau : <strong>{composition.nNiveau}</strong>
              {ajoutes.length > 0 && <> · ajoutés d'après la lecture : <strong>{ajoutes.map((b) => LIBELLES[b] ?? b).join(", ")}</strong></>}
              {detection && <> · historique de démo « {detection.profil.libelle} » : {[
                detection.interets.length ? `${detection.interets.length} réponse(s) remontée(s)` : "",
                detection.niveau ? `niveau de départ ${NOM_NIVEAU[detection.niveau.niveau]}` : "",
                detection.contexte ? "pratique pré-réglée" : "",
                detection.taille ? "taille proposée" : "",
              ].filter(Boolean).join(", ")} (règles fixes, sans IA)</>}
              {m.niveau_de_justesse && <> · <strong>de justesse</strong> : la technicité ({m.T}) est à {m.distance_seuil_niveau} d'un seuil de niveau.</>}
            </p>
          </section>
          <section aria-labelledby="pq-blocs" className="overflow-x-auto" tabIndex={0}>
            <h3 id="pq-blocs" className="font-semibold">Blocs candidats</h3>
            <table className="mt-2 w-full min-w-[640px] text-left">
              <caption className="sr-only">Décision du moteur pour chaque bloc</caption>
              <thead className="discret"><tr><th scope="col" className="py-1 pr-2 font-normal">Bloc</th><th scope="col" className="pr-2 font-normal">Score</th><th scope="col" className="pr-2 font-normal">Décision</th><th scope="col" className="font-normal">Faits lus (chemin JSON)</th></tr></thead>
              <tbody>
                {[...composition.trace].sort((a, b) => Number(b.retenu) - Number(a.retenu) || (b.score ?? -1) - (a.score ?? -1)).map((t) => (
                  <tr key={t.bloc} style={{ borderTop: "1px solid var(--bord)" }}>
                    <th scope="row" className="py-2 pr-2 font-semibold">{LIBELLES[t.bloc] ?? t.bloc}<span className="block text-xs font-normal discret">{t.type}</span></th>
                    <td className="pr-2 tabular-nums">{t.score ?? "—"}</td>
                    <td className="pr-2">
                      <span className={t.retenu ? "font-semibold text-succes" : ""}>{t.retenu ? "✓ " : ""}{t.raison}</span>
                      {t.marginal && <span className="ml-1 rounded bg-[#fff3c4] px-1.5 text-xs font-semibold">de justesse</span>}
                    </td>
                    <td className="text-xs">{Object.entries(t.faits).map(([k, f]) => <span key={k} className="block"><code>{f!.chemin}</code></span>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section aria-labelledby="pq-journal">
            <h3 id="pq-journal" className="font-semibold">Journal de mesure (local, rien n'est envoyé)</h3>
            <p className="mt-1 discret">Ce qu'un test A/B compterait (plan : docs/plan-de-mesure.md). Les événements restent dans cet onglet.</p>
            {journal.length === 0
              ? <p className="mt-3 discret">Aucun événement pour l'instant : choisissez une taille, ajoutez au panier ou posez une question à l'expert.</p>
              : (
                <>
                  <ol className="mt-3 space-y-1 text-xs">
                    {journal.map((e) => (
                      <li key={e.t + e.type + (e.detail ?? "")} className="flex flex-wrap gap-x-2">
                        <span className="tabular-nums discret">{new Date(e.t).toLocaleTimeString("fr-FR")}</span>
                        <span className="font-semibold">{LIBELLE_EVENEMENT[e.type]}</span>
                        <span className="discret">{e.produit}{e.detail ? ` · ${e.detail}` : ""}</span>
                      </li>
                    ))}
                  </ol>
                  <button type="button" className="lien mt-2 text-xs" onClick={vider}>Vider le journal</button>
                </>
              )}
          </section>
          <p className="text-xs discret">Moteur déterministe : même produit et même niveau donnent toujours la même page. Règles et seuils dans le cahier des charges (§5).</p>
        </div>
      </details>
    </section>
  );
}

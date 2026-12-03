/** F5.1 « Comment cette page a été composée » : axes, blocs retenus ou écartés, raison, faits et chemins JSON. */
import { marges } from "../engine/engine";
import { useFiche } from "../blocks/contexte";
import { LIBELLES } from "./libelles";
import type { PrefNiveau } from "./Reglages";

const AXES: Record<string, string> = {
  T: "Technicité", E: "Engagement (prix)", S: "Criticité de la taille", D: "Cycle de vie", C: "Contexte d'usage",
};
const NOM_NIVEAU = { debutant: "explications simples", neutre: "standard", expert: "détails techniques" } as const;

export function Pourquoi({ pref, ajoutes }: { pref: PrefNiveau; ajoutes: string[] }) {
  const { composition, produit, niveau } = useFiche();
  const m = marges(produit.faits);
  return (
    <section className="chapitre" aria-labelledby="pq-titre">
      <details className="accordeon" id="pourquoi">
        <summary><span id="pq-titre" className="text-base">Comment cette page a été composée</span></summary>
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
              {pref === "auto" ? <>(déduit de votre lecture : détails ouverts et questions posées ; jamais demandé)</> : <>(choisi dans Affichage)</>}
              {" "}· places réservées au niveau : <strong>{composition.nNiveau}</strong>
              {ajoutes.length > 0 && <> · ajoutés d'après la lecture : <strong>{ajoutes.map((b) => LIBELLES[b] ?? b).join(", ")}</strong></>}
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
          <p className="text-xs discret">Moteur déterministe : même produit et même niveau donnent toujours la même page. Règles et seuils dans le cahier des charges (§5).</p>
        </div>
      </details>
    </section>
  );
}

/**
 * « La fiche, à votre niveau » : le contenu du fabricant RÉÉCRIT par l'IA selon le niveau de lecture.
 * - débutant : chaque section expliquée simplement (jargon expliqué entre parenthèses) ;
 * - expert : fiche technique condensée (spécifications et chiffres exacts) ;
 * Sans choix (niveau standard), seuls les deux boutons s'affichent : le texte du fabricant est déjà dans la page.
 * Recliquer le bouton actif revient au texte du fabricant.
 * Le niveau vient du moteur (signaux de lecture) ou du choix de l'internaute : jamais de l'IA.
 * Textes pré-générés (src/ia/lecture.json) puis revérifiés ici, section par section ; si le cache manque et que
 * le serveur de développement tourne, la réécriture est demandée en direct (/api/lecture) et vérifiée de la même façon.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { useFiche } from "../blocks/contexte";
import { identiteIA } from "../data/produits";
import { Etiquette } from "../blocks/commun";
import type { Niveau } from "../engine/config";
import cache from "../ia/lecture.json";
import { cleLecture, lectureVerifiee, sections, texteSections, type EntreeLecture, type Lecture, type NiveauLecture } from "../ia/lecture";
import { empreinte } from "../ia/verification";
import { noter } from "../mesure/journal";

const CHOIX: [Niveau, string][] = [["debutant", "Expliquée simplement"], ["expert", "Version technique"]];
const VISIBLES = 4;

export function LectureAdaptee({ choisir }: { choisir: (n: Niveau) => void }) {
  const { produit, niveau } = useFiche();
  const id = useId();
  const src = useMemo(() => sections(produit.raw), [produit]);
  const [direct, setDirect] = useState<Record<string, EntreeLecture | "attente" | "echec">>({});
  const [tout, setTout] = useState(false);
  const n = niveau === "neutre" ? null : (niveau as NiveauLecture);
  const cle = n ? cleLecture(produit.id, n) : "";
  const enCache = n ? lectureVerifiee(src, (cache as Record<string, EntreeLecture>)[cle], n) : null;
  const vivant = direct[cle];
  const lecture: Lecture | null = enCache ?? (vivant && typeof vivant === "object" ? lectureVerifiee(src, vivant, n ?? undefined) : null);

  // Cache absent ou périmé (fiche modifiée) : réécriture en direct, si le serveur de développement est là.
  useEffect(() => {
    if (!n || enCache || direct[cle]) return;
    setDirect((d) => ({ ...d, [cle]: "attente" }));
    fetch("/api/lecture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...identiteIA(produit), niveau: n }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((r: { modele: string; sections: EntreeLecture["sections"] }) =>
        setDirect((d) => ({ ...d, [cle]: { modele: r.modele, sections: r.sections, empreinte: empreinte(texteSections(src)) } })))
      .catch(() => setDirect((d) => ({ ...d, [cle]: "echec" })));
  }, [n, cle, enCache, direct, produit.id, src]);

  useEffect(() => { setTout(false); }, [cle]);
  useEffect(() => { if (lecture) noter("lecture_ia", produit.id, `${n} : ${lecture.sections.length} sections, ${lecture.ecartees} écartées`); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cle, !!lecture]);

  const liste = lecture ? (tout ? lecture.sections : lecture.sections.slice(0, VISIBLES)) : [];
  return (
    <section aria-labelledby={`${id}-t`} className="chapitre" data-bloc="LectureAdaptee">
      <p className="surtitre mb-2">La fiche, à votre niveau</p>
      <h2 id={`${id}-t`} className="titre-chapitre">
        {n === "debutant" ? "Expliquée simplement" : n === "expert" ? "Fiche technique condensée" : "Lire cette fiche autrement"}
      </h2>
      <div role="group" aria-label="Niveau de lecture de la fiche" className="mt-4 flex flex-wrap gap-2">
        {CHOIX.map(([k, lib]) => (
          <button key={k} type="button" aria-pressed={niveau === k} className="choix" onClick={() => choisir(niveau === k ? "neutre" : k)}>{lib}</button>
        ))}
        {n && <button type="button" className="lien min-h-[44px] px-2 text-sm" onClick={() => choisir("neutre")}>Revenir au texte du fabricant</button>}
      </div>
      {n && !lecture && (
        <p className="mt-4 text-sm discret" role="status">
          {vivant === "attente" ? "Réécriture en cours…" : "Réécriture indisponible pour le moment : le texte du fabricant reste affiché dans la page."}
        </p>
      )}

      {lecture && n === "debutant" && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {liste.map((s) => (
            <li key={s.id} className="rounded-lg bg-gris-fond p-4">
              <h3 className="font-semibold">{s.titre}</h3>
              <p className="mt-1 text-sm leading-relaxed">{s.texte}</p>
              <TexteFabricant s={s.origine} />
            </li>
          ))}
        </ul>
      )}
      {lecture && n === "expert" && (
        <div className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label="Fiche technique condensée, défilable">
          <table className="w-full min-w-[520px] text-left text-sm">
            <tbody>
              {liste.map((s) => (
                <tr key={s.id} className="align-top" style={{ borderTop: "1px solid var(--bord)" }}>
                  <th scope="row" className="w-1/3 py-3 pr-4 font-semibold">{s.titre}</th>
                  <td className="py-3">
                    <ul className="flex flex-wrap gap-x-3 gap-y-1">{s.texte.split(/\s+·\s+/).map((x) => <li key={x} className="tabular-nums">{x}</li>)}</ul>
                    <TexteFabricant s={s.origine} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lecture && lecture.sections.length > VISIBLES && (
        <button type="button" className="lien mt-4 text-sm" aria-expanded={tout} onClick={() => setTout(!tout)}>
          {tout ? "Afficher moins" : `Voir les ${lecture.sections.length - VISIBLES} autres sections`}
        </button>
      )}
      {lecture && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <Etiquette>Réécrit par IA · vérifié</Etiquette>
          <details>
            <summary className="lien cursor-pointer">Comment c'est vérifié</summary>
            <p className="mt-2 max-w-prose discret">
              Réécrit par {lecture.modele}, section par section, à partir du seul texte du fabricant. Avant l'affichage, chaque nombre,
              chaque nom de marque ou de référence et chaque citation est retrouvé dans la section d'origine ; un texte promotionnel,
              trop long ou sans accents est refusé.{lecture.ecartees > 0 && ` ${lecture.ecartees} section(s) n'ont pas passé ces contrôles : elles ne sont pas réécrites.`}
              {" "}Le niveau vient de votre choix ou de votre lecture de la page, pas de l'IA.
            </p>
          </details>
        </div>
      )}
    </section>
  );
}

function TexteFabricant({ s }: { s: { titre: string; texte: string } }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="lien cursor-pointer">Texte du fabricant</summary>
      <div className="mt-1 space-y-1 discret">
        <p className="font-semibold">{s.titre}</p>
        {s.texte.split("\n").map((l, i) => <p key={i}>{l}</p>)}
      </div>
    </details>
  );
}

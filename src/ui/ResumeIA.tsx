/**
 * « Résumer ce produit » : sur demande, 3 à 5 points écrits par l'IA d'après la seule fiche, pour le niveau du lecteur.
 * Pré-générés (src/ia/resume.json, npm run ia:contenu resume) puis revérifiés ici ; à défaut, demandés en direct
 * (/api/resume, serveur de développement) et vérifiés de la même façon. Si rien ne passe, la page le dit clairement.
 */
import { useEffect, useMemo, useState } from "react";
import { useFiche } from "../blocks/contexte";
import { identiteIA } from "../data/produits";
import { Etiquette } from "../blocks/commun";
import cache from "../ia/resume.json";
import { ficheTexte } from "../ia/fiche";
import { cleResume, resumeVerifie, verifierResume, type EntreeResume, type NiveauResume, type Resume } from "../ia/resume";
import { casseLisible } from "../ia/verification";
import { noter } from "../mesure/journal";
import { lectureDisponible, lireAVoixHaute } from "./voix";

type Etat = { t: "ferme" } | { t: "attente" } | { t: "ok"; r: Resume & { modele: string } } | { t: "impossible"; raison: string };

export function ResumeIA() {
  const { produit, niveau } = useFiche();
  const fiche = useMemo(() => ficheTexte(produit.raw), [produit]);
  const n = niveau as NiveauResume;
  const [etat, setEtat] = useState<Etat>({ t: "ferme" });
  useEffect(() => { setEtat((e) => (e.t === "ferme" ? e : { t: "ferme" })); }, [produit.id, n]);

  async function resumer() {
    const enCache = resumeVerifie(fiche, (cache as Record<string, EntreeResume>)[cleResume(produit.id, n)], n);
    if (enCache) { noter("resume_ia", produit.id, `${n} : en cache`); return setEtat({ t: "ok", r: enCache }); }
    setEtat({ t: "attente" });
    try {
      const res = await fetch("/api/resume", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...identiteIA(produit), niveau: n }) });
      if (res.status === 429) { noter("resume_ia", produit.id, "limite"); return setEtat({ t: "impossible", raison: "Beaucoup de demandes ont été faites depuis cet appareil : l'IA est limitée pour rester gratuite. Réessayez dans quelques minutes." }); }
      if (!res.ok) throw new Error(String(res.status));
      const r = (await res.json()) as Resume & { modele: string };
      const v = verifierResume(r, fiche, n);
      noter("resume_ia", produit.id, v.ok ? `${n} : en direct` : `écarté : ${v.problemes[0]}`);
      setEtat(v.ok ? { t: "ok", r } : { t: "impossible", raison: "Le résumé proposé par l'IA n'a pas passé la vérification (chiffres, noms et citations comparés à la fiche) : il n'est pas affiché." });
    } catch {
      noter("resume_ia", produit.id, "indisponible");
      setEtat({ t: "impossible", raison: "L'IA n'est pas joignable sur cette version de la page." });
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondaire !py-2.5 text-sm" aria-expanded={etat.t === "ok"} disabled={etat.t === "attente"}
          onClick={() => (etat.t === "ok" ? setEtat({ t: "ferme" }) : resumer())}>
          {etat.t === "attente" ? "Résumé en cours…" : etat.t === "ok" ? "Masquer le résumé" : "Résumer ce produit avec l'IA"}
        </button>
        {etat.t === "ok" && <Ecouter texte={texteALire(etat.r)} libelle="Écouter le résumé" />}
      </div>
      <div aria-live="polite">
        {etat.t === "ok" && (
          <div className="reponse apparition mt-4">
            <p className="font-semibold">{n === "debutant" ? "Ce produit, en quelques mots" : n === "expert" ? "L'essentiel technique" : "Ce qu'il faut retenir"}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{etat.r.points.map((p) => <li key={p}>{p}</li>)}</ul>
            {etat.r.citations.map((c) => <p key={c} className="citation mt-2">« {casseLisible(c)} »</p>)}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs discret">
              <Etiquette>Résumé IA · vérifié</Etiquette>
              <details className="inline">
                <summary className="lien cursor-pointer">Comment c'est vérifié</summary>
                <span className="mt-1 block max-w-prose">
                  Rédigé par {etat.r.modele} d'après la seule fiche produit, pour le niveau de lecture de la page. Chaque nombre, chaque nom
                  de marque ou de référence est retrouvé dans la fiche ; chaque phrase entre guillemets y figure mot pour mot ; promesses,
                  prix et français sans accents sont refusés.
                </span>
              </details>
            </div>
          </div>
        )}
        {etat.t === "impossible" && <PasDeReponse quoi="résumer ce produit" raison={etat.raison} />}
      </div>
    </div>
  );
}

const texteALire = (r: Resume) => [...r.points, ...r.citations.map((c) => `Le fabricant écrit : ${casseLisible(c)}`)].join(". ").replace(/\.\./g, ".");

/** Message unique quand l'IA ne peut pas répondre : clair, sans jargon, avec une sortie. */
export function PasDeReponse({ quoi, raison, suite }: { quoi: string; raison: string; suite?: string }) {
  return (
    <div className="reponse apparition mt-4" role="status">
      <p className="font-semibold">L'IA ne peut pas {quoi}.</p>
      <p className="mt-1 text-sm">{raison}</p>
      <p className="mt-1 text-sm discret">{suite ?? "Les informations de la page viennent directement de la fiche produit et restent disponibles."}</p>
    </div>
  );
}

/** Bouton « Écouter » / « Arrêter » (synthèse vocale du navigateur). */
export function Ecouter({ texte, libelle = "Écouter" }: { texte: string; libelle?: string }) {
  const [parle, setParle] = useState(false);
  const [arreter, setArreter] = useState<(() => void) | null>(null);
  useEffect(() => () => { if (lectureDisponible()) speechSynthesis.cancel(); }, [texte]);
  if (!lectureDisponible()) return null;
  return (
    <button type="button" className="lien inline-flex min-h-[44px] items-center gap-1.5 text-sm" aria-pressed={parle}
      onClick={() => {
        if (parle) { arreter?.(); setParle(false); return; }
        setParle(true);
        setArreter(() => lireAVoixHaute(texte, () => setParle(false)));
      }}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4"><path d="M3 8h3l4-3v10l-4-3H3z" fill="currentColor" />{!parle && <path d="M13 7a4 4 0 0 1 0 6M15 5a7 7 0 0 1 0 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />}</svg>
      {parle ? "Arrêter la lecture" : libelle}
    </button>
  );
}

import { type ReactNode, useContext, useState } from "react";
import { OrigineCtx, type Signal, useFiche } from "./contexte";

export type Provenance = { type: "json" | "calcule" | "demo" | "equipe"; detail: string };

const LIB: Record<Provenance["type"], string> = {
  json: "Fiche produit",
  calcule: "Calcul",
  demo: "Démo",
  equipe: "Texte de l'équipe",
};

/** F5.2 : provenance discrète côté client ; le chemin JSON exact reste dans « Coulisses ». */
export function Source({ p }: { p: Provenance }) {
  // Le détail technique (chemin, table, fichier) reste dans « Coulisses » ; ici, une info-bulle seulement.
  return <span className="text-xs discret" title={p.detail}>{LIB[p.type]}</span>;
}
function Sources({ sources }: { sources: Provenance[] }) {
  const vus = new Set<string>();
  const uniques = sources.filter((s) => { const k = s.type; if (vus.has(k)) return false; vus.add(k); return true; });
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs discret">
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" /><path d="M8 7v4M8 5v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      <span className="sr-only">Sources :</span>
      {uniques.map((s, i) => <span key={i}>{i > 0 && <span aria-hidden="true">· </span>}<Source p={s} /></span>)}
    </p>
  );
}

/**
 * Divulgation progressive (piste 1) : le détail est là, replié. L'ouvrir est un signal de lecture
 * qui permet à la page de s'adapter sans jamais demander « quel est votre niveau ? ».
 */
export function Divulgation({ libelle, libelleOuvert, signal, ouvert, children, className = "" }: {
  libelle: string;
  libelleOuvert?: string;
  signal?: Signal;
  ouvert?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { signaler } = useFiche();
  const origine = useContext(OrigineCtx);
  const [open, setOpen] = useState(Boolean(ouvert)); // état initial seulement : rien ne se replie sous les yeux
  return (
    <details className={`divulgation ${className}`} open={open}
      onToggle={(e) => {
        const o = (e.currentTarget as HTMLDetailsElement).open;
        if (o && !open && signal) signaler(signal, origine);
        setOpen(o);
      }}>
      <summary>{open && libelleOuvert ? libelleOuvert : libelle}</summary>
      <div className="mt-3 apparition">{children}</div>
    </details>
  );
}

/** Un chapitre de la fiche : un titre, l'essentiel en surface, le détail à la demande. */
export function Chapitre({ id, surtitre, titre, children, details, libelleDetails = "Détails techniques", signal = "technique", ouvert, sources }: {
  id: string;
  surtitre?: string;
  titre: string;
  children: ReactNode;
  details?: ReactNode;
  libelleDetails?: string;
  signal?: Signal | null;
  ouvert?: boolean;
  sources?: Provenance[];
}) {
  const { niveau } = useFiche();
  return (
    <OrigineCtx.Provider value={id}>
      <section id={`bloc-${id}`} aria-labelledby={`titre-${id}`} data-bloc={id} className="chapitre">
        {surtitre && <p className="surtitre mb-2">{surtitre}</p>}
        <h2 id={`titre-${id}`} tabIndex={-1} className="titre-chapitre outline-none">{titre}</h2>
        <div className="mt-4">{children}</div>
        {details && (
          <Divulgation libelle={libelleDetails} signal={signal ?? undefined}
            ouvert={ouvert ?? (niveau === "expert" && signal === "technique")} className="mt-3">
            {details}
          </Divulgation>
        )}
        {sources?.length ? <Sources sources={sources} /> : null}
      </section>
    </OrigineCtx.Provider>
  );
}

export function Etiquette({ children, ton = "neutre" }: { children: ReactNode; ton?: "neutre" | "demo" }) {
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 align-middle text-[11px] font-semibold"
      style={ton === "demo" ? { background: "#fff3c4", color: "#000" } : { background: "#f5f4f5", color: "#000" }}
    >
      {children}
    </span>
  );
}

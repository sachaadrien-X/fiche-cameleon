import { type ReactNode, useState } from "react";
import { type Signal, useFiche } from "./contexte";

export type Provenance = { type: "json" | "calcule" | "demo" | "equipe"; detail: string };

const LIB: Record<Provenance["type"], string> = {
  json: "Fiche produit",
  calcule: "Calcul",
  demo: "Démo",
  equipe: "Texte de l'équipe",
};

/** F5.2 : provenance de chaque donnée affichée, discrète. */
export function Source({ p }: { p: Provenance }) {
  return (
    <p className="text-xs discret">
      <span className="font-semibold">{LIB[p.type]}</span>
      {p.type === "json" ? <> · <code className="font-mono">{p.detail}</code></> : <> · {p.detail}</>}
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
  const [open, setOpen] = useState(Boolean(ouvert)); // état initial seulement : rien ne se replie sous les yeux
  return (
    <details className={`divulgation ${className}`} open={open}
      onToggle={(e) => {
        const o = (e.currentTarget as HTMLDetailsElement).open;
        if (o && !open && signal) signaler(signal);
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
    <section id={`bloc-${id}`} aria-labelledby={`titre-${id}`} data-bloc={id} className="chapitre">
      {surtitre && <p className="surtitre mb-2">{surtitre}</p>}
      <h2 id={`titre-${id}`} className="titre-chapitre">{titre}</h2>
      <div className="mt-4">{children}</div>
      {(details || sources?.length) && (
        <Divulgation libelle={details ? libelleDetails : "Source"} signal={details ? signal ?? undefined : undefined}
          ouvert={ouvert ?? (niveau === "expert" && signal === "technique" && Boolean(details))} className="mt-3">
          {details}
          {sources?.length ? <div className={details ? "mt-4 space-y-1" : "space-y-1"}>{sources.map((s, i) => <Source key={i} p={s} />)}</div> : null}
        </Divulgation>
      )}
    </section>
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

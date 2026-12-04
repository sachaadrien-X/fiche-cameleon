/**
 * « Une fiche Decathlon » : adapter la page à n'importe quel produit Decathlon à partir de son lien.
 * Decathlon bloque la lecture de ses pages par un serveur (défi anti-robots) : la lecture se fait donc dans le
 * navigateur de l'internaute, sur la fiche qu'il a ouverte, avec le favori « Voir en Caméléon » (src/import/decathlon.ts).
 * Les deux produits de la démo s'ouvrent directement depuis leur lien.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ajouterImporte, PRODUITS } from "../data/produits";
import { codeFavori, estUrlDecathlon, lireUrl, TAILLE_MAX_ENVOI, versFormatDefi, type Envoi } from "../import/decathlon";

const ORIGINE_DECATHLON = /^https:\/\/(?:www\.)?decathlon\.[a-z.]{2,6}$/i;

/** Lien « javascript: » posé après le rendu (React refuse ces liens dans le JSX, par sécurité). */
function Favori() {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => { ref.current?.setAttribute("href", codeFavori(location.origin)); }, []);
  return (
    <a ref={ref} href="#" onClick={(e) => { e.preventDefault(); alert("Glissez ce bouton dans votre barre de favoris, puis cliquez dessus depuis une fiche produit Decathlon."); }}
      className="inline-flex items-center gap-2 rounded-full bg-cobalt px-4 py-2 text-sm font-semibold text-white" draggable>
      <span aria-hidden="true">★</span> Voir en Caméléon
    </a>
  );
}

export function BoutonImporter({ ouvrir }: { ouvrir: (id: string) => void }) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const [lien, setLien] = useState("");
  const [etape, setEtape] = useState<"saisie" | "favori" | "invalide">("saisie");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key === "Escape") setOuvert(false);
      if (e instanceof MouseEvent && !ref.current?.contains(e.target as Node)) setOuvert(false);
    };
    addEventListener("keydown", fermer);
    addEventListener("click", fermer);
    return () => { removeEventListener("keydown", fermer); removeEventListener("click", fermer); };
  }, [ouvert]);

  function valider(e: React.FormEvent) {
    e.preventDefault();
    const u = lien.trim();
    if (!estUrlDecathlon(u)) return setEtape("invalide");
    const ids = lireUrl(u);
    const demo = PRODUITS.find((p) => String(p.raw.supermodelId) === ids?.supermodel);
    if (demo) { setOuvert(false); setLien(""); setEtape("saisie"); return ouvrir(demo.id); }
    setEtape("favori");
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={ouvert} aria-controls={`${id}-p`} onClick={() => setOuvert(!ouvert)}
        className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-gris-fond">
        <span aria-hidden="true" className="text-base leading-none">＋</span><span className="hidden sm:inline">Un produit</span><span className="sr-only sm:hidden">Adapter un autre produit Decathlon</span>
      </button>
      {ouvert && (
        <div id={`${id}-p`} className="carte-claire absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] space-y-4 rounded-xl border p-5 text-sm shadow-xl" style={{ borderColor: "var(--bord)" }}>
          <p className="font-semibold">Adapter la page à un autre produit</p>
          <form onSubmit={valider} className="space-y-2">
            <label htmlFor={`${id}-l`} className="block">Lien d'une fiche produit Decathlon</label>
            <div className="flex gap-2">
              <input id={`${id}-l`} value={lien} onChange={(e) => { setLien(e.target.value); setEtape("saisie"); }} placeholder="https://www.decathlon.fr/p/…" className="champ min-w-0 flex-1" inputMode="url" autoComplete="off" />
              <button type="submit" className="btn-secondaire !px-4 !py-2 text-sm" disabled={!lien.trim()}>OK</button>
            </div>
          </form>
          {etape === "invalide" && <p role="alert">Ce lien n'est pas une fiche produit Decathlon (il doit contenir « decathlon » et « /p/ »).</p>}
          {etape === "favori" && (
            <div className="space-y-3" role="status">
              <p>Decathlon bloque la lecture de ses pages par un serveur. La fiche est donc lue <strong>dans votre navigateur</strong>, sur la page que vous ouvrez :</p>
              <ol className="list-decimal space-y-2 pl-5">
                <li>Glissez ce bouton dans votre barre de favoris (une seule fois) : <span className="mt-1 block"><Favori /></span></li>
                <li><a href={lien.trim()} target="_blank" rel="noopener noreferrer" className="lien">Ouvrez la fiche sur Decathlon</a>.</li>
                <li>Sur cette fiche, cliquez sur le favori « Voir en Caméléon » : elle s'ouvre ici, adaptée.</li>
              </ol>
              <p className="text-xs discret">Seule la fiche ouverte est lue, rien d'autre. Elle reste dans cet onglet ; rien n'est enregistré sur un serveur.</p>
            </div>
          )}
          {etape === "saisie" && <p className="text-xs discret">Les deux produits de la démo s'ouvrent directement. Pour les autres, un favori lit la fiche dans votre navigateur.</p>}
        </div>
      )}
    </div>
  );
}

/** Page /importer : reçoit la fiche envoyée par le favori, la convertit et ouvre la page adaptée. */
export function PageImport() {
  const [etat, setEtat] = useState<"attente" | "erreur" | "rien">("attente");
  useEffect(() => {
    const recevoir = (e: MessageEvent) => {
      if (!ORIGINE_DECATHLON.test(e.origin)) return;
      const d = e.data as Envoi;
      if (d?.type !== "cameleon-import" || typeof d.rsc !== "string" || d.rsc.length > TAILLE_MAX_ENVOI || !Array.isArray(d.ld)) return;
      const raw = versFormatDefi({ url: String(d.url), rsc: d.rsc, ld: d.ld.filter((x) => typeof x === "string").slice(0, 10) });
      if (!raw || !raw.webLabel) return setEtat("erreur");
      const p = ajouterImporte(raw);
      location.replace(`/produit/${p.id}`);
    };
    addEventListener("message", recevoir);
    window.opener?.postMessage("cameleon-pret", "*");
    const t = setTimeout(() => setEtat((x) => (x === "attente" ? "rien" : x)), 15000);
    return () => { removeEventListener("message", recevoir); clearTimeout(t); };
  }, []);
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <p className="text-lg font-bold text-cobalt">Fiche Caméléon <span className="text-xs font-normal discret">prototype non officiel</span></p>
      {etat === "attente" && <p className="mt-6" role="status">Réception de la fiche produit…</p>}
      {etat === "erreur" && <p className="mt-6" role="alert">Cette page Decathlon ne contient pas de fiche produit lisible. Ouvrez une fiche produit (adresse avec « /p/ »), puis cliquez à nouveau sur le favori.</p>}
      {etat === "rien" && <p className="mt-6" role="alert">Aucune fiche reçue. Cette page s'ouvre depuis le favori « Voir en Caméléon », cliqué sur une fiche produit Decathlon. <a href="/" className="lien">Revenir à la démo</a></p>}
    </main>
  );
}

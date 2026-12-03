import { type ComponentType, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PRODUITS, type Produit } from "./data/produits";
import { composer, palierTheme } from "./engine/engine";
import { type Mode, type Niveau } from "./engine/config";
import { skuAchetable } from "./engine/adapter";
import { FicheCtx, lignes, type Selection, type Signal } from "./blocks/contexte";
import * as T from "./blocks/transaction";
import * as B from "./blocks/blocs";
import { Pourquoi } from "./ui/Pourquoi";
import { Reglages, type PrefNiveau } from "./ui/Reglages";
import { Questions } from "./ui/Questions";
import { LIBELLES } from "./ui/libelles";

const BLOCS: Record<string, ComponentType> = { ...B } as unknown as Record<string, ComponentType>;
/** Rendus dans le panneau d'achat, au plus près du choix de taille. */
const DANS_ACHAT = new Set(["CalculateurTailleCycliste", "GuideTaille"]);
/** Écart de signaux à partir duquel la page déduit un niveau (CDC F4, sans jamais le demander). */
const SEUIL_SIGNAUX = 2;

function idDepuisUrl(): string {
  const m = location.pathname.match(/^\/produit\/([^/]+)/);
  return m && PRODUITS.some((p) => p.id === m[1]) ? m[1] : PRODUITS[0].id;
}

/** Transition douce entre produits (F1.2), désactivée si l'utilisateur réduit les animations. */
function transition(f: () => void) {
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
  const d = document as Document & { startViewTransition?: (cb: () => void) => VT };
  if (reduit || !d.startViewTransition) return f();
  const t = d.startViewTransition(() => flushSync(f));
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {});
}

function selectionInitiale(p: Produit): Selection {
  const m = (p.raw.models ?? []).find((x: { skus: Record<string, unknown>[] }) => x.skus.some(skuAchetable)) ?? p.raw.models?.[0];
  return { modele: String(m?.modelId ?? ""), taille: null };
}

function lirePref(): PrefNiveau {
  const x = localStorage.getItem("cameleon-niveau");
  return x === "debutant" || x === "neutre" || x === "expert" ? x : "auto";
}

export default function App() {
  const [id, setId] = useState(idDepuisUrl);
  const produit = PRODUITS.find((p) => p.id === id)!;
  const [pref, setPref] = useState<PrefNiveau>(lirePref);
  const [mode, setMode] = useState<Mode>("standard");
  const [signaux, setSignaux] = useState<Record<Signal, number>>({ technique: 0, pedagogie: 0 });
  const [selection, setSelection] = useState<Selection>(() => selectionInitiale(produit));
  const [contexte, setContexte] = useState<string | null>(null);

  // Niveau effectif : choisi dans les réglages, sinon déduit de la lecture.
  const ecart = signaux.technique - signaux.pedagogie;
  const niveau: Niveau = pref !== "auto" ? pref : ecart >= SEUIL_SIGNAUX ? "expert" : -ecart >= SEUIL_SIGNAUX ? "debutant" : "neutre";

  const { composition, ajoutes } = useMemo(() => {
    const base = composer(produit.faits, pref === "auto" ? "neutre" : pref, mode);
    if (pref !== "auto" || mode === "epure" || niveau === "neutre") return { composition: base, ajoutes: [] as string[] };
    // Mode automatique : rien de ce qui est déjà affiché ne disparaît ; le moteur ajoute les blocs du niveau déduit.
    const eff = composer(produit.faits, niveau, mode);
    const ajoutes = eff.page.filter((b) => !base.page.includes(b));
    return { composition: { ...eff, page: [...base.page, ...ajoutes] }, ajoutes };
  }, [produit, pref, mode, niveau]);
  const palier = palierTheme(composition.axes.T);

  useEffect(() => { localStorage.setItem("cameleon-niveau", pref); }, [pref]);
  useEffect(() => {
    const f = () => changerProduit(idDepuisUrl(), false);
    addEventListener("popstate", f);
    return () => removeEventListener("popstate", f);
  });
  useEffect(() => { document.title = `${produit.libelle} · fiche caméléon (prototype non officiel)`; }, [produit]);
  useEffect(() => { document.body.dataset.palier = palier; }, [palier]);

  function changerProduit(nid: string, pousser = true) {
    if (pousser) history.pushState(null, "", `/produit/${nid}`);
    transition(() => {
      const p = PRODUITS.find((x) => x.id === nid)!;
      setId(nid);
      setSelection(selectionInitiale(p));
      setContexte(null);
      setSignaux({ technique: 0, pedagogie: 0 });
    });
    scrollTo({ top: 0 });
  }
  const signaler = (s: Signal) => setSignaux((x) => ({ ...x, [s]: x[s] + 1 }));

  const contenu = composition.page.slice(5).filter((b) => !DANS_ACHAT.has(b) && !ajoutes.includes(b));
  const accroche = lignes(produit.raw.catchline);

  return (
    <FicheCtx.Provider value={{ produit, niveau, composition, selection, setSelection, contexte, setContexte, signaler }}>
      <div data-palier={palier} className="min-h-screen bg-white text-black">
        <a href="#contenu" className="lien-evitement">Aller au contenu</a>
        <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur" style={{ borderColor: "var(--bord)" }}>
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <p className="flex items-baseline gap-2">
              <span className="whitespace-nowrap text-lg font-bold tracking-tight text-cobalt"><span className="hidden min-[420px]:inline">Fiche </span>Caméléon</span>
              <span className="hidden text-xs discret sm:inline">prototype non officiel</span>
            </p>
            <div className="flex items-center gap-1 sm:gap-3">
              <nav aria-label="Produits de démonstration">
                <ul className="flex gap-1">
                  {PRODUITS.map((p) => (
                    <li key={p.id}>
                      <a href={`/produit/${p.id}`} aria-current={p.id === id ? "page" : undefined}
                        onClick={(e) => { e.preventDefault(); if (p.id !== id) changerProduit(p.id); }}
                        className="block rounded-full px-3 py-2 text-sm font-semibold aria-[current=page]:bg-gris-fond hover:underline">
                        {p.libelle.split(" ")[0]}<span className="hidden md:inline"> {p.libelle.split(" ").slice(1).join(" ")}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <Reglages pref={pref} setPref={(p) => { setPref(p); setSignaux({ technique: 0, pedagogie: 0 }); }}
                mode={mode} setMode={setMode} blocs={contenu.map((b) => LIBELLES[b] ?? b)} />
            </div>
          </div>
        </header>

        <main key={id} id="contenu" tabIndex={-1} className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-x-12 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:pt-10">
          {/* Ordre du DOM = ordre mobile : galerie, achat, puis la fiche composée par le moteur. */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <T.Galerie />
          </div>
          <aside aria-label="Achat" className="mt-6 space-y-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start">
            <T.TitrePrixNote />
            <div className="filet" />
            <T.ChoixVariante />
            <T.DisponibiliteLivraison />
            <AchatCTA />
          </aside>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            {accroche.length > 0 && (
              <div className="pb-8 pt-10 text-lg leading-relaxed sm:text-xl">
                {accroche.map((l) => <p key={l} className="first:font-semibold [&+p]:mt-2">{l}</p>)}
              </div>
            )}
            <Questions />
            {contenu.map((b) => { const C = BLOCS[b]; return C ? <C key={b} /> : null; })}
            <Ajoutes blocs={ajoutes.filter((b) => !DANS_ACHAT.has(b))} niveau={niveau} masquer={() => { setPref("neutre"); setSignaux({ technique: 0, pedagogie: 0 }); }} />
            <Pourquoi pref={pref} ajoutes={ajoutes} />
          </div>
        </main>

        <footer className="bg-gris-fond px-4 pb-28 pt-8 text-sm sm:px-6 lg:pb-8">
          <div className="mx-auto max-w-6xl">
            <p className="font-semibold">Prototype Nuit de l'Info 2026, non officiel.</p>
            <p className="mt-1 discret">Projet étudiant sans lien avec Decathlon. Données produit issues des JSON fournis pour le défi ; avis et services marqués « démo » fictifs.</p>
          </div>
        </footer>
      </div>
    </FicheCtx.Provider>
  );
}

/** CTA du panneau + barre d'achat collante sur mobile quand le bouton sort de l'écran. */
function AchatCTA() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    // Barre visible seulement une fois le bouton d'achat dépassé (pas avant de l'avoir vu).
    const maj = () => { const el = ref.current; if (el) setVisible(el.getBoundingClientRect().bottom > 0); };
    maj();
    addEventListener("scroll", maj, { passive: true });
    addEventListener("resize", maj);
    return () => { removeEventListener("scroll", maj); removeEventListener("resize", maj); };
  }, []);
  return (
    <>
      <div ref={ref}><T.CTA /></div>
      {!visible && <BarreMobile />}
    </>
  );
}
function BarreMobile() {
  const { sku, modele } = T.useModeles();
  const prix = sku?.price ?? modele?.skus.find(skuAchetable)?.price;
  return (
    <div className="apparition fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t bg-white px-4 py-3 lg:hidden" style={{ borderColor: "var(--bord)" }}>
      <p className="min-w-0 truncate text-sm"><strong className="text-lg">{typeof prix === "number" ? prix.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) : ""}</strong>{sku && <span className="discret"> · taille {sku.size}</span>}</p>
      <button type="button" className="btn-cta !px-6 !py-3" onClick={() => document.querySelector("[data-bloc='ChoixVariante']")?.scrollIntoView({ block: "center" })}>
        {sku ? "Ajouter au panier" : "Choisir ma taille"}
      </button>
    </div>
  );
}

/** Blocs ajoutés par le moteur d'après la lecture : en fin de fiche, rien ne bouge au-dessus. */
function Ajoutes({ blocs, niveau, masquer }: { blocs: string[]; niveau: Niveau; masquer: () => void }) {
  if (!blocs.length) return null;
  return (
    <div className="apparition">
      <div className="chapitre !pb-0 flex flex-wrap items-baseline justify-between gap-2" role="status">
        <p className="surtitre">{niveau === "expert" ? "Plus de détails techniques" : "Plus d'explications"}, d'après votre lecture</p>
        <button type="button" className="lien text-sm" onClick={masquer}>Ne plus adapter</button>
      </div>
      {blocs.map((b) => { const C = BLOCS[b]; return C ? <C key={b} /> : null; })}
    </div>
  );
}

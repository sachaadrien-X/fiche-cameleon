import { type ComponentType, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { noter } from "./mesure/journal";
import { LectureAdaptee } from "./ui/LectureAdaptee";
import { Assistant } from "./ui/Assistant";
import { BoutonImporter } from "./ui/Importer";
import { flushSync } from "react-dom";
import { PRODUITS, estImporte, tousProduits, trouverProduit, type Produit } from "./data/produits";
import { composer, palierTheme } from "./engine/engine";
import { type Mode, type Niveau } from "./engine/config";
import { skuAchetable } from "./engine/adapter";
import { FicheCtx, lignes, type Selection, type Signal } from "./blocks/contexte";
import * as T from "./blocks/transaction";
import { RepliCtx } from "./blocks/commun";
import * as B from "./blocks/blocs";
import { Pourquoi } from "./ui/Pourquoi";
import type { PrefNiveau } from "./ui/Reglages";
import { Questions } from "./ui/Questions";
import { LIBELLES } from "./ui/libelles";
import { VotreVisite } from "./ui/VotreVisite";
import { questions } from "./ui/suggestions";
import { PROFILS, aDesDonnees, detecter, profilParId } from "./profil/profil";

const BLOCS: Record<string, ComponentType> = { ...B } as unknown as Record<string, ComponentType>;
/** Rendus dans le panneau d'achat, au plus près du choix de taille. */
const DANS_ACHAT = new Set(["CalculateurTailleCycliste", "GuideTaille"]);
/** Bloc ajouté par le moteur d'après la lecture, inséré juste après le bloc qui l'a déclenché (`ancre`). */
type Ajout = { bloc: string; ancre: string };
type Annonce = { blocs: string[]; niveau: Niveau; cle: number };

function idDepuisUrl(): string {
  const m = location.pathname.match(/^\/produit\/([^/]+)/);
  return m && trouverProduit(m[1]) ? m[1] : PRODUITS[0].id;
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

/** Historique de démo : désactivé par défaut ; `?historique=route` l'active pour une démonstration. */
function lireHistorique(): string {
  const u = new URLSearchParams(location.search).get("historique");
  const x = u ?? localStorage.getItem("cameleon-historique");
  return PROFILS.some((p) => p.id === x) ? x! : "aucun";
}

function lirePref(): PrefNiveau {
  const x = localStorage.getItem("cameleon-niveau");
  return x === "debutant" || x === "neutre" || x === "expert" ? x : "auto";
}

export default function App() {
  const [id, setId] = useState(idDepuisUrl);
  const produit = trouverProduit(id) ?? PRODUITS[0];
  const [pref, setPref] = useState<PrefNiveau>(lirePref);
  const [mode, setMode] = useState<Mode>("standard");
  const [historique, setHistorique] = useState(lireHistorique);
  const [lecture, setLecture] = useState<Niveau | null>(null); // dernier niveau déduit de la lecture
  const [ajouts, setAjouts] = useState<Ajout[]>([]);
  const [annonce, setAnnonce] = useState<Annonce | null>(null);
  const [selection, setSelection] = useState<Selection>(() => selectionInitiale(produit));
  const [contexte, setContexte] = useState<string | null>(null);

  // Détection d'après l'historique (démo) : seulement des questions auxquelles la fiche sait répondre.
  const detection = useMemo(() => {
    if (historique === "aucun") return null;
    const dispo = questions(produit, composer(produit.faits, "neutre", "standard").page, null, "neutre", null, undefined, { tout: true }).map((q) => q.id);
    const d = detecter(profilParId(historique), produit, dispo);
    return aDesDonnees(d) ? d : null;
  }, [historique, produit]);
  const depart: Niveau = detection?.niveau?.niveau ?? "neutre";
  // Niveau effectif : choisi dans « Affichage », sinon déduit de la lecture, sinon de l'historique (jamais demandé).
  const niveau: Niveau = pref !== "auto" ? pref : lecture ?? depart;
  const adaptatif = pref === "auto" && mode === "standard";
  const base = useMemo(() => composer(produit.faits, pref === "auto" ? depart : pref, mode), [produit, pref, mode, depart]);
  const composition = useMemo(() => {
    if (!adaptatif || !ajouts.length) return base;
    // Rien de ce qui est affiché ne disparaît : la page de base, plus les blocs que le moteur a ajoutés.
    const eff = composer(produit.faits, lecture ?? depart, mode);
    return { ...eff, page: [...base.page, ...ajouts.map((x) => x.bloc).filter((b) => !base.page.includes(b))] };
  }, [adaptatif, ajouts, base, produit, lecture, mode]);
  const palier = palierTheme(composition.axes.T);

  useEffect(() => { localStorage.setItem("cameleon-niveau", pref); }, [pref]);
  useEffect(() => { localStorage.setItem("cameleon-historique", historique); }, [historique]);
  // La pratique détectée (terrain, sport) pré-règle le sélecteur ; l'internaute peut la changer.
  useEffect(() => { setContexte(detection?.contexte?.id ?? null); }, [detection]);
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
      const p = trouverProduit(nid) ?? PRODUITS[0];
      setId(nid);
      setSelection(selectionInitiale(p));
      setContexte(null);
      reinitialiserLecture();
    });
    scrollTo({ top: 0 });
  }
  function reinitialiserLecture() { setLecture(null); setAjouts([]); setAnnonce(null); }
  function changerHistorique(h: string) { setHistorique(h); reinitialiserLecture(); noter("historique", produit.id, h); }

  /** Un signal suffit : le moteur recompose pour le niveau déduit et on ajoute ce qui manque, près du déclencheur. */
  function signaler(s: Signal, origine = "") {
    if (!adaptatif) return;
    const niv: Niveau = s === "technique" ? "expert" : "debutant";
    setLecture(niv);
    const deja = new Set([...base.page, ...ajouts.map((x) => x.bloc)]);
    const nouveaux = composer(produit.faits, niv, mode).page.filter((b) => !deja.has(b) && !DANS_ACHAT.has(b));
    if (!nouveaux.length) return;
    setAjouts((x) => [...x, ...nouveaux.map((bloc) => ({ bloc, ancre: origine }))]);
    noter("adaptation", produit.id, `${niv} : ${nouveaux.join(", ")}`);
    setAnnonce({ blocs: nouveaux, niveau: niv, cle: Date.now() });
  }

  const ajoutes = ajouts.map((x) => x.bloc);
  // Règle de présentation (pas de sélection) : les blocs de référence technique passent après les avis,
  // pour que la page parle d'abord d'usage. Le moteur choisit QUOI afficher ; cet ordre ne change rien à ce choix.
  const contenu = enReference(composition.page.slice(5).filter((b) => !DANS_ACHAT.has(b) && !ajoutes.includes(b)));
  // L'essentiel ouvert : les ESSENTIELS blocs de contenu les mieux notés par le moteur ; les autres, repliés.
  const score = (b: string) => composition.trace.find((l) => l.bloc === b)?.score ?? 0;
  const essentiels = new Set([...EN_TETE, ...contenu.filter((b) => !REFERENCE.has(b) && !EN_TETE.has(b)).sort((x, y) => score(y) - score(x)).slice(0, ESSENTIELS)]);
  const ajoutsApres = (ancre: string) => ajouts.filter((x) => x.ancre === ancre);
  const ajoutsEnTete = ajouts.filter((x) => !contenu.includes(x.ancre)); // nés des questions ou du panneau d'achat
  const accroche = lignes(produit.raw.catchline);

  return (
    <FicheCtx.Provider value={{ produit, niveau, composition, selection, setSelection, contexte, setContexte, signaler, detection }}>
      <div data-palier={palier} className="min-h-screen bg-white text-black">
        <a href="#contenu" className="lien-evitement">Aller au contenu</a>
        <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur" style={{ borderColor: "var(--bord)" }}>
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <p className="flex items-baseline gap-2">
              <span className="whitespace-nowrap text-lg font-bold tracking-tight text-cobalt"><span className="hidden min-[420px]:inline">Fiche </span>Caméléon</span>
              <span className="text-xs discret"><span className="hidden sm:inline">prototype </span>non officiel</span>
            </p>
            <div className="flex items-center gap-1 sm:gap-3">
              <nav aria-label="Produits de démonstration">
                <ul className="flex gap-1">
                  {tousProduits().filter((p) => !estImporte(p.id) || p.id === id).map((p) => (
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
              <BoutonImporter ouvrir={changerProduit} />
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
            {estImporte(produit.id) && (
              <p className="mb-6 rounded-lg bg-gris-fond px-4 py-3 text-sm">
                <strong>Fiche importée</strong> depuis la page publique Decathlon{produit.raw._import?.le ? ` le ${new Date(produit.raw._import.le).toLocaleDateString("fr-FR")}` : ""}, puis composée par le même moteur.
                {" "}Pas d'avis de démonstration pour ce produit. <a href={String(produit.raw._import?.source ?? "https://www.decathlon.fr/")} target="_blank" rel="noopener noreferrer" className="lien">Voir la fiche d'origine</a>
              </p>
            )}
            <VotreVisite desactiver={() => changerHistorique("aucun")} />
            <Questions />
            <LectureAdaptee choisir={(n) => { setPref(n); reinitialiserLecture(); }} />
            {ajoutsEnTete.map((x) => <BlocAjoute key={x.bloc} bloc={x.bloc} retirer={() => setAjouts((a) => a.filter((y) => y.bloc !== x.bloc))} />)}
            {contenu.map((b) => {
              const C = BLOCS[b];
              return C ? (
                <Fragment key={b}>
                  <RepliCtx.Provider value={!essentiels.has(b)}><C /></RepliCtx.Provider>
                  {ajoutsApres(b).map((x) => <BlocAjoute key={x.bloc} bloc={x.bloc} retirer={() => setAjouts((a) => a.filter((y) => y.bloc !== x.bloc))} />)}
                </Fragment>
              ) : null;
            })}
            <Pourquoi pref={pref} ajoutes={ajoutes} />
          </div>
        </main>

        <Assistant pref={pref} choisirNiveau={(n) => { setPref(n); reinitialiserLecture(); }} mode={mode} setMode={setMode}
          blocs={[...new Set([...contenu, ...enReference(composer(produit.faits, niveau, "standard").page.slice(5).filter((b) => !DANS_ACHAT.has(b)))])]} affiches={contenu} />

        {annonce && <Toast key={annonce.cle} annonce={annonce} fermer={() => setAnnonce(null)}
          annuler={() => { setPref("neutre"); reinitialiserLecture(); }} />}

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

/** Un bloc ajouté d'après la lecture : signalé discrètement, retirable. */
function BlocAjoute({ bloc, retirer }: { bloc: string; retirer: () => void }) {
  const C = BLOCS[bloc];
  if (!C) return null;
  return (
    <div className="ajout" data-ajout={bloc}>
      <p className="flex items-center gap-3 pt-6 text-xs">
        <span className="rounded-full bg-menthe px-2 py-0.5 font-semibold text-black">Ajouté pour vous</span>
        <button type="button" className="lien" onClick={retirer}>Retirer<span className="sr-only"> « {LIBELLES[bloc] ?? bloc} »</span></button>
      </p>
      <C />
    </div>
  );
}

const ESSENTIELS = 2;
/** Ce que le fabricant recommande d'ajouter : toujours ouvert et en tête du contenu, quand le moteur le retient. */
const EN_TETE = new Set(["AccessoiresCites"]);
const REFERENCE = new Set(["Composants", "SpecsParTaille", "CaracteristiquesBrutes"]);
/** Ordre stable : on garde l'ordre du moteur, la référence technique est simplement déplacée en fin de page. */
function enReference(blocs: string[]): string[] {
  const enTete = blocs.filter((b) => EN_TETE.has(b));
  const reste = blocs.filter((b) => !EN_TETE.has(b));
  return [...enTete, ...reste.filter((b) => !REFERENCE.has(b)), ...reste.filter((b) => REFERENCE.has(b))];
}

/** Annonce visible dans l'écran : ce qui vient d'être ajouté, avec « Voir » et « Annuler ». */
function Toast({ annonce, fermer, annuler }: { annonce: Annonce; fermer: () => void; annuler: () => void }) {
  const [pause, setPause] = useState(false);
  useEffect(() => {
    if (pause) return;
    const t = setTimeout(fermer, 9000);
    return () => clearTimeout(t);
  }, [pause, fermer]);
  const noms = annonce.blocs.map((b) => `« ${LIBELLES[b] ?? b} »`).join(" et ");
  return (
    <div role="status" aria-live="polite" onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)} onFocus={() => setPause(true)}
      className="toast fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-lg lg:bottom-6 lg:left-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] lg:right-auto lg:mx-0 lg:w-[min(32rem,calc(100vw-30rem))] flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-ardoise px-4 py-2.5 text-xs text-white shadow-2xl sm:rounded-2xl sm:gap-y-2 sm:px-5 sm:py-4 sm:text-sm">
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{annonce.niveau === "expert" ? "Plus de détail technique" : "Pour vous aider"}</span><span className="hidden sm:inline"> : nous avons ajouté {noms}</span><span className="sm:hidden"> : {annonce.blocs.length > 1 ? `${annonce.blocs.length} blocs ajoutés` : `${noms} ajouté`}</span>.
      </p>
      <span className="flex gap-3">
        <button type="button" className="font-semibold text-menthe underline underline-offset-4" onClick={() => {
          const el = document.querySelector(`[data-ajout="${annonce.blocs[0]}"]`);
          el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
          el?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
          fermer();
        }}>Voir</button>
        <button type="button" className="font-semibold underline underline-offset-4" onClick={() => { annuler(); fermer(); }}>Annuler</button>
        <button type="button" aria-label="Fermer l'annonce" className="opacity-70 hover:opacity-100" onClick={fermer}>✕</button>
      </span>
    </div>
  );
}

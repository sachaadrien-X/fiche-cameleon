/**
 * Blocs obligatoires (hors budget) : Galerie, TitrePrixNote, ChoixVariante, DisponibiliteLivraison, CTA.
 * Le conseil de taille (piste 3) vit au plus près du choix : dans le sélecteur de taille, pas dans un tableau à part.
 */
import { useEffect, useId, useState } from "react";
import { noter } from "../mesure/journal";
import { nombre, skuAchetable, v } from "../engine/adapter";
import { recommanderTaille } from "../engine/engine";
import { fmtPrix, useFiche } from "./contexte";
import { Divulgation, Etiquette, ouvrirBloc } from "./commun";
import { garantieTexte, libelleProduit } from "./savoir";

type Sku = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Modele = { modelId: string; colors?: { colorLabel: string; colorHexa: string }[]; skus: Sku[]; webLabel?: string; medias?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export function useModeles() {
  const { produit, selection } = useFiche();
  const modeles = (produit.raw.models ?? []) as Modele[];
  const modele = modeles.find((m) => String(m.modelId) === selection.modele) ?? modeles[0];
  const sku = modele?.skus.find((s) => String(s.size) === selection.taille) ?? null;
  return { modeles, modele, sku };
}

/* ---------- Profil mémorisé sur l'appareil (stature) ---------- */
const CLE_PROFIL = "cameleon-profil";
function lireStature(): string {
  try { return String(JSON.parse(localStorage.getItem(CLE_PROFIL) ?? "{}").stature ?? ""); } catch { return ""; }
}
function useStature() {
  const [cm, setCm] = useState(lireStature);
  useEffect(() => {
    if (cm) localStorage.setItem(CLE_PROFIL, JSON.stringify({ stature: cm }));
    else localStorage.removeItem(CLE_PROFIL);
  }, [cm]);
  return [cm, setCm] as const;
}

/* ---------- Galerie ---------- */
export function Galerie() {
  const { modele } = useModeles();
  const [i, setI] = useState(0);
  const images: { url: string }[] = modele?.medias?.images?.product ?? [];
  if (!images.length) return null;
  const k = Math.min(i, images.length - 1);
  const alt = (n: number) => `${modele.webLabel ?? "Produit"}, vue ${n + 1} sur ${images.length}`;
  return (
    <div data-bloc="Galerie">
      <div className="overflow-hidden rounded-lg bg-gris-fond">
        <img src={`${images[k].url}?format=auto&quality=75&f=900x900`} alt={alt(k)} width={900} height={900}
          className="aspect-square w-full object-contain mix-blend-multiply" />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Autres vues">
          {images.slice(0, 8).map((im, n) => (
            <li key={im.url}>
              <button type="button" onClick={() => setI(n)} aria-pressed={n === k} aria-label={alt(n)}
                className="block h-16 w-16 overflow-hidden rounded-md bg-gris-fond"
                style={{ outline: n === k ? "2px solid #000" : "none", outlineOffset: "-2px" }}>
                <img src={`${im.url}?format=auto&quality=60&f=128x128`} alt="" className="h-full w-full object-contain mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Titre, note, prix ---------- */
export function TitrePrixNote() {
  const { produit, composition } = useFiche();
  const { modele, sku } = useModeles();
  const ref = sku ?? modele?.skus.find(skuAchetable) ?? modele?.skus[0];
  const prix = nombre(ref?.price);
  const avant = nombre(ref?.previousPrice);
  const lot = ref?.itemQuantity as number | undefined;
  const r = produit.raw.reviews as { notation: number; count: number } | undefined;
  const avisSurPage = composition.page.includes("AvisParThemes");
  return (
    <div data-bloc="TitrePrixNote">
      <p className="text-sm font-semibold discret">{produit.raw.brandLabel}</p>
      <h1 className="mt-1 text-[22px] font-semibold leading-tight sm:text-[26px]">{libelleProduit(String(modele?.webLabel ?? produit.raw.webLabel ?? ""))}</h1>
      <Sports />
      {r && (
        <p className="mt-2 text-sm">
          <span aria-hidden="true">★ </span><strong>{r.notation.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</strong>
          <span className="discret">/5 · </span>
          {avisSurPage ? <a href="#bloc-AvisParThemes" className="lien" onClick={() => ouvrirBloc("AvisParThemes")}>{r.count.toLocaleString("fr-FR")} avis</a> : <span className="discret">{r.count.toLocaleString("fr-FR")} avis</span>}
        </p>
      )}
      {prix !== null && (
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[32px] font-bold leading-none tracking-tight">{fmtPrix(prix)}</span>
          {avant !== null && avant > prix && (
            <>
              <span className="rounded-sm px-1.5 py-0.5 text-sm font-bold text-white" style={{ background: "#D70321" }}>−{ref?.discountRate ?? Math.floor((1 - prix / avant) * 100)} %</span>
              <span className="w-full text-sm discret"><span className="sr-only">Prix précédent : </span><s>{fmtPrix(avant)}</s> prix précédent</span>
            </>
          )}
        </p>
      )}
      {lot && lot > 1 && prix !== null && (
        <p className="mt-2 text-sm">Lot de {lot} paires · <strong>{fmtPrix(prix / lot)}</strong> la paire</p>
      )}
    </div>
  );
}

/** Sports indiqués par le fabricant, près du titre (produits sans réglage de terrain). Le sport cité dans la fiche d'abord. */
function Sports() {
  const { produit } = useFiche();
  const [tout, setTout] = useState(false);
  const ctx = v(produit.faits, "contextes");
  if (v(produit.faits, "pression") || ctx.length < 2) return null;
  const texte = `${produit.raw.webLabel ?? ""} ${produit.raw.catchline ?? ""} ${produit.raw.designedFor ?? ""}`.toLowerCase();
  const tri = [...ctx].sort((a, b) => Number(texte.includes(b)) - Number(texte.includes(a)));
  const vus = tout ? tri : tri.slice(0, 4);
  return (
    <p className="mt-2 text-sm">
      <span className="discret">Pour : </span>
      {vus.join(", ")}
      {!tout && tri.length > vus.length && (
        <> · <button type="button" className="lien" onClick={() => setTout(true)} aria-label={`Voir les ${tri.length - vus.length} autres sports`}>+{tri.length - vus.length}</button></>
      )}
    </p>
  );
}

/* ---------- Conseil de taille (piste 3) ---------- */
function ConseilTaille({ onConseil }: { onConseil: (t: string | null) => void }) {
  const { produit, setSelection, selection, detection } = useFiche();
  const F = produit.faits;
  const guide = v(F, "guide");
  const id = useId();
  const connue = detection?.taille?.stature;
  const [cm, setCm] = useStature();
  const n = Number(cm.replace(",", "."));
  const reco = cm.length >= 3 && Number.isFinite(n) ? recommanderTaille(n, guide, v(F, "variantes")) : null;
  const { modele } = useModeles();

  useEffect(() => { onConseil(reco?.taille ?? null); }, [reco?.taille]); // eslint-disable-line react-hooks/exhaustive-deps

  function saisir(val: string) {
    setCm(val);
    const x = Number(val.replace(",", "."));
    const r = val.length >= 3 && Number.isFinite(x) ? recommanderTaille(x, guide, v(F, "variantes")) : null;
    // On présélectionne la taille conseillée seulement si l'utilisateur n'en a pas déjà choisi une.
    if (r?.taille && r.achetable && !selection.taille && modele) setSelection({ modele: String(modele.modelId), taille: r.taille });
  }

  return (
    <div className="mt-4 rounded-lg bg-gris-fond p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor={id} className="text-sm font-semibold">Votre taille</label>
        <span className="flex items-center gap-2">
          <input id={`${id}`} data-saisie-taille inputMode="numeric" autoComplete="off" maxLength={3} value={cm}
            onChange={(e) => saisir(e.target.value.replace(/[^\d]/g, ""))} placeholder="ex. 176" className="champ w-24 text-center" aria-describedby={`${id}-r`} />
          <span className="text-sm discret">cm</span>
        </span>
      </div>
      {!cm && connue && (
        <p className="mt-2 text-sm">
          <button type="button" className="lien font-semibold" onClick={() => saisir(String(connue))}>Utiliser {connue} cm</button>
          <span className="discret"> · d'après {detection!.taille!.origine}</span>
        </p>
      )}
      <div id={`${id}-r`} role="status" aria-live="polite" className="mt-2 text-sm">
        {!reco ? <span className="discret">On vous conseille un cadre d'après le guide du fabricant.</span>
          : reco.taille ? (
            <p>
              <strong>Taille {reco.taille} conseillée</strong>
              {!reco.achetable && <> · actuellement indisponible</>}
              {reco.confiance === "à confirmer" && <span className="discret"> · {reco.raison.charAt(0).toLowerCase() + reco.raison.slice(1)}</span>}
              {reco.achetable && selection.taille && selection.taille !== reco.taille && (
                <> · <button type="button" className="lien" onClick={() => modele && setSelection({ modele: String(modele.modelId), taille: reco.taille })}>choisir {reco.taille}</button></>
              )}
            </p>
          ) : <p>Hors du guide du fabricant : un essai en magasin est conseillé.</p>}
      </div>
      <Divulgation libelle="Guide du fabricant" signal="technique">
        <table className="w-full max-w-xs text-left text-sm tabular-nums">
          <caption className="sr-only">Taille de cadre selon la stature</caption>
          <thead><tr className="discret"><th scope="col" className="py-1 font-normal">Cadre</th><th scope="col" className="font-normal">Votre taille</th></tr></thead>
          <tbody>{guide.map(([t, a, b]) => <tr key={t} style={{ borderTop: "1px solid var(--bord)" }}><td className="py-1 font-semibold">{t}</td><td>{a} – {b} cm</td></tr>)}</tbody>
        </table>
        <p className="mt-2 text-xs discret">Entre deux tailles, le fabricant conseille la plus petite.</p>
      </Divulgation>
    </div>
  );
}

/* ---------- Choix de la variante ---------- */
export function ChoixVariante() {
  const { produit, selection, setSelection, composition } = useFiche();
  const { modeles, modele } = useModeles();
  const [conseil, setConseil] = useState<string | null>(null);
  const [epuisee, setEpuisee] = useState<string | null>(null);
  const nomCouleur = (m: Modele) => m.colors?.[0]?.colorLabel ?? String(m.modelId);
  const achetables = modeles.filter((m) => m.skus.some(skuAchetable));
  const calculateur = composition.page.includes("CalculateurTailleCycliste");
  return (
    <div data-bloc="ChoixVariante" className="space-y-5">
      {modeles.length > 1 && (
        <fieldset>
          <legend className="text-sm"><span className="font-semibold">Coloris</span> <span className="discret">· {modele ? nomCouleur(modele) : ""}</span></legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {modeles.map((m) => {
              const dispo = achetables.includes(m);
              const actif = String(m.modelId) === selection.modele;
              return (
                <button key={m.modelId} type="button" disabled={!dispo} aria-pressed={actif} aria-label={`${nomCouleur(m)}${dispo ? "" : " (épuisé)"}`}
                  onClick={() => setSelection({ modele: String(m.modelId), taille: null })}
                  className="grid h-11 w-11 place-items-center rounded-full disabled:opacity-40"
                  style={{ boxShadow: actif ? "0 0 0 2px #000" : "0 0 0 1px #D9DDE1" }}>
                  <span aria-hidden="true" className="h-8 w-8 rounded-full border border-black/10" style={{ background: m.colors?.[0]?.colorHexa }} />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {modele && (
        <fieldset>
          <legend className="text-sm font-semibold">Taille</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {modele.skus.map((s) => {
              const ok = skuAchetable(s);
              const actif = String(s.size) === selection.taille;
              const conseillee = conseil === String(s.size);
              return (
                <button key={s.skuId} type="button" aria-disabled={!ok} aria-pressed={actif} className="taille" data-taille={String(s.size)}
                  onClick={() => { if (!ok) { setEpuisee(String(s.size)); return; } setEpuisee(null); setSelection({ modele: String(modele.modelId), taille: String(s.size) }); noter("taille_choisie", produit.id, String(s.size)); }}>
                  {s.sizeValueLabel ?? s.size}
                  {conseillee && <span className="pastille-conseil" aria-hidden="true">conseillée</span>}
                  <span className="sr-only">{!ok ? " (indisponible)" : conseillee ? " (taille conseillée)" : ""}</span>
                </button>
              );
            })}
          </div>
          <TailleEpuisee taille={epuisee} />
          <RappelTaille />
          {calculateur && <ConseilTaille onConseil={setConseil} />}
        </fieldset>
      )}
    </div>
  );
}

/** Taille déjà commandée (historique de démo, même famille de produits) : rappelée, jamais présélectionnée. */
function RappelTaille() {
  const { selection, setSelection, detection } = useFiche();
  const { modele } = useModeles();
  const t = detection?.taille;
  if (!t || t.stature || !modele || selection.taille === t.taille) return null;
  const sku = modele.skus.find((s) => String(s.size) === t.taille);
  if (!sku) return null;
  return (
    <p className="mt-3 text-sm">
      Vous aviez pris <strong>{t.taille}</strong> <span className="discret">· {t.origine}</span>
      {skuAchetable(sku) && <> · <button type="button" className="lien" onClick={() => setSelection({ modele: String(modele.modelId), taille: t.taille })}>choisir {t.taille}</button></>}
    </p>
  );
}

/** Taille épuisée : on dit pourquoi, et où elle existe encore (autres coloris achetables). */
function TailleEpuisee({ taille }: { taille: string | null }) {
  const { setSelection } = useFiche();
  const { modeles, modele } = useModeles();
  if (!taille || !modele) return null;
  const nom = (m: Modele) => m.colors?.[0]?.colorLabel ?? String(m.modelId);
  const ailleurs = modeles.filter((m) => m !== modele && m.skus.some((s) => String(s.size) === taille && skuAchetable(s)));
  return (
    <p role="status" className="apparition mt-3 text-sm">
      <strong>{taille} n'est pas disponible{modeles.length > 1 ? ` en ${nom(modele)}` : ""}.</strong>{" "}
      {ailleurs.length ? <>Disponible en{" "}
        {ailleurs.map((m, i) => (
          <span key={m.modelId}>{i > 0 && (i === ailleurs.length - 1 ? " et " : ", ")}
            <button type="button" className="lien" onClick={() => setSelection({ modele: String(m.modelId), taille })}>{nom(m)}</button>
          </span>
        ))}.</>
        : <span className="discret">Ni livraison ni stock en magasin pour le moment.</span>}
    </p>
  );
}

/* ---------- Disponibilité ---------- */
export function DisponibiliteLivraison() {
  const { sku, modele } = useModeles();
  const { composition } = useFiche();
  const lignes = composition.transaction.livraison.filter(([[m]]) => String(m) === String(modele?.modelId));
  const delai = (t: unknown) => lignes.find(([[, x]]) => String(x) === String(t))?.[1];
  const jours = lignes.map(([, d]) => parseInt(String(d), 10)).filter(Number.isFinite);
  const magasins = sku?.availableInStores?.length ?? 0;
  return (
    <div data-bloc="DisponibiliteLivraison" className="space-y-2 text-sm">
      {sku ? (
        skuAchetable(sku) ? (
          <>
            <Ligne ok={delai(sku.size) !== "magasin seulement"}>
              {delai(sku.size) === "magasin seulement" ? "Pas de livraison à domicile pour cette taille" : <>Livraison à domicile en <strong>{delai(sku.size)}</strong></>}
            </Ligne>
            <Ligne ok={magasins > 0}>{magasins > 0 ? <>En stock dans <strong>{magasins} magasin{magasins > 1 ? "s" : ""}</strong></> : "Pas de stock en magasin"}</Ligne>
          </>
        ) : <p className="font-semibold" style={{ color: "#D70321" }}>Cette taille n'est pas disponible.</p>
      ) : lignes.length ? (
        <Ligne ok>{jours.length ? <>Livraison à domicile dès <strong>{Math.min(...jours)} j</strong></> : "Disponible en magasin"}</Ligne>
      ) : <p>Aucune taille achetable pour ce coloris.</p>}
    </div>
  );
}
function Ligne({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2">
      <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: ok ? "#378D2E" : "#8996A2" }} />
      <span>{children}</span>
    </p>
  );
}

/* ---------- Appel à l'action ---------- */
export function CTA() {
  const { composition, produit } = useFiche();
  const { sku } = useModeles();
  const [ajoute, setAjoute] = useState(false);
  const [rappel, setRappel] = useState(false);
  const indispo = composition.transaction.options.length === 0;
  const pret = !indispo && sku && skuAchetable(sku);
  const garantie = garantieTexte(produit.raw.guarantee);
  function clic() {
    if (pret) { setAjoute(true); setRappel(false); noter("ajout_panier", produit.id, `taille ${sku?.size}`); return; }
    // Sans taille : le bouton reste actif et amène au choix, au lieu d'avoir l'air cassé.
    setRappel(true);
    const zone = document.querySelector("[data-bloc='ChoixVariante']");
    zone?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    zone?.querySelector<HTMLButtonElement>(".taille:not([aria-disabled='true'])")?.focus({ preventScroll: true });
  }
  return (
    <div data-bloc="CTA">
      <button type="button" className="btn-cta w-full" disabled={indispo} onClick={clic}>
        {indispo ? composition.transaction.cta : "Ajouter au panier"}
      </button>
      <p role="status" className="mt-2 min-h-5 text-sm">
        {ajoute && <>Ajouté au panier de démonstration, aucun achat réel. <Etiquette ton="demo">Prototype</Etiquette></>}
        {rappel && !pret && <strong>Choisissez d'abord votre taille.</strong>}
      </p>
      <Reassurance garantie={garantie} />
    </div>
  );
}

/** Services rassurants sous le bouton. La garantie vient de la fiche ; les services génériques sont marqués « démo ». */
function Reassurance({ garantie }: { garantie: string | null }) {
  const { composition, produit } = useFiche();
  const cher = (produit.faits.prix_ref.valeur ?? 0) >= 100;
  const atelier = composition.axes.D >= 0.3 && composition.axes.T >= 0.4;
  const lignes: [string, string, boolean][] = [
    ...(garantie ? [["bouclier", `Garantie ${garantie.split(/,\s*/)[0].replace(/^Garantie\s+/i, "").replace(/\.$/, "")}`, false] as [string, string, boolean]] : []),
    ["retour", "Retours et échanges en magasin ou par colis", true],
    ...(cher ? [["carte", "Paiement en plusieurs fois", true] as [string, string, boolean]] : []),
    ...(atelier ? [["cle", "Montage et premier réglage en atelier", true] as [string, string, boolean]] : []),
  ];
  return (
    <ul className="mt-3 space-y-2 border-t pt-4 text-sm" style={{ borderColor: "var(--bord)" }}>
      {lignes.map(([icone, texte, demo]) => (
        <li key={texte} className="flex items-center gap-3">
          <Icone nom={icone} />
          <span>{texte}{demo && <> <Etiquette ton="demo">Démo</Etiquette></>}</span>
        </li>
      ))}
    </ul>
  );
}
function Icone({ nom }: { nom: string }) {
  const d: Record<string, string> = {
    bouclier: "M10 2l6 2.5v4.7c0 4-2.6 7-6 8.8-3.4-1.8-6-4.8-6-8.8V4.5L10 2z",
    retour: "M4 8h9a4 4 0 010 8H8M4 8l3-3M4 8l3 3",
    carte: "M3 5h14v10H3zM3 8.5h14",
    cle: "M12.5 3.5a4 4 0 00-3.8 5.3L3.5 14v2.5H6l5.2-5.2a4 4 0 101.3-7.8z",
  };
  return <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="#3643BA" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d[nom]} /></svg>;
}

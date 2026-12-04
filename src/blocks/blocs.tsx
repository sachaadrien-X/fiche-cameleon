/**
 * Blocs du registre (CDC §5.5), en chapitres épurés : l'essentiel en surface, le détail replié.
 * Chaque bloc n'affiche que des faits de l'adaptateur ou des données étiquetées.
 * Les blocs du groupe « taille » sont rendus dans le panneau d'achat (voir transaction.tsx).
 */
import { PHOTOS_ACCESSOIRES } from "../data/photos-accessoires";
import { useId, useMemo, useState } from "react";
import { v } from "../engine/adapter";
import { THEMES_AVIS } from "../data/produits";
import avisIA from "../ia/avis-ia.json";
import { LIBELLE_USAGE, THEME_DE_QUESTION, analyseVerifiee, trier, usageDe, type AvisSource, type ContexteTri, type EntreeAvis } from "../ia/avis";
import { lignes, parNiveau, useFiche } from "./contexte";
import { Chapitre, Etiquette } from "./commun";
import { CONSEIL_CONTEXTE, DEFINITIONS, GROUPES_TERRAIN, TAILLES, criteresReparabilite, garantieTexte, nomAccessoire, phrase, phraseDeLaFiche, piecesStandard, specsParTaille } from "./savoir";

const nb = (x: number | null | undefined) => x?.toLocaleString("fr-FR");

/* ---------- Taille : rendus dans le panneau d'achat ---------- */
export const CalculateurTailleCycliste = () => null;
export const GuideTaille = () => null;

/* ---------- Usage (piste 2) ---------- */
export function SelecteurContexte() {
  const { produit, contexte, setContexte } = useFiche();
  const pression = v(produit.faits, "pression");
  const ctx = v(produit.faits, "contextes");
  // Vélo : 4 terrains clairs au lieu des 8 contextes bruts ; sports : liste du fabricant telle quelle.
  const choix: [string, string][] = pression
    ? GROUPES_TERRAIN.filter((g) => g.membres.some((m) => ctx.includes(m))).map((g) => [g.id, g.libelle])
    : ctx.map((c) => [c, c]);
  const conseil = contexte ? CONSEIL_CONTEXTE[contexte] : null;
  return (
    <Chapitre id="SelecteurContexte" surtitre="Votre pratique" titre={pression ? "Vous roulerez surtout…" : "Pour quel sport ?"}
      sources={[{ type: "json", detail: produit.faits.contextes.chemin }]}>
      <div role="radiogroup" aria-label={pression ? "Terrain principal" : "Sport"} className="flex flex-wrap gap-2">
        {choix.map(([id, lib]) => (
          <button key={id} type="button" role="radio" aria-checked={contexte === id} className="choix"
            onClick={() => setContexte(contexte === id ? null : id)}>{lib}</button>
        ))}
      </div>
      <p role="status" className="mt-4 min-h-6">
        {contexte
          ? conseil && pression
            ? <>Repères ajustés : {conseil.charAt(0).toLowerCase() + conseil.slice(1)} <Etiquette>Conseil général</Etiquette></>
            : <>Le fabricant indique ce produit pour le <strong>{contexte}</strong>.</>
          : <span className="discret">Facultatif : choisissez pour ajuster les conseils de la page.</span>}
      </p>
    </Chapitre>
  );
}

/* ---------- Réglages et limites ---------- */
export function ReglagesUsage() {
  const { produit, niveau, contexte } = useFiche();
  const F = produit.faits;
  const p = v(F, "pression");
  const charge = v(F, "charge_max");
  const id = useId();
  const [poids, setPoids] = useState("");
  const kg = Number(poids.replace(",", "."));
  const conseil = contexte ? CONSEIL_CONTEXTE[contexte] : null;
  return (
    <Chapitre id="ReglagesUsage" surtitre="Bien rouler" titre="Les bons réglages"
      libelleDetails={charge ? "Calculer ce que je peux emporter" : "Détails"} signal={null}
      details={charge ? (
        <div>
          <label htmlFor={id} className="text-sm font-semibold">Votre poids <span className="font-normal discret">(utilisé pour ce calcul seulement, jamais enregistré)</span></label>
          <div className="mt-1 flex items-center gap-2">
            <input id={id} inputMode="decimal" value={poids} onChange={(e) => setPoids(e.target.value)} className="champ w-24" aria-describedby={`${id}-r`} />
            <span className="discret">kg</span>
          </div>
          <p id={`${id}-r`} role="status" className="mt-2 min-h-6 text-sm">
            {poids && Number.isFinite(kg) && kg > 0 && (kg < charge
              ? <>Il vous reste <strong>{nb(charge - kg)} kg</strong> pour les bagages et l'équipement.</>
              : <strong>Au-delà de la charge maximale de {charge} kg.</strong>)}
          </p>
        </div>
      ) : undefined}
      sources={[{ type: "json", detail: [p && F.pression.chemin, charge && F.charge_max.chemin].filter(Boolean).join(" · ") }]}>
      <dl className="grid gap-6 sm:grid-cols-2">
        {p && (
          <div>
            <dt className="text-sm discret">Pression des pneus</dt>
            <dd className="chiffre mt-1">{nb(p[0])} – {nb(p[1])} <span className="text-base font-semibold">bar</span></dd>
            <dd className="mt-1 text-sm">{conseil ?? parNiveau(niveau, {
              debutant: "Le bar est l'unité affichée sur la plupart des pompes. Restez entre ces deux valeurs.",
              neutre: "Plage du fabricant, en chambre à air.",
              expert: "Plage du fabricant, en chambre à air.",
            })}{conseil && <> <Etiquette>Conseil général</Etiquette></>}</dd>
          </div>
        )}
        {charge && (
          <div>
            <dt className="text-sm discret">Charge maximale</dt>
            <dd className="chiffre mt-1">{charge} <span className="text-base font-semibold">kg</span></dd>
            <dd className="mt-1 text-sm">Cycliste et équipement compris.</dd>
          </div>
        )}
      </dl>
    </Chapitre>
  );
}

/* ---------- Écosystème ---------- */
export function AccessoiresCites() {
  const { produit } = useFiche();
  const [ajoutes, setAjoutes] = useState<string[]>([]);
  const refs = v(produit.faits, "refs_citees");
  const citations = [...new Set(refs.map(([, c]) => c))];
  const pedales = phraseDeLaFiche(produit.raw, /pédales automatiques/i);
  return (
    <Chapitre id="AccessoiresCites" surtitre="Pour aller avec" titre="Ce que le fabricant recommande"
      libelleDetails="Pourquoi ces accessoires ?" signal={null}
      details={<ul className="space-y-3">{citations.map((c) => <li key={c} className="citation">« {c} »</li>)}</ul>}
      sources={[{ type: "json", detail: produit.faits.refs_citees.chemin }, { type: "equipe", detail: "noms lus dans la phrase du fabricant, sans promesse de compatibilité au-delà ; photos relevées sur la page produit publique de chaque référence (src/data/photos-accessoires.ts)" }]}>
      <ul className="grid gap-3 sm:grid-cols-3">
        {refs.map(([r, c]) => {
          const ok = ajoutes.includes(r);
          return (
            <li key={r} className="flex flex-col justify-between gap-4 rounded-lg border p-4" style={{ borderColor: "var(--bord)" }}>
              <div>
                <div className="mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-md bg-gris-fond">
                  {PHOTOS_ACCESSOIRES[r]
                    ? <img src={`${PHOTOS_ACCESSOIRES[r].url}?format=auto&quality=70&f=320x320`} alt={nomAccessoire(c, r)} width={320} height={320}
                        className="h-full w-full object-contain mix-blend-multiply" />
                    : <p className="px-3 text-center text-xs discret">Photo indisponible : cette référence n'a plus de page produit.</p>}
                </div>
                <p className="font-semibold leading-snug">{nomAccessoire(c, r)}</p>
                <p className="mt-1 text-xs discret">Réf. {r}</p>
              </div>
              <button type="button" aria-pressed={ok} onClick={() => setAjoutes(ok ? ajoutes.filter((x) => x !== r) : [...ajoutes, r])}
                className="choix justify-center" aria-label={`${ok ? "Retirer" : "Ajouter"} ${nomAccessoire(c, r)} (panier de démonstration)`}>
                {ok ? "✓ Ajouté" : "+ Ajouter"}
              </button>
            </li>
          );
        })}
      </ul>
      {pedales && (
        <div className="mt-4 rounded-lg border p-4 text-sm" style={{ borderColor: "var(--bord)" }}>
          <p className="font-semibold">Pédales automatiques</p>
          <p className="mt-1 citation">« {pedales} »</p>
          <p className="mt-2 text-xs discret">La fiche conseille ce type de pédales sans citer de référence : nous n'en proposons donc aucune.</p>
        </div>
      )}
      <p className="mt-3 text-xs discret">Prix et disponibilité sur la fiche de chaque accessoire. <Etiquette ton="demo">Panier démo</Etiquette></p>
    </Chapitre>
  );
}

export function CycleDeVie() {
  const { produit, niveau } = useFiche();
  const r = produit.raw;
  const g = garantieTexte(r.guarantee);
  const morceaux = g ? g.split(/,\s*/) : [];
  return (
    <Chapitre id="CycleDeVie" surtitre="Seconde vie et réparabilité" titre="Faire durer, réparer, transmettre" signal={null} libelleDetails="Entretien et rangement"
      details={(r.maintenanceAdv || r.storageAdv || r.notice) && (
        <dl className="space-y-3 text-sm">
          {r.maintenanceAdv && <div><dt className="font-semibold">Entretien</dt><dd>{r.maintenanceAdv}</dd></div>}
          {r.storageAdv && <div><dt className="font-semibold">Rangement</dt><dd>{r.storageAdv}</dd></div>}
          {r.notice && <div><dt className="font-semibold">Notice</dt><dd><a className="lien" href={r.notice} target="_blank" rel="noreferrer">Notice du fabricant (PDF, nouvel onglet)</a></dd></div>}
        </dl>
      )}
      ouvert={niveau === "expert"}
      sources={[{ type: "json", detail: "guarantee · maintenanceAdv · storageAdv · notice" }]}>
      {morceaux.length > 0 && (
        <ul className="grid grid-cols-3 gap-4">
          {morceaux.map((m) => {
            const [, quoi] = m.match(/(?:pour|sur)\s+(?:le|la|les)?\s*(.+)$/i) ?? [];
            const duree = m.replace(/\s*(?:pour|sur)\s+.*$/i, "").replace(/^Garantie\s+/i, "");
            return (
              <li key={m}>
                <p className="chiffre first-letter:uppercase">{duree}</p>
                {quoi && <p className="mt-1 text-sm discret first-letter:uppercase">{quoi.replace(/\.$/, "")}</p>}
              </li>
            );
          })}
        </ul>
      )}
      <FaireDurer />
    </Chapitre>
  );
}
/** Frise du cycle de vie (inspirée des fiches qui montrent l'occasion et la réparation à côté du neuf) :
 *  chaque étape dit d'où vient son contenu : phrase de la fiche, repère général de l'équipe, ou service de démonstration. */
function FaireDurer() {
  const { produit } = useFiche();
  const r = produit.raw;
  const criteres = criteresReparabilite(r);
  const std = piecesStandard(r);
  const entretien = phraseDeLaFiche(r, /nettoyer|jet haute pression|lubrifi/i);
  const documentes = criteres.filter((c) => c.ok).length;
  const etapes: { titre: string; corps: React.ReactNode; origine: "fiche" | "repere" | "demo" }[] = [
    { titre: "Entretenir", origine: "fiche", corps: entretien ? <p className="citation">« {entretien} »</p> : <p>Voir les conseils d'entretien ci-dessous.</p> },
    { titre: "Réparer", origine: std.length ? "fiche" : "demo", corps: std.length
      ? <p>{std.length} pièces à des standards répandus, donc plus faciles à remplacer chez un réparateur.</p>
      : <p>Diagnostic et réparation en atelier.</p> },
    { titre: "Revendre", origine: "demo", corps: <p>Estimation en ligne, contrôle par un technicien en magasin, puis bon d'achat. Le produit révisé repart chez un autre sportif.</p> },
    { titre: "Recycler", origine: "repere", corps: <p>En France, les articles de sport, vélos compris, ont une filière de collecte dédiée : points de collecte et déchetteries.</p> },
  ];
  const ORIGINE = { fiche: <Etiquette>D'après la fiche</Etiquette>, repere: <Etiquette>Repère général de l'équipe</Etiquette>, demo: <Etiquette ton="demo">Service démo</Etiquette> };
  return (
    <div className="mt-8 space-y-8">
      <ol className="grid gap-3 sm:grid-cols-4" aria-label="Le cycle de vie de ce produit">
        {etapes.map((e, i) => (
          <li key={e.titre} className="flex flex-col gap-2 rounded-lg bg-gris-fond p-4 text-sm">
            <p className="font-semibold"><span className="mr-2 tabular-nums discret" aria-hidden="true">{i + 1}</span>{e.titre}</p>
            <div className="flex-1">{e.corps}</div>
            <div>{ORIGINE[e.origine]}</div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="rep-t">
        <h3 id="rep-t" className="font-semibold">Ce que la fiche dit de la réparabilité</h3>
        <p className="mt-1 text-sm discret">{documentes} critères sur {criteres.length} sont renseignés par la fiche. Grille inspirée des critères de l'indice de réparabilité (documentation, pièces, garantie) : ce n'est pas un indice officiel.</p>
        <ul className="mt-3 divide-y text-sm" style={{ borderColor: "var(--bord)" }}>
          {criteres.map((c) => (
            <li key={c.nom} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2" style={{ borderColor: "var(--bord)" }}>
              <span aria-hidden="true" className={c.ok ? "text-succes" : "discret"}>{c.ok ? "✓" : "—"}</span>
              <span className="font-semibold">{c.nom}</span>
              <span className="discret">{c.ok ? "" : "Non renseigné · "}{c.detail}</span>
              {c.citation && <span className="w-full pl-6 text-xs discret">« {c.citation} »</span>}
            </li>
          ))}
        </ul>
      </section>

      {std.length > 0 && (
        <details className="accordeon">
          <summary>Les pièces aux standards répandus ({std.length})</summary>
          <ul className="space-y-2 pb-4 text-sm">
            {std.map((x) => <li key={x.nom}><span className="font-semibold">{x.nom}</span><span className="block text-xs discret">« {x.preuve} »</span></li>)}
          </ul>
          <p className="pb-4 text-xs discret">Le nom du standard est un repère de l'équipe ; la phrase entre guillemets est celle de la fiche.</p>
        </details>
      )}

      <div className="rounded-lg border p-4 text-sm" style={{ borderColor: "var(--bord)" }}>
        <p className="font-semibold">Ce modèle en seconde main</p>
        <p className="mt-1 discret">En production, les exemplaires révisés de ce modèle s'afficheraient ici, à côté du neuf : état, réparations faites et garantie. Aucune donnée d'occasion n'est fournie pour la démo.</p>
        <p className="mt-2"><Etiquette ton="demo">Emplacement démo</Etiquette></p>
      </div>
    </div>
  );
}

/** Produits peu durables (moteur : axe D faible) : une ligne « Faire durer » seulement, sans frise. */
export function FaireDurerCourt() {
  const { produit } = useFiche();
  const entretien = lignes(produit.raw.maintenanceAdv)[0] ?? phraseDeLaFiche(produit.raw, /laver/i);
  return (
    <div className="mt-6 rounded-lg bg-gris-fond p-4 text-sm">
      <p className="font-semibold">Faire durer</p>
      {entretien && <p className="mt-1">Entretien, d'après la fiche : « {entretien} »</p>}
      <p className="mt-1">En fin de vie, même usés ou troués, les textiles se déposent en point de collecte textile. <Etiquette>Repère général de l'équipe</Etiquette></p>
    </div>
  );
}

export function TestsQualite() {
  const { produit, composition } = useFiche();
  const [intro, ...reste] = lignes(produit.raw.labTests);
  return (
    <Chapitre id="TestsQualite" surtitre="Qualité" titre="Testé avant d'être vendu" libelleDetails="Voir les tests" signal="technique"
      details={reste.length ? <ul className="list-disc space-y-1 pl-5 text-sm">{reste.map((x) => <li key={x}>{x}</li>)}</ul> : undefined}
      sources={[{ type: "json", detail: "labTests" }]}>
      <p>{intro}</p>
      {!composition.page.includes("CycleDeVie") && <FaireDurerCourt />}
    </Chapitre>
  );
}

/* ---------- Bénéfices ---------- */
type Benef = { productBenefitLabel?: string; productBenefitValue?: string };
function ListeBenefices({ expliquer }: { expliquer: boolean }) {
  const { produit } = useFiche();
  const b = (produit.raw.productBenefits ?? []) as Benef[];
  return (
    <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      {b.map((x) => {
        const termes = expliquer ? Object.keys(DEFINITIONS).filter((t) => (x.productBenefitValue ?? "").toLowerCase().includes(t)) : [];
        return (
          <li key={x.productBenefitLabel} className="flex gap-3">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-1 h-4 w-4 shrink-0" style={{ color: "var(--lien)" }}><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div>
              <p className="font-semibold first-letter:uppercase">{x.productBenefitLabel}</p>
              <p className="mt-0.5 text-sm discret">{x.productBenefitValue}</p>
              {termes.map((t) => <p key={t} className="mt-1 text-sm"><strong>{t}</strong> : {DEFINITIONS[t]}</p>)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
export function BeneficesSimples() {
  return <Chapitre id="BeneficesSimples" surtitre="L'essentiel" titre="Les points forts" sources={[{ type: "json", detail: "productBenefits" }]}><ListeBenefices expliquer={false} /></Chapitre>;
}
export function BeneficesExpliques() {
  return (
    <Chapitre id="BeneficesExpliques" surtitre="L'essentiel" titre="Ce que ce produit vous apporte"
      sources={[{ type: "json", detail: "productBenefits" }, { type: "equipe", detail: "définitions du glossaire fermé" }]}>
      <ListeBenefices expliquer />
    </Chapitre>
  );
}

/* ---------- Avis (démo) ---------- */
export function AvisParThemes() {
  const { produit, niveau, contexte, detection } = useFiche();
  const [theme, setTheme] = useState<string | null>(null);
  const [profil, setProfil] = useState<"tous" | "debutant" | "expert" | "critiques">("tous");
  const avis = produit.avis;
  // Analyse IA (pré-générée, revérifiée ici) : étiquettes et extraits ; sans elle, étiquettes de l'équipe.
  const ia = useMemo(() => analyseVerifiee(avis, (avisIA as Record<string, EntreeAvis>)[produit.id], Object.keys(THEMES_AVIS)), [avis, produit.id]);
  const themesDe = (a: AvisSource) => ia?.analyses.get(a.id)?.themes ?? a.themes;
  const profilDe = (a: AvisSource) => { const p = ia?.analyses.get(a.id)?.profil; return p ? (p === "confirme" ? "expert" : p) : a.niveau; };
  const themes = useMemo(() => {
    const c = new Map<string, number>();
    for (const a of avis) for (const t of themesDe(a)) c.set(t, (c.get(t) ?? 0) + 1);
    return [...c.entries()].sort((x, y) => y[1] - x[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avis, ia]);
  const interets = (detection?.interets ?? []).map((i) => THEME_DE_QUESTION[i.question]).filter(Boolean);
  const ctx: ContexteTri = { niveau, usage: usageDe(contexte), themes: theme ? [theme, ...interets] : interets };
  const tries = trier(avis, ia?.analyses ?? null, ctx);
  const PROFILS_AVIS = [["tous", "Tous"], ["debutant", "Débutants"], ["expert", "Confirmés"], ["critiques", "Notes de 3 ou moins"]] as const;
  const filtres = tries.filter(({ avis: a }) => (!theme || themesDe(a).includes(theme))
    && (profil === "tous" || (profil === "critiques" ? a.note <= 3 : profilDe(a) === profil)));
  const filtre = !!theme || profil !== "tous";
  const liste = filtre ? filtres : filtres.slice(0, 3);
  const r = produit.raw.reviews as { notation: number; count: number };
  const pourQui = [niveau !== "neutre" && `votre niveau (${niveau === "debutant" ? "débutant" : "confirmé"})`, ctx.usage && `votre pratique (${LIBELLE_USAGE[ctx.usage] ?? ctx.usage})`].filter(Boolean).join(" et ");
  return (
    <Chapitre id="AvisParThemes" surtitre="Avis clients" titre="Ce qu'en disent les clients"
      sources={[{ type: "json", detail: "reviews.notation · reviews.count" }, { type: "demo", detail: "textes d'avis fictifs (data/enriched/avis.json)" }, ...(ia ? [{ type: "equipe" as const, detail: `analyse des avis par ${ia.modele}, vérifiée (src/ia/avis-ia.json)` }] : [])]}>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <p><span className="chiffre">{r.notation.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</span><span className="discret"> / 5</span></p>
        <p className="pb-1 text-sm discret">{r.count.toLocaleString("fr-FR")} avis sur la fiche</p>
      </div>

      {ia && ia.syntheses.length > 0 && (
        <div className="mt-6">
          <p className="text-sm font-semibold">Ce qui revient, thème par thème</p>
          <ul className="mt-2 space-y-2 text-sm">
            {ia.syntheses.map((x) => (
              <li key={x.theme}><span className="font-semibold">{THEMES_AVIS[x.theme] ?? x.theme}</span> · {x.phrase} <span className="discret">(d'après {x.avis.length} avis)</span></li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 text-sm font-semibold">Filtrer <Etiquette ton="demo">Avis d'exemple</Etiquette></p>
      <div role="radiogroup" aria-label="Thèmes des avis" className="mt-3 flex flex-wrap gap-2">
        {themes.map(([t, n]) => (
          <button key={t} type="button" role="radio" aria-checked={theme === t} className="choix" onClick={() => setTheme(theme === t ? null : t)}>
            {THEMES_AVIS[t] ?? t}<span className="ml-1.5 tabular-nums opacity-70">{n}</span>
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Filtrer les avis par profil" className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="discret">Écrits par :</span>
        {PROFILS_AVIS.map(([k, lib]) => (
          <button key={k} type="button" role="radio" aria-checked={profil === k} className="choix" onClick={() => setProfil(k)}>{lib}</button>
        ))}
      </div>
      <p className="mt-4 text-xs discret" aria-live="polite">
        {filtre ? `${liste.length} avis d'exemple ${liste.length > 1 ? "correspondent" : "correspond"}` : `Les 3 avis les plus utiles pour vous, sur ${avis.length}`}
        {ia && pourQui ? `, triés selon ${pourQui}.` : "."}
      </p>
      {liste.length === 0 && <p className="mt-3 text-sm">Aucun avis d'exemple ne correspond à ces filtres.</p>}
      <ul className="mt-3 divide-y" style={{ borderColor: "var(--bord)" }}>
        {liste.map(({ avis: a, analyse: x, raisons }) => (
          <li key={a.id} className="py-4 first:pt-0" style={{ borderColor: "var(--bord)" }}>
            <p className="text-sm" aria-label={`Note : ${a.note} sur 5`}><span aria-hidden="true">{"★".repeat(a.note)}<span className="opacity-25">{"★".repeat(5 - a.note)}</span></span></p>
            <p className="mt-1">{a.texte}</p>
            {x && (x.points_forts.length > 0 || x.points_faibles.length > 0) && (
              <ul className="mt-2 space-y-0.5 text-sm">
                {x.points_forts.map((e) => <li key={e}><span aria-hidden="true" className="mr-1.5 font-semibold text-succes">+</span><span className="sr-only">Point fort : </span>{e}</li>)}
                {x.points_faibles.map((e) => <li key={e}><span aria-hidden="true" className="mr-1.5 font-semibold">−</span><span className="sr-only">Point faible : </span>{e}</li>)}
              </ul>
            )}
            {raisons.length > 0 && <p className="mt-2 text-xs discret">Mis en avant : {raisons.join(" · ")}</p>}
          </li>
        ))}
      </ul>
      {ia && (
        <details className="mt-2 text-xs">
          <summary className="lien cursor-pointer">Comment ces avis sont triés</summary>
          <p className="mt-2 max-w-prose discret">
            {ia.modele} a lu chaque avis : thèmes, profil de l'auteur (débutant ou confirmé), terrain ou sport, points forts et points faibles,
            et une note d'utilité de 0 à 3. Avant l'affichage, chaque extrait est retrouvé mot pour mot dans l'avis et chaque étiquette dans une liste fermée.
            Le tri, lui, est fixe : utilité, plus 3 si l'auteur a votre niveau, plus 2 s'il parle de votre terrain, plus 1 par sujet qui vous intéresse.
            {ia.ecartees > 0 && ` ${ia.ecartees} analyse(s) refusée(s) : ces avis gardent les étiquettes de l'équipe.`} Les avis sont des exemples fictifs.
          </p>
        </details>
      )}
    </Chapitre>
  );
}

export function ImpactCO2() {
  const { produit } = useFiche();
  return (
    <Chapitre id="ImpactCO2" surtitre="Environnement" titre="Impact environnemental" sources={[{ type: "json", detail: "climateImpactKgCO2e" }]}>
      <p><span className="chiffre">{nb(Number(produit.raw.climateImpactKgCO2e))}</span> kg CO₂e</p>
    </Chapitre>
  );
}

/* ---------- Pédagogie ---------- */
export function SpecsEnSensations() {
  const { produit } = useFiche();
  const s = v(produit.faits, "sensations");
  return (
    <Chapitre id="SpecsEnSensations" surtitre="En clair" titre="Ce que ça change pour vous" libelleDetails="Ce qu'en dit le fabricant" signal="technique"
      details={<ul className="space-y-3">{s.filter((x) => x.citation).map((x) => <li key={x.id} className="citation">« {x.citation} »</li>)}</ul>}
      sources={[{ type: "equipe", detail: "définitions de la table fermée SENSATIONS" }, { type: "json", detail: "citations : " + [...new Set(s.map((x) => x.chemin))].join(", ") }]}>
      <ul className="space-y-4">
        {s.map((x) => {
          const [terme, ...def] = x.definition.split(" : ");
          return (
            <li key={x.id}>
              <p><strong>{terme}</strong>{def.length ? <> — {def.join(" : ")}</> : null}</p>
            </li>
          );
        })}
      </ul>
    </Chapitre>
  );
}

export function Glossaire() {
  const { produit } = useFiche();
  const j = v(produit.faits, "jargon");
  return (
    <Chapitre id="Glossaire" surtitre="En clair" titre="Les mots de cette fiche"
      sources={[{ type: "equipe", detail: "glossaire fermé" }, { type: "json", detail: "termes repérés dans functionalities" }]}>
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {j.map((t) => <div key={t}><dt className="font-semibold first-letter:uppercase">{t}</dt><dd className="text-sm discret">{DEFINITIONS[t]}</dd></div>)}
      </dl>
    </Chapitre>
  );
}

/* ---------- Technique ---------- */
type Fonc = { functionalityTitle?: string; functionalityValue?: string };
/** Familles de composants : regroupement par mots du titre fourni par la fiche (aucun texte réécrit). */
const FAMILLES: { nom: string; motif: RegExp }[] = [
  { nom: "Cadre, fourche et poste de pilotage", motif: /cadre|fourche|cintre|potence|pilotage|position|protection/i },
  { nom: "Transmission", motif: /transmission|vitesse|d[ée]railleur|p[ée]dalier/i },
  { nom: "Freinage", motif: /frein/i },
  { nom: "Roues et pneus", motif: /roue|pneu|jante/i },
];
export function familles<T extends { functionalityTitle?: string }>(f: T[]): { nom: string; items: T[] }[] {
  const out = FAMILLES.map((x) => ({ nom: x.nom, items: [] as T[] }));
  const autres: T[] = [];
  for (const x of f) {
    const i = FAMILLES.findIndex((g) => g.motif.test(x.functionalityTitle ?? ""));
    (i >= 0 ? out[i].items : autres).push(x);
  }
  return [...out, { nom: "Autres informations", items: autres }].filter((g) => g.items.length);
}

export function Composants() {
  const { produit, niveau, signaler } = useFiche();
  const f = ((produit.raw.functionalities ?? []) as Fonc[]).filter((x) => !/choisir la taille/i.test(x.functionalityTitle ?? ""));
  const groupes = familles(f);
  return (
    <Chapitre id="Composants" surtitre="Fiche technique" titre="Composants" sources={[{ type: "json", detail: "functionalities[], regroupées par titre" }]}>
      <div className="space-y-6">
        {groupes.map((g, gi) => (
          <div key={g.nom}>
            <h3 className="mb-1 text-sm font-semibold">{g.nom}</h3>
            <div className="filet" style={{ borderBottom: "1px solid var(--bord)" }}>
              {g.items.map((x, i) => (
                <details key={i} className="accordeon" open={niveau === "expert" && gi === 0 && i === 0 ? true : undefined}
                  onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) signaler("technique", "Composants"); }}>
                  <summary>{x.functionalityTitle ? phrase(x.functionalityTitle, produit.raw) : `Caractéristique ${i + 1}`}</summary>
                  <div className="apparition space-y-1 pb-4 text-sm">{lignes(x.functionalityValue).map((l, k) => <p key={k}>{l}</p>)}</div>
                </details>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Chapitre>
  );
}

export function SpecsParTaille() {
  const { produit, selection } = useFiche();
  const rows = specsParTaille(produit.raw);
  const cols = TAILLES.filter((t) => rows.some((r) => r.valeurs[t]));
  return (
    <Chapitre id="SpecsParTaille" surtitre="Fiche technique" titre="Cotes par taille" sources={[{ type: "json", detail: "functionalities[] (lignes « taille - valeur »)" }]}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau des cotes, défilable">
        <table className="w-full min-w-[480px] text-left text-sm tabular-nums">
          <caption className="sr-only">Valeurs par taille de cadre{selection.taille ? `, taille ${selection.taille} sélectionnée` : ""}</caption>
          <thead><tr className="discret"><th scope="col" className="py-2 pr-4 font-normal">Élément</th>{cols.map((c) => <th key={c} scope="col" className={`pr-4 ${c === selection.taille ? "text-black" : "font-normal"}`}>{c}</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.attribut} style={{ borderTop: "1px solid var(--bord)" }}>
              <th scope="row" className="py-2 pr-4 font-normal">{r.attribut}</th>
              {cols.map((c) => <td key={c} className={`whitespace-nowrap pr-4 ${c === selection.taille ? "font-semibold" : ""}`} style={c === selection.taille ? { background: "#f5f4f5" } : undefined}>{r.valeurs[c] ?? "—"}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Chapitre>
  );
}

export function CaracteristiquesBrutes() {
  const { produit } = useFiche();
  const s = ((produit.raw.structurationValues ?? []) as { structurationValueLabel: string }[])
    .map((x) => x.structurationValueLabel).filter((x) => !/concern/i.test(x));
  return (
    <Chapitre id="CaracteristiquesBrutes" surtitre="Fiche technique" titre="Caractéristiques" sources={[{ type: "json", detail: "structurationValues" }]}>
      <ul className="flex flex-wrap gap-2">{[...new Set(s)].map((x) => <li key={x} className="choix">{x}</li>)}</ul>
    </Chapitre>
  );
}

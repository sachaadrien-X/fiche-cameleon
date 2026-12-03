/**
 * Blocs du registre (CDC §5.5), en chapitres épurés : l'essentiel en surface, le détail replié.
 * Chaque bloc n'affiche que des faits de l'adaptateur ou des données étiquetées.
 * Les blocs du groupe « taille » sont rendus dans le panneau d'achat (voir transaction.tsx).
 */
import { useId, useMemo, useState } from "react";
import { v } from "../engine/adapter";
import { THEMES_AVIS } from "../data/produits";
import { lignes, parNiveau, useFiche } from "./contexte";
import { Chapitre, Etiquette } from "./commun";
import { CONSEIL_CONTEXTE, DEFINITIONS, TAILLES, garantieTexte, phrase, specsParTaille } from "./savoir";

const nb = (x: number | null | undefined) => x?.toLocaleString("fr-FR");

/* ---------- Taille : rendus dans le panneau d'achat ---------- */
export const CalculateurTailleCycliste = () => null;
export const GuideTaille = () => null;

/* ---------- Usage (piste 2) ---------- */
const TERRAIN: Record<string, string> = {
  route: "sur route", gravel: "en gravel", gravier: "sur gravier", chemin: "sur chemins", cyclotourisme: "en cyclotourisme",
  "sous bois": "en sous-bois", boue: "dans la boue", rocaille: "sur la rocaille",
};
export function SelecteurContexte() {
  const { produit, contexte, setContexte } = useFiche();
  const pression = v(produit.faits, "pression");
  const ordre = Object.keys(TERRAIN);
  const rang = (c: string) => (ordre.includes(c) ? ordre.indexOf(c) : ordre.length);
  const ctx = pression ? [...v(produit.faits, "contextes")].sort((a, b) => rang(a) - rang(b)) : v(produit.faits, "contextes");
  const conseil = contexte ? CONSEIL_CONTEXTE[contexte] : null;
  return (
    <Chapitre id="SelecteurContexte" surtitre="Votre pratique" titre={pression ? "Vous roulerez surtout…" : "Pour quel sport ?"}
      sources={[{ type: "json", detail: produit.faits.contextes.chemin }]}>
      <div role="radiogroup" aria-label={pression ? "Terrain principal" : "Sport"} className="flex flex-wrap gap-2">
        {ctx.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={contexte === c} className="choix"
            onClick={() => setContexte(contexte === c ? null : c)}>
            {pression ? (TERRAIN[c] ?? c) : c}
          </button>
        ))}
      </div>
      <p role="status" className="mt-4 min-h-6">
        {contexte
          ? conseil && pression
            ? <>Les repères de la page sont ajustés : {conseil.charAt(0).toLowerCase() + conseil.slice(1)}</>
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
          <label htmlFor={id} className="text-sm font-semibold">Votre poids</label>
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
  // Une même phrase peut citer plusieurs références : on l'affiche une seule fois.
  const parCitation = new Map<string, string[]>();
  for (const [r, c] of v(produit.faits, "refs_citees")) parCitation.set(c, [...(parCitation.get(c) ?? []), r]);
  return (
    <Chapitre id="AccessoiresCites" surtitre="Pour aller avec" titre="Ce que le fabricant recommande"
      sources={[{ type: "json", detail: produit.faits.refs_citees.chemin }, { type: "equipe", detail: "phrase du fabricant affichée telle quelle, sans promesse de compatibilité au-delà" }]}>
      <ul className="space-y-4">
        {[...parCitation].map(([citation, refs]) => (
          <li key={citation}>
            <p>« {citation} »</p>
            <p className="mt-1.5 flex flex-wrap gap-1.5">{refs.map((r) => <span key={r} className="rounded-md bg-gris-fond px-2 py-0.5 font-mono text-xs">réf. {r}</span>)}</p>
          </li>
        ))}
      </ul>
    </Chapitre>
  );
}

export function CycleDeVie() {
  const { produit, niveau } = useFiche();
  const r = produit.raw;
  const g = garantieTexte(r.guarantee);
  const morceaux = g ? g.split(/,\s*/) : [];
  return (
    <Chapitre id="CycleDeVie" surtitre="Dans la durée" titre="Garantie et entretien" signal={null} libelleDetails="Entretien et rangement"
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
    </Chapitre>
  );
}

export function TestsQualite() {
  const { produit } = useFiche();
  const [intro, ...reste] = lignes(produit.raw.labTests);
  return (
    <Chapitre id="TestsQualite" surtitre="Qualité" titre="Testé avant d'être vendu" libelleDetails="Voir les tests" signal="technique"
      details={reste.length ? <ul className="list-disc space-y-1 pl-5 text-sm">{reste.map((x) => <li key={x}>{x}</li>)}</ul> : undefined}
      sources={[{ type: "json", detail: "labTests" }]}>
      <p>{intro}</p>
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
  const { produit, niveau } = useFiche();
  const [theme, setTheme] = useState<string | null>(null);
  const avis = produit.avis;
  const themes = useMemo(() => {
    const c = new Map<string, number>();
    for (const a of avis) for (const t of a.themes) c.set(t, (c.get(t) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [avis]);
  const tri = [...avis].sort((a, b) => Number(b.niveau === niveau) - Number(a.niveau === niveau));
  const liste = theme ? tri.filter((a) => a.themes.includes(theme)) : tri.slice(0, 3);
  const r = produit.raw.reviews as { notation: number; count: number };
  return (
    <Chapitre id="AvisParThemes" surtitre="Avis clients" titre="Ce qu'en disent les clients"
      sources={[{ type: "json", detail: "reviews.notation · reviews.count" }, { type: "demo", detail: "textes d'avis fictifs (data/enriched/avis.json)" }]}>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <p><span className="chiffre">{r.notation.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</span><span className="discret"> / 5</span></p>
        <p className="pb-1 text-sm discret">{r.count.toLocaleString("fr-FR")} avis sur la fiche</p>
      </div>
      <p className="mt-6 text-sm font-semibold">Ce qui revient le plus <Etiquette ton="demo">Exemples de démonstration</Etiquette></p>
      <div role="radiogroup" aria-label="Thèmes des avis" className="mt-3 flex flex-wrap gap-2">
        {themes.map(([t, n]) => (
          <button key={t} type="button" role="radio" aria-checked={theme === t} className="choix" onClick={() => setTheme(theme === t ? null : t)}>
            {THEMES_AVIS[t] ?? t}<span className="ml-1.5 tabular-nums opacity-70">{n}</span>
          </button>
        ))}
      </div>
      <ul className="mt-6 divide-y" style={{ borderColor: "var(--bord)" }}>
        {liste.map((a) => (
          <li key={a.id} className="py-4 first:pt-0" style={{ borderColor: "var(--bord)" }}>
            <p className="text-sm" aria-label={`Note : ${a.note} sur 5`}><span aria-hidden="true">{"★".repeat(a.note)}<span className="opacity-25">{"★".repeat(5 - a.note)}</span></span></p>
            <p className="mt-1">{a.texte}</p>
          </li>
        ))}
      </ul>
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
export function Composants() {
  const { produit, niveau, signaler } = useFiche();
  const f = ((produit.raw.functionalities ?? []) as Fonc[]).filter((x) => !/choisir la taille/i.test(x.functionalityTitle ?? ""));
  return (
    <Chapitre id="Composants" surtitre="Fiche technique" titre="Composants" sources={[{ type: "json", detail: "functionalities[]" }]}>
      <div className="filet" style={{ borderBottom: "1px solid var(--bord)" }}>
        {f.map((x, i) => (
          <details key={i} className="accordeon" open={niveau === "expert" && i === 0 ? true : undefined}
            onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) signaler("technique"); }}>
            <summary>{x.functionalityTitle ? phrase(x.functionalityTitle, produit.raw) : `Caractéristique ${i + 1}`}</summary>
            <div className="apparition space-y-1 pb-4 text-sm">{lignes(x.functionalityValue).map((l, k) => <p key={k}>{l}</p>)}</div>
          </details>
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

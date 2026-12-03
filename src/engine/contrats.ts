/** Contrats « doit / ne doit pas » (CDC §5.8.1) et invariants stricts (§5.8.6). Utilisés par les tests ET par la démo. */
import { type Faits, v } from "./adapter";
import { NIVEAUX, type Niveau } from "./config";
import { axes, composer, OBLIGATOIRES, REGISTRE } from "./engine";

type Contrat = { doit?: string[]; pas?: string[]; au_moins_un?: string[] };
export const CONTRATS: [string, Niveau | "*", Contrat][] = [
  ["Chaussettes", "*", { doit: ["BeneficesSimples", "TestsQualite", "SelecteurContexte"], pas: ["CycleDeVie", "Composants", "CalculateurTailleCycliste"] }],
  ["Vélo", "*", { doit: ["CalculateurTailleCycliste", "SelecteurContexte", "CycleDeVie", "ReglagesUsage", "AccessoiresCites"], pas: ["GuideTaille"] }],
  ["Vélo", "debutant", { doit: ["SpecsEnSensations"], pas: ["Composants", "SpecsParTaille"] }],
  ["Vélo", "expert", { doit: ["Composants"], pas: ["SpecsEnSensations", "Glossaire"] }],
  ["Vélo", "neutre", { au_moins_un: ["Composants", "SpecsEnSensations"] }],
  ["Gourde", "*", { pas: ["CycleDeVie", "CalculateurTailleCycliste", "GuideTaille", "Composants"] }],
  ["Casque", "*", { doit: ["GuideTaille"], pas: ["CalculateurTailleCycliste"] }],
  ["Chambre", "*", { doit: ["ReglagesUsage"] }],
  ["Montre", "debutant", { au_moins_un: ["SpecsEnSensations", "Glossaire", "BeneficesExpliques"] }],
  ["Montre", "expert", { doit: ["Composants"] }],
];

export function contrats(nom: string, pages: Record<Niveau, string[]>): string[] {
  const viol: string[] = [];
  for (const [prod, niv, c] of CONTRATS) {
    if (!nom.startsWith(prod)) continue;
    for (const n of Object.keys(pages) as Niveau[]) {
      if (niv !== "*" && niv !== n) continue;
      const p = pages[n];
      for (const b of c.doit ?? []) if (!p.includes(b)) viol.push(`${nom}/${n} doit ${b}`);
      for (const b of c.pas ?? []) if (p.includes(b)) viol.push(`${nom}/${n} ne doit pas ${b}`);
      if (c.au_moins_un && !c.au_moins_un.some((b) => p.includes(b))) viol.push(`${nom}/${n} au moins un de ${c.au_moins_un.join(", ")}`);
    }
  }
  return viol;
}

const TECH = new Set(REGISTRE.filter((b) => b.type === "technique").map((b) => b.nom));
const PEDA = new Set(REGISTRE.filter((b) => b.type === "pedagogie").map((b) => b.nom));

export function invariants(F: Faits): string[] {
  const err: string[] = [];
  const A = axes(F);
  const res = Object.fromEntries((Object.keys(NIVEAUX) as Niveau[]).map((n) => [n, composer(F, n)])) as Record<Niveau, ReturnType<typeof composer>>;
  const ep = composer(F, "neutre", "epure");
  for (const c of Object.values(res)) {
    if (OBLIGATOIRES.some((o, i) => c.page[i] !== o)) err.push("obligatoires");
    if (c.trace.some((t) => t.retenu && !t.eligible)) err.push("bloc_sans_donnee");
    if (c.trace.some((t) => t.raison === "")) err.push("trace_sans_raison");
  }
  if ((ep.transaction.options.length === 0) !== ep.transaction.cta.startsWith("Indisponible")) err.push("cta_incoherent");
  if (ep.page.length - OBLIGATOIRES.length > 3 || ep.page.some((b) => TECH.has(b))) err.push("epure");
  const deb = new Set(res.debutant.page);
  const exp = new Set(res.expert.page);
  const egal = deb.size === exp.size && [...deb].every((b) => exp.has(b));
  if (A.T >= 0.4) {
    if (![...exp].some((b) => TECH.has(b))) err.push("expert_sans_technique");
    if (v(F, "benefices") >= 1 && ![...deb].some((b) => PEDA.has(b))) err.push("debutant_sans_pedagogie");
    if (egal) err.push("debutant_egal_expert");
  }
  if ([...deb].some((b) => TECH.has(b)) || [...exp].some((b) => PEDA.has(b))) err.push("niveau_croise");
  return [...new Set(err)];
}

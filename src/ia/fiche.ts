/**
 * La fiche produit mise en texte pour l'expert IA : seuls les champs utiles au client (pas d'images, d'URL ni d'identifiants).
 * C'est à la fois ce que le modèle reçoit et le corpus contre lequel la page vérifie sa réponse.
 * Fonction pure, sans import : utilisée par la page (Vite), par le serveur local et par les scripts Node.
 */
type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const propre = (x: unknown) => String(x ?? "").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

export function ficheTexte(raw: Raw): string {
  const out: string[] = [];
  const champ = (titre: string, x: unknown) => { const t = propre(x); if (t) out.push(`## ${titre}\n${t}`); };
  champ("Nom", raw.webLabel);
  champ("Marque", raw.brand?.label ?? raw.brand);
  champ("Accroche", raw.catchline);
  champ("Description", raw.description);
  if (propre(raw.designedFor) !== propre(raw.description)) champ("Conçu pour", raw.designedFor);
  champ("Restriction d'usage", raw.usageRestriction);
  const sports = (raw.sportDisciplines ?? []).map((s: { name?: string }) => s.name).filter(Boolean);
  if (sports.length) champ("Sports indiqués", sports.join(", "));
  const benef = (raw.productBenefits ?? []).map((b: Raw) => `${propre(b.productBenefitLabel)} : ${propre(b.productBenefitValue)}`);
  if (benef.length) champ("Bénéfices", benef.join("\n"));
  const fn = (raw.functionalities ?? []).map((f: Raw) => `### ${propre(f.functionalityTitle)}\n${propre(f.functionalityValue)}`);
  if (fn.length) out.push(`## Caractéristiques\n${fn.join("\n")}`);
  // Repères structurés de la fiche (« type de montage : sans vis fournies », « charge maximale : 110 kg »), regroupés par type.
  const reperes = new Map<string, string[]>();
  for (const s of (Array.isArray(raw.structurationValues) ? raw.structurationValues : []) as Raw[]) {
    const t = propre(s.structurationTypeLabel), v = propre(s.structurationValueLabel);
    if (!t || !v || /^non concern/i.test(v)) continue;
    if (!(reperes.get(t) ?? []).includes(v)) reperes.set(t, [...(reperes.get(t) ?? []), v]);
  }
  if (reperes.size) champ("Repères", [...reperes].map(([t, v]) => `${t} : ${v.join(", ")}`).join("\n"));
  champ("Tests", raw.labTests);
  const g = propre(raw.guarantee).split("\n").filter((l) => !/^\d+$/.test(l)).join(" ");
  const ans = Number(String(raw.guarantee ?? "").trim());
  champ("Garantie", g || (Number.isFinite(ans) && ans > 0 ? `${ans} an${ans > 1 ? "s" : ""}` : ""));
  champ("Entretien", raw.maintenanceAdv);
  const soins = (Array.isArray(raw.careInstructions) ? raw.careInstructions : []).map((c: Raw) => c.name).filter((n: string) => !propre(raw.maintenanceAdv).includes(propre(n)));
  champ("Instructions d'entretien", soins.join("\n"));
  champ("Stockage", raw.storageAdv);
  if (raw.reviews) champ("Avis clients", `Note ${raw.reviews.notation} sur 5, ${raw.reviews.count} avis`);
  const modeles = (raw.models ?? []).map((m: Raw) => {
    const couleur = m.colors?.[0]?.colorLabel ?? m.webLabel ?? m.modelId;
    const compo = propre(Array.isArray(m.composition) ? m.composition.map((c: Raw) => c.label ?? JSON.stringify(c)).join(", ") : m.composition);
    const skus = (m.skus ?? []).map((s: Raw) => {
      const morceaux = [`taille ${s.sizeValueLabel ?? s.size}`, `${s.price} €`];
      if (s.previousPrice) morceaux.push(`au lieu de ${s.previousPrice} €`);
      if (s.itemQuantity && s.itemQuantity > 1) morceaux.push(`lot de ${s.itemQuantity}`);
      // Même règle que la page (engine/adapter.skuAchetable) : en stock et livrable ou en magasin.
      const plein = (x: unknown) => Array.isArray(x) ? x.length > 0 : !!x;
      morceaux.push(plein(s.availability) && (plein(s.availableInStores) || plein(s.minimumDeliveryCosts)) ? "disponible" : "indisponible");
      return `- ${morceaux.join(", ")}`;
    });
    return `### Coloris ${couleur}${compo ? `\nComposition : ${compo}` : ""}\n${skus.join("\n")}`;
  });
  if (modeles.length) out.push(`## Coloris, tailles et prix\n${modeles.join("\n")}`);
  return out.join("\n\n");
}

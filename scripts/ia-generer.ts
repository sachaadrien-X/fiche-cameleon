/**
 * Régénère src/ia/cache.json (résumés « D'après votre visite ») à partir de src/ia/dossiers.json.
 * Usage : npm run ia:generer   (après `npm run ia:dossiers` si les données ou l'historique de démo ont changé)
 * Chaque texte est vérifié avant d'être écrit ; un texte refusé n'entre pas dans le cache.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resumer } from "../server/ia.ts";
import { verifier } from "../src/ia/verification.ts";

const url = (f: string) => new URL(`../src/ia/${f}`, import.meta.url);
const dossiers: Record<string, { texte: string; empreinte: string }> = JSON.parse(readFileSync(url("dossiers.json"), "utf8"));
const cache: Record<string, unknown> = JSON.parse(readFileSync(url("cache.json"), "utf8")); // un échec garde l'ancien texte
for (const [cle, d] of Object.entries(dossiers)) {
  try {
    const r = await resumer(d.texte);
    const v = verifier(r.texte, d.texte);
    if (!v.ok) { console.warn(`✗ ${cle} refusé : ${v.problemes.join(" ; ")}\n  « ${r.texte} »`); continue; }
    cache[cle] = { texte: r.texte, modele: r.modele, empreinte: d.empreinte };
    console.log(`✓ ${cle} : ${r.texte}`);
  } catch (e) {
    console.error(`✗ ${cle} : ${(e as Error).message}`);
    process.exitCode = 1;
  }
}
writeFileSync(url("cache.json"), JSON.stringify(cache, null, 2) + "\n");

/**
 * Génère, vérifie et met en cache le contenu réécrit par l'IA :
 * - src/ia/lecture.json : chaque section de la fiche réécrite pour « debutant » et « expert » ;
 * - src/ia/avis-ia.json : analyse des avis de démonstration (étiquettes, extraits, utilité, synthèses).
 * Usage : npm run ia:contenu   (clé dans .env.local, voir server/ia.ts)
 * Une section, une analyse ou une synthèse refusée par la vérification n'est pas écrite (la page garde le texte d'origine).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FICHIERS, analyserAvis, avisDemo, brut, fiche, reecrire, resumerProduit } from "../server/ia.ts";
import { cleResume, verifierResume, type EntreeResume, type NiveauResume } from "../src/ia/resume.ts";
import { cleLecture, sections, texteSections, verifierSection, type EntreeLecture, type NiveauLecture, type SectionReecrite } from "../src/ia/lecture.ts";
import { empreinteAvis, verifierAnalyse, verifierSynthese, type Analyse, type EntreeAvis } from "../src/ia/avis.ts";
import { empreinte } from "../src/ia/verification.ts";

const url = (f: string) => new URL(`../src/ia/${f}`, import.meta.url);
const charger = <T>(f: string): Record<string, T> => { try { return JSON.parse(readFileSync(url(f), "utf8")); } catch { return {}; } };
const lecture = charger<EntreeLecture>("lecture.json");
const avisIA = charger<EntreeAvis>("avis-ia.json");
const resumes = charger<EntreeResume>("resume.json");
const seul = process.argv[2]; // « lecture », « avis » ou « resume » pour ne refaire qu'une partie

const produitSeul = process.argv[3], niveauSeul = process.argv[4];
for (const produit of Object.keys(FICHIERS).filter((p) => !produitSeul || p === produitSeul)) {
  if (seul === "resume") {
    for (const niveau of (["debutant", "neutre", "expert"] as NiveauResume[]).filter((n) => !niveauSeul || n === niveauSeul)) {
      try {
        const r = await resumerProduit(produit, niveau);
        const v = verifierResume(r, fiche(produit), niveau);
        if (!v.ok) { delete resumes[cleResume(produit, niveau)]; console.warn(`✗ résumé ${produit} ${niveau} : ${v.problemes.join(" ; ")}\n  ${JSON.stringify(r.points)}`); continue; }
        resumes[cleResume(produit, niveau)] = { ...r, empreinte: empreinte(fiche(produit)) };
        console.log(`✓ résumé ${produit} ${niveau} (${r.modele})`);
      } catch (e) { console.error(`✗ résumé ${produit} ${niveau} : ${(e as Error).message}`); process.exitCode = 1; }
    }
    continue;
  }
  if (seul !== "avis") for (const niveau of (["debutant", "expert"] as NiveauLecture[]).filter((n) => !niveauSeul || n === niveauSeul)) {
    const src = sections(brut(produit));
    try {
      // Par paquets de 6 sections, puis une relance pour celles qui manquent ou sont refusées.
      const r = { modele: "", sections: [] as SectionReecrite[] };
      const valide = (x: SectionReecrite) => { const s = src.find((y) => y.id === x.id); return !!s && verifierSection(x, s, niveau).ok; };
      for (let essai = 0; essai < 3; essai++) {
        const restants = src.filter((s) => !r.sections.some((x) => x.id === s.id && valide(x))).map((s) => s.id);
        for (let i = 0; i < restants.length; i += 6) {
          const morceau = await reecrire(produit, niveau, restants.slice(i, i + 6));
          r.modele = morceau.modele;
          for (const x of morceau.sections) {
            const k = r.sections.findIndex((y) => y.id === x.id);
            if (k < 0) r.sections.push(x); else if (!valide(r.sections[k])) r.sections[k] = x;
          }
        }
      }
      r.sections.sort((a, b) => src.findIndex((s) => s.id === a.id) - src.findIndex((s) => s.id === b.id));
      const gardees = r.sections.filter((x) => {
        const s = src.find((y) => y.id === x.id);
        const v = s ? verifierSection(x, s, niveau) : { ok: false, problemes: ["section inconnue"] };
        if (!v.ok) console.warn(`  ✗ ${produit} ${niveau} ${x.id} : ${v.problemes.join(" ; ")}\n    « ${x.titre} — ${x.texte} »`);
        return v.ok;
      });
      lecture[cleLecture(produit, niveau)] = { modele: r.modele, empreinte: empreinte(texteSections(src)), sections: gardees };
      console.log(`✓ lecture ${produit} ${niveau} : ${gardees.length}/${src.length} sections (${r.modele})`);
    } catch (e) { console.error(`✗ lecture ${produit} ${niveau} : ${(e as Error).message}`); process.exitCode = 1; }
  }
  if (seul !== "lecture") {
    const { avis, themes } = avisDemo(produit);
    try {
      const r = await analyserAvis(produit);
      const ok = new Map<string, Analyse>();
      for (const x of r.analyses) {
        const v = verifierAnalyse(x, avis.find((a) => a.id === x.id), Object.keys(themes));
        if (v.ok) ok.set(x.id, x); else console.warn(`  ✗ avis ${x.id} : ${v.problemes.join(" ; ")}`);
      }
      const syntheses = r.syntheses.filter((s) => {
        const v = verifierSynthese(s, avis, ok);
        if (!v.ok) console.warn(`  ✗ synthèse ${s.theme} : ${v.problemes.join(" ; ")} — « ${s.phrase} »`);
        return v.ok;
      });
      avisIA[produit] = { modele: r.modele, empreinte: empreinteAvis(avis), analyses: [...ok.values()], syntheses };
      console.log(`✓ avis ${produit} : ${ok.size}/${avis.length} analyses, ${syntheses.length} synthèses (${r.modele})`);
    } catch (e) { console.error(`✗ avis ${produit} : ${(e as Error).message}`); process.exitCode = 1; }
  }
}
writeFileSync(url("lecture.json"), JSON.stringify(lecture, null, 2) + "\n");
writeFileSync(url("avis-ia.json"), JSON.stringify(avisIA, null, 2) + "\n");
writeFileSync(url("resume.json"), JSON.stringify(resumes, null, 2) + "\n");

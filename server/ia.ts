/**
 * Appels au modèle, côté serveur uniquement (la clé d'API ne va jamais dans la page).
 * Utilisé par le serveur de développement (/api/expert, voir vite.config.ts) et par scripts/ia-generer.ts.
 *
 * Fournisseur (IA_FOURNISSEUR, sinon choisi d'après la clé présente) :
 * - gemini    : GEMINI_API_KEY (Google AI Studio, offre gratuite limitée) ; modèle GEMINI_MODELE, par défaut gemini-flash-latest ;
 * - anthropic : ANTHROPIC_API_KEY ou un profil `ant auth login` ; claude-opus-5-5.
 * Mêmes consignes (skill expert-produit), même format JSON, même vérification côté page.
 */
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { ficheTexte } from "../src/ia/fiche.ts";
import { LONGUEUR_SECTION, sections, texteSections, type NiveauLecture, type SectionReecrite } from "../src/ia/lecture.ts";
import { USAGES, texteAvis, type Analyse, type AvisSource, type Synthese } from "../src/ia/avis.ts";

// Clés locales : .env.local (ignoré par git, jamais envoyé à la page). Une variable déjà exportée garde la priorité.
try {
  const avant = { ...process.env };
  process.loadEnvFile(new URL("../.env.local", import.meta.url));
  Object.assign(process.env, avant);
} catch { /* pas de fichier : variables d'environnement seules */ }

export const MODELE = "claude-opus-5-5";
/** Modèle principal puis secours plus léger, essayés quand Google est saturé (503) ou limite le débit (429). */
const GEMINI_MODELES = () => [...new Set([process.env.GEMINI_MODELE || "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"])];
export const fournisseur = () => process.env.IA_FOURNISSEUR || (process.env.GEMINI_API_KEY ? "gemini" : "anthropic");
const racine = new URL("../", import.meta.url);
const lire = (chemin: string) => readFileSync(new URL(chemin, racine), "utf8");

export const FICHIERS: Record<string, string> = { "velo-grvl-af": "velo.json", "chaussettes-rs100": "chaussettes.json" };
export const brut = (id: string) => JSON.parse(lire(`data/source/${FICHIERS[id]}`));
export const fiche = (id: string) => ficheTexte(brut(id));
export function avisDemo(id: string): { avis: AvisSource[]; themes: Record<string, string> } {
  const a = JSON.parse(lire("data/enriched/avis.json"));
  return { avis: a[String(brut(id).supermodelId)] ?? [], themes: a._themes };
}

/** Consignes de l'expert : le corps du skill .claude/skills/expert-produit/SKILL.md (sans l'en-tête). */
export const consignes = () => lire(".claude/skills/expert-produit/SKILL.md").replace(/^---[\s\S]*?---\s*/, "").split("\n## Dans Claude Code")[0].trim();

const SCHEMA_EXPERT = {
  type: "object",
  properties: { reponse: { type: "string" }, conseil: { type: "string" }, citations: { type: "array", items: { type: "string" } }, dans_la_fiche: { type: "boolean" } },
  required: ["reponse", "conseil", "citations", "dans_la_fiche"],
  additionalProperties: false,
};
const SCHEMA_RESUME = { type: "object", properties: { texte: { type: "string" } }, required: ["texte"], additionalProperties: false };

let client: Anthropic | null = null;
const api = () => (client ??= new Anthropic());

/** Gemini, API REST generateContent avec sortie JSON contrainte par le schéma. */
async function appelerGemini(system: Anthropic.Beta.BetaTextBlockParam[], question: string, schema: object) {
  let derniere: Error = new Error("aucun modèle");
  for (const modele of GEMINI_MODELES()) {
    for (const attente of [0, 1500]) {
      if (attente) await new Promise((r) => setTimeout(r, attente));
      try {
        return await appelerGeminiModele(modele, system, question, schema);
      } catch (e) {
        derniere = e as Error;
        const sature = /Gemini (503|429|500)|Gemini 404|fetch failed/.test(derniere.message);
        if (!sature) throw derniere;
        if (/Gemini 404/.test(derniere.message)) break; // modèle inconnu : suivant
      }
    }
  }
  throw derniere;
}

async function appelerGeminiModele(modele: string, system: Anthropic.Beta.BetaTextBlockParam[], question: string, schema: object) {
  const cle = process.env.GEMINI_API_KEY;
  if (!cle) throw new Error("GEMINI_API_KEY manquante (auth)");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system.map((b) => b.text).join("\n\n") }] },
      contents: [{ role: "user", parts: [{ text: question }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
    }),
  });
  const corps = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gemini ${res.status} : ${corps?.error?.message ?? res.statusText}`);
  const c = corps.candidates?.[0];
  if (c?.finishReason === "SAFETY" || corps.promptFeedback?.blockReason) throw new Error("refus");
  const texte = (c?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  if (!texte) throw new Error(`réponse vide (${c?.finishReason ?? "?"})`);
  return { donnees: JSON.parse(texte), modele: String(corps.modelVersion ?? modele) };
}

async function appeler(system: Anthropic.Beta.BetaTextBlockParam[], question: string, schema: object) {
  if (fournisseur() === "gemini") return appelerGemini(system, question, schema);
  const r = await api().beta.messages.create({
    model: MODELE,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: question }],
  } as Anthropic.Beta.MessageCreateParamsNonStreaming);
  if (r.stop_reason === "refusal") throw new Error("refus");
  const texte = r.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")?.text;
  if (!texte) throw new Error(`réponse vide (${r.stop_reason})`);
  return { donnees: JSON.parse(texte), modele: r.model };
}

export type ReponseExpert = { reponse: string; conseil: string; citations: string[]; dans_la_fiche: boolean; modele: string };

export async function demander(produit: string, question: string, niveau: string): Promise<ReponseExpert> {
  if (!FICHIERS[produit]) throw new Error("produit inconnu");
  const { donnees, modele } = await appeler(
    // Consignes et fiche stables en tête, mises en cache ; la question varie seule.
    [{ type: "text", text: consignes() }, { type: "text", text: `# Fiche produit\n\n${fiche(produit)}`, cache_control: { type: "ephemeral" } }],
    `Niveau du client : ${niveau}.\nQuestion du client : ${question}`,
    SCHEMA_EXPERT,
  );
  return { ...donnees, modele };
}

/** Résumé « D'après votre visite » : 2 phrases à partir du seul dossier de faits. */
export async function resumer(dossier: string): Promise<{ texte: string; modele: string }> {
  const { donnees, modele } = await appeler(
    [{ type: "text", text: `${consignes()}\n\n# Tâche : résumé de visite\nÉcris en 2 phrases (au plus 400 caractères) ce qui, sur ce produit, répond aux intérêts du client décrits dans le dossier. Utilise seulement les faits du dossier. Couvre chacun des faits listés (un fait par intérêt, sans en répéter un). Sois concret : chaque phrase apporte un fait précis du dossier, sans formule vague (« spécifications adaptées », « répond à vos besoins »). Seules les « Citations du fabricant » du dossier peuvent être mises entre « », recopiées mot pour mot ; ne mets jamais entre guillemets une réponse de l'équipe. Écris en français correct : majuscule en début de phrase, accents compris (« vélo », « conçu »). Hors citation, n'écris pas un mot entier en capitales (« débutant », pas « DEBUTANT »). Réponds au format {"texte": string}.` }],
    dossier,
    SCHEMA_RESUME,
  );
  return { texte: donnees.texte, modele };
}

/* ---------- Lecture adaptée au niveau ---------- */
const SCHEMA_LECTURE = {
  type: "object",
  properties: { sections: { type: "array", items: { type: "object", properties: { id: { type: "string" }, titre: { type: "string" }, texte: { type: "string" } }, required: ["id", "titre", "texte"], additionalProperties: false } } },
  required: ["sections"], additionalProperties: false,
};
const CONSIGNE_NIVEAU: Record<NiveauLecture, string> = {
  debutant: `Public : DÉBUTANT. Pour chaque section, un titre en clair (au plus 45 caractères, sans jargon) et 1 à 2 phrases qui disent ce que cela change concrètement pour lui à l'usage (confort, facilité, sécurité, durée). Explique tout terme technique entre parenthèses en quelques mots, avec une définition exacte (le plateau est la roue dentée du pédalier, les pignons sont à l'arrière) ; si tu n'es pas sûr d'une définition, n'en donne pas. Pas de promesse de sécurité ou de performance absolue (« en toute situation »). Garde au plus un chiffre par section, seulement s'il aide à comprendre. N'écris pas de code technique (40T, 11/44, 700x45C) : traduis-le en mots ou ne le mets pas. Tout terme technique (tubeless, cassette, mono plateau, flare…) est suivi de son explication entre parenthèses.`,
  expert: `Public : EXPERT. Pour chaque section, un titre technique court (au plus 45 caractères) et une ligne de spécifications compactes séparées par « · » : matériaux, standards, cotes, compatibilités, réglages. Recopie chaque chiffre avec son unité exactement comme dans la section. Pas de phrase d'ambiance.`,
};

/** Réécrit les sections de la fiche pour un niveau. Chaque section ne s'appuie que sur elle-même. */
export async function reecrire(produit: string, niveau: NiveauLecture, ids?: string[]): Promise<{ modele: string; sections: SectionReecrite[] }> {
  if (!FICHIERS[produit]) throw new Error("produit inconnu");
  const src = sections(brut(produit)).filter((x) => !ids || ids.includes(x.id));
  const { donnees, modele } = await appeler(
    [{ type: "text", text: `Tu réécris une fiche produit de sport, section par section, pour un niveau de lecteur donné, en français.
${CONSIGNE_NIVEAU[niveau]}
Règles : une sortie pour CHAQUE section reçue (${src.length} au total), avec le même id. N'utilise QUE les faits de la section concernée, jamais ceux d'une autre section ni tes connaissances. Pas de nombre absent de la section. Pas de marque, de référence ou de nom propre absent de la section. Pas de guillemets. Pas de formule promotionnelle (« idéal », « parfait », « le meilleur »). Au plus ${LONGUEUR_SECTION} caractères par texte. Écris en français correct avec TOUS les accents (é, è, ê, à, ç) et les apostrophes (« l'usure », « d'irritation ») : un texte sans accents sera rejeté. Pas de mot entier en capitales.
Réponds au format {"sections": [{"id", "titre", "texte"}]}.` }],
    texteSections(src),
    SCHEMA_LECTURE,
  );
  return { modele, sections: donnees.sections };
}

/* ---------- Analyse des avis ---------- */
const schemaAvis = (themes: string[]) => ({
  type: "object",
  properties: {
    analyses: { type: "array", items: { type: "object", properties: {
      id: { type: "string" },
      themes: { type: "array", items: { type: "string", enum: themes } },
      profil: { type: "string", enum: ["debutant", "confirme", "inconnu"] },
      usages: { type: "array", items: { type: "string", enum: [...USAGES] } },
      points_forts: { type: "array", items: { type: "string" } },
      points_faibles: { type: "array", items: { type: "string" } },
      taille: { type: "string" },
      utilite: { type: "integer", minimum: 0, maximum: 3 },
    }, required: ["id", "themes", "profil", "usages", "points_forts", "points_faibles", "taille", "utilite"], additionalProperties: false } },
    syntheses: { type: "array", items: { type: "object", properties: {
      theme: { type: "string", enum: themes }, phrase: { type: "string" }, avis: { type: "array", items: { type: "string" } },
    }, required: ["theme", "phrase", "avis"], additionalProperties: false } },
  },
  required: ["analyses", "syntheses"], additionalProperties: false,
});

export async function analyserAvis(produit: string): Promise<{ modele: string; analyses: Analyse[]; syntheses: Synthese[] }> {
  const { avis, themes } = avisDemo(produit);
  const ids = Object.keys(themes);
  const { donnees, modele } = await appeler(
    [{ type: "text", text: `Tu analyses des avis clients sur un produit de sport, pour les trier selon le lecteur. Pour CHAQUE avis :
- themes : sujets dont l'avis parle vraiment, parmi : ${ids.map((t) => `${t} (${themes[t]})`).join(", ")} ;
- profil : « debutant » si l'auteur se dit débutant ou découvre la pratique, « confirme » s'il décrit une pratique régulière, intensive ou en compétition, sinon « inconnu » ;
- usages : terrains ou sports mentionnés, parmi ${USAGES.join(", ")} (vide si aucun) ;
- points_forts et points_faibles : 0 à 2 extraits COPIÉS MOT POUR MOT dans l'avis (morceaux de phrase, sans guillemets) ;
- taille : extrait mot pour mot sur la taille choisie s'il y en a un, sinon chaîne vide ;
- utilite : 0 (aucune information, par exemple « Très bien. »), 1, 2 ou 3 (expérience concrète, usage et nuance).
Puis 2 à 4 syntheses : pour un thème présent dans au moins 2 avis, une phrase neutre (au plus 160 caractères) qui résume ce qu'ils disent, avec les id des avis. Pas de nombre ni de nom qui ne soit dans ces avis, pas de guillemets, pas de formule promotionnelle.
Réponds en JSON.` }],
    texteAvis(avis),
    schemaAvis(ids),
  );
  return { modele, ...donnees };
}

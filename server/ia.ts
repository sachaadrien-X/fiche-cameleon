/**
 * Appels au modèle, côté serveur uniquement (la clé d'API ne va jamais dans la page).
 * Utilisé par le serveur de développement (/api/expert, voir vite.config.ts) et par scripts/ia-generer.ts.
 *
 * Fournisseurs (IA_FOURNISSEUR en force un ; sinon chaque clé présente, dans cet ordre, le suivant servant de secours) :
 * - groq      : GROQ_API_KEY (offre gratuite, ~1 000 appels/jour et par modèle) ; GROQ_MODELE, par défaut openai/gpt-oss-120b, puis qwen ;
 * - gemini    : GEMINI_API_KEY (Google AI Studio, offre gratuite limitée) ; modèle GEMINI_MODELE, par défaut gemini-flash-latest ;
 * - anthropic : ANTHROPIC_API_KEY ou un profil `ant auth login` ; claude-opus-5-5.
 * Mêmes consignes (skill expert-produit), même format JSON, même vérification côté page.
 */
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { ficheTexte } from "../src/ia/fiche.ts";
import { LONGUEUR_SECTION, sections, texteSections, type NiveauLecture, type SectionReecrite } from "../src/ia/lecture.ts";
import { LONGUEUR_POINT, verifierResume, type NiveauResume, type Resume } from "../src/ia/resume.ts";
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
/** Groq (rapide, ~1 000 appels/jour et par modèle en offre gratuite), puis Gemini en secours. */
const GROQ_MODELES = () => [...new Set([process.env.GROQ_MODELE || "openai/gpt-oss-120b", "qwen/qwen3.8-27b"])];
/** Ordre des fournisseurs : IA_FOURNISSEUR force un seul ; sinon chaque clé présente, Groq d'abord. */
export function fournisseurs(): string[] {
  if (process.env.IA_FOURNISSEUR) return [process.env.IA_FOURNISSEUR];
  const f = [process.env.GROQ_API_KEY && "groq", process.env.GEMINI_API_KEY && "gemini"].filter(Boolean) as string[];
  return f.length ? f : ["anthropic"];
}
export const fournisseur = () => fournisseurs()[0];
const racine = new URL("../", import.meta.url);
/** Fichiers embarqués par les fonctions Vercel (server/embarque.ts), sinon lus sur le disque (scripts, serveur de dev). */
const embarque = (chemin: string) => (globalThis as { __CAMELEON__?: Record<string, unknown> }).__CAMELEON__?.[chemin];
const lire = (chemin: string) => (embarque(chemin) as string | undefined) ?? readFileSync(new URL(chemin, racine), "utf8");
const lireJson = (chemin: string) => embarque(chemin) ?? JSON.parse(lire(chemin));

export const FICHIERS: Record<string, string> = { "velo-grvl-af": "velo.json", "chaussettes-rs100": "chaussettes.json" };
/** Fiches importées depuis une page Decathlon (« dkt-… ») : envoyées par la page avec la demande, gardées le temps de l'appel. */
const IMPORTES = new Map<string, Record<string, unknown>>();
export function enregistrerImporte(id: string, raw: Record<string, unknown>) {
  if (!/^dkt-\d{3,9}$/.test(id)) throw new Error("produit inconnu");
  IMPORTES.set(id, raw);
  if (IMPORTES.size > 50) IMPORTES.delete(IMPORTES.keys().next().value!);
}
export const connu = (id: string) => Boolean(FICHIERS[id] || IMPORTES.has(id));
export const brut = (id: string) => IMPORTES.get(id) ?? lireJson(`data/source/${FICHIERS[id]}`);
export const fiche = (id: string) => ficheTexte(brut(id));
export function avisDemo(id: string): { avis: AvisSource[]; themes: Record<string, string> } {
  const a = lireJson("data/enriched/avis.json");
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

/** Groq : API compatible OpenAI, sortie JSON stricte (json_schema). Quota atteint ou panne : modèle suivant. */
async function appelerGroq(system: Anthropic.Beta.BetaTextBlockParam[], question: string, schema: object) {
  const cle = process.env.GROQ_API_KEY;
  if (!cle) throw new Error("GROQ_API_KEY manquante (auth)");
  let derniere: Error = new Error("aucun modèle");
  for (const modele of GROQ_MODELES()) for (let essai = 0; essai < 3; essai++) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle}` },
        body: JSON.stringify({
          model: modele,
          messages: [{ role: "system", content: system.map((b) => b.text).join("\n\n") }, { role: "user", content: question }],
          response_format: { type: "json_schema", json_schema: { name: "sortie", strict: true, schema } },
          ...(modele.includes("gpt-oss") ? { reasoning_effort: "medium" } : {}),
        }),
      });
      const corps = await res.json().catch(() => ({}));
      if (res.status === 429 && essai < 2 && process.env.IA_ATTENDRE) {
        // Limite de tokens par minute (offre gratuite) : génération hors ligne seulement, on attend le délai indiqué.
        const s = Number(String(corps?.error?.message ?? "").match(/try again in ([\d.]+)s/)?.[1] ?? 20);
        if (s <= 65) { await new Promise((r) => setTimeout(r, (s + 1) * 1000)); continue; }
      }
      if (!res.ok) throw new Error(`Groq ${res.status} : ${corps?.error?.message ?? res.statusText}`);
      const texte = corps.choices?.[0]?.message?.content;
      if (!texte) throw new Error("réponse vide");
      return { donnees: JSON.parse(texte), modele: String(corps.model ?? modele) };
    } catch (e) {
      derniere = e as Error;
      if (/Groq 40[13]/.test(derniere.message)) throw new Error(`${derniere.message} (auth)`);
      console.warn(`[ia] Groq ${modele} : ${derniere.message.slice(0, 160)}`);
      break; // modèle suivant
    }
  }
  throw derniere;
}

/** Typographie normalisée dans toute sortie de modèle : tirets insécables, apostrophes courbes, espaces fines. */
function propre<T>(x: T): T {
  if (typeof x === "string") return x.replace(/[\u2010\u2011]/g, "-").replace(/[’]/g, "'").replace(/[\u202f\u00a0]/g, " ") as T;
  if (Array.isArray(x)) return x.map(propre) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, propre(v)])) as T;
  return x;
}

/** Essaie chaque fournisseur disponible dans l'ordre ; la page vérifie la sortie quel qu'il soit. */
async function appeler(system: Anthropic.Beta.BetaTextBlockParam[], question: string, schema: object) {
  let derniere: Error = new Error("aucun fournisseur");
  for (const f of fournisseurs()) {
    try {
      const r = f === "groq" ? await appelerGroq(system, question, schema)
        : f === "gemini" ? await appelerGemini(system, question, schema)
        : await appelerAnthropic(system, question, schema);
      return { donnees: propre(r.donnees), modele: r.modele };
    } catch (e) {
      derniere = e as Error;
      if (derniere.message === "refus") throw derniere;
      console.warn(`[ia] ${f} indisponible, fournisseur suivant : ${derniere.message.slice(0, 160)}`);
    }
  }
  throw derniere;
}

async function appelerAnthropic(system: Anthropic.Beta.BetaTextBlockParam[], question: string, schema: object) {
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
  if (!connu(produit)) throw new Error("produit inconnu");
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

/* ---------- Résumé du produit, à la demande ---------- */
const SCHEMA_RESUME_PRODUIT = {
  type: "object",
  properties: { points: { type: "array", items: { type: "string" } }, citations: { type: "array", items: { type: "string" } } },
  required: ["points", "citations"], additionalProperties: false,
};
const PUBLIC_RESUME: Record<NiveauResume, string> = {
  debutant: "Public : débutant. Des mots simples, ce que le produit apporte à l'usage. N'écris pas de code technique (40T, 11/44, 700x45C) ; tout terme technique (tubeless, cassette, mono plateau…) est suivi de son explication exacte entre parenthèses, sinon ne l'emploie pas. Au plus un chiffre par point.",
  neutre: "Public : grand public. Ce qu'il faut savoir avant d'acheter : à quoi sert le produit, ses points marquants, ce qu'il faut vérifier.",
  expert: "Public : pratiquant confirmé. Spécifications marquantes, standards et compatibilités, avec les chiffres exacts de la fiche.",
};

/** Résumé en 3 à 5 points, d'après la seule fiche. Une relance si la vérification refuse le premier jet. */
export async function resumerProduit(produit: string, niveau: NiveauResume): Promise<Resume & { modele: string }> {
  if (!connu(produit)) throw new Error("produit inconnu");
  const f = fiche(produit);
  let dernier: (Resume & { modele: string }) | null = null;
  let refus = "";
  for (let essai = 0; essai < 2; essai++) {
    const { donnees, modele } = await appeler(
      [{ type: "text", text: `Tu résumes une fiche produit de sport en français, d'après la seule fiche ci-dessous.
${PUBLIC_RESUME[niveau]}
Le produit résumé : ${f.match(/## Nom\n(.+)/)?.[1] ?? "voir la rubrique Nom de la fiche"}. Nomme-le correctement (par exemple, des chaussettes ne sont pas des chaussures).
Écris 3 à 5 points (au plus ${LONGUEUR_POINT} caractères chacun), chacun un fait précis de la fiche ; garde à chaque chiffre son sens exact (une largeur de pneu compatible n'est pas une largeur de chemin) : pas de formule vague, pas de promesse (« idéal », « parfait », « le meilleur », « en toute situation »), pas de comparaison avec d'autres produits, aucune recommandation d'achat d'un autre article. Pas de nombre, de marque ou de référence absent de la fiche ; recopie chaque chiffre avec son unité comme dans la fiche ; n'écris jamais un nombre en lettres. Pas de guillemets dans les points.
Ne mentionne ni prix ni liste de tailles ou de coloris : ils sont dans le panneau d'achat. Pas de note ni de nombre d'avis.
Ajoute 1 à 3 « citations » : des phrases ou morceaux de phrases de la fiche recopiés MOT POUR MOT (mêmes accents, même casse), qui appuient le résumé.
Écris avec tous les accents et les apostrophes ; pas de mot entier en capitales hors citation.
Réponds au format {"points": string[], "citations": string[]}.` }, { type: "text", text: `# Fiche produit\n\n${f}`, cache_control: { type: "ephemeral" } }],
      refus ? `Ton premier résumé a été refusé par la vérification : ${refus}. Corrige ces points.` : "Résume ce produit.",
      SCHEMA_RESUME_PRODUIT,
    );
    dernier = { points: donnees.points, citations: donnees.citations, modele };
    const v = verifierResume(dernier, f, niveau);
    if (v.ok) return dernier;
    refus = v.problemes.slice(0, 4).join(" ; ");
  }
  return dernier!;
}

/* ---------- Assistant : la phrase de l'internaute traduite en réglages de la page ---------- */
const SCHEMA_ASSISTANT = {
  type: "object",
  properties: {
    niveau: { type: "string", enum: ["debutant", "neutre", "expert", "inchange"] },
    page_simplifiee: { type: "string", enum: ["oui", "non", "inchange"] },
    texte: { type: "string", enum: ["plus_grand", "plus_petit", "normal", "inchange"] },
    police_lisible: { type: "string", enum: ["oui", "non", "inchange"] },
    contexte: { type: "string" }, aller_a: { type: "string" },
    action: { type: "string", enum: ["aucune", "resumer", "lire_page"] },
    question: { type: "string" },
  },
  required: ["niveau", "page_simplifiee", "texte", "police_lisible", "contexte", "aller_a", "action", "question"],
  additionalProperties: false,
};
type Choix = { id: string; libelle: string };

/** Traduit une demande en réglages, dans des listes fermées. N'écrit rien sur le produit. */
export async function interpreter(produit: string, phrase: string, contextes: Choix[], sections: Choix[]): Promise<Record<string, unknown> & { modele: string }> {
  if (!connu(produit)) throw new Error("produit inconnu");
  const liste = (l: Choix[]) => l.map((c) => `- ${c.id} : ${c.libelle}`).join("\n") || "(aucune)";
  const { donnees, modele } = await appeler(
    [{ type: "text", text: `Tu règles l'affichage d'une fiche produit (${fiche(produit).match(/## Nom\n(.+)/)?.[1] ?? "produit de sport"}) d'après ce que dit l'internaute. Tu ne réponds pas toi-même : tu remplis seulement les champs.
- niveau : « debutant » s'il débute, ne comprend pas le jargon ou veut des explications simples ; « expert » s'il veut les détails techniques, les chiffres, les composants ; « neutre » s'il demande le niveau standard ; sinon « inchange ».
- page_simplifiee : « oui » s'il trouve qu'il y a trop de texte ou veut l'essentiel ; « non » s'il veut tout voir ; sinon « inchange ».
- texte : « plus_grand » s'il voit mal ou veut un texte plus gros ; « plus_petit » ; « normal » ; sinon « inchange ».
- police_lisible : « oui » s'il est dyslexique, voit mal ou demande une police plus lisible ; sinon « inchange ».
- contexte : l'identifiant EXACT de sa pratique dans cette liste, sinon "" :
${liste(contextes)}
- aller_a : l'identifiant EXACT de la section qu'il veut voir dans cette liste, sinon "" :
${liste(sections)}
- action : « resumer » s'il veut un résumé du produit ; « lire_page » s'il veut que la page lui soit lue ; sinon « aucune ».
- question : s'il pose une question sur le produit (taille, compatibilité, entretien…), recopie-la telle quelle ; sinon "".
Plusieurs champs peuvent être remplis à la fois, mais chaque champ reste « inchange » ou "" tant que la demande ne le vise pas EXPLICITEMENT : voir mal ne veut pas dire vouloir moins de texte ; parler de sa pratique ou demander une section ne change pas le niveau. N'invente rien qui ne soit pas dans sa demande.
Réponds au format JSON demandé.` }],
    `Demande de l'internaute : ${phrase}`,
    SCHEMA_ASSISTANT,
  );
  return { ...donnees, modele };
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
  if (!connu(produit)) throw new Error("produit inconnu");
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
Puis 2 à 4 syntheses : pour un thème présent dans au moins 2 avis, une phrase neutre (au plus 160 caractères) qui résume ce qu'ils disent, rédigée pour un client (« Plusieurs clients trouvent… ») ; les id des avis vont SEULEMENT dans le champ avis, jamais dans la phrase. Pas de nombre ni de nom qui ne soit dans ces avis, pas de guillemets, pas de formule promotionnelle.
Réponds en JSON.` }],
    texteAvis(avis),
    schemaAvis(ids),
  );
  return { modele, ...donnees };
}

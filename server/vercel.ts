/**
 * Point d'entrée des fonctions Vercel (/api/expert, /api/resume, /api/lecture) : mêmes règles que le serveur
 * de développement (vite.config.ts), plus une limite par visiteur pour protéger le quota gratuit de l'IA.
 * Les clés (GROQ_API_KEY, GEMINI_API_KEY) sont des variables d'environnement du projet Vercel : jamais dans la page.
 * La page revérifie toujours chaque réponse avant de l'afficher.
 */
import { connu, demander, enregistrerImporte, interpreter, reecrire, resumerProduit } from "./ia.ts";

const NIVEAUX = ["debutant", "neutre", "expert"];
const FENETRE = 10 * 60_000, MAX_PAR_FENETRE = 12;
const vus = new Map<string, number[]>();

/** Limite simple, par instance de fonction : 12 demandes par visiteur toutes les 10 minutes. */
function tropDeDemandes(ip: string): boolean {
  const t = Date.now();
  const l = (vus.get(ip) ?? []).filter((x) => t - x < FENETRE);
  l.push(t);
  vus.set(ip, l);
  if (vus.size > 5000) vus.clear();
  return l.length > MAX_PAR_FENETRE;
}

const json = (code: number, corps: object) =>
  new Response(JSON.stringify(corps), { status: code, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

type Choix = { id: string; libelle: string };
const choix = (x: unknown): Choix[] =>
  (Array.isArray(x) ? x : []).slice(0, 30).map((c) => ({ id: String(c?.id ?? "").slice(0, 60), libelle: String(c?.libelle ?? "").slice(0, 80) })).filter((c) => c.id);

export function route(nom: "expert" | "resume" | "lecture" | "assistant") {
  return async function POST(req: Request): Promise<Response> {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "inconnu";
    if (tropDeDemandes(ip)) return json(429, { erreur: "occupé" });
    const texte = await req.text();
    if (texte.length > 400_000) return json(413, { erreur: "trop long" });
    let corps: { produit?: unknown; raw?: unknown; question?: unknown; niveau?: unknown; phrase?: unknown; contextes?: unknown; sections?: unknown };
    try { corps = JSON.parse(texte); } catch { return json(400, { erreur: "json" }); }
    const produit = String(corps.produit ?? "");
    // Produit importé : sa fiche (format du défi) accompagne la demande, et la page revérifie tout contre elle.
    if (produit.startsWith("dkt-") && corps.raw && typeof corps.raw === "object") {
      try { enregistrerImporte(produit, corps.raw as Record<string, unknown>); } catch { return json(400, { erreur: "produit" }); }
    }
    if (!connu(produit)) return json(400, { erreur: "produit" });
    const niveau = NIVEAUX.includes(String(corps.niveau)) ? String(corps.niveau) : "neutre";
    if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY) return json(503, { erreur: "indisponible" });
    try {
      if (nom === "expert") {
        const q = String(corps.question ?? "").trim().slice(0, 300);
        if (!q) return json(400, { erreur: "question vide" });
        return json(200, await demander(produit, q, niveau));
      }
      if (nom === "assistant") {
        const phrase = String(corps.phrase ?? "").trim().slice(0, 300);
        if (!phrase) return json(400, { erreur: "phrase vide" });
        return json(200, await interpreter(produit, phrase, choix(corps.contextes), choix(corps.sections)));
      }
      if (nom === "resume") return json(200, await resumerProduit(produit, niveau as "debutant" | "neutre" | "expert"));
      if (niveau === "neutre") return json(400, { erreur: "niveau" });
      return json(200, await reecrire(produit, niveau as "debutant" | "expert"));
    } catch (e) {
      const m = (e as Error).message ?? "";
      console.warn(`[${nom}] ${m}`);
      if (m === "refus") return json(422, { erreur: "refus" });
      return json(/api.?key|auth|credential|401|403/i.test(m) ? 503 : 502, { erreur: "indisponible" });
    }
  };
}

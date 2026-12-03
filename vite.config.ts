import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Expert IA, en développement seulement : POST /api/expert {produit, question, niveau}.
 * La clé reste sur la machine (GEMINI_API_KEY, ANTHROPIC_API_KEY ou `ant auth login`, voir server/ia.ts). Sans clé, la page affiche que l'expert est indisponible.
 */
function expertIA(): Plugin {
  return {
    name: "expert-ia",
    configureServer(server) {
      let enCours = 0;
      server.middlewares.use("/api/expert", async (req, res) => {
        const repondre = (code: number, corps: object) => { res.statusCode = code; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(corps)); };
        if (req.method !== "POST") return repondre(405, { erreur: "méthode" });
        if (enCours >= 2) return repondre(429, { erreur: "occupé" });
        let corps = "";
        for await (const morceau of req) { corps += morceau; if (corps.length > 4000) return repondre(413, { erreur: "trop long" }); }
        enCours++;
        try {
          const { produit, question, niveau } = JSON.parse(corps);
          const q = String(question ?? "").trim().slice(0, 300);
          if (!q) return repondre(400, { erreur: "question vide" });
          const { demander } = await import("./server/ia.ts");
          repondre(200, await demander(String(produit), q, ["debutant", "neutre", "expert"].includes(niveau) ? niveau : "neutre"));
        } catch (e) {
          const m = (e as Error).message ?? "";
          const sansCle = /api.?key|auth|credential|401|403/i.test(m);
          server.config.logger.warn(`[expert-ia] ${m}`);
          repondre(sansCle ? 503 : 502, { erreur: sansCle ? "indisponible" : m === "refus" ? "refus" : "erreur" });
        } finally {
          enCours = Math.max(0, enCours - 1);
        }
      });
      // Lecture adaptée en direct (quand src/ia/lecture.json manque ou est périmé) : POST /api/lecture {produit, niveau}.
      server.middlewares.use("/api/lecture", async (req, res) => {
        const repondre = (code: number, corps: object) => { res.statusCode = code; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(corps)); };
        if (req.method !== "POST") return repondre(405, { erreur: "méthode" });
        if (enCours >= 2) return repondre(429, { erreur: "occupé" });
        let corps = "";
        for await (const morceau of req) { corps += morceau; if (corps.length > 1000) return repondre(413, { erreur: "trop long" }); }
        enCours++;
        try {
          const { produit, niveau } = JSON.parse(corps);
          if (!["debutant", "expert"].includes(niveau)) return repondre(400, { erreur: "niveau" });
          const { reecrire } = await import("./server/ia.ts");
          repondre(200, await reecrire(String(produit), niveau));
        } catch (e) {
          const m = (e as Error).message ?? "";
          server.config.logger.warn(`[lecture-ia] ${m}`);
          repondre(/api.?key|auth|credential|401|403/i.test(m) ? 503 : 502, { erreur: "indisponible" });
        } finally {
          enCours = Math.max(0, enCours - 1);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), expertIA()],
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});

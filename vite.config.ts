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
      // Même code que les fonctions Vercel (server/vercel.ts) : limites, produits importés, erreurs.
      for (const nom of ["expert", "resume", "lecture", "assistant"] as const) {
        server.middlewares.use(`/api/${nom}`, async (req, res) => {
          if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
          let corps = "";
          for await (const morceau of req) { corps += morceau; if (corps.length > 400_000) { res.statusCode = 413; return res.end(); } }
          try {
            const { route } = await import("./server/vercel.ts");
            const r = await route(nom)(new Request(`http://local/api/${nom}`, { method: "POST", body: corps, headers: { "x-forwarded-for": req.socket.remoteAddress ?? "" } }));
            res.statusCode = r.status;
            res.setHeader("Content-Type", "application/json");
            res.end(await r.text());
          } catch (e) {
            server.config.logger.warn(`[${nom}] ${(e as Error).message}`);
            res.statusCode = 502;
            res.end(JSON.stringify({ erreur: "indisponible" }));
          }
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), expertIA()],
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});

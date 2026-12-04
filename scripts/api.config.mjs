/**
 * Construit les fonctions Vercel (api/*.js) à partir de server/api/*.ts : un fichier autonome par fonction,
 * avec la fiche, les avis de démo et les consignes embarqués. Usage : npm run api
 * Les fichiers api/*.js sont générés : ne pas les modifier à la main.
 */
import { defineConfig } from "rolldown";

export default defineConfig(["expert", "resume", "lecture", "assistant"].map((nom) => ({
  input: `server/api/${nom}.ts`,
  platform: "node",
  moduleTypes: { ".md": "text" },
  output: { file: `api/${nom}.js`, format: "esm", banner: "// Généré par `npm run api` depuis server/api : ne pas modifier.", codeSplitting: false },
})));

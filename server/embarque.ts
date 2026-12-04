/**
 * Fonctions Vercel : les fichiers lus par server/ia.ts (fiches, avis de démo, consignes du skill) sont embarqués
 * dans le paquet de chaque fonction, au lieu d'être lus sur le disque. Importé en premier par server/api/*.ts.
 */
import velo from "../data/source/velo.json";
import chaussettes from "../data/source/chaussettes.json";
import avis from "../data/enriched/avis.json";
import skill from "../.claude/skills/expert-produit/SKILL.md";

(globalThis as { __CAMELEON__?: Record<string, unknown> }).__CAMELEON__ = {
  "data/source/velo.json": velo,
  "data/source/chaussettes.json": chaussettes,
  "data/enriched/avis.json": avis,
  ".claude/skills/expert-produit/SKILL.md": skill,
};

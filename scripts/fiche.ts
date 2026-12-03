/** Affiche la fiche produit telle que l'expert IA la reçoit. Usage : node scripts/fiche.ts velo|chaussettes */
import { fiche } from "../server/ia.ts";

const nom = process.argv[2] ?? "";
const id = { velo: "velo-grvl-af", chaussettes: "chaussettes-rs100" }[nom];
if (!id) { console.error("Usage : node scripts/fiche.ts velo|chaussettes"); process.exit(1); }
console.log(fiche(id));

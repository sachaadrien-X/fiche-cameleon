"""Exporte les sorties de référence du moteur Python (spécification) pour les tests du port TypeScript.

    python3 -I prototype/export_golden.py   ->  src/engine/__golden__/golden.json
"""
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import moteur_v4 as M  # noqa: E402

OUT = M.ROOT / "src" / "engine" / "__golden__" / "golden.json"
VUES = [["debutant", "standard"], ["neutre", "standard"], ["expert", "standard"], ["neutre", "epure"]]


def valeurs(F):
    return {k: f["valeur"] for k, f in F.items()}


def sortie(F):
    out = {"axes": M.axes(F), "pages": {f"{n}/{m}": M.page(F, n, m) for n, m in VUES},
           "trace": {}, "transaction": None, "marges": M.marges(F)}
    for n, m in VUES:
        out["trace"][f"{n}/{m}"] = [{k: t[k] for k in ("bloc", "eligible", "score", "retenu", "raison", "marginal")}
                                    for t in M.composer(F, n, m)[2]]
    tx = M.transaction(F)
    out["transaction"] = {"options": tx["options"], "exclues": tx["exclues"], "cta": tx["cta"],
                          "livraison": [[list(k), val] for k, val in tx["livraison"].items()]}
    return out


g = {"empreinte": M.empreinte(), "reels": {}, "fixtures": [], "aleatoires": [], "taille": []}
for nom in ("chaussettes.json", "velo.json"):
    raw, F = M.charger(nom)
    g["reels"][nom] = {"avis_demo": M.AVIS_DEMO.get(raw.get("supermodelId"), 0), "faits": valeurs(F), **sortie(F)}
for F in M.CALIBRATION:
    g["fixtures"].append({"faits": valeurs(F), **sortie(F)})
rng = random.Random(42)
for _ in range(300):
    raw, _att = M.json_aleatoire(rng)
    avis = rng.choice([0, 0, 5])
    F = M.adapter(raw, avis)
    g["aleatoires"].append({"raw": raw, "avis_demo": avis, "faits": valeurs(F), "pages": {f"{n}/{m}": M.page(F, n, m) for n, m in VUES}})
_, Fv = M.charger("velo.json")
for h in [150, 154, 164, 165.5, 166, 172.9, 173.4, 180, 187, 188.5, 195, 199, 200, 201]:
    g["taille"].append({"cm": h, **M.recommander_taille(h, M.v(Fv, "guide"), M.v(Fv, "variantes"))})
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(g, ensure_ascii=False, indent=1, default=list))
print("écrit", OUT.relative_to(M.ROOT), f"({OUT.stat().st_size // 1024} Ko)")

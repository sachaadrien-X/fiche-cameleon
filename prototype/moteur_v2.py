"""Prototype du Moteur Caméléon v2 (référence du cahier des charges §5).

Sert à rendre les scores du CDC reproductibles et à vérifier les invariants
avant l'implémentation TypeScript. Lancer depuis la racine du projet :

    python3 -I prototype/moteur_v2.py
"""
import json
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source"


def sat(x):
    return max(0.0, min(1.0, x))


# --------------------------------------------------------------------------
# Étape 1 : adaptateur JSON Decathlon -> ProductModel normalisé
# --------------------------------------------------------------------------
TERRAINS = ["route", "gravier", "chemin", "sous bois", "boue", "rocaille", "sentier", "trail", "piste"]
UNIT_NUM = re.compile(r"(\d+(?:[.,]\d+)?)\s?(mm|kg|g|bar|psi|º|°|T|cm|Wh|km|%|L)\b")


def sku_disponible(s):
    """Disponible = availability vraie ET localisable (magasin ou livraison)."""
    return bool(s.get("availability")) and (bool(s.get("availableInStores")) or bool(s.get("minimumDeliveryCosts")))


def adapter(raw):
    skus = [s for m in raw["models"] for s in m["skus"]]
    dispo = [s for s in skus if sku_disponible(s)]
    ref = min(dispo or skus, key=lambda s: s["price"])
    prix_ref = ref.get("previousPrice") or ref["price"]  # la promo ne change pas la page

    textes = [f["functionalityValue"] for f in raw["functionalities"]] + [b["productBenefitValue"] for b in raw["productBenefits"]]
    struct = [x["structurationValueLabel"] for x in raw["structurationValues"] if "concern" not in x["structurationValueLabel"].lower()]
    specs = {(n.replace(",", "."), u) for t in textes + struct for n, u in UNIT_NUM.findall(t)}  # dédupliqué

    txt = " ".join(textes).lower()
    guide = re.findall(r"\b(XXS|XS|S|M|L|XL|XXL)\s*:\s*(\d{3})\s*-\s*(\d{3})\s*cm", " ".join(textes))
    if guide:
        type_guide = "stature"
    elif all(re.fullmatch(r"\d{2}/\d{2}", s["size"]) for s in skus):
        type_guide = "pointure_large"
    else:
        type_guide = "unique"

    g = raw.get("guarantee", "0")
    annees = 99 if "vie" in g.lower() else int(re.match(r"\d+", g).group())
    pression = re.search(r"mini\s*:\s*([\d,]+)\s*bar.*?maxi\s*:\s*([\d.,]+)\s*bar", txt, re.S)
    charge = re.search(r"(\d{2,3})\s*kg", raw.get("usageRestriction", "").lower())
    refs = sorted(set(re.findall(r"\b(8\d{6})\b", " ".join(textes))))
    disciplines = {d["name"].lower() for d in raw.get("sportDisciplines", [])}
    terrains = {t for t in TERRAINS if t in (txt + raw.get("labTests", "").lower())}

    return {
        "nom": raw["webLabel"],
        "prix_ref": prix_ref,
        "n_fonctionnalites": len(raw["functionalities"]),
        "n_specs": len(specs),
        "type_guide": type_guide,
        "guide": guide,
        "specs_par_taille": len(re.findall(r"\b(?:XS|S|M|L|XL)(?:/[A-Z]+)?\s*[-:]\s*\d", " ".join(textes))) >= 4,
        "garantie_annees": annees,
        "notice": bool(raw.get("notice")),
        "entretien_technique": len(raw.get("maintenanceAdv", "")) > 100 or bool(raw.get("storageAdv")),
        "lot": max((s.get("itemQuantity") or 1) for s in skus) > 1,
        "pression": pression is not None,
        "charge_max": charge is not None,
        "accessoires_cites": len(refs),
        "n_contextes": len(disciplines | terrains),
        "parametres_reglables": pression is not None,
        "tests_labo": bool(raw.get("labTests")),
        "n_avis": raw["reviews"]["count"],
        "avis_texte": True,  # jeu d'avis de démonstration étiqueté (données enrichies)
        "co2_coherent": _co2_coherent(raw.get("climateImpactKgCO2e")),
        "benefices": bool(raw.get("productBenefits")),
    }


def _co2_coherent(ci):
    if not ci:
        return None
    etapes = sum(float(ci[k]) for k in ("endOfLife", "production", "transport", "use"))
    return abs(etapes - float(ci["total"])) < 0.05 * float(ci["total"])


# --------------------------------------------------------------------------
# Étape 2 : axes (5) - chaque formule correspond au CDC §5.3
# --------------------------------------------------------------------------
S_PAR_GUIDE = {"stature": 1.0, "pointure_exacte": 0.7, "capacite": 0.6, "pointure_large": 0.3, "unique": 0.0}


def axes(p):
    T = 0.5 * sat(math.log(1 + p["n_fonctionnalites"]) / math.log(21)) + 0.5 * sat(math.log(1 + p["n_specs"]) / math.log(81))
    E = sat(math.log10(1 + p["prix_ref"]) / math.log10(2001))
    S = S_PAR_GUIDE[p["type_guide"]]
    D = 0.6 * sat(math.log(p["garantie_annees"] + 1) / math.log(100)) + 0.2 * p["notice"] + 0.2 * p["entretien_technique"]
    C = 0.6 * p["parametres_reglables"] + 0.4 * sat(p["n_contextes"] / 4)
    return {"T": T, "E": E, "S": S, "D": D, "C": C}


# --------------------------------------------------------------------------
# Étape 3 : registre des blocs (éligibilité stricte + importance avec planchers)
# --------------------------------------------------------------------------
OBLIGATOIRES = ["Galerie", "TitrePrixNote", "ChoixVariante", "DisponibiliteLivraison", "CTA"]

# (nom, kind, éligibilité(p, A), importance(p, A, e))
REGISTRE = [
    ("CalculateurTailleCycliste", "decision", lambda p, A: p["type_guide"] == "stature", lambda p, A, e: max(0.6, A["S"])),
    ("GuideTaille", "neutre", lambda p, A: p["type_guide"] in ("pointure_exacte", "capacite"), lambda p, A, e: max(0.5, A["S"])),
    ("SpecsParTaille", "technique", lambda p, A: p["specs_par_taille"], lambda p, A, e: max(0.5, math.sqrt(A["T"] * A["S"]))),
    ("Composants", "technique", lambda p, A: p["n_fonctionnalites"] >= 3, lambda p, A, e: sat(1.1 * A["T"])),
    ("SpecsEnSensations", "pedagogie", lambda p, A: A["T"] >= 0.4, lambda p, A, e: sat(1.2 * A["T"] * (1 - e))),
    ("BeneficesSimples", "pedagogie", lambda p, A: p["benefices"], lambda p, A, e: max(1 - A["T"], 0.8 * (1 - e))),
    ("SelecteurContexte", "neutre", lambda p, A: p["n_contextes"] >= 2, lambda p, A, e: max(A["C"], 0.5 if p["n_contextes"] >= 3 else 0)),
    ("PlagePression", "decision", lambda p, A: p["pression"], lambda p, A, e: 0.5 + 0.5 * math.sqrt(A["C"] * A["T"])),
    ("CalculCharge", "decision", lambda p, A: p["charge_max"], lambda p, A, e: 0.45 + 0.4 * A["C"]),
    ("AccessoiresCites", "neutre", lambda p, A: p["accessoires_cites"] >= 1, lambda p, A, e: 0.4 + 0.4 * A["C"]),
    ("CycleDeVie", "neutre", lambda p, A: A["D"] >= 0.3, lambda p, A, e: A["D"] * (0.4 + 0.6 * A["E"])),
    ("TestsQualite", "neutre", lambda p, A: p["tests_labo"], lambda p, A, e: 0.4 + 0.4 * (1 - A["T"])),
    ("AvisParThemes", "neutre", lambda p, A: p["avis_texte"], lambda p, A, e: 0.5 + 0.3 * sat(math.log10(1 + p["n_avis"]) / 4) + 0.2 * A["E"]),
    ("ImpactCO2", "neutre", lambda p, A: p["co2_coherent"] is True, lambda p, A, e: 0.4),
]
LISIBILITE = {"technique": 0.0, "decision": 1.0, "neutre": 1.0, "pedagogie": 1.2}
TAU, GARDE = 0.4, 0.8


def composer(p, e=0.5, mode="standard", poids=None):
    A = axes(p)
    candidats = []
    for i, (nom, kind, eligible, importance) in enumerate(REGISTRE):
        if not eligible(p, A):
            continue
        s = importance(p, A, e)
        if kind == "technique":
            s *= 0.3 + 0.7 * e
        s = sat(s * (poids or {}).get(nom, 1.0))
        candidats.append((nom, kind, round(s, 3), i))
    if mode == "epure":
        rang = sorted(candidats, key=lambda c: (-c[2] * LISIBILITE[c[1]], c[3]))
        retenus = [c for c in rang if c[2] * LISIBILITE[c[1]] >= TAU][:3]
    else:
        N = max(3, min(8, round(3 + 5 * A["T"])))
        rang = sorted([c for c in candidats if c[2] >= TAU], key=lambda c: (-c[2], c[3]))
        retenus = rang[:N] + [c for c in rang[N:] if c[2] >= GARDE]
    return A, OBLIGATOIRES + [c[0] for c in retenus], candidats


# --------------------------------------------------------------------------
# Produits intermédiaires (fixtures ProductModel normalisées, hypothétiques)
# --------------------------------------------------------------------------
def fixture(nom, **kw):
    base = dict(nom=nom, prix_ref=20, n_fonctionnalites=2, n_specs=3, type_guide="unique", guide=[], specs_par_taille=False,
                garantie_annees=2, notice=False, entretien_technique=False, lot=False, pression=False, charge_max=False,
                accessoires_cites=0, n_contextes=1, parametres_reglables=False, tests_labo=True, n_avis=200,
                avis_texte=True, co2_coherent=None, benefices=True)
    base.update(kw)
    return base


FIXTURES = [
    fixture("Gourde 5 €", prix_ref=5, n_fonctionnalites=2, n_specs=4, n_avis=900),
    fixture("Casque vélo 50 €", prix_ref=50, n_fonctionnalites=5, n_specs=10, type_guide="pointure_exacte", n_contextes=3, notice=True, n_avis=400),
    fixture("Tente 2 places 200 €", prix_ref=200, n_fonctionnalites=8, n_specs=25, type_guide="capacite", n_contextes=3, notice=True,
            entretien_technique=True, garantie_annees=2, accessoires_cites=2, n_avis=600),
    fixture("Chaussures running 100 €", prix_ref=100, n_fonctionnalites=6, n_specs=12, type_guide="pointure_exacte", n_contextes=2, n_avis=1500),
    fixture("Chambre à air 6 €", prix_ref=6, n_fonctionnalites=2, n_specs=6, pression=True, parametres_reglables=True, n_contextes=2, n_avis=300),
]


# --------------------------------------------------------------------------
# Vérifications (invariants du CDC §5.9)
# --------------------------------------------------------------------------
def verifier(produits):
    erreurs = []
    for p in produits:
        A, deb, _ = composer(p, e=0.2)
        _, exp, _ = composer(p, e=0.85)
        _, epu, _ = composer(p, e=0.5, mode="epure")
        if not all(b in page for page in (deb, exp, epu) for b in OBLIGATOIRES):
            erreurs.append(f"{p['nom']} : achat impossible dans un mode")
        tech = {n for n, k, *_ in REGISTRE if k == "technique"}
        if len(epu) - len(OBLIGATOIRES) > 3 or tech & set(epu):
            erreurs.append(f"{p['nom']} : mode épuré invalide {epu}")
        ecart_min = 3 if A["T"] >= 0.7 else 2  # plus le produit est technique, plus les pages doivent diverger
        if A["T"] >= 0.5 and (len(set(deb) - set(exp)) < 1 or len(set(exp) - set(deb)) < 1 or len(set(deb) ^ set(exp)) < ecart_min):
            erreurs.append(f"{p['nom']} : débutant/expert pas assez différents ({set(deb) ^ set(exp)})")
        if A["T"] >= 0.5 and "SpecsEnSensations" not in deb:
            erreurs.append(f"{p['nom']} : produit technique sans pédagogie pour le débutant")
        promo = dict(p, prix_ref=p["prix_ref"])  # prix_ref utilise déjà previousPrice
        if composer(promo)[1] != composer(p)[1]:
            erreurs.append(f"{p['nom']} : page instable")
    return erreurs


def sensibilite(produits, tirages=500, amplitude=0.2):
    """Perturbe tous les poids de ±20 % et mesure la stabilité des 3 premiers blocs optionnels."""
    rng = random.Random(2026)
    stables = proches = total = 0
    for p in produits:
        base = composer(p)[1][len(OBLIGATOIRES):][:3]
        for _ in range(tirages):
            poids = {n: 1 + rng.uniform(-amplitude, amplitude) for n, *_ in REGISTRE}
            top = set(composer(p, poids=poids)[1][len(OBLIGATOIRES):][:3])
            stables += top == set(base)
            proches += len(top ^ set(base)) <= 2
            total += 1
    return stables / total, proches / total


if __name__ == "__main__":
    reels = [adapter(json.load(open(SRC / f))) for f in ("chaussettes.json", "velo.json")]
    tous = reels + FIXTURES
    for p in tous:
        A, page, cand = composer(p)
        print(f"\n### {p['nom']}  (prix réf. {p['prix_ref']} €)")
        print("  axes   ", {k: round(v, 2) for k, v in A.items()})
        print("  débutant", composer(p, e=0.2)[1][len(OBLIGATOIRES):])
        print("  neutre  ", page[len(OBLIGATOIRES):])
        print("  expert  ", composer(p, e=0.85)[1][len(OBLIGATOIRES):])
        print("  épuré   ", composer(p, mode="epure")[1][len(OBLIGATOIRES):])
    print("\nInvariants :", verifier(tous) or "tous respectés")
    ident, proche = sensibilite(tous)
    print(f"Stabilité sous poids ±20 % : top-3 identique {ident:.1%} · au plus 1 bloc échangé {proche:.1%}")

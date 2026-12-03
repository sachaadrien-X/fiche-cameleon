"""Prototype du Moteur Caméléon v3 : spécification exécutable du CDC v3 (§5).

Corrige le 2e tour de revue (docs/revue-cdc.md §7) :
- écart débutant / expert garanti PAR CONSTRUCTION (budget scindé), plus par calibration ;
- éligibilité fondée sur des faits tracés (valeur + chemin JSON), y compris les avis ;
- adaptateur robuste (garantie, guides de taille, pression bar/psi, références, champs absents) ;
- vrais tests : promotion via l'adaptateur, calculateur de taille, 1 000 produits aléatoires,
  sensibilité sur TOUS les paramètres.

    python3 -I prototype/moteur_v3.py
"""
import copy
import json
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source"


def sat(x):
    return max(0.0, min(1.0, x))


# ==========================================================================
# 0. Paramètres (= engine.config.json). Tous perturbés par l'analyse de sensibilité.
# ==========================================================================
PARAMS = {
    "tau": 0.4,
    "n_base": 5,                               # places pour les blocs decision/neutre (fixe : le plus stable, cf. revue §8)
    "niveau_t1": 0.4, "niveau_t2": 0.7,        # N_niveau = 0 | 1 | 2 selon T
    "T_w_fonc": 0.5, "T_ref_fonc": 20, "T_ref_specs": 80,
    "D_w_garantie": 0.6, "D_w_notice": 0.2, "D_w_entretien": 0.2,
    "C_w_reglable": 0.6, "C_ref_contextes": 4,
    "plancher_calcul_taille": 0.6, "plancher_guide": 0.5, "plancher_pression": 0.5,
    "plancher_charge": 0.45, "plancher_contexte": 0.5, "plancher_accessoires": 0.4,
    "avis_base": 0.3,
}

# ==========================================================================
# 1. Adaptateur : JSON Decathlon -> faits tracés (valeur, chemin, méthode)
# ==========================================================================
TERRAINS = ["route", "gravier", "chemin", "sous bois", "boue", "rocaille", "sentier", "trail", "piste"]
UNIT_NUM = re.compile(r"(\d+(?:[.,]\d+)?)\s?(mm|kg|g|bar|psi|º|°|T|cm|Wh|km|%|L)\b")
GUIDE_STATURE = re.compile(r"\b(XXS|XS|S|M|L|XL|XXL)\s*:\s*(\d{3})\s*-\s*(\d{3})\s*cm")
# Table fermée « spec -> sensation » (F4.4). Chaque règle a une condition vérifiable et une source.
SENSATIONS = [
    (re.compile(r"pneus?[^.]{0,40}?(4[0-9]|50)\s?(mm|c\b)|700\s?x\s?(4[0-9]|50)", re.I), "pneus larges : confort et adhérence sur chemin", "largeur de pneu"),
    (re.compile(r"freins? (à disques? )?hydrauliques?|hydraulique[^.]{0,20}disque", re.I), "freinage puissant et dosable, même sous la pluie", "type de freins"),
    (re.compile(r"mono ?plateau|1x1[0-2]", re.I), "transmission simple : moins de réglages, moins d'entretien", "transmission"),
    (re.compile(r"fourche[^.]{0,20}carbone", re.I), "fourche carbone : filtre les vibrations dans les bras", "matière de fourche"),
    (re.compile(r"flare", re.I), "cintre évasé : meilleur contrôle en descente", "flare du cintre"),
    (re.compile(r"bouclette", re.I), "bouclette : amorti et moins d'échauffements", "tricot bouclette"),
]
GLOSSAIRE = ["tubeless", "centerlock", "flare", "cassette", "axe traversant", "drop", "reach", "manivelle", "potence", "dérailleur"]


def fait(valeur, chemin, methode="lu"):
    return {"valeur": valeur, "chemin": chemin, "methode": methode}


def sku_disponible(s):
    return bool(s.get("availability")) and (bool(s.get("availableInStores")) or bool(s.get("minimumDeliveryCosts")))


def parse_garantie(g):
    """Garantie du composant principal, en années. None si non interprétable (jamais de plantage)."""
    if not g:
        return None
    g = str(g).lower()
    if re.search(r"\bà vie\b|\ba vie\b", g):  # « durée de vie » n'est PAS une garantie à vie
        return 99
    m = re.search(r"(\d+)\s*an", g) or re.match(r"\s*(\d+)\b", g)
    return int(m.group(1)) if m else None


def type_de_guide(tailles, textes):
    if GUIDE_STATURE.search(textes):
        return "stature"
    if re.search(r"\b\d+\s*places?\b|\b\d+\s*l(itres?)?\b", textes.lower()) and len(tailles) > 1:
        return "capacite"
    if re.search(r"tour de (tête|taille|poitrine)[^.]{0,30}\d{2}\s*(-|à)\s*\d{2}\s*cm", textes.lower()):
        return "mensuration"
    if len(tailles) <= 1:
        return "unique"
    if all(re.fullmatch(r"\d{2}(?:[.,]5)?", t) for t in tailles):
        return "pointure_exacte"
    if all(re.fullmatch(r"\d{2}/\d{2}", t) for t in tailles):
        return "pointure_large"
    if all(re.fullmatch(r"X{0,3}[SML]|X{1,3}L", t) for t in tailles):
        return "taille_lettre"
    return "autre"


def parse_pression(txt):
    m = re.search(r"mini\s*:\s*([\d,.]+)\s*bar.*?maxi\s*:\s*([\d,.]+)\s*bar", txt, re.S | re.I)
    if m:
        return (float(m.group(1).replace(",", ".")), float(m.group(2).replace(",", ".")), "bar")
    m = re.search(r"(\d{2})\s*(?:-|à)\s*(\d{2,3})\s*psi", txt, re.I)
    if m:
        return (round(int(m.group(1)) * 0.0689476, 2), round(int(m.group(2)) * 0.0689476, 2), "psi→bar")
    return None


def adapter(raw, avis_demo=0):
    models = raw.get("models", [])
    skus = [(mi, si, s) for mi, m in enumerate(models) for si, s in enumerate(m.get("skus", []))]
    dispo = [(mi, si, s) for mi, si, s in skus if sku_disponible(s)]
    pool = dispo or skus
    mi, si, ref = min(pool, key=lambda x: x[2].get("price", 1e9))
    chemin_ref = f"models[{mi}].skus[{si}]"
    prix_ref = fait(ref.get("previousPrice") or ref.get("price"), chemin_ref + (".previousPrice" if ref.get("previousPrice") else ".price"))

    fonc = raw.get("functionalities", [])
    ben = raw.get("productBenefits", [])
    textes = [f.get("functionalityValue", "") for f in fonc] + [b.get("productBenefitValue", "") for b in ben]
    struct = [x["structurationValueLabel"] for x in raw.get("structurationValues", []) if "concern" not in x["structurationValueLabel"].lower()]
    tout = " ".join(textes)
    specs = {(n.replace(",", "."), u) for t in textes + struct for n, u in UNIT_NUM.findall(t)}
    tailles = sorted({s.get("size", "") for _, _, s in skus if s.get("size")})

    lexique = " " + (tout + " " + raw.get("labTests", "")).lower() + " "
    terrains = {t for t in TERRAINS if re.search(rf"\b{t}\b", lexique)}
    disciplines = {d["name"].lower() for d in raw.get("sportDisciplines", [])}
    pression = parse_pression(tout)
    charge = re.search(r"(\d{2,3})\s*kg", raw.get("usageRestriction", ""), re.I)
    # Références citées par le fabricant : 7 chiffres dans le texte, avec la phrase source.
    refs = [(r, phrase.strip()) for phrase in re.split(r"(?<=[.\n])", tout) for r in re.findall(r"\b(\d{7})\b", phrase)]
    specs_taille = {}
    for t, v in re.findall(r"\b(XS|S|M|L|XL)(?:/[A-Z]+)?\s*[-:]\s*(\d[\d.,]*)", tout):
        specs_taille.setdefault(t, []).append(v)
    sensations = [(lib, src) for rx, lib, src in SENSATIONS if rx.search(tout + " " + " ".join(struct))]
    jargon = [g for g in GLOSSAIRE if g in tout.lower()]
    garantie = parse_garantie(raw.get("guarantee"))
    ci = raw.get("climateImpactKgCO2e")
    co2 = None
    if ci:
        etapes = sum(float(ci.get(k, 0)) for k in ("endOfLife", "production", "transport", "use"))
        co2 = abs(etapes - float(ci["total"])) < 0.05 * float(ci["total"])
    reviews = raw.get("reviews") or {}

    F = {
        "nom": fait(raw.get("webLabel", "?"), "webLabel"),
        "prix_ref": prix_ref,
        "skus_dispo": fait(len(dispo), "models[].skus[].availability+availableInStores|minimumDeliveryCosts", "compté"),
        "n_fonctionnalites": fait(len(fonc), "functionalities", "compté"),
        "n_specs": fait(len(specs), "functionalities+productBenefits+structurationValues", "regex nombre+unité, dédupliqué"),
        "type_guide": fait(type_de_guide(tailles, tout), "models[].skus[].size + functionalities", "classé"),
        "guide": fait([(t, int(a), int(b)) for t, a, b in GUIDE_STATURE.findall(tout)], "functionalities", "regex"),
        "specs_par_taille": fait(sum(1 for v in specs_taille.values() if len(v) >= 2) >= 3, "functionalities", "≥2 valeurs pour ≥3 tailles"),
        "garantie_annees": fait(garantie, "guarantee", "parsé"),
        "notice": fait(bool(raw.get("notice")), "notice"),
        "entretien_technique": fait(len(raw.get("maintenanceAdv", "")) > 100 or bool(raw.get("storageAdv")), "maintenanceAdv|storageAdv"),
        "pression": fait(pression, "functionalities", "regex bar|psi"),
        "charge_max": fait(int(charge.group(1)) if charge else None, "usageRestriction", "regex"),
        "refs_citees": fait(refs, "functionalities", "7 chiffres + phrase source"),
        "contextes": fait(sorted(disciplines | terrains), "sportDisciplines + lexique terrains", "union"),
        "tests_labo": fait(bool(raw.get("labTests")), "labTests"),
        "n_avis": fait(reviews.get("count", 0), "reviews.count"),
        "n_avis_texte": fait(avis_demo, "data/enriched (DÉMO)", "jeu de démonstration"),
        "co2_coherent": fait(co2, "climateImpactKgCO2e", "Σ étapes ≈ total"),
        "benefices": fait(len(ben), "productBenefits", "compté"),
        "sensations": fait(sensations, "functionalities+structurationValues", "table fermée SENSATIONS"),
        "jargon": fait(jargon, "functionalities", "glossaire fermé"),
    }
    return F


def v(F, k):
    return F[k]["valeur"]


# ==========================================================================
# 2. Axes
# ==========================================================================
S_PAR_GUIDE = {"stature": 1.0, "pointure_exacte": 0.7, "mensuration": 0.7, "capacite": 0.6,
               "taille_lettre": 0.5, "pointure_large": 0.3, "autre": 0.3, "unique": 0.0}


def axes(F, P=PARAMS):
    wf = P["T_w_fonc"]
    T = wf * sat(math.log(1 + v(F, "n_fonctionnalites")) / math.log(1 + P["T_ref_fonc"])) \
        + (1 - wf) * sat(math.log(1 + v(F, "n_specs")) / math.log(1 + P["T_ref_specs"]))
    E = sat(math.log10(1 + (v(F, "prix_ref") or 0)) / math.log10(2001))
    S = S_PAR_GUIDE[v(F, "type_guide")]
    g = v(F, "garantie_annees")
    D = P["D_w_garantie"] * (sat(math.log(g + 1) / math.log(100)) if g else 0) \
        + P["D_w_notice"] * v(F, "notice") + P["D_w_entretien"] * v(F, "entretien_technique")
    C = P["C_w_reglable"] * (v(F, "pression") is not None) + (1 - P["C_w_reglable"]) * sat(len(v(F, "contextes")) / P["C_ref_contextes"])
    return {"T": T, "E": E, "S": S, "D": D, "C": C}


# ==========================================================================
# 3. Registre : (nom, type, faits requis, éligibilité, importance)
#    types : decision | neutre (budget de base) · pedagogie | technique (places réservées au niveau)
# ==========================================================================
OBLIGATOIRES = ["Galerie", "TitrePrixNote", "ChoixVariante", "DisponibiliteLivraison", "CTA"]

REGISTRE = [
    ("CalculateurTailleCycliste", "decision", ["type_guide", "guide"], lambda F, A: v(F, "type_guide") == "stature" and v(F, "guide"),
     lambda F, A, e, P: max(P["plancher_calcul_taille"], A["S"])),
    ("GuideTaille", "decision", ["type_guide"], lambda F, A: v(F, "type_guide") in ("pointure_exacte", "mensuration", "capacite", "taille_lettre"),
     lambda F, A, e, P: max(P["plancher_guide"], A["S"])),
    ("SelecteurContexte", "neutre", ["contextes"], lambda F, A: len(v(F, "contextes")) >= 2,
     lambda F, A, e, P: max(A["C"], P["plancher_contexte"] if len(v(F, "contextes")) >= 3 else 0)),
    ("PlagePression", "decision", ["pression"], lambda F, A: v(F, "pression") is not None,
     lambda F, A, e, P: P["plancher_pression"] + (1 - P["plancher_pression"]) * math.sqrt(A["C"] * A["T"])),
    ("CalculCharge", "decision", ["charge_max"], lambda F, A: v(F, "charge_max") is not None,
     lambda F, A, e, P: P["plancher_charge"] + 0.4 * A["C"]),
    ("AccessoiresCites", "neutre", ["refs_citees"], lambda F, A: len(v(F, "refs_citees")) >= 1,
     lambda F, A, e, P: P["plancher_accessoires"] + 0.4 * A["C"]),
    ("CycleDeVie", "neutre", ["garantie_annees", "notice", "entretien_technique"], lambda F, A: A["D"] >= 0.3,
     lambda F, A, e, P: A["D"] * (0.4 + 0.6 * A["E"])),
    ("TestsQualite", "neutre", ["tests_labo"], lambda F, A: v(F, "tests_labo"),
     lambda F, A, e, P: 0.4 + 0.4 * (1 - A["T"])),
    ("BeneficesSimples", "neutre", ["benefices"], lambda F, A: v(F, "benefices") >= 1,
     lambda F, A, e, P: max(1 - A["T"], 0.8 * (1 - e))),
    ("AvisParThemes", "neutre", ["n_avis_texte", "n_avis"], lambda F, A: v(F, "n_avis_texte") >= 3,
     lambda F, A, e, P: P["avis_base"] + 0.5 * sat(math.log10(1 + v(F, "n_avis")) / 4) + 0.2 * A["E"]),
    ("ImpactCO2", "neutre", ["co2_coherent"], lambda F, A: v(F, "co2_coherent") is True,
     lambda F, A, e, P: 0.4),
    # --- places réservées au niveau ---
    ("SpecsEnSensations", "pedagogie", ["sensations"], lambda F, A: len(v(F, "sensations")) >= 2,
     lambda F, A, e, P: A["T"] * (1 - e) + 0.1 * len(v(F, "sensations"))),
    ("Glossaire", "pedagogie", ["jargon"], lambda F, A: len(v(F, "jargon")) >= 3,
     lambda F, A, e, P: A["T"] * (1 - e)),
    ("Composants", "technique", ["n_fonctionnalites"], lambda F, A: v(F, "n_fonctionnalites") >= 3,
     lambda F, A, e, P: A["T"] * e + 0.1),
    ("SpecsParTaille", "technique", ["specs_par_taille"], lambda F, A: v(F, "specs_par_taille"),
     lambda F, A, e, P: math.sqrt(A["T"] * A["S"]) * e),
]
LISIBILITE = {"technique": 0.0, "decision": 1.0, "neutre": 1.0, "pedagogie": 1.2}
NIVEAUX = {"debutant": 0.2, "neutre": 0.5, "expert": 0.85}


def composer(F, niveau="neutre", mode="standard", P=PARAMS, mult=None):
    e = NIVEAUX[niveau]
    A = axes(F, P)
    trace, cand = [], []
    for i, (nom, kind, requis, eligible, importance) in enumerate(REGISTRE):
        ok = bool(eligible(F, A))
        s = sat(importance(F, A, e, P) * (mult or {}).get(nom, 1.0)) if ok else None
        trace.append({"bloc": nom, "type": kind, "eligible": ok, "score": None if s is None else round(s, 3),
                      "sources": {k: F[k]["chemin"] for k in requis}})
        if ok:
            cand.append((nom, kind, s, i))
    base = sorted([c for c in cand if c[1] in ("decision", "neutre") and c[2] >= P["tau"]], key=lambda c: (-c[2], c[3]))
    peda = sorted([c for c in cand if c[1] == "pedagogie"], key=lambda c: (-c[2], c[3]))
    tech = sorted([c for c in cand if c[1] == "technique"], key=lambda c: (-c[2], c[3]))

    if mode == "epure":
        pool = sorted([c for c in cand if c[1] != "technique"], key=lambda c: (-c[2] * LISIBILITE[c[1]], c[3]))
        retenus = [c for c in pool if c[2] * LISIBILITE[c[1]] >= P["tau"]][:3]
    else:
        n_base = round(P["n_base"])
        n_niv = 0 if A["T"] < P["niveau_t1"] else (1 if A["T"] < P["niveau_t2"] else 2)
        if niveau == "debutant":
            niv = peda[:n_niv]
        elif niveau == "expert":
            niv = tech[:n_niv]
        else:  # neutre : un de chaque si 2 places, sinon le meilleur des deux
            niv = (peda[:1] + tech[:1]) if n_niv == 2 else sorted(peda[:1] + tech[:1], key=lambda c: -c[2])[:n_niv]
        retenus = base[:n_base] + niv
    noms = {c[0] for c in retenus}
    for t in trace:
        t["retenu"] = t["bloc"] in noms
        t["raison"] = ("donnée absente" if not t["eligible"] else "retenu" if t["retenu"] else "hors budget ou sous le seuil")
    retenus.sort(key=lambda c: (-c[2], c[3]))
    return A, OBLIGATOIRES + [c[0] for c in retenus], trace


def palier_theme(T):
    """3 paliers discrets, avec marge pour éviter les effets de bord (CDC §7)."""
    return "technique" if T >= 0.75 else ("quotidien" if T < 0.3 else "polyvalent")


# ==========================================================================
# 4. Calculateur de taille cycliste (CDC §5.6)
# ==========================================================================
def recommander_taille(taille_cm, guide, dispo_par_taille=None):
    guide = sorted(guide, key=lambda g: g[1])
    if not guide or taille_cm < guide[0][1] or taille_cm > guide[-1][2]:
        return {"taille": None, "confiance": "essai en magasin", "raison": "hors du guide fabricant"}
    for i, (t, lo, hi) in enumerate(guide):
        dernier = i == len(guide) - 1
        if lo <= taille_cm < hi or (dernier and taille_cm == hi):
            # « entre 2 tailles » = à moins de 1 cm d'une frontière -> la plus petite (règle fabricant)
            if i > 0 and taille_cm - lo < 1:
                t_prec = guide[i - 1][0]
                return {"taille": t_prec, "confiance": "à confirmer", "raison": f"entre {t_prec} et {t} : la plus petite (règle fabricant)",
                        "dispo": (dispo_par_taille or {}).get(t_prec)}
            return {"taille": t, "confiance": "élevée", "raison": f"{lo}-{hi} cm", "dispo": (dispo_par_taille or {}).get(t)}
    return {"taille": None, "confiance": "essai en magasin", "raison": "non couvert"}


# ==========================================================================
# 5. Produits
# ==========================================================================
AVIS_DEMO = {"300219": 12, "342976": 10}  # avis fictifs étiquetés (data/enriched), par supermodelId


def charger(nom):
    raw = json.load(open(SRC / nom))
    return raw, adapter(raw, AVIS_DEMO.get(raw.get("supermodelId"), 0))


def fixture(nom, **kw):
    """ProductModel de calibration (hypothétique). Les produits EN AVEUGLE seront de vrais JSON (CDC §5.8)."""
    base = dict(nom=nom, prix_ref=20, skus_dispo=3, n_fonctionnalites=2, n_specs=3, type_guide="unique", guide=[], specs_par_taille=False,
                garantie_annees=2, notice=False, entretien_technique=False, pression=None, charge_max=None, refs_citees=[],
                contextes=["a"], tests_labo=True, n_avis=200, n_avis_texte=5, co2_coherent=None, benefices=3, sensations=[], jargon=[])
    base.update(kw)
    return {k: fait(val, "fixture") for k, val in base.items()}


SENS2 = [("x", "a"), ("y", "b")]
CALIBRATION = [
    fixture("Gourde 5 €", prix_ref=5, n_fonctionnalites=2, n_specs=4, n_avis=900),
    fixture("Casque vélo 50 €", prix_ref=50, n_fonctionnalites=5, n_specs=10, type_guide="mensuration", contextes=["route", "vtt", "ville"],
            notice=True, n_avis=400, sensations=SENS2),
    fixture("Tente 2 places 200 €", prix_ref=200, n_fonctionnalites=8, n_specs=25, type_guide="capacite", contextes=["randonnée", "bivouac", "camping"],
            notice=True, entretien_technique=True, refs_citees=[("1234567", "…")], n_avis=600, sensations=SENS2 + [("z", "c")], jargon=["a", "b", "c"]),
    fixture("Chaussures running 100 €", prix_ref=100, n_fonctionnalites=6, n_specs=12, type_guide="pointure_exacte", contextes=["route", "trail"],
            n_avis=1500, sensations=SENS2),
    fixture("Chambre à air 6 €", prix_ref=6, n_fonctionnalites=2, n_specs=6, pression=(2.0, 4.5, "bar"), contextes=["route", "gravel"], n_avis=300),
]

# Contrats « doit / ne doit pas » (CDC §5.8.1), par (produit, niveau)
CONTRATS = {
    ("Chaussettes", "*"): {"doit": ["BeneficesSimples", "TestsQualite", "SelecteurContexte"], "pas": ["CycleDeVie", "Composants", "CalculateurTailleCycliste"]},
    ("Vélo", "*"): {"doit": ["CalculateurTailleCycliste", "SelecteurContexte", "CycleDeVie"], "pas": ["GuideTaille"]},
    ("Vélo", "debutant"): {"doit": ["SpecsEnSensations"], "pas": ["Composants", "SpecsParTaille"]},
    ("Vélo", "expert"): {"doit": ["Composants"], "pas": ["SpecsEnSensations", "Glossaire"]},
    ("Vélo", "neutre"): {"au_moins_un": ["Composants", "SpecsEnSensations"]},
    ("Gourde", "*"): {"pas": ["CycleDeVie", "CalculateurTailleCycliste", "GuideTaille", "Composants"]},
    ("Casque", "*"): {"doit": ["GuideTaille"], "pas": ["CalculateurTailleCycliste"]},
    ("Chambre", "*"): {"doit": ["PlagePression"]},
}


# ==========================================================================
# 6. Vérifications
# ==========================================================================
TECH = {n for n, k, *_ in REGISTRE if k == "technique"}
PEDA = {n for n, k, *_ in REGISTRE if k == "pedagogie"}


def invariants(F):
    """Renvoie la liste des invariants violés pour un produit (CDC §5.8.5)."""
    err = []
    A = axes(F)
    pages = {n: composer(F, n) for n in NIVEAUX}
    _, epure, tr_e = composer(F, mode="epure")
    for n, (_, page, tr) in pages.items():
        if not all(b in page for b in OBLIGATOIRES):
            err.append("achat")
        for t in tr:  # aucun bloc sans donnée
            if t["retenu"] and not t["eligible"]:
                err.append("bloc_sans_donnee")
    if len(epure) - len(OBLIGATOIRES) > 3 or TECH & set(epure):
        err.append("epure")
    deb, exp = set(pages["debutant"][1]), set(pages["expert"][1])
    peda_dispo = any(t["eligible"] for t in pages["debutant"][2] if t["bloc"] in PEDA)
    tech_dispo = any(t["eligible"] for t in pages["expert"][2] if t["bloc"] in TECH)
    if A["T"] >= PARAMS["niveau_t1"]:
        if peda_dispo and not (deb & PEDA):
            err.append("debutant_sans_pedagogie")
        if tech_dispo and not (exp & TECH):
            err.append("expert_sans_technique")
        if (peda_dispo or tech_dispo) and deb == exp:
            err.append("debutant_egal_expert")
    if (deb & TECH) or (exp & PEDA):
        err.append("niveau_croise")
    return err


def contrats(nom, pages):
    viol = []
    for (prod, niv), c in CONTRATS.items():
        if not nom.startswith(prod):
            continue
        for n, page in pages.items():
            if niv not in ("*", n):
                continue
            viol += [f"{nom}/{n} doit {b}" for b in c.get("doit", []) if b not in page]
            viol += [f"{nom}/{n} ne doit pas {b}" for b in c.get("pas", []) if b in page]
            if "au_moins_un" in c and not set(c["au_moins_un"]) & set(page):
                viol.append(f"{nom}/{n} au moins un de {c['au_moins_un']}")
    return viol


def produit_aleatoire(rng):
    tg = rng.choice(list(S_PAR_GUIDE))
    nf = rng.randint(0, 20)
    return {k: fait(val, "aléatoire") for k, val in dict(
        nom="aléatoire", prix_ref=round(math.exp(rng.uniform(math.log(2), math.log(3000))), 2), skus_dispo=rng.randint(1, 10),
        n_fonctionnalites=nf, n_specs=rng.randint(0, 90), type_guide=tg,
        guide=[("S", 160, 170), ("M", 170, 180)] if tg == "stature" else [], specs_par_taille=rng.random() < 0.3,
        garantie_annees=rng.choice([None, 1, 2, 5, 10, 99]), notice=rng.random() < 0.5, entretien_technique=rng.random() < 0.4,
        pression=(2.0, 4.0, "bar") if rng.random() < 0.2 else None, charge_max=100 if rng.random() < 0.2 else None,
        refs_citees=[("1234567", "…")] * rng.randint(0, 3), contextes=[str(i) for i in range(rng.randint(0, 10))],
        tests_labo=rng.random() < 0.7, n_avis=rng.randint(0, 10000), n_avis_texte=rng.randint(0, 20),
        co2_coherent=rng.choice([None, True, False]), benefices=rng.randint(0, 6),
        sensations=SENS2[: rng.randint(0, 2)] + ([("z", "c")] if rng.random() < 0.5 else []),
        jargon=["j"] * rng.randint(0, 6),
    ).items()}


def tests_aleatoires(n=1000):
    rng = random.Random(2026)
    compte = {}
    for _ in range(n):
        for e in set(invariants(produit_aleatoire(rng))):
            compte[e] = compte.get(e, 0) + 1
    return compte


def test_promotion():
    """Vraie vérification : on enlève la promo dans le JSON, on repasse par l'adaptateur, la page doit être identique."""
    raw, F = charger("velo.json")
    sans = copy.deepcopy(raw)
    for m in sans["models"]:
        for s in m["skus"]:
            s["price"] = s.pop("previousPrice", s["price"])
            s.pop("discountRate", None)
    F2 = adapter(sans, AVIS_DEMO["342976"])
    return all(composer(F, n)[1] == composer(F2, n)[1] for n in NIVEAUX)


def test_taille():
    _, F = charger("velo.json")
    g = v(F, "guide")
    cas = [(150, None), (154, "XS"), (164, "XS"), (165.5, "XS"), (166, "S"), (172.9, "S"), (173.4, "S"),
           (180, "M"), (187, "L"), (188.5, "L"), (199, "XL"), (200, "XL"), (201, None)]
    return [(h, attendu, recommander_taille(h, g)["taille"]) for h, attendu in cas if recommander_taille(h, g)["taille"] != attendu]


def test_adaptateur():
    _, F = charger("velo.json")
    base = json.load(open(SRC / "velo.json"))
    err = []
    for g, attendu in [("Garantie légale", None), ("", None), ("2 ans – durée de vie testée", 2), ("Garantie à vie", 99), ("1", 1)]:
        if parse_garantie(g) != attendu:
            err.append(f"garantie {g!r} -> {parse_garantie(g)}")
    for tailles, attendu in [(["42", "43", "44"], "pointure_exacte"), (["S", "M", "L"], "taille_lettre"), (["35/38", "39/42"], "pointure_large"), (["TU"], "unique")]:
        if type_de_guide(tailles, "") != attendu:
            err.append(f"guide {tailles} -> {type_de_guide(tailles, '')}")
    if parse_pression("Pression 36-50 psi") is None:
        err.append("pression psi")
    sans_avis = copy.deepcopy(base)
    sans_avis.pop("reviews")
    sans_avis["guarantee"] = "Garantie légale"
    try:
        adapter(sans_avis)
    except Exception as ex:  # noqa: BLE001
        err.append(f"plantage {ex!r}")
    if len(v(F, "refs_citees")) != 3:
        err.append(f"refs {v(F, 'refs_citees')}")
    return err


def sensibilite(produits, tirages=300, amp=0.2):
    """Perturbe TOUS les paramètres (seuils, budgets, planchers, coefficients d'axes, multiplicateurs de blocs) de ±20 %."""
    rng = random.Random(7)
    change = change2 = total = 0
    influence = {k: 0 for k in PARAMS}
    for F in produits:
        ref = {n: set(composer(F, n)[1]) for n in NIVEAUX}
        for _ in range(tirages):
            P = {k: (val * (1 + rng.uniform(-amp, amp))) for k, val in PARAMS.items()}
            mult = {n: 1 + rng.uniform(-amp, amp) for n, *_ in REGISTRE}
            for n in NIVEAUX:
                page = set(composer(F, n, P=P, mult=mult)[1])
                change += page != ref[n]
                change2 += len(page ^ ref[n]) > 2
                total += 1
        for k in PARAMS:  # influence d'un paramètre seul (+20 % puis -20 %)
            for sgn in (1, -1):
                P = dict(PARAMS, **{k: PARAMS[k] * (1 + sgn * amp)})
                influence[k] += sum(set(composer(F, n, P=P)[1]) != ref[n] for n in NIVEAUX)
    return (change / total, change2 / total), sorted(((k, c) for k, c in influence.items() if c), key=lambda x: -x[1])


if __name__ == "__main__":
    reels = [charger("chaussettes.json")[1], charger("velo.json")[1]]
    reels[0]["nom"]["valeur"], reels[1]["nom"]["valeur"] = "Chaussettes RS 100", "Vélo GRVL AF"
    produits = reels + CALIBRATION
    viol_contrats = []
    for F in produits:
        A, _, _ = composer(F)
        pages = {n: composer(F, n)[1] for n in NIVEAUX}
        print(f"\n### {v(F, 'nom')}  (prix réf. {v(F, 'prix_ref')} €, thème {palier_theme(A['T'])})")
        print("  axes    ", {k: round(x, 2) for k, x in A.items()})
        for n in NIVEAUX:
            print(f"  {n:<9}", pages[n][len(OBLIGATOIRES):])
        print("  épuré    ", composer(F, mode="epure")[1][len(OBLIGATOIRES):])
        viol_contrats += contrats(v(F, "nom"), pages)
        if invariants(F):
            print("  ⚠ invariants :", invariants(F))
    _, Fv = charger("velo.json")
    print("\nTrace (vélo, neutre, extrait) :")
    for t in composer(Fv)[2][:4]:
        print("  ", t)
    print("\n== Vérifications ==")
    print("Contrats            :", viol_contrats or "tous respectés")
    print("Invariants (réels+calibration) :", sum(bool(invariants(F)) for F in produits), "produit(s) en échec")
    print("Invariants (1 000 produits aléatoires) :", tests_aleatoires() or "aucun échec")
    print("Promotion via adaptateur :", "OK" if test_promotion() else "ÉCHEC")
    print("Calculateur de taille (13 cas) :", test_taille() or "OK")
    print("Robustesse adaptateur :", test_adaptateur() or "OK")
    taux, infl = sensibilite(produits)
    print(f"Sensibilité (TOUS paramètres ±20 % simultanément) : {taux[0]:.1%} des pages changent d'au moins 1 bloc, {taux[1]:.1%} de plus d'un échange")
    print("Paramètres les plus influents (seuls, ±20 %) :", infl[:6])

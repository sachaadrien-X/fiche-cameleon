"""Prototype du Moteur Caméléon v4 : spécification exécutable du CDC v4 (§5).

Corrige le 3e tour de revue (docs/revue-cdc.md §10) :
- accessoires du vélo rétablis par une règle (fusion Pression + Charge -> ReglagesUsage), pas par un poids ;
- pédagogie et technique de REPLI : T >= 0,4 => débutant != expert, strictement, sans condition ;
- achetabilité réelle : ChoixVariante = SKU achetables, CTA « indisponible » si aucun ;
- trace complète : faits {valeur, chemin, méthode}, raison distincte (donnée / seuil / budget / doublon / niveau), blocs marginaux ;
- adaptateur : tailles classées par leurs VALEURS (plus de faux « capacité »), formats de guide et de pression élargis ;
- SENSATIONS = définition fermée + CITATION de la phrase source (plus aucune affirmation causale inventée) ;
- tests capables de voir une page fausse : oracle de spécification + 8 mutants (objectif >= 7 détectés),
  générateur de JSON réalistes qui passe PAR l'adaptateur, cas adverses sur les vrais JSON ;
- sensibilité : paramètres continus +-20 % et budgets discrets explorés à part, mode épuré inclus ;
- empreinte (SHA-256) de toutes les surfaces de réglage, à commiter avant les produits en aveugle.

    python3 -I prototype/moteur_v4.py
"""
import copy
import hashlib
import json
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source"


def sat(x):
    return max(0.0, min(1.0, x))


def nombre(x):
    """Prix ou nombre robuste : 12.5, "12,50", None -> float | None."""
    if x is None:
        return None
    try:
        return float(str(x).replace(",", ".").replace("€", "").strip())
    except ValueError:
        return None


# ==========================================================================
# 0. Paramètres (= engine.config.json)
# ==========================================================================
PARAMS = {
    "tau": 0.4,
    "n_base": 5,
    "niveau_t1": 0.4, "niveau_t2": 0.7,
    "T_w_fonc": 0.5, "T_ref_fonc": 20, "T_ref_specs": 80,
    "D_w_garantie": 0.6, "D_w_notice": 0.2, "D_w_entretien": 0.2,
    "C_w_reglable": 0.6, "C_ref_contextes": 4,
    "plancher_calcul_taille": 0.6, "plancher_guide": 0.5, "plancher_pression": 0.5,
    "plancher_charge": 0.45, "plancher_contexte": 0.5, "plancher_accessoires": 0.4,
    "avis_base": 0.3,
    "marge_marginal": 0.05,
}
DISCRETS = {"n_base"}  # explorés par grille, pas par +-20 %

# ==========================================================================
# 1. Adaptateur : JSON Decathlon -> faits tracés {valeur, chemin, méthode}
# ==========================================================================
TERRAINS = ["route", "gravier", "chemin", "sous bois", "boue", "rocaille", "sentier", "trail", "piste"]
UNIT_NUM = re.compile(r"(\d+(?:[.,]\d+)?)\s?(mm|kg|g|bar|psi|º|°|T|cm|Wh|km|%|L)\b")
LETTRE = r"(?:XXS|X{0,3}S|M|X{0,3}L|[2-4]XL)"
GUIDE_STATURE = re.compile(rf"\b({LETTRE})\s*(?::|\(|-)?\s*(\d{{3}})\s*(?:-|à)\s*(\d{{3}})\s*cm", re.I)
GLOSSAIRE = ["tubeless", "centerlock", "flare", "cassette", "axe traversant", "drop", "reach", "manivelle", "potence", "dérailleur"]

# Table fermée SENSATIONS (F4.4). Chaque règle affiche :
#   - une DÉFINITION fermée (vraie pour tout produit qui a cette caractéristique, jamais une promesse de performance) ;
#   - si `support` existe, la CITATION de la phrase du fabricant qui l'étaye (sinon la règle ne se déclenche pas).
# `exclure` : la ligne qui déclenche ne doit pas décrire une compatibilité/un maximum (ex. passage de roue).
SENSATIONS = [
    {"id": "pneus_larges", "declencheur": r"pneus?\b[^\n]*?\b([3-6]\d)\s?x\s?700|700\s?x\s?([3-6]\d)\b",
     "exclure": r"jusqu|max|accepte|compatible|minimum", "condition": lambda n: n >= 40, "support": None,
     "definition": "Pneus de {n} mm de section : plus larges qu'un pneu de route courant (25 à 32 mm)."},
    {"id": "freins_hydrauliques", "declencheur": r"freins? (?:à disques? )?hydrauliques?", "exclure": None, "condition": None,
     "support": r"[^.\n]*(?:puissant|précis|dosable)[^.\n]*",
     "definition": "Freins hydrauliques : un liquide transmet l'effort du levier jusqu'aux plaquettes."},
    {"id": "mono_plateau", "declencheur": r"mono ?plateau|\b1x1[0-3]\b", "exclure": None, "condition": None, "support": None,
     "definition": "Un seul plateau à l'avant : toutes les vitesses se passent avec une seule manette."},
    {"id": "fourche_carbone", "declencheur": r"fourche[^.\n]{0,30}carbone", "exclure": None, "condition": None,
     "support": r"[^.\n]*(?:rigidit|dynamisme|vibration|confort)[^.\n]*",
     "definition": "Fourche en carbone : matériau composite, plus léger que l'acier à rigidité égale."},
    {"id": "cintre_flare", "declencheur": r"\bflare\b", "exclure": None, "condition": None,
     "support": r"[^.\n]*(?:confortable|maniabilit|contrôle)[^.\n]*",
     "definition": "Flare : le bas du cintre s'écarte vers l'extérieur."},
    {"id": "bouclette", "declencheur": r"bouclette", "exclure": None, "condition": None,
     "support": r"[^.\n]*(?:confort|amorti|résistance)[^.\n]*",
     "definition": "Bouclette : tricot en petites boucles, plus épais aux endroits renforcés."},
]


def fait(valeur, chemin, methode="lu"):
    return {"valeur": valeur, "chemin": chemin, "methode": methode}


def sku_achetable(s):
    return bool(s.get("availability")) and (bool(s.get("availableInStores")) or bool(s.get("minimumDeliveryCosts")))


def delai_jours(s):
    d = [x.get("durationFromMinutes") for x in (s.get("minimumDeliveryCosts") or []) if x.get("fulfillmentType") == "USER_DELIVERY"]
    d = [x for x in d if x is not None]
    return round(min(d) / 1440) if d else None


def parse_garantie(g):
    if not g:
        return None
    g = str(g).lower()
    if re.search(r"garantie\s+(?:à|a)\s+vie", g):  # « Garantie à vie pour le cadre » ; « durée de vie … à vie » ne compte pas
        return 99
    m = re.search(r"(\d+)\s*ans?\b", g)
    if m:
        return int(m.group(1))
    m = re.match(r"\s*(\d+)\s*$", g)
    return int(m.group(1)) if m else None


def type_de_guide(tailles, textes):
    """Classe d'abord par les VALEURS de taille ; le texte libre ne sert qu'au guide stature et aux mensurations."""
    tailles = [str(t).strip() for t in tailles if str(t).strip()]
    if len(tailles) <= 1:
        return "unique"
    if len({t.upper() for t, _, _ in GUIDE_STATURE.findall(textes)}) >= 2:
        return "stature"
    if all(re.fullmatch(r"\d+(?:[.,]\d+)?\s*(?:l|litres?|places?|p)", t, re.I) for t in tailles):
        return "capacite"
    if all(re.fullmatch(r"\d{2,3}\s*-\s*\d{2,3}(?:\s*cm)?", t, re.I) for t in tailles) \
            or re.search(r"tour de (tête|taille|poitrine)[^.]{0,30}\d{2}\s*(-|à)\s*\d{2}\s*cm", textes.lower()):
        return "mensuration"
    if all(re.fullmatch(r"\d{2}(?:[.,]5| [12]/3)?", t) for t in tailles):
        return "pointure_exacte"
    if all(re.fullmatch(r"\d{2}/\d{2}", t) for t in tailles):
        return "pointure_large"
    if all(re.fullmatch(rf"{LETTRE}(?:/{LETTRE})?", t, re.I) for t in tailles):
        return "taille_lettre"
    return "autre"


def parse_pression(txt):
    m = re.search(r"mini\s*:\s*([\d,.]+)\s*bar.*?maxi\s*:\s*([\d,.]+)\s*bar", txt, re.S | re.I)
    if m:
        return (nombre(m.group(1)), nombre(m.group(2)), "bar")
    m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:-|à)\s*(\d+(?:[.,]\d+)?)\s*bar", txt, re.I)
    if m:
        return (nombre(m.group(1)), nombre(m.group(2)), "bar")
    m = re.search(r"(\d{2})\s*(?:-|à)\s*(\d{2,3})\s*psi", txt, re.I)
    if m:
        return (round(int(m.group(1)) * 0.0689476, 2), round(int(m.group(2)) * 0.0689476, 2), "psi→bar")
    return None


def extraire_sensations(blocs_texte, struct):
    """blocs_texte : [(chemin, texte)]. Renvoie [{id, definition, citation, chemin}] ; une règle au plus une fois."""
    trouve = {}
    for chemin, texte in blocs_texte:
        for r in SENSATIONS:
            if r["id"] in trouve:
                continue
            for ligne in texte.split("\n"):
                m = re.search(r["declencheur"], ligne, re.I)
                if not m or (r["exclure"] and re.search(r["exclure"], ligne, re.I)):
                    continue
                n = next((int(g) for g in m.groups() if g), None) if m.groups() else None
                if r["condition"] and (n is None or not r["condition"](n)):
                    continue
                citation = ligne.strip()
                if r["support"]:
                    s = re.search(r["support"], texte, re.I)
                    if not s:
                        continue
                    citation = s.group(0).strip()
                trouve[r["id"]] = {"id": r["id"], "definition": r["definition"].format(n=n), "citation": citation, "chemin": chemin}
                break
    return list(trouve.values())


def adapter(raw, avis_demo=0):
    raw = raw or {}
    models = raw.get("models") or []
    skus = [(mi, si, s) for mi, m in enumerate(models) for si, s in enumerate((m or {}).get("skus") or [])]
    achetables = [(mi, si, s) for mi, si, s in skus if sku_achetable(s)]
    pool = achetables or skus
    prix_ref = fait(None, "models[].skus[].price", "absent")
    if pool:
        mi, si, ref = min(pool, key=lambda x: nombre(x[2].get("price")) or 1e9)
        p, pp = nombre(ref.get("price")), nombre(ref.get("previousPrice"))
        promo = pp is not None and p is not None and pp > p  # previousPrice incohérent (<= prix) ignoré
        prix_ref = fait(pp if promo else p, f"models[{mi}].skus[{si}]" + (".previousPrice" if promo else ".price"), "SKU achetable le moins cher")
    variantes = [{"modele": (models[mi] or {}).get("modelId"), "taille": s.get("size"), "sku": s.get("skuId") or f"{mi}.{si}",
                  "achetable": sku_achetable(s), "magasins": len(s.get("availableInStores") or []), "livraison_jours": delai_jours(s)}
                 for mi, si, s in skus]

    fonc = [f for f in (raw.get("functionalities") or []) if isinstance(f, dict)]
    ben = [b for b in (raw.get("productBenefits") or []) if isinstance(b, dict)]
    blocs_texte = [(f"functionalities[{i}]", str(f.get("functionalityValue") or "")) for i, f in enumerate(fonc)] \
        + [(f"productBenefits[{i}]", str(b.get("productBenefitValue") or "")) for i, b in enumerate(ben)]
    textes = [t for _, t in blocs_texte]
    struct = [str(x.get("structurationValueLabel", "")) for x in (raw.get("structurationValues") or [])
              if "concern" not in str(x.get("structurationValueLabel", "")).lower()]
    tout = "\n".join(textes)
    specs = {(n.replace(",", "."), u) for t in textes + struct for n, u in UNIT_NUM.findall(t)}
    tailles = sorted({str(s.get("size")) for _, _, s in skus if s.get("size")})

    lexique = " " + (tout + " " + str(raw.get("labTests") or "")).lower() + " "
    terrains = {t for t in TERRAINS if re.search(rf"\b{t}\b", lexique)}
    disciplines = {str(d.get("name", "")).lower() for d in (raw.get("sportDisciplines") or []) if isinstance(d, dict) and d.get("name")}
    pression = parse_pression(tout)
    charge = re.search(r"(\d{2,3})\s*kg", str(raw.get("usageRestriction") or ""), re.I)
    refs = [(r, phrase.strip()) for phrase in re.split(r"(?<=[.\n])", tout) for r in re.findall(r"\b(\d{7})\b", phrase)]
    specs_taille = {}
    for t, val in re.findall(rf"\b({LETTRE})(?:/{LETTRE})?\s*[-:]\s*(\d[\d.,]*)", tout):
        specs_taille.setdefault(t.upper(), []).append(val)
    guide = [(t.upper(), int(a), int(b)) for t, a, b in GUIDE_STATURE.findall(tout)]
    ci = raw.get("climateImpactKgCO2e")
    co2 = None
    if isinstance(ci, dict) and nombre(ci.get("total")):
        etapes = sum(nombre(ci.get(k)) or 0 for k in ("endOfLife", "production", "transport", "use"))
        co2 = abs(etapes - nombre(ci["total"])) < 0.05 * nombre(ci["total"])
    reviews = raw.get("reviews") if isinstance(raw.get("reviews"), dict) else {}

    return {
        "nom": fait(raw.get("webLabel", "?"), "webLabel"),
        "prix_ref": prix_ref,
        "variantes": fait(variantes, "models[].skus[]", "availability ET (availableInStores OU minimumDeliveryCosts)"),
        "n_fonctionnalites": fait(len(fonc), "functionalities", "compté"),
        "n_specs": fait(len(specs), "functionalities+productBenefits+structurationValues", "regex nombre+unité, dédupliqué"),
        "type_guide": fait(type_de_guide(tailles, tout), "models[].skus[].size (+ functionalities)", "classé par valeurs de taille"),
        "guide": fait(guide, "functionalities", "regex stature"),
        "specs_par_taille": fait(sum(1 for x in specs_taille.values() if len(x) >= 2) >= 3, "functionalities", "≥2 valeurs pour ≥3 tailles"),
        "garantie_annees": fait(parse_garantie(raw.get("guarantee")), "guarantee", "parsé"),
        "notice": fait(bool(raw.get("notice")), "notice"),
        "entretien_technique": fait(len(str(raw.get("maintenanceAdv") or "")) > 100 or bool(raw.get("storageAdv")), "maintenanceAdv|storageAdv"),
        "pression": fait(pression, "functionalities", "regex bar|psi"),
        "charge_max": fait(int(charge.group(1)) if charge else None, "usageRestriction", "regex"),
        "refs_citees": fait(refs, "functionalities", "7 chiffres + phrase source"),
        "contextes": fait(sorted(disciplines | terrains), "sportDisciplines + lexique terrains", "union"),
        "tests_labo": fait(bool(raw.get("labTests")), "labTests"),
        "n_avis": fait(reviews.get("count", 0) or 0, "reviews.count"),
        "n_avis_texte": fait(avis_demo, "data/enriched (DÉMO)", "jeu de démonstration étiqueté"),
        "co2_coherent": fait(co2, "climateImpactKgCO2e", "Σ étapes ≈ total à 5 %"),
        "benefices": fait(len(ben), "productBenefits", "compté"),
        "sensations": fait(extraire_sensations(blocs_texte, struct), "functionalities", "table fermée + citation"),
        "jargon": fait([g for g in GLOSSAIRE if g in tout.lower()], "functionalities", "glossaire fermé"),
    }


def v(F, k):
    return F[k]["valeur"]


def n_achetables(F):
    return sum(1 for x in v(F, "variantes") if x["achetable"])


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
# 3. Registre : nom, type, groupe (un seul bloc par groupe), faits, condition lisible, éligibilité, importance
# ==========================================================================
OBLIGATOIRES = ["Galerie", "TitrePrixNote", "ChoixVariante", "DisponibiliteLivraison", "CTA"]


def _reglages(F, A, P):
    s = []
    if v(F, "pression") is not None:
        s.append(P["plancher_pression"] + (1 - P["plancher_pression"]) * math.sqrt(A["C"] * A["T"]))
    if v(F, "charge_max") is not None:
        s.append(P["plancher_charge"] + 0.4 * A["C"])
    return max(s)


def B(nom, kind, faits, condition, eligible, importance, groupe=None):
    return {"nom": nom, "type": kind, "groupe": groupe or nom, "faits": faits, "condition": condition, "eligible": eligible, "importance": importance}


REGISTRE = [
    B("CalculateurTailleCycliste", "decision", ["type_guide", "guide", "variantes"], "guide de stature (≥ 2 tailles en cm)",
      lambda F, A: v(F, "type_guide") == "stature" and len(v(F, "guide")) >= 2,
      lambda F, A, e, P: max(P["plancher_calcul_taille"], A["S"]), "taille"),
    B("GuideTaille", "decision", ["type_guide"], "pointure exacte, mensuration, capacité ou taille lettre",
      lambda F, A: v(F, "type_guide") in ("pointure_exacte", "mensuration", "capacite", "taille_lettre"),
      lambda F, A, e, P: max(P["plancher_guide"], A["S"]), "taille"),
    B("SelecteurContexte", "neutre", ["contextes", "pression"], "≥ 3 contextes, ou 2 si un réglage (pression) en dépend",
      lambda F, A: len(v(F, "contextes")) >= 3 or (len(v(F, "contextes")) >= 2 and v(F, "pression") is not None),
      lambda F, A, e, P: max(A["C"], P["plancher_contexte"])),
    B("ReglagesUsage", "decision", ["pression", "charge_max"], "pression ou charge maximale extraite",
      lambda F, A: v(F, "pression") is not None or v(F, "charge_max") is not None,
      lambda F, A, e, P: _reglages(F, A, P)),
    B("AccessoiresCites", "neutre", ["refs_citees"], "≥ 1 référence citée", lambda F, A: len(v(F, "refs_citees")) >= 1,
      lambda F, A, e, P: P["plancher_accessoires"] + 0.4 * A["C"]),
    B("CycleDeVie", "neutre", ["garantie_annees", "notice", "entretien_technique"], "D ≥ 0,3", lambda F, A: A["D"] >= 0.3,
      lambda F, A, e, P: A["D"] * (0.4 + 0.6 * A["E"])),
    B("TestsQualite", "neutre", ["tests_labo"], "labTests présent", lambda F, A: v(F, "tests_labo"),
      lambda F, A, e, P: 0.4 + 0.4 * (1 - A["T"])),
    B("BeneficesSimples", "neutre", ["benefices"], "≥ 1 bénéfice", lambda F, A: v(F, "benefices") >= 1,
      lambda F, A, e, P: max(1 - A["T"], 0.8 * (1 - e)), "benefices"),
    B("AvisParThemes", "neutre", ["n_avis_texte", "n_avis"], "≥ 3 avis texte (démo)", lambda F, A: v(F, "n_avis_texte") >= 3,
      lambda F, A, e, P: P["avis_base"] + 0.5 * sat(math.log10(1 + v(F, "n_avis")) / 4) + 0.2 * A["E"]),
    B("ImpactCO2", "neutre", ["co2_coherent"], "CO₂e cohérent", lambda F, A: v(F, "co2_coherent") is True,
      lambda F, A, e, P: 0.4),
    # --- places réservées au niveau ---
    B("SpecsEnSensations", "pedagogie", ["sensations"], "≥ 2 règles SENSATIONS étayées", lambda F, A: len(v(F, "sensations")) >= 2,
      lambda F, A, e, P: A["T"] * (1 - e) + 0.1 * len(v(F, "sensations"))),
    B("Glossaire", "pedagogie", ["jargon"], "≥ 3 termes du glossaire", lambda F, A: len(v(F, "jargon")) >= 3,
      lambda F, A, e, P: A["T"] * (1 - e)),
    B("BeneficesExpliques", "pedagogie", ["benefices"], "≥ 1 bénéfice (repli pédagogique)", lambda F, A: v(F, "benefices") >= 1,
      lambda F, A, e, P: A["T"] * (1 - e) - 0.05, "benefices"),
    B("Composants", "technique", ["n_fonctionnalites"], "≥ 3 fonctionnalités", lambda F, A: v(F, "n_fonctionnalites") >= 3,
      lambda F, A, e, P: A["T"] * e + 0.1, "fiche"),
    B("SpecsParTaille", "technique", ["specs_par_taille"], "≥ 2 valeurs pour ≥ 3 tailles", lambda F, A: v(F, "specs_par_taille"),
      lambda F, A, e, P: math.sqrt(A["T"] * A["S"]) * e),
    B("CaracteristiquesBrutes", "technique", ["n_specs"], "≥ 6 couples nombre+unité (repli technique)", lambda F, A: v(F, "n_specs") >= 6,
      lambda F, A, e, P: A["T"] * e, "fiche"),
]
LISIBILITE = {"technique": 0.0, "decision": 1.0, "neutre": 1.0, "pedagogie": 1.2}
NIVEAUX = {"debutant": 0.2, "neutre": 0.5, "expert": 0.85}


def _court(x):
    s = json.dumps(x, ensure_ascii=False, default=str)
    return s if len(s) <= 120 else s[:117] + "…"


def transaction(F):
    """Blocs obligatoires : ce qu'ils affichent vraiment (F1.x). Jamais de SKU non achetable proposé."""
    opts = [x for x in v(F, "variantes") if x["achetable"]]
    exclues = [x for x in v(F, "variantes") if not x["achetable"]]
    return {"options": [(x["modele"], x["taille"]) for x in opts],
            "exclues": [(x["modele"], x["taille"]) for x in exclues],
            "livraison": {(x["modele"], x["taille"]): (f"{x['livraison_jours']} j" if x["livraison_jours"] is not None else "magasin seulement") for x in opts},
            "cta": "Ajouter au panier" if opts else "Indisponible — m'alerter du retour"}


def composer(F, niveau="neutre", mode="standard", P=PARAMS, mult=None):
    """Renvoie (axes, page, trace, transaction)."""
    e = NIVEAUX[niveau]
    A = axes(F, P)
    cand, trace = [], {}
    for i, b in enumerate(REGISTRE):
        ok = bool(b["eligible"](F, A))
        s = sat(b["importance"](F, A, e, P) * (mult or {}).get(b["nom"], 1.0)) if ok else None
        trace[b["nom"]] = {"bloc": b["nom"], "type": b["type"], "groupe": b["groupe"], "eligible": ok,
                           "score": None if s is None else round(s, 3),
                           "faits": {k: {"valeur": _court(F[k]["valeur"]), "chemin": F[k]["chemin"], "methode": F[k]["methode"]} for k in b["faits"]},
                           "retenu": False, "raison": None if ok else f"donnée absente : {b['condition']}", "marginal": False}
        if ok:
            cand.append((b["nom"], b["type"], s, i, b["groupe"]))
    cle = lambda c: (-c[2], c[3])  # noqa: E731
    n_niv = 0 if A["T"] < P["niveau_t1"] else (1 if A["T"] < P["niveau_t2"] else 2)
    retenus, groupes = [], set()

    def prendre(liste, n, raison_hors):
        pris = 0
        for c in sorted(liste, key=cle):
            if c[4] in groupes:
                trace[c[0]]["raison"] = "doublon : même groupe qu'un bloc déjà retenu"
            elif pris < n:
                retenus.append(c)
                groupes.add(c[4])
                pris += 1
                trace[c[0]]["retenu"], trace[c[0]]["raison"] = True, "retenu"
            else:
                trace[c[0]]["raison"] = raison_hors

    if mode == "epure":
        for c in cand:
            if c[1] == "technique":
                trace[c[0]]["raison"] = "exclu du mode épuré (technique)"
        pool = [(n, k, s * LISIBILITE[k], i, g) for n, k, s, i, g in cand if k != "technique"]
        for c in pool:
            if c[2] < P["tau"]:
                trace[c[0]]["raison"] = "sous le seuil τ (importance × lisibilité)"
        prendre([c for c in pool if c[2] >= P["tau"]], 3, "hors budget du mode épuré (3)")
    else:
        # 1) places réservées au niveau d'abord (elles réservent leur groupe : pas de doublon Bénéfices simples/expliqués)
        peda = [c for c in cand if c[1] == "pedagogie"]
        tech = [c for c in cand if c[1] == "technique"]
        hors_niv = f"place de niveau non attribuée ({niveau}, {n_niv} place(s))"
        if niveau == "debutant":
            prendre(peda, n_niv, hors_niv)
            for c in tech:
                trace[c[0]]["raison"] = "réservé au niveau expert"
        elif niveau == "expert":
            prendre(tech, n_niv, hors_niv)
            for c in peda:
                trace[c[0]]["raison"] = "réservé au niveau débutant"
        else:
            meilleurs = [x for x in (sorted(peda, key=cle)[:1] + sorted(tech, key=cle)[:1])]
            choix = meilleurs if n_niv == 2 else sorted(meilleurs, key=cle)[:n_niv]
            prendre(choix, n_niv, hors_niv)
            for c in peda + tech:
                if trace[c[0]]["raison"] is None:
                    trace[c[0]]["raison"] = hors_niv
        # 2) décision de taille (v4.2) : rendue dans le panneau d'achat, elle ne consomme pas de place de contenu.
        #    Un bloc du groupe « taille » au-dessus de τ est toujours retenu (un seul, par groupe).
        taille = [c for c in cand if c[4] == "taille"]
        for c in taille:
            if c[2] < P["tau"]:
                trace[c[0]]["raison"] = "sous le seuil τ"
        prendre([c for c in taille if c[2] >= P["tau"]], 1, "doublon : même groupe qu'un bloc déjà retenu")
        # 3) budget de base (contenu de la fiche)
        base = [c for c in cand if c[1] in ("decision", "neutre") and c[4] != "taille"]
        for c in base:
            if c[2] < P["tau"]:
                trace[c[0]]["raison"] = "sous le seuil τ"
        prendre([c for c in base if c[2] >= P["tau"]], round(P["n_base"]), f"hors budget de base ({round(P['n_base'])} places)")
        # 4) blocs marginaux : à moins de `marge` de la frontière (τ ou dernier retenu / premier écarté)
        dans = sorted([c for c in retenus if c[1] in ("decision", "neutre")], key=cle)
        hors = sorted([c for c in base if not trace[c[0]]["retenu"] and trace[c[0]]["raison"].startswith("hors budget")], key=cle)
        serre = bool(dans and hors) and dans[-1][2] - hors[0][2] < P["marge_marginal"]
        for c in base:
            trace[c[0]]["marginal"] = abs(c[2] - P["tau"]) < P["marge_marginal"] or (serre and c[0] in (dans[-1][0], hors[0][0]))
    retenus.sort(key=cle)
    return A, OBLIGATOIRES + [c[0] for c in retenus], list(trace.values()), transaction(F)


def page(F, niveau="neutre", mode="standard", **kw):
    return composer(F, niveau, mode, **kw)[1]


def palier_theme(T):
    return "technique" if T >= 0.75 else ("quotidien" if T < 0.3 else "polyvalent")


# ==========================================================================
# 4. Calculateur de taille cycliste (CDC §5.6) : ne recommande qu'une taille du guide ; dit si elle est achetable
# ==========================================================================
def recommander_taille(taille_cm, guide, variantes=None):
    guide = sorted(guide, key=lambda g: g[1])
    achat = {}
    for x in variantes or []:
        if x["achetable"]:
            achat[str(x["taille"]).upper()] = x["livraison_jours"] if x["livraison_jours"] is not None else "magasin"

    def sortie(t, conf, raison):
        return {"taille": t, "confiance": conf, "raison": raison,
                "achetable": (t in achat) if variantes is not None and t else None, "livraison": achat.get(t)}

    if not guide or taille_cm < guide[0][1] or taille_cm > guide[-1][2]:
        return sortie(None, "essai en magasin", "hors du guide fabricant")
    for i, (t, lo, hi) in enumerate(guide):
        if lo <= taille_cm < hi or (i == len(guide) - 1 and taille_cm == hi):
            if i > 0 and taille_cm - lo < 1:
                tp = guide[i - 1][0]
                return sortie(tp, "à confirmer", f"entre {tp} et {t} : la plus petite (règle fabricant)")
            return sortie(t, "élevée", f"{lo}-{hi} cm")
    return sortie(None, "essai en magasin", "non couvert")


# ==========================================================================
# 5. Produits, fixtures de calibration et contrats
# ==========================================================================
AVIS_DEMO = {"300219": 12, "342976": 10}


def charger(nom):
    raw = json.load(open(SRC / nom))
    return raw, adapter(raw, AVIS_DEMO.get(raw.get("supermodelId"), 0))


def fixture(nom, **kw):
    base = dict(nom=nom, prix_ref=20, variantes=[{"modele": 1, "taille": "TU", "sku": "1", "achetable": True, "magasins": 3, "livraison_jours": 2}],
                n_fonctionnalites=2, n_specs=3, type_guide="unique", guide=[], specs_par_taille=False,
                garantie_annees=2, notice=False, entretien_technique=False, pression=None, charge_max=None, refs_citees=[],
                contextes=["a"], tests_labo=True, n_avis=200, n_avis_texte=5, co2_coherent=None, benefices=3, sensations=[], jargon=[])
    base.update(kw)
    return {k: fait(val, "fixture", "calibration") for k, val in base.items()}


def S_(*ids):
    return [{"id": i, "definition": "…", "citation": "…", "chemin": "fixture"} for i in ids]


CALIBRATION = [
    fixture("Gourde 5 €", prix_ref=5, n_fonctionnalites=2, n_specs=4, n_avis=900),
    fixture("Casque vélo 50 €", prix_ref=50, n_fonctionnalites=5, n_specs=10, type_guide="mensuration", contextes=["route", "vtt", "ville"],
            notice=True, n_avis=400, sensations=S_("a", "b")),
    fixture("Tente 2 places 200 €", prix_ref=200, n_fonctionnalites=8, n_specs=25, type_guide="unique", contextes=["randonnée", "bivouac", "camping"],
            notice=True, entretien_technique=True, refs_citees=[("1234567", "…")], n_avis=600, sensations=S_("a", "b", "c"), jargon=["a", "b", "c"]),
    fixture("Chaussures running 100 €", prix_ref=100, n_fonctionnalites=6, n_specs=12, type_guide="pointure_exacte", contextes=["route", "trail"],
            n_avis=1500, sensations=S_("a", "b")),
    fixture("Chambre à air 6 €", prix_ref=6, n_fonctionnalites=2, n_specs=6, pression=(2.0, 4.5, "bar"), contextes=["route", "gravel"], n_avis=300),
    # cas signalé au 3e tour : produit technique d'une catégorie que SENSATIONS ne connaît pas
    fixture("Montre GPS 250 €", prix_ref=250, n_fonctionnalites=12, n_specs=30, contextes=["course", "trail", "vélo"], n_avis=800, benefices=4),
]

CONTRATS = {
    ("Chaussettes", "*"): {"doit": ["BeneficesSimples", "TestsQualite", "SelecteurContexte"], "pas": ["CycleDeVie", "Composants", "CalculateurTailleCycliste"]},
    ("Vélo", "*"): {"doit": ["CalculateurTailleCycliste", "SelecteurContexte", "CycleDeVie", "ReglagesUsage", "AccessoiresCites"], "pas": ["GuideTaille"]},
    ("Vélo", "debutant"): {"doit": ["SpecsEnSensations"], "pas": ["Composants", "SpecsParTaille"]},
    ("Vélo", "expert"): {"doit": ["Composants"], "pas": ["SpecsEnSensations", "Glossaire"]},
    ("Vélo", "neutre"): {"au_moins_un": ["Composants", "SpecsEnSensations"]},
    ("Gourde", "*"): {"pas": ["CycleDeVie", "CalculateurTailleCycliste", "GuideTaille", "Composants"]},
    ("Casque", "*"): {"doit": ["GuideTaille"], "pas": ["CalculateurTailleCycliste"]},
    ("Chambre", "*"): {"doit": ["ReglagesUsage"]},
    ("Montre", "debutant"): {"au_moins_un": ["SpecsEnSensations", "Glossaire", "BeneficesExpliques"]},
    ("Montre", "expert"): {"doit": ["Composants"]},
}

# ==========================================================================
# 6. Vérifications
# ==========================================================================
TECH = {b["nom"] for b in REGISTRE if b["type"] == "technique"}
PEDA = {b["nom"] for b in REGISTRE if b["type"] == "pedagogie"}
BASE = {b["nom"] for b in REGISTRE if b["type"] in ("decision", "neutre")}
# Constantes de SPÉCIFICATION, lues dans le CDC et non dans PARAMS : l'oracle ne doit pas partager les erreurs du moteur.
SPEC = {"tau": 0.4, "n_base": 5, "t1": 0.4, "t2": 0.7, "epure": 3}
TAILLE = {"CalculateurTailleCycliste", "GuideTaille"}  # CDC §5.5 v4.2 : rendus dans le panneau d'achat


def invariants(F):
    """Invariants de mécanique (CDC §5.8.5), version stricte."""
    err = []
    A = axes(F)
    res = {n: composer(F, n) for n in NIVEAUX}
    _, ep, _, _ = composer(F, mode="epure")
    tx = transaction(F)
    for n, (_, pg, tr, _) in res.items():
        if pg[:len(OBLIGATOIRES)] != OBLIGATOIRES:
            err.append("obligatoires")
        if any(t["retenu"] and not t["eligible"] for t in tr):
            err.append("bloc_sans_donnee")
        if any(t["raison"] is None for t in tr):
            err.append("trace_sans_raison")
    if (len(tx["options"]) == 0) != tx["cta"].startswith("Indisponible"):
        err.append("cta_incoherent")
    if len(ep) - len(OBLIGATOIRES) > SPEC["epure"] or TECH & set(ep):
        err.append("epure")
    deb, exp = set(res["debutant"][1]), set(res["expert"][1])
    if A["T"] >= SPEC["t1"]:
        if not (exp & TECH):
            err.append("expert_sans_technique")  # strict : T >= 0,4 => un bloc technique est TOUJOURS éligible (repli)
        if v(F, "benefices") >= 1 and not (deb & PEDA):
            err.append("debutant_sans_pedagogie")
        if deb == exp:
            err.append("debutant_egal_expert")  # strict, sans condition
    if (deb & TECH) or (exp & PEDA):
        err.append("niveau_croise")
    return err


def oracle(F):
    """Oracle de SPÉCIFICATION : ré-encode le tableau du CDC §5.5 indépendamment du registre.
    Vérifie l'éligibilité, les planchers, le seuil, le budget et la monotonie en e et en T."""
    err = []
    A = axes(F)
    elig = {
        "CalculateurTailleCycliste": v(F, "type_guide") == "stature" and len(v(F, "guide")) >= 2,
        "GuideTaille": v(F, "type_guide") in ("pointure_exacte", "mensuration", "capacite", "taille_lettre"),
        "SelecteurContexte": len(v(F, "contextes")) >= 3 or (len(v(F, "contextes")) >= 2 and v(F, "pression") is not None),
        "ReglagesUsage": v(F, "pression") is not None or v(F, "charge_max") is not None,
        "AccessoiresCites": len(v(F, "refs_citees")) >= 1,
        "CycleDeVie": A["D"] >= 0.3,
        "TestsQualite": bool(v(F, "tests_labo")),
        "BeneficesSimples": v(F, "benefices") >= 1,
        "AvisParThemes": v(F, "n_avis_texte") >= 3,
        "ImpactCO2": v(F, "co2_coherent") is True,
        "SpecsEnSensations": len(v(F, "sensations")) >= 2,
        "Glossaire": len(v(F, "jargon")) >= 3,
        "BeneficesExpliques": v(F, "benefices") >= 1,
        "Composants": v(F, "n_fonctionnalites") >= 3,
        "SpecsParTaille": bool(v(F, "specs_par_taille")),
        "CaracteristiquesBrutes": v(F, "n_specs") >= 6,
    }
    planchers = {"CalculateurTailleCycliste": 0.6, "GuideTaille": 0.5}
    scores = {}
    for n in NIVEAUX:
        _, pg, tr, _ = composer(F, n)
        scores[n] = {t["bloc"]: t["score"] for t in tr}
        for t in tr:
            if t["eligible"] != elig[t["bloc"]]:
                err.append(f"eligibilite:{t['bloc']}")
            if t["eligible"] and t["bloc"] in planchers and t["score"] < planchers[t["bloc"]] - 1e-9:
                err.append(f"plancher:{t['bloc']}")
        # v4.2 : la décision de taille (panneau d'achat) est hors budget de base, retenue dès qu'elle passe τ.
        for t in tr:
            if t["bloc"] in TAILLE and t["eligible"] and t["score"] >= SPEC["tau"] and not t["retenu"]:
                err.append(f"taille_hors_budget:{t['bloc']}")
        base_ret = [t for t in tr if t["retenu"] and t["bloc"] in BASE and t["bloc"] not in TAILLE]
        if any(t["score"] < SPEC["tau"] for t in tr if t["retenu"] and t["bloc"] in BASE):
            err.append("sous_tau_retenu")
        groupes_niv = {t["groupe"] for t in tr if t["retenu"] and t["bloc"] not in BASE}
        possibles = [t for t in tr if t["eligible"] and t["bloc"] in BASE and t["bloc"] not in TAILLE and t["score"] >= SPEC["tau"]]
        n_groupes = len({t["groupe"] for t in possibles} - groupes_niv)
        if len(base_ret) != min(SPEC["n_base"], n_groupes):
            err.append("budget_base")
        if elig["CalculateurTailleCycliste"] and "CalculateurTailleCycliste" not in pg:
            err.append("stature_sans_calculateur")
    for b, sens in (("SpecsEnSensations", -1), ("Glossaire", -1), ("Composants", 1), ("SpecsParTaille", 1)):
        s0, s1 = scores["debutant"].get(b), scores["expert"].get(b)
        if s0 is not None and s1 is not None and sens * (s1 - s0) < -1e-9 and not (s0 == s1 == 1.0):
            err.append(f"monotonie_e:{b}")
    if elig["Composants"]:  # plus de fonctionnalités ne fait jamais baisser Composants en expert
        G = copy.deepcopy(F)
        G["n_fonctionnalites"]["valeur"] += 5
        G["n_specs"]["valeur"] += 10
        a = next(t["score"] for t in composer(F, "expert")[2] if t["bloc"] == "Composants")
        b2 = next(t["score"] for t in composer(G, "expert")[2] if t["bloc"] == "Composants")
        if b2 < a - 1e-9:
            err.append("monotonie_T:Composants")
    return err


def contrats(nom, pages):
    viol = []
    for (prod, niv), c in CONTRATS.items():
        if not nom.startswith(prod):
            continue
        for n, pg in pages.items():
            if niv not in ("*", n):
                continue
            viol += [f"{nom}/{n} doit {b}" for b in c.get("doit", []) if b not in pg]
            viol += [f"{nom}/{n} ne doit pas {b}" for b in c.get("pas", []) if b in pg]
            if "au_moins_un" in c and not set(c["au_moins_un"]) & set(pg):
                viol.append(f"{nom}/{n} au moins un de {c['au_moins_un']}")
    return viol


# ---------- Générateur de JSON réalistes (passe PAR l'adaptateur) ----------
FORMATS_TAILLE = [["TU"], ["35/38", "39/42", "43/46"], ["39", "40", "41", "42", "43", "44"], ["S", "M", "L", "XL"],
                  ["XS", "S", "M", "L", "XL", "2XL"], ["XS/S", "M/L", "XL/XXL"], ["53-56 cm", "57-60 cm"], ["15 L", "25 L", "40 L"],
                  ["2 places", "3 places"], ["T1", "T2", "T3"]]
GARANTIES = [None, "", "Garantie légale", "2 ans", "5 ans", "10 ans", "Garantie à vie", "2 ans (durée de vie du cadre : à vie)"]


def json_aleatoire(rng):
    """Renvoie (raw, attendu) : un JSON au format Decathlon et ce que l'adaptateur DOIT en extraire."""
    gabarit = rng.choices(["simple", "intermediaire", "technique"], [0.5, 0.3, 0.2])[0]
    nf = {"simple": rng.randint(0, 3), "intermediaire": rng.randint(3, 8), "technique": rng.randint(8, 20)}[gabarit]
    n_unites = {"simple": rng.randint(0, 3), "intermediaire": rng.randint(3, 12), "technique": rng.randint(10, 40)}[gabarit]
    unites = ["mm", "kg", "g", "cm", "km", "%", "L", "Wh"]
    fonc = [{"functionalityValue": " ".join(f"élément {rng.randint(1, 999)} {rng.choice(unites)}" for _ in range(max(1, n_unites // max(nf, 1))))}
            for _ in range(nf)]
    attendu = {}
    tailles = rng.choice(FORMATS_TAILLE[:3] if gabarit == "simple" else FORMATS_TAILLE)
    if gabarit == "technique" and rng.random() < 0.3 and fonc:
        tailles = ["XS", "S", "M", "L", "XL"]
        fonc[0]["functionalityValue"] += "\nXS : 150 - 160 cm\nS : 160 - 170 cm\nM : 170 - 180 cm\nL (180-190 cm)\nXL : 190 à 200 cm"
        attendu["type_guide"] = "stature"
    if rng.random() < (0.3 if gabarit != "simple" else 0.05) and fonc:
        fmt = rng.choice(["Pression mini : 2 bar maxi : 4 bar", "Pression 2,5 - 4 bar", "Gonflage 30-50 psi"])
        fonc[-1]["functionalityValue"] += "\n" + fmt
        attendu["pression"] = True
    if rng.random() < 0.15 and fonc:
        fonc[-1]["functionalityValue"] += "\nCompatible avec la référence 1234567."
        attendu["refs"] = 1
    tout_epuise = rng.random() < 0.05
    skus = [{"size": t, "price": round(math.exp(rng.uniform(math.log(2), math.log(3000))), 2), "skuId": str(k),
             "availability": (not tout_epuise) and rng.random() < 0.85,
             "availableInStores": ["00001"] if rng.random() < 0.7 else None,
             "minimumDeliveryCosts": [{"fulfillmentType": "USER_DELIVERY", "durationFromMinutes": 2880}] if rng.random() < 0.6 else None}
            for k, t in enumerate(tailles)]
    raw = {"webLabel": f"aléatoire {gabarit}", "models": [{"modelId": 1, "skus": skus}], "functionalities": fonc,
           "productBenefits": [{"productBenefitValue": "Confort"}] * rng.randint(0, 5),
           "guarantee": rng.choice(GARANTIES), "labTests": "Testé" if rng.random() < 0.6 else None,
           "sportDisciplines": [{"name": f"sport{i}"} for i in range(rng.randint(0, 6))],
           "reviews": {"count": rng.randint(0, 5000)} if rng.random() < 0.8 else None}
    for k in ["functionalities", "productBenefits", "guarantee", "labTests", "sportDisciplines", "reviews"]:
        if rng.random() < 0.1:
            raw.pop(k, None)  # 10 % de champs manquants
            if k == "functionalities":
                attendu.pop("type_guide", None), attendu.pop("pression", None), attendu.pop("refs", None)
    return raw, attendu


def tests_aleatoires(n=1000, seed=2026):
    rng = random.Random(seed)
    compte, stats = {}, {"T>=0.4": 0, "epuises": 0}
    for _ in range(n):
        raw, att = json_aleatoire(rng)
        try:
            F = adapter(raw, rng.choice([0, 0, 5]))
        except Exception as ex:  # noqa: BLE001
            compte[f"plantage {type(ex).__name__}"] = compte.get(f"plantage {type(ex).__name__}", 0) + 1
            continue
        stats["T>=0.4"] += axes(F)["T"] >= 0.4
        stats["epuises"] += n_achetables(F) == 0
        errs = invariants(F) + oracle(F)
        if att.get("type_guide") == "stature" and v(F, "type_guide") != "stature":
            errs.append("adaptateur:guide_stature_manque")
        if att.get("pression") and v(F, "pression") is None:
            errs.append("adaptateur:pression_manquee")
        if att.get("refs") and not v(F, "refs_citees"):
            errs.append("adaptateur:reference_manquee")
        for e in set(errs):
            compte[e] = compte.get(e, 0) + 1
    return compte, {k: round(x / n, 3) for k, x in stats.items()}


# ---------- Cas adverses sur les vrais JSON : résultat MÉTIER attendu ----------
def _velo():
    return json.load(open(SRC / "velo.json"))


def _modif_fonc(raw, avant, apres):
    for f in raw["functionalities"]:
        f["functionalityValue"] = f.get("functionalityValue", "").replace(avant, apres)
    return raw


def cas_adverses():
    err = []
    _, Fv = charger("velo.json")
    _, Fc = charger("chaussettes.json")

    def verifie(nom, cond):
        if not cond:
            err.append(nom)

    # achetabilité réelle (données fournies)
    tv, tc = transaction(Fv), transaction(Fc)
    verifie("vélo : XXL (availability vraie, ni magasin ni livraison) exclu", all(t != "XXL" for _, t in tv["options"]) and any(t == "XXL" for _, t in tv["exclues"]))
    verifie("vélo : 5 tailles achetables", len(tv["options"]) == 5)
    verifie("vélo : XS = magasin seulement", tv["livraison"][("8766974", "XS")] == "magasin seulement")
    verifie("vélo : M = 2 j, S = 11 j", tv["livraison"][("8766974", "M")] == "2 j" and tv["livraison"][("8766974", "S")] == "11 j")
    verifie("chaussettes : 8 SKU achetables sur 12", len(tc["options"]) == 8)
    verifie("chaussettes : modèle 962376 épuisé exclu", all(str(m) != "962376" for m, _ in tc["options"]))
    r = recommander_taille(195, v(Fv, "guide"), v(Fv, "variantes"))
    verifie("calculateur : XL recommandé, achetable, 2 j", r["taille"] == "XL" and r["achetable"] and r["livraison"] == 2)
    # tout épuisé
    raw = _velo()
    for m in raw["models"]:
        for s in m["skus"]:
            s["availability"] = False
    F = adapter(raw)
    tx = transaction(F)
    verifie("tout épuisé : aucune option, CTA indisponible", not tx["options"] and tx["cta"].startswith("Indisponible"))
    verifie("tout épuisé : la page se compose quand même", page(F)[:5] == OBLIGATOIRES)
    # vélo de route : pneus 28 mm, cadre qui accepte 50 mm -> PAS de « pneus larges »
    F = adapter(_modif_fonc(_velo(), "45x700", "28x700"))
    verifie("route 28 mm + passage 50 mm : pas de pneus larges", all(s["id"] != "pneus_larges" for s in v(F, "sensations")))
    verifie("vélo réel : pneus 45 mm détectés sur le pneu MONTÉ", any(s["id"] == "pneus_larges" and "45" in s["definition"] for s in v(Fv, "sensations")))
    # sensations : chaque citation « fabricant » existe mot pour mot dans la source
    src = json.dumps(_velo(), ensure_ascii=False) + json.dumps(json.load(open(SRC / "chaussettes.json")), ensure_ascii=False)
    verifie("sensations : citations présentes mot pour mot dans le JSON", all(s["citation"] in src for s in v(Fv, "sensations") + v(Fc, "sensations")))
    verifie("sensations : aucune promesse non étayée (pluie, vibrations)",
            not any(re.search(r"pluie|vibration", s["definition"] + s["citation"], re.I) for s in v(Fv, "sensations")))
    # formats de guide et de pression
    raw = _velo()
    raw = _modif_fonc(raw, "XS : 154 - 165 cm", "XS (154-165 cm)")
    verifie("guide « XS (154-165 cm) » : calculateur conservé", "CalculateurTailleCycliste" in page(adapter(raw)))
    verifie("pression « 2,5 - 3,5 bar »", parse_pression("Pression 2,5 - 3,5 bar") == (2.5, 3.5, "bar"))
    verifie("pression psi", parse_pression("Pression 36-50 psi") is not None)
    # classement des tailles : le texte libre ne fait plus basculer en « capacité »
    verifie("S/M/L + « bidon 1 L » -> taille_lettre", type_de_guide(["S", "M", "L"], "Bidon 1 L inclus") == "taille_lettre")
    verifie("39/42 + « 1 l d'eau » -> pointure_large", type_de_guide(["35/38", "39/42"], "1 l d'eau") == "pointure_large")
    verifie("2XL, XS/S -> taille_lettre", type_de_guide(["XS", "2XL"], "") == "taille_lettre" and type_de_guide(["XS/S", "M/L"], "") == "taille_lettre")
    verifie("15 L / 25 L -> capacite", type_de_guide(["15 L", "25 L"], "") == "capacite")
    verifie("53-56 cm -> mensuration", type_de_guide(["53-56 cm", "57-60 cm"], "") == "mensuration")
    # garanties
    for g, att in [("Garantie légale", None), ("", None), (None, None), ("2 ans – durée de vie testée", 2), ("Garantie à vie", 99),
                   ("1", 1), ("2 ans (durée de vie du cadre : à vie)", 2)]:
        verifie(f"garantie {g!r} -> {att}", parse_garantie(g) == att)
    # JSON dégradés : jamais de plantage, résultat cohérent
    for nom, mut in [("functionalities = None", lambda r: r.update(functionalities=None)),
                     ("prix en texte « 1149,99 »", lambda r: [s.update(price="1149,99") for m in r["models"] for s in m["skus"]]),
                     ("previousPrice < price ignoré", lambda r: [s.update(previousPrice=1.0) for m in r["models"] for s in m["skus"]]),
                     ("models absent", lambda r: r.pop("models")),
                     ("reviews = liste", lambda r: r.update(reviews=[])),
                     ("JSON vide", lambda r: r.clear())]:
        raw = _velo()
        mut(raw)
        try:
            F = adapter(raw)
            pg = page(F)
            if nom.startswith("functionalities"):
                verifie(nom + " : plus de Composants", "Composants" not in page(F, "expert"))
            if nom.startswith("prix"):
                verifie(nom + " : prix lu (prix de référence = previousPrice 1349,99)", abs((v(F, "prix_ref") or 0) - 1349.99) < 0.01)
            if nom.startswith("previousPrice"):
                verifie(nom, abs((v(F, "prix_ref") or 0) - 1149.99) < 0.01)
            if nom in ("models absent", "JSON vide"):
                verifie(nom + " : CTA indisponible", transaction(F)["cta"].startswith("Indisponible"))
            verifie(nom + " : obligatoires présents", pg[:5] == OBLIGATOIRES)
        except Exception as ex:  # noqa: BLE001
            err.append(f"{nom} : plantage {ex!r}")
    # références citées : 3, avec leur phrase source
    verifie("vélo : 3 références avec phrase", len(v(Fv, "refs_citees")) == 3 and all(len(p) > 20 for _, p in v(Fv, "refs_citees")))
    return err


def test_trace():
    """La trace doit refléter les faits réellement utilisés, et chaque bloc écarté doit dire POURQUOI."""
    err = []
    _, Fv = charger("velo.json")
    for n in NIVEAUX:
        _, pg, tr, _ = composer(Fv, n)
        for t in tr:
            for k, f in t["faits"].items():
                if f["chemin"] != Fv[k]["chemin"] or f["methode"] != Fv[k]["methode"] or f["valeur"] != _court(Fv[k]["valeur"]):
                    err.append(f"{t['bloc']}.{k}")
            if t["retenu"] != (t["bloc"] in pg):
                err.append(f"retenu≠page:{t['bloc']}")
    tr = {t["bloc"]: t for t in composer(Fv)[2]}
    attendu = {"AvisParThemes": "retenu", "TestsQualite": "hors budget", "CalculateurTailleCycliste": "retenu", "GuideTaille": "donnée absente", "ImpactCO2": "donnée absente", "AccessoiresCites": "retenu"}
    err += [f"raison {b}: {tr[b]['raison']}" for b, r in attendu.items() if not tr[b]["raison"].startswith(r)]
    return err


def test_promotion():
    raw, F = charger("velo.json")
    sans = copy.deepcopy(raw)
    for m in sans["models"]:
        for s in m["skus"]:
            s["price"] = s.pop("previousPrice", s["price"])
            s.pop("discountRate", None)
    F2 = adapter(sans, AVIS_DEMO["342976"])
    return all(page(F, n) == page(F2, n) for n in NIVEAUX)


def test_taille():
    _, F = charger("velo.json")
    g = v(F, "guide")
    cas = [(150, None), (154, "XS"), (164, "XS"), (165.5, "XS"), (166, "S"), (172.9, "S"), (173.4, "S"),
           (180, "M"), (187, "L"), (188.5, "L"), (199, "XL"), (200, "XL"), (201, None)]
    return [(h, a, recommander_taille(h, g)["taille"]) for h, a in cas if recommander_taille(h, g)["taille"] != a]


# ---------- Mutants : la suite doit voir une page fausse ----------
def _suite_detecte():
    """Exécute toute la suite (contrats, invariants, oracle, aléatoire réduit, adverses). Vrai si au moins un échec."""
    reels = [charger("chaussettes.json")[1], charger("velo.json")[1]]
    reels[0]["nom"]["valeur"], reels[1]["nom"]["valeur"] = "Chaussettes RS 100", "Vélo GRVL AF"
    for F in reels + CALIBRATION:
        if contrats(v(F, "nom"), {n: page(F, n) for n in NIVEAUX}) or invariants(F) or oracle(F):
            return True
    if tests_aleatoires(200, seed=11)[0]:
        return True
    return bool(cas_adverses() or test_trace())


def _mut_registre(nom, **chg):
    def f():
        b = next(b for b in REGISTRE if b["nom"] == nom)
        old = dict(b)
        b.update(chg)
        return lambda: b.update(old)
    return f


def _mut_composer(**forcer):
    def f():
        global composer
        orig = composer

        def mutant(F, niveau="neutre", mode="standard", P=PARAMS, mult=None):
            return orig(F, niveau, mode, dict(P, **forcer), mult)
        composer = mutant

        def annule():
            global composer
            composer = orig
        return annule
    return f


MUTANTS = {
    "M1 calculateur jamais affiché (importance 0)": _mut_registre("CalculateurTailleCycliste", importance=lambda F, A, e, P: 0.0),
    "M2 cycle de vie partout": _mut_registre("CycleDeVie", eligible=lambda F, A: True),
    "M3 tests qualité jamais éligibles": _mut_registre("TestsQualite", eligible=lambda F, A: False),
    "M4 seuil τ ignoré": _mut_composer(tau=0.0),
    "M5 une seule place de base": _mut_composer(n_base=1),
    "M6 Composants inversé": _mut_registre("Composants", importance=lambda F, A, e, P: (1 - A["T"]) * (1 - e) + 0.1),
    "M7 Sensations croît avec l'expertise": _mut_registre("SpecsEnSensations", importance=lambda F, A, e, P: A["T"] * e + 0.1 * len(v(F, "sensations"))),
    "M8 réglages jamais éligibles": _mut_registre("ReglagesUsage", eligible=lambda F, A: False),
}


def test_mutants():
    res = {}
    for nom, appliquer in MUTANTS.items():
        annule = appliquer()
        try:
            res[nom] = _suite_detecte()
        finally:
            annule()
    return res


# ---------- Sensibilité : continue (+-20 %) et discrète (grille), mode épuré inclus ----------
def sensibilite(produits, tirages=300, amp=0.2):
    rng = random.Random(7)
    modes = [("debutant", "standard"), ("neutre", "standard"), ("expert", "standard"), ("neutre", "epure")]
    change = change2 = total = 0
    continus = [k for k in PARAMS if k not in DISCRETS and k != "marge_marginal"]
    influence = {k: 0 for k in continus}
    for F in produits:
        ref = {m: set(page(F, *m)) for m in modes}
        for _ in range(tirages):
            P = dict(PARAMS, **{k: PARAMS[k] * (1 + rng.uniform(-amp, amp)) for k in continus})
            mult = {b["nom"]: 1 + rng.uniform(-amp, amp) for b in REGISTRE}
            for m in modes:
                pg = set(page(F, *m, P=P, mult=mult))
                change += pg != ref[m]
                change2 += len(pg ^ ref[m]) > 2
                total += 1
        for k in continus:
            for sgn in (1, -1):
                P = dict(PARAMS, **{k: PARAMS[k] * (1 + sgn * amp)})
                influence[k] += sum(set(page(F, *m, P=P)) != ref[m] for m in modes)
    grille = {}
    for nb in (4, 6):
        c = t = 0
        for F in produits:
            for m in modes:
                c += set(page(F, *m, P=dict(PARAMS, n_base=nb))) != set(page(F, *m))
                t += 1
        grille[nb] = round(c / t, 3)
    return (change / total, change2 / total), sorted(((k, c) for k, c in influence.items() if c), key=lambda x: -x[1]), grille


def test_determinisme(repetitions=20):
    """Configuration gelée : même JSON (listes et clés mélangées) -> même page, 100 % des fois."""
    rng = random.Random(1)
    err = []
    for nom in ("velo.json", "chaussettes.json"):
        raw = json.load(open(SRC / nom))
        ref = {m: page(adapter(raw), *m) for m in VUES_STAB}
        for _ in range(repetitions):
            r = copy.deepcopy(raw)
            for k in ("functionalities", "productBenefits", "sportDisciplines", "models"):
                if isinstance(r.get(k), list):
                    rng.shuffle(r[k])
            for m in r.get("models", []):
                rng.shuffle(m["skus"])
            r = dict(rng.sample(list(r.items()), len(r)))
            if any(page(adapter(r), *m) != ref[m] for m in VUES_STAB):
                err.append(nom)
                break
    return err


VUES_STAB = [("debutant", "standard"), ("neutre", "standard"), ("expert", "standard"), ("neutre", "epure")]
# Petites variations RÉALISTES des données, une à la fois, avec le fait qu'elles touchent.
PERTURBATIONS = {
    "prix -10 %": ("prix_ref", lambda x: x * 0.9 if x else x), "prix +10 %": ("prix_ref", lambda x: x * 1.1 if x else x),
    "avis +1": ("n_avis", lambda x: x + 1), "avis +20 %": ("n_avis", lambda x: int(x * 1.2)),
    "fonctionnalité +1": ("n_fonctionnalites", lambda x: x + 1), "spec +1": ("n_specs", lambda x: x + 1),
    "contexte +1": ("contextes", lambda x: list(x) + ["nouveau"]),
}
def _eligibles(F):
    A = axes(F)
    return {b["nom"] for b in REGISTRE if b["eligible"](F, A)}


def stabilite_donnees(produits):
    """Petites variations de données, une à la fois. Pour chaque type : (part des vues modifiées, part des vues modifiées
    par simple DÉRIVE DE CLASSEMENT). Une bascule est « de fond » seulement si une éligibilité change (la donnée ouvre ou
    ferme un bloc) ou si le nombre de places de niveau change (bascule signalée « de justesse ») ; sinon c'est une dérive
    de classement, comptée comme instabilité. Critère : dérive ≤ 10 % des vues pour chaque type de variation."""
    res = {}
    for nom, (k, f) in PERTURBATIONS.items():
        ch = derive = tot = 0
        for F in produits:
            G = copy.deepcopy(F)
            G[k]["valeur"] = f(G[k]["valeur"])
            fond = _eligibles(F) != _eligibles(G) or marges(F)["places"] != marges(G)["places"]
            for m in VUES_STAB:
                tot += 1
                if set(page(F, *m)) != set(page(G, *m)):
                    ch += 1
                    derive += not fond
        res[nom] = (round(ch / tot, 3), round(derive / tot, 3))
    return res


def marges(F, P=PARAMS):
    """Distance de T aux seuils de niveau : alimente « Pourquoi cette page ? » (« de justesse »)."""
    T = axes(F, P)["T"]
    d = min(abs(T - P["niveau_t1"]), abs(T - P["niveau_t2"]))
    return {"T": round(T, 3), "places": 0 if T < P["niveau_t1"] else (1 if T < P["niveau_t2"] else 2),
            "distance_seuil_niveau": round(d, 3), "niveau_de_justesse": d < P["marge_marginal"]}


def empreinte():
    """SHA-256 de TOUTES les surfaces de réglage : à commiter avant les produits en aveugle (CDC §5.8)."""
    surf = {"params": PARAMS, "terrains": TERRAINS, "glossaire": GLOSSAIRE, "unit": UNIT_NUM.pattern, "stature": GUIDE_STATURE.pattern,
            "sensations": [{k: r[k] for k in ("id", "declencheur", "exclure", "support", "definition")} for r in SENSATIONS],
            "registre": [(b["nom"], b["type"], b["groupe"], b["condition"]) for b in REGISTRE],
            "s_par_guide": S_PAR_GUIDE, "lisibilite": LISIBILITE, "niveaux": NIVEAUX}
    return hashlib.sha256(json.dumps(surf, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


if __name__ == "__main__":
    reels = [charger("chaussettes.json")[1], charger("velo.json")[1]]
    reels[0]["nom"]["valeur"], reels[1]["nom"]["valeur"] = "Chaussettes RS 100", "Vélo GRVL AF"
    produits = reels + CALIBRATION
    viol = []
    for F in produits:
        A = axes(F)
        pages = {n: page(F, n) for n in NIVEAUX}
        print(f"\n### {v(F, 'nom')}  (prix réf. {v(F, 'prix_ref')} €, thème {palier_theme(A['T'])})")
        print("  axes    ", {k: round(x, 2) for k, x in A.items()})
        for n in NIVEAUX:
            print(f"  {n:<9}", pages[n][len(OBLIGATOIRES):])
        print("  épuré    ", page(F, mode="epure")[len(OBLIGATOIRES):])
        viol += contrats(v(F, "nom"), pages)
        if invariants(F) or oracle(F):
            print("  ⚠", invariants(F) + oracle(F))
    _, Fv = charger("velo.json")
    _, Fc = charger("chaussettes.json")
    print("\nTransaction (vélo) :", transaction(Fv))
    print("Sensations (vélo) :")
    for s in v(Fv, "sensations"):
        print(f"   - {s['definition']}  | source « {s['citation'][:70]} » ({s['chemin']})")
    print("Sensations (chaussettes) :", [s["id"] for s in v(Fc, "sensations")])
    print("\nTrace (vélo, neutre, blocs de base) :")
    for t in composer(Fv)[2]:
        if t["bloc"] in BASE:
            print(f"   {t['bloc']:<26} score={t['score']}  {t['raison']}{'  [marginal]' if t['marginal'] else ''}")
    print("   exemple de faits :", composer(Fv)[2][3]["faits"])
    print("\n== Vérifications ==")
    print("Contrats :", viol or "tous respectés")
    print("Invariants + oracle (réels + calibration) :", sum(bool(invariants(F) or oracle(F)) for F in produits), "produit(s) en échec")
    alea, stats = tests_aleatoires()
    print("1 000 JSON aléatoires via l'adaptateur :", alea or "aucun échec", "| part T ≥ 0,4 :", stats["T>=0.4"], "| tout épuisé :", stats["epuises"])
    print("Cas adverses (vrais JSON modifiés) :", cas_adverses() or "OK")
    print("Trace :", test_trace() or "OK")
    print("Promotion via adaptateur :", "OK" if test_promotion() else "ÉCHEC")
    print("Calculateur de taille (13 cas) :", test_taille() or "OK")
    mut = test_mutants()
    print(f"Mutants détectés : {sum(mut.values())}/{len(mut)}")
    for k, d in mut.items():
        print(f"   {'✓' if d else '✗'} {k}")
    print("\n== Stabilité (CDC §5.8.7) ==")
    print("Déterminisme à empreinte gelée (JSON mélangés, 20 répétitions) :", test_determinisme() or "100 % identiques")
    rng = random.Random(5)
    alea_p = [adapter(json_aleatoire(rng)[0], rng.choice([0, 0, 5])) for _ in range(500)]
    for nom, P_ in (("8 produits", produits), ("500 JSON aléatoires", alea_p)):
        st = stabilite_donnees(P_)
        pire = max(x[1] for x in st.values())
        print(f"Stabilité aux données ({nom}) [vues modifiées, dont dérive de classement] :", st, "→", "OK (≤ 10 %)" if pire <= 0.10 else "ÉCHEC")
    print("Bascules de niveau « de justesse » :", [v(F, "nom") for F in produits if marges(F)["niveau_de_justesse"]])
    taux, infl, grille = sensibilite(produits)
    print(f"Diagnostic de réglage (pas un indicateur utilisateur) — paramètres continus ±20 % simultanés : {taux[0]:.1%} des vues changent, {taux[1]:.1%} de plus d'un échange")
    print("Paramètres continus les plus influents :", infl[:6])
    print("Budget discret n_base (part des pages modifiées) :", grille)
    print("Empreinte des réglages :", empreinte())

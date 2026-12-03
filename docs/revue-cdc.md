# Revue du cahier des charges (v1.0 → v2.0)

> Revue faite le 03/12/2026 par **deux juges indépendants** qui n'ont pas écrit le CDC :
> - **Codex** (CLI OpenAI, lecture seule) : **11/20** ;
> - **un agent Claude neutre**, lancé sans accès à la conversation, qui a simulé le moteur en Python : **12,5/20**.
>
> Chaque critique a été **vérifiée contre les JSON** avant d'être retenue ou rejetée. Les corrections ont ensuite été **prototypées et testées** ([../prototype/moteur_v2.py](../prototype/moteur_v2.py), résultats dans [../prototype/resultats_v2.txt](../prototype/resultats_v2.txt)).

## 1. Notes des juges sur la v1
| Critère | Codex | Agent neutre |
|---|---|---|
| Couverture du défi | 8 | 8 |
| **Justesse de l'algorithme** | **4** | **4,5** |
| Fidélité aux données | 5 | 7 |
| **Faisabilité en une nuit** | **3** | **4** |
| Accessibilité | 7 | 6 |
| Usage de l'IA | 5 | 6 |
| Testabilité | 6 | 6 |
| Clarté | 7 | 8 |

**Diagnostic commun** : bon cadrage et bonne ambition, mais le moteur était **« rigoureux en apparence »**. Les poids étaient arbitraires et certains signaux redondants. Plusieurs règles produisaient des pages fausses, et le périmètre était trop large pour une nuit.

## 2. Erreurs factuelles : vérifiées et corrigées
| # | Erreur dans la v1 | Signalée par | Vérification | Correction en v2 |
|---|---|---|---|---|
| 1 | E(chaussettes) = 0,18 et R = 0,93 | les deux | ✅ 0,18 n'est obtenu qu'avec le prix du lot **épuisé** à 3 € | Prix de référence défini (§5.2) ; tableau recalculé par le prototype |
| 2 | « `CORRUPTED` = épuisé » | les deux | ✅ le modèle blanc 8488911 est `CORRUPTED` **et** disponible | La disponibilité utilise `availability` + localisation (magasin ou livraison) |
| 3 | Vélo « livraison 0-48 h » | agent | ✅ 48 h pour M et XL, **11 jours** pour S et L, aucune livraison pour XS et XXL (`minimumDeliveryCosts`) | Délai **par taille** affiché |
| 4 | « 9 attributs non concerné » | agent | ✅ il y en a **7** | Corrigé |
| 5 | « XXL sans stock » | agent | ✅ `availability: true`, canal `CUBE_IN_STORE` uniquement | « Disponibilité non localisable » |
| 6 | Marque « Artengo » | les deux | ✅ `brandLabel` = DECATHLON ; Artengo n'apparaît que dans le texte | Provenance précisée |
| 7 | CO₂e « détaillé par étape » | agent | ✅ étapes = 0,494 ≠ total = 1,453 | Afficher le total uniquement avec réserve, ou masquer (règle de cohérence) |
| 8 | « Prix du modèle par défaut » | agent | ✅ l'URL racine pointe vers le modèle **épuisé** | Règle explicite (§5.2) |
| 9 | Trois poids vélo différents | agent | ✅ 10,5 / 10,50-10,98 / 11,3 kg | Hiérarchie des sources définie |
| 10 | « reach 70 mm / drop 130 mm » | agent | ✅ ce sont des cotes du **cintre**, pas du cadre | Piège documenté |
| 11 | Seulement 2 couleurs | Codex | ✅ 4 libellés (noir, blanc, blanc ultra, noir fumé) | Corrigé |
| ✗ | « Stocks par magasin introuvables » | Codex | ❌ **rejeté** : `skus[].availableInStores` existe (1 à 266 / 0 à 18) | Conservé, avec le chemin du champ |
| ✗ | « Pas de plage de pression dans le JSON » | Codex | ❌ **rejeté en partie** : elle est dans `functionalities` (« PNEUS HUTCHINSON… ») | Provenance = chemin du texte |

## 3. Critiques du moteur : décisions
| Critique | Codex | Agent | Décision v2 |
|---|---|---|---|
| La justesse n'est pas définie ; tests golden circulaires | ✅ | ✅ | **Protocole de justesse en 5 volets** : contrats « doit / ne doit pas » écrits avant, 2 produits **en aveugle** jamais calibrés, juges extérieurs, analyse de sensibilité, invariants (§5.8) |
| Le prix pilote la longueur de page (N = 3+7E) ; la promo change la page | ✅ | ✅ | **N dépend de la technicité, pas du prix**. Prix de référence = prix **avant** promo |
| Blocs d'achat optionnels ; le mode épuré empêche d'acheter | – | ✅ | **Blocs transactionnels obligatoires hors budget** (variante, dispo, CTA) |
| La modulation débutant / expert ne change aucun bloc | (✅) | ✅ (simulé) | Bloc pédagogique `SpecsEnSensations = T·(1−e)` ; modulation des blocs techniques ; invariant « au moins 3 blocs d'écart si T ≥ 0,7 » |
| Expertise initialisée depuis le produit | ✅ | ✅ | `e = 0,5` neutre au départ ; le niveau du produit est seulement **affiché** |
| Détection implicite fragile, page recomposée sans clic | ✅ | ✅ | `e_détecté` séparé de `e_appliqué` ; priorité abaissée à **C** |
| Produits d'axes qui écrasent les produits intermédiaires | – | ✅ | Formules à **planchers** quand la donnée existe (`max(plancher, …)`, `sqrt`) |
| Redondances (R ≈ f(E), MATERIEL compté 2 fois, pièces détachées toujours présentes) | ✅ | ✅ | **Axe R supprimé** (le lot devient une règle d'éligibilité). MATERIEL et `sparePartsUrl` retirés des formules |
| Saturation de T | ✅ | ✅ | Échelle **logarithmique**, valeurs **dédupliquées** |
| Éligibilité trop floue (regex) | ✅ | ✅ | **Deux couches** : règles d'éligibilité strictes fondées sur des données observables (proposition Codex), puis scores continus pour l'importance et l'ordre (proposition agent) |
| CalculateurTaille sur un casque (tour de tête) | – | ✅ | Calculateur réservé au guide « stature » ; bloc générique `GuideTaille` pour pointure et capacité |
| Sélecteur de contexte inatteignable pour les chaussettes (F2.2) | – | ✅ | `n_contextes` = disciplines ∪ lexique de terrains ; plancher de 0,5 si ≥ 3 contextes |
| Formule de pression non fondée | ✅ | ✅ | **Supprimée** : on affiche la plage fabricant + une zone qualitative selon le terrain, avec la mention « en chambre à air » |
| « Stable → taille au-dessus » non sourcé ; LeMond vs tige de selle faux | ✅ | ✅ | **Supprimés**. Intervalles semi-ouverts explicites |
| Accessoire trouvé par regex ≠ compatible | ✅ | – | Seules les références **citées par le fabricant dans la fiche**, avec leur phrase source. Libellé « recommandé dans la fiche », jamais « compatible » |
| Contrôle IA « nombres seulement » trop faible | ✅ | ✅ | **Fiche de faits identifiés** : chaque phrase générée cite ses faits `[f12]`, et chaque nombre doit appartenir à un fait cité, avec la même unité |
| Thème continu ; cobalt sur fond sombre = 1,87:1 | – | ✅ | **3 paliers discrets** vérifiés. Sur fond sombre : texte blanc 14,7:1, accents menthe 11,7:1, et pas de cobalt |
| Périmètre trop large | ✅ | ✅ | MoSCoW resserré. Produits ajoutés = **fixtures normalisées**, pas du JSON brut. LLM live en **S**. CI, perf et vidéo en **C**. Calibration avancée à **21 h** |

## 4. Points où les juges divergeaient : arbitrages
1. **Règles simples (Codex) ou scores continus corrigés (agent) ?** Les deux à la fois. L'éligibilité est **binaire et observable** : on ne montre jamais un bloc sans sa donnée. Les scores continus servent uniquement à **l'importance, l'ordre et le budget**. On garde ainsi les pages intermédiaires, qui font la force du concept, sans décisions arbitraires sur l'affichage.
2. **Supprimer la détection implicite (Codex) ou la sécuriser (agent) ?** Elle est sécurisée **et** déclassée en C. La bascule explicite est le chemin principal de la démo.
3. **LLM live** : Codex le place après le cœur, l'agent en C. On choisit **S**. Le brief dit « en temps réel », mais la recomposition déterministe au changement de niveau couvre déjà ce temps réel. La génération live est un plus, pas une dépendance.

## 5. Ce que le prototype a révélé en plus
Le prototype a trouvé un défaut **qu'aucun juge n'avait vu**. Dans une première version de la v2, les aides à la décision (calculateur de taille, pression, charge) étaient classées « techniques » : le **débutant perdait le calculateur de taille**, alors que c'est lui qui en a le plus besoin. Correction : un nouveau type de bloc, `decision`, insensible au niveau.

## 6. Limites assumées de la v2
- Les poids v2 ont été ajustés sur les 7 produits du prototype (2 réels + 5 hypothétiques). **Ce n'est donc pas encore une preuve de justesse.** La vraie preuve viendra des **2 produits en aveugle** (§5.8 du CDC), à écrire par l'équipe **avant** toute calibration.
- **Stabilité mesurée** (poids perturbés de ±20 %, 500 tirages par produit) : top-3 identique dans **67,5 %** des cas, au plus 1 bloc échangé dans **95,7 %** des cas. Les blocs proches en score permutent, mais la page ne change pas de nature.

---

# 2ᵉ tour de revue (v2.0 → v3.0)

> - **Codex** : nouvelle session sans mémoire du 1ᵉʳ tour, donc regard neuf : **11/20**.
> - **Agent Claude neutre** : il connaissait ses critiques du 1ᵉʳ tour et a vérifié leur résolution en exécutant le prototype : **14,5/20** (contre 12,5).
>
> Correctifs prototypés dans [../prototype/moteur_v3.py](../prototype/moteur_v3.py), résultats dans [../prototype/resultats_v3.txt](../prototype/resultats_v3.txt).

## 7. Notes du 2ᵉ tour
| Critère | Codex v1 → v2 | Agent v1 → v2 |
|---|---|---|
| Couverture | 8 → 8 | 8 → 8 |
| **Justesse de l'algorithme** | 4 → 4 | 4,5 → **6,5** |
| Fidélité aux données | 5 → 6 | 7 → **8,5** |
| Faisabilité | 3 → 3 | 4 → 6 |
| Accessibilité | 7 → 6 | 6 → 7,5 |
| IA | 5 → 5 | 6 → 6,5 |
| Testabilité | 6 → 5 | 6 → 6,5 |
| Clarté | 7 → 7 | 8 → 8 |

**Ce qui est reconnu comme résolu** : blocs d'achat obligatoires, niveau utilisateur séparé du produit, axe D assaini, planchers, erreurs factuelles E1 à E10.

## 8. Critiques du 2ᵉ tour : vérification et décisions
| Critique | Juge | Vérifiée ? | Décision v3 |
|---|---|---|---|
| **L'écart débutant / expert est un effet de calibration** : il casse sur un vélo à 5 ou 8 fonctionnalités, ou sur une montre GPS | agent | ✅ (simulation) | **Budget scindé** : 5 places de base + 0 à 2 places **réservées au niveau** (pédagogie pour le débutant, technique pour l'expert, une de chaque en neutre). Suppression de la garde ≥ 0,8. **Testé sur 1 000 produits aléatoires : 0 échec** |
| Page vélo par défaut (neutre) sans contenu technique | agent | ✅ | Le neutre reçoit Sensations + Composants (contrat « au moins un des deux ») |
| Test de promotion tautologique | les deux | ✅ (ligne 196 de la v2) | Vrai test : JSON sans `previousPrice` → adaptateur → page identique. **OK** |
| Invariants « déjà vérifiés » mais non testés (achat, bloc sans donnée, taille hors guide) | les deux | ✅ | Tous exécutés en v3 : trace (éligible / retenu), calculateur réel + 13 cas |
| `avis_texte = True` codé en dur | agent | ✅ | Éligibilité = ≥ 3 avis de démo **par produit** (`AVIS_DEMO`), sans plancher |
| Sensibilité qui ne perturbe que les multiplicateurs | les deux | ✅ (22 % de pages changées avec τ et la garde seuls) | Perturbation de **tous** les paramètres. Résultat **honnête** : 42 % de pages avec au moins un bloc marginal changé, 6,9 % avec plus d'un échange. Paramètres influents identifiés |
| Adaptateur fragile : plantage sur « Garantie légale », « durée de vie » lu comme 99 ans, pointures exactes et tailles lettres non détectées, regex `8\d{6}`, `reviews` absent | agent (+ Codex : psi, garantie mêlée) | ✅ (6 cas reproduits) | Adaptateur réécrit + `test_adaptateur` : **OK** |
| Pas de traçabilité dans le prototype | Codex | ✅ | Faits `{valeur, chemin, méthode}` + trace par bloc |
| Produits en aveugle écrits à la main : ils contournent l'adaptateur et sont écrits par le régleur ; n = 2 non significatif ; catégories déjà contaminées | agent (+ Codex) | ✅ | **≥ 3 vrais JSON**, choisis par un non-régleur, commités avant 21 h, hors catégories de calibration. Mesure = **taux de clauses de contrat** |
| Incohérence sur le nombre de fixtures (4 / 5 / 7) | Codex | ✅ | Clarifié : 5 fixtures **de calibration** + 2 produits réels. L'aveugle est à venir |
| Le budget N = round(2 + 3T) coupait « Tests qualité » des chaussettes | **prototype v3** | ✅ (contrat violé) | 3 règles de budget comparées. **N_base = 5 fixe** retenu : 0 violation de contrat, 0 échec d'invariant, le plus stable (40,7 % contre 50 à 55 %) |
| Specs en sensations non contrôlables (aucun chiffre) | agent | ✅ | **Table fermée** spec → sensation (`SENSATIONS`), avec conditions et sources. Le LLM reformule seulement |
| Couleur du focus non spécifiée ; rouge sur fond sombre 2,75:1 ; vert sur `#F5F4F5` 3,82:1 ; effet de bord des paliers à 0,7 | agent | ✅ (recalculés) | Focus menthe sur fond sombre et cobalt sur fond clair ; rouge interdit sur fond sombre ; vert réservé au grand texte ; paliers avec marge (0,3 / 0,75) |
| LLM live trop coûteux pour une nuit | les deux | – | F4.6 passe en **C** |
| `ImpactCO2` éligible pour aucun produit | agent | ✅ | Assumé et écrit dans le CDC (donnée incohérente = pas de bloc) |
| Taille de l'équipe = 1ᵉʳ risque | agent | – | Ajouté aux risques, à trancher avant 16 h |
| Signaux de détection implicite non définis | Codex | ✅ | Reste en C, non prioritaire |

## 9. Points non résolus (assumés)
- **Les poids restent réglés par l'équipe.** La v3 rend les *garanties structurelles* indépendantes du réglage (achat, niveaux, données). En revanche, le *dosage* des blocs marginaux reste un choix : 42 % des pages changent d'un bloc marginal si l'on perturbe tout de ±20 %. C'est pour cela que le **chiffre de justesse** viendra uniquement des produits en aveugle.
- **Avis du vélo** : `AvisParThemes` (0,76) sort du budget de base. À trancher **par contrat avant calibration**, et non en ajustant un poids pour obtenir le résultat voulu.
- Codex juge toujours le périmètre trop large (3/10 en faisabilité). Le MVP (les « M ») reste ambitieux ; la taille de l'équipe décidera.

---

# 3ᵉ tour de revue (v3.0 → v4.0)

Mêmes juges, mêmes consignes : Codex (CLI, lecture seule) et un agent Claude neutre qui a exécuté le prototype et injecté des erreurs dans une copie. Tous deux ont reproduit `resultats_v3.txt` à l'identique.

## 10. Notes du 3ᵉ tour

| Critère | Codex v3 | Claude v3 |
|---|---:|---:|
| Couverture du défi | 8 | 7,5 |
| Justesse de l'algorithme | 5 | 7,5 |
| Fidélité aux données | 6 | 8 |
| Faisabilité | 3 | 6,5 |
| Accessibilité | 7 | 8,5 |
| IA | 5 | 7 |
| Testabilité | 6 | 6,5 |
| Clarté | 7 | 8,5 |
| **Globale /20** | **11** | **15,5** |

**Verdict commun : le moteur peut être porté en TypeScript, sous conditions.** L'architecture ne bougera plus : faits tracés, éligibilité binaire, importance, deux budgets, blocs d'achat hors budget, niveau changé par un clic. En revanche, les tests ne prouvaient pas la justesse.

## 11. Critiques du 3ᵉ tour : vérification et décisions

Chaque critique a été **vérifiée sur les données ou par exécution** avant d'être retenue.

| # | Critique (juge) | Vérification | Décision v4 |
|---|---|---|---|
| 1 | `AccessoiresCites` (F2.5, **M**) absent du vélo aux 3 niveaux : 6ᵉ du budget de base (Claude) | ✅ Confirmé : score 0,80, hors budget. Aucun contrat ne le protégeait, car les contrats avaient été écrits d'après la sortie | Contrat `Vélo * doit AccessoiresCites` écrit **d'après l'exigence**. `PlagePression` et `CalculCharge` fusionnés en `ReglagesUsage` (même source, même intention). Les accessoires reviennent **sans toucher aux poids** |
| 2 | Invariant « débutant ≠ expert » affaibli : il ne joue que si un bloc de niveau est éligible (les deux) | ✅ Confirmé dans `invariants()`. Montre GPS (T = 0,84) : débutant sans pédagogie | Blocs de **repli** `BeneficesExpliques` (pédagogie) et `CaracteristiquesBrutes` (technique). Preuve au §5.5 : T ≥ 0,4 ⇒ un bloc technique est toujours éligible. Invariant **strict, sans condition**. Montre GPS ajoutée aux fixtures avec son contrat |
| 3 | Achetabilité non testée : `skus_dispo` jamais utilisé, un produit à 0 SKU passait (les deux) | ✅ Confirmé. Dans les données, le XXL du vélo a `availability = true` sans magasin ni livraison | `transaction()` : options = SKU achetables, délai par taille, CTA « Indisponible, m'alerter ». Tests sur le XXL exclu, XS en magasin seulement, M en 2 j et S en 11 j, chaussettes 8/12, tout épuisé. Le calculateur dit si la taille est achetable |
| 4 | Les 1 000 tests aléatoires ne détectent **aucun** des 8 mutants ; générateur trop facile (98 % T ≥ 0,4) qui contourne l'adaptateur (les deux) | ✅ Confirmé par les mutants | **Oracle de spécification** indépendant du registre, et **générateur de JSON** qui passe par l'adaptateur : 3 gabarits, 42 % T ≥ 0,4, 10 % de champs manquants, environ 12 % sans stock, attendus d'extraction connus. **Mutants : 8/8 détectés** (critère de recette ≥ 7/8) |
| 5 | Trace sans valeur ni méthode ; « hors budget ou sous le seuil » ambigu (Codex) | ✅ Confirmé | Trace = faits {valeur, chemin, méthode}, raison prise dans une liste fermée (8 cas), drapeau **marginal**. `test_trace` compare la trace à l'adaptateur et aux pages |
| 6 | Sensation **fausse** : « pneus larges » se déclenche sur « pneus jusqu'à 50 mm », qui est le passage de roue (Claude). Affirmations causales non étayées : « sous la pluie », « filtre les vibrations » (Codex) | ✅ Confirmé sur le JSON. Le pneu monté est « Hutchinson Touareg 45x700 ». La source dit « puissant et précis » et « rigidité et dynamisme » | SENSATIONS = **définition fermée + citation mot pour mot**. Une règle « fabricant » ne se déclenche pas sans phrase d'appui. Les lignes « jusqu'à / max / compatible » sont exclues. Tests : vélo de route en 28 mm (pas de pneus larges), citations présentes dans le JSON, aucun « pluie » ni « vibration » |
| 7 | Adaptateur : faux positifs « capacité » (S/M/L + « bidon 1 L »), formats `XS (154-165 cm)`, `2,5 - 3,5 bar`, `2XL`, `XS/S` non reconnus (Claude) | ✅ Les 6 cas sont reproduits | Tailles classées **par leurs valeurs** ; formats élargis ; un test par cas. Garantie : « Garantie à vie pour le cadre » → 99 ; « durée de vie … à vie » ne compte pas |
| 8 | SENSATIONS, GLOSSAIRE et TERRAINS non gelés ; la table était construite **après** le commit des produits en aveugle (Claude) | ✅ Confirmé dans le planning §11 | `empreinte()` = SHA-256 de toutes les surfaces de réglage, commitée avant les produits en aveugle. Table construite **avant 21 h**. Toute modification ultérieure est déclarée comme contamination |
| 9 | Sensibilité : `n_base` traité comme continu, mode épuré absent, taux présentés comme des preuves (Codex) | ✅ Confirmé | Continu ±20 % (4 vues, épuré inclus) : **41,6 % / 5,2 %**. Discret à part : n_base 4 → 34 %, n_base 6 → 16 %. Présenté comme **exploratoire** |
| 10 | Incohérences du CDC : N2 « 10 cas » contre 13, invariant décrit plus fort que le code (Claude) | ✅ | Texte réaligné sur `moteur_v4.py` |
| — | Faisabilité 3/10 : le périmètre M est trop vaste (Codex) | Opinion partagée en partie (Claude : 6,5) | Pas de nouveau bloc à coder : 2 replis simples et 1 fusion. La taille de l'équipe reste le 1ᵉʳ risque, à trancher à 16 h |

## 12. Ce qui reste non résolu (assumé)

- **La justesse n'est pas démontrée**, seulement rendue testable. Les deux juges le disent : poids, seuils et catégories restent des choix d'équipe. Seuls les produits en aveugle et les juges extérieurs pourront soutenir un chiffre.
- **L'oracle ré-encode le CDC.** Il détecte qu'un moteur s'écarte de sa spécification, pas qu'une spécification est mauvaise. Ce second rôle revient aux contrats et aux juges.
- **Avis du vélo** : 6ᵉ, hors budget. C'est à trancher par contrat avant 21 h.
- **Sensibilité de 41,6 %**, au-dessus de l'objectif de 30 %. Les blocs concernés sont marqués « marginaux » et expliqués dans « Pourquoi cette page ? ».
- **Tente** : sa capacité (2 places) n'est plus lue dans le texte libre. Une tente à taille unique a donc S = 0. C'est voulu (pas de faux positifs), mais sa capacité n'est pas mise en avant.

---

# Consultation de Codex sur la stabilité (v4.0 → v4.1)

## 13. Jugement de l'analyse de Codex, puis adaptation

Question posée : « le moteur est-il stable ? La mesure de 41,6 % est-elle la bonne ? ». Le rapport complet est dans [recherche/stabilite-codex.md](recherche/stabilite-codex.md). Chaque point a été vérifié par exécution (scripts d'essai hors du dépôt).

| Point de Codex | Notre vérification | Jugement | Adaptation |
|---|---|---|---|
| Les 41,6 % mesurent la robustesse des **réglages**, pas la stabilité vue par l'utilisateur, puisque les réglages sont gelés | Accord. Nos propres mesures sur les **données** donnent 3,6 % (8 produits) et 3,8 % (500 JSON) de vues modifiées | ✅ **Juste**. C'est l'apport principal | Les 41,6 % sont rétrogradés en « diagnostic de réglage ». Deux vraies mesures sont ajoutées : déterminisme et stabilité aux données |
| Mesurer le déterminisme à empreinte gelée (100 %) | Il n'était pas testé : `adapter` aurait pu dépendre de l'ordre des listes | ✅ Juste | `test_determinisme` : JSON mélangés, **100 % identiques** |
| Stabilité aux données ≤ 10 %. Prix ±10 % et avis +1 : 0/32 ; fonctionnalité +1 : 5/32 | **Chiffres reproduits à l'identique** sur les 8 produits | ✅ Juste, mais **limité à 8 produits** | Mesure étendue à 500 JSON aléatoires |
| Distinguer les bascules « justifiées » par la donnée | Codex ne l'a pas chiffré. **Ma 1ʳᵉ implémentation était tautologique** : toute bascule paraissait justifiée, car tout score dépend d'un fait. Elle a été rejetée | ⚠️ Bonne idée, laissée floue | Définition dure : « de fond » = une éligibilité change ou le nombre de places de niveau change ; sinon **dérive de classement**, comptée comme instabilité |
| Causes : budget saturé, τ, seuils de niveau (chambre à air T = 0,402, tente 0,732, gourde 0,364), égalités à 1 | Confirmé. **Codex n'a pas vu le pire cas** : contexte +1 donne **10,7 % de dérive** sur 500 JSON, au-dessus de son propre seuil | ⚠️ Diagnostic juste, mais incomplet | Cause trouvée : une **marche cachée** (plancher de 0,5 activé à 3 contextes). Un lissage en rampe a été essayé : **aucun effet mesuré**, abandonné. La règle devient une **éligibilité explicite** : ≥ 3 contextes, ou 2 si la pression en dépend. Dérive : 10,7 % → **0,1 %** |
| Départage explicite des égalités | Codex admet n'avoir mesuré aucun gain | ➖ Documentation seulement | L'ordre du registre est assumé comme **priorité éditoriale**, déjà testé par l'oracle. Pas de changement de code |
| Pas d'hystérésis (moteur sans état) | Accord | ✅ Juste | Non adopté. À la place, `marges()` signale les bascules de niveau « de justesse » (gourde, tente, chambre à air), affichées dans « Pourquoi cette page ? » |
| Ne pas stabiliser au prix de la diversité | Diversité débutant ↔ expert de 2,38 blocs, et de 5,04 entre produits, **inchangée** après adaptation | ✅ Juste | Diversité suivie comme garde-fou |
| Aucune proposition avec un « après » mesuré | Codex était en lecture seule et n'a rien instrumenté | ❌ Limite du rapport | Toutes les mesures avant/après ont été faites par nous |

**Honnêteté sur l'adaptation du sélecteur.** Elle ne réduit **pas** le nombre de pages qui changent quand un contexte s'ajoute : ce taux reste à 12,9 %. Elle rend **explicite** une règle qui était cachée dans un plancher. La trace dit désormais « donnée absente : ≥ 3 contextes » au lieu de « sous le seuil τ ». Les pages des 8 produits sont identiques, les contrats sont respectés, les mutants restent à 8/8 et la diversité est inchangée. Nouvelle empreinte : `fc456e970cee9f89`.

**Résultat v4.1** :
- déterminisme : 100 % ;
- dérive de classement : **≤ 1,8 %** pour chaque type de variation, sur 8 produits et 500 JSON (critère ≤ 10 %) ;
- diagnostic de réglage inchangé (41,6 %), présenté comme tel.

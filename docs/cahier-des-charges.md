# Cahier des charges : « Fiche Produit Caméléon »

> Nuit de l'Info 2026, défi Decathlon « La Description Produit Caméléon (Smart description) »
> **Version 4.1 (03/12/2026)**, après 3 tours de revue par deux juges indépendants :
> - v1 : Codex 11/20 · agent Claude neutre 12,5/20 ;
> - v2 : Codex 11/20 · agent Claude neutre 14,5/20 ;
> - v3 : Codex 11/20 · agent Claude neutre 15,5/20 (tous deux : « portable en TypeScript, sous conditions »).
>
> Toutes les corrections sont tracées dans [revue-cdc.md](revue-cdc.md).
> **Spécification exécutable du moteur** : [../prototype/moteur_v4.py](../prototype/moteur_v4.py) → [résultats](../prototype/resultats_v4.txt). En cas d'écart, **le prototype fait foi** et le CDC doit être corrigé.
> Documents liés : [analyse-defi.md](analyse-defi.md) · données : [../data/source/](../data/source/)

---

## 0. En une phrase
Une **seule** page produit, composée par un **moteur de décision explicable** (le « Moteur Caméléon »). Le moteur **n'affiche un bloc que si la donnée qui le justifie existe**, puis **dose et ordonne** les blocs selon le profil du produit et le niveau de l'utilisateur, dans la charte Decathlon.

**Priorité absolue : la justesse du moteur**, définie et **mesurée** par le protocole du §5.8.

---

## 1. Objectifs
| # | Objectif | Indicateur |
|---|---|---|
| O1 | Page **générée**, pas codée par produit | 0 condition sur un identifiant de produit. Un produit ajouté s'affiche sans modifier le code |
| O2 | Moteur **juste** | Protocole §5.8 : contrats respectés à 100 %, **produits en aveugle** jugés pertinents par des personnes extérieures au réglage |
| O3 | Moteur **explicable** | Chaque bloc affiché ou écarté a sa raison, avec le chemin JSON de la donnée, dans « Pourquoi cette page ? » |
| O4 | Métamorphose **évidente** | En < 10 s, un juré voit varier mise en page, discours **et** fonctionnalités |
| O5 | Toujours **achetable** | Dans tous les modes, variante + disponibilité + bouton d'achat restent présents |
| O6 | Accessibilité | Contraste AA, parcours 100 % clavier, sémantique correcte |
| O7 | Démo robuste | Fonctionne **sans IA en direct**, sans erreur console |

**Hors périmètre** : commande, paiement, compte, back-office, vraie réservation atelier. Ces éléments sont simulés et **étiquetés**.

---

## 2. Les données fournies
Deux exports bruts du catalogue Decathlon. Structure : *supermodel → models (coloris) → skus (tailles)*.

### 2.1 Contenu (chemins JSON vérifiés)
| | **Chaussettes RS 100** | **Vélo GRVL AF SRAM Apex** |
|---|---|---|
| Marque | `brandLabel` = DECATHLON (« Artengo » cité dans `catchline` / `labTests`) | `brandLabel` = VAN RYSEL |
| Prix | `price` 3,00 / 3,79 / 3,99 € le lot de 3 (`itemQuantity` 3) · `informativePrices` INITIAL 4-5 € (sens incertain) | `price` 1 149,99 € · `previousPrice` 1 349,99 € (-14 %, fin le 05/12/2026) · INITIAL 1 500 € |
| Variantes | 4 coloris (noir, blanc, blanc ultra, noir fumé) × 3 pointures larges (35/38, 39/42, 43/46) | 1 coloris × 6 tailles XS → XXL |
| Disponibilité | Modèle noir 962376 : `availability: false`, `outOfStock: true` (épuisé). Les 3 autres sont disponibles (`availableInStores` : 1 à 266 magasins) | `availableInStores` : XS 2 · S 1 · M 6 · L 18 · XL 6 · XXL **champ absent** (`availability: true`, canal `CUBE_IN_STORE` seul) |
| Livraison | – | `minimumDeliveryCosts` : 19,99 € ; **48 h** pour M et XL, **11 jours** pour S et L, **aucune** pour XS et XXL |
| Niveau | `structurationValues` : débutant + tous niveaux, intensité faible | confirmé |
| Contextes | `sportDisciplines` : 9 disciplines de raquette | gravel, cyclotourisme + terrains cités (`labTests`, `functionalities`) |
| Technique | 1 fonctionnalité, 3 bénéfices | 14 fonctionnalités, 5 bénéfices, 19 attributs (dont **7** « non concerné ») |
| Taille | Grille de pointures larges, pas de guide | Guide **dans le texte** (`functionalities` « CHOISIR LA TAILLE… ») : XS 154-165 · S 165-173 · M 173-180 · L 180-188 · XL 188-200 cm, avec la règle fabricant « entre 2 tailles, la plus petite » |
| Spécs par taille | – | Cintre, potence, manivelles, tige de selle, poids (`functionalities`) |
| Usage | – | Pression **2,5-3,5 bar en chambre à air** (`functionalities` « PNEUS HUTCHINSON… ») · pneus 35-50 mm · charge max 110 kg (`usageRestriction`) |
| Références citées | – | `8551979` valves tubeless, `8363393` liquide préventif, `8486947` stickers de protection |
| Durabilité | `guarantee` « 1 » · tests labo (abrasion, lavages) | Cadre à vie, fourche 5 ans, composants 2 ans · `notice` PDF · ISO 4210 · `storageAdv` |
| Avis | 4,76 / 5 · 6 927 (pas de texte) | 4,46 / 5 · 137 (pas de texte) |
| CO₂e | `total` 1,45 kg, mais **étapes incohérentes** (somme 0,49) | Non fourni |

### 2.2 Pièges à gérer dans l'adaptateur
- **Disponibilité** = `availability` vrai **ET** localisable (`availableInStores` non vide OU `minimumDeliveryCosts` présent). `state: CORRUPTED` n'est **pas** un indicateur fiable.
- **Prix de référence** = `previousPrice` s'il existe, sinon le **plus bas prix disponible**. Chaussettes : 3,79 € ; vélo : 1 349,99 €. Ainsi, **une promotion ne change pas la page** ; elle n'est affichée que dans le bloc prix.
- L'URL racine du JSON chaussettes pointe vers le **modèle épuisé** : le coloris par défaut = le premier modèle disponible.
- **Poids du vélo** : on prend en priorité le poids par taille (`functionalities`), sinon `communicationWeight`. On ne cite jamais les trois valeurs ensemble.
- « Reach 70 mm / drop 130 mm » concerne le **cintre**, pas la géométrie du cadre.
- **CO₂e** : on n'affiche le détail que si la somme des étapes égale le total (± 5 %). Sinon, total seul avec la mention « détail non disponible », ou bloc masqué.
- On filtre les 7 attributs « non concerné ». `sparePartsUrl` existe aussi pour les chaussettes, donc il n'est **pas** une preuve de réparabilité.

### 2.3 Données à enrichir (toutes **étiquetées « démo »**)
| Manque | Décision |
|---|---|
| Texte des avis | Jeu d'avis **fictifs étiquetés** (≥ 3 par produit, dans `data/enriched/`), cohérents avec la note réelle, chacun rattaché à ses thèmes. Le tri des avis est présenté comme une **démonstration du mécanisme**. C'est **la seule exception** au principe « pas de bloc sans donnée », et elle est assumée et étiquetée. Note et volume restent les vrais chiffres du JSON |
| Géométrie du cadre (stack, reach) | Non affichée, sauf source officielle citée. On montre les spécs par taille du JSON |
| Seconde vie, atelier, reprise | Données de démo étiquetées + liens vers les vraies pages Decathlon |
| Photos en situation | Visuels libres de droits, avec crédits |
| Produits intermédiaires | **5 fixtures de calibration** (gourde, casque, tente, chaussures de running, chambre à air), déjà dans le prototype. Elles ont servi au réglage. **Produits en aveugle = au moins 3 vrais JSON Decathlon** passés par l'adaptateur (§5.8) |

---

## 3. Personas
| Persona | Besoin | Réponse attendue du moteur |
|---|---|---|
| **Léa**, débute le padel | Acheter vite | Page courte : bénéfices, avis, résistance, choix lot / pointure |
| **Karim**, passe de la route au gravel | Taille sûre, comprendre | Calculateur de taille, terrain, **specs traduites en sensations** |
| **Marc**, bikepacker expert | Données précises | Composants, specs par taille, charge, références citées |
| **Sophie**, dyslexique | Pas de surcharge | Mode épuré : achat + 3 blocs lisibles, typographie adaptée, audio |
| **Paul**, malvoyant | Clavier / lecteur d'écran | Sémantique, focus visible, contrastes, textes alternatifs |

---

## 4. Exigences fonctionnelles (MoSCoW)

### 4.1 Niveau 1 : géométrie variable
| ID | Exigence | Prio |
|---|---|---|
| F1.1 | Une route `/produit/:id`. La page est **entièrement composée par le moteur** | M |
| F1.2 | Sélecteur de produit pour la démo, avec **transition animée** entre métamorphoses | M |
| F1.3 | **Bloc transactionnel obligatoire** `ChoixVariante` : coloris (dispo réelle), taille ou pointure, quantité ou **nombre de lots + coût par paire** | M |
| F1.4 | **Bloc obligatoire** `DisponibiliteLivraison` : magasins et délai **par taille** | M |
| F1.5 | Mise en page, ordre et nombre de blocs décidés par le moteur (§5) | M |
| F1.6 | 3 paliers de thème dans la charte (§7) | S |

### 4.2 Niveau 2 : créativité UX et écosystème
| ID | Exigence | Prio |
|---|---|---|
| F2.1 | **Calculateur de taille cycliste** (§5.6), uniquement si le guide est de type « stature » | M |
| F2.2 | **Sélecteur de contexte** : terrains (vélo) ou sport de raquette (chaussettes). Il change discours, conseils et accessoires | M |
| F2.3 | **Plage de pression** fabricant (2,5-3,5 bar, « en chambre à air ») + conseil général étiqueté comme tel. Aucune valeur personnalisée | S |
| F2.4 | **Calcul de charge** : 110 kg − poids du cycliste = bagages possibles | S |
| F2.5 | **Accessoires recommandés dans la fiche** : références citées par le fabricant, avec la phrase source. Jamais présentés comme « compatibles » sans relation explicite | M |
| F2.6 | **Cycle de vie** (vélo) : garantie structurée, entretien, notice, atelier, seconde vie, reprise (démo étiquetée) | M |
| F2.7 | **Tests qualité / résistance** (chaussettes) : tests labo, lavage | M |
| F2.8 | Impact CO₂e selon la règle de cohérence (§2.2) | C |

### 4.3 Niveau 3 : accessibilité (bonus)
| ID | Exigence | Prio |
|---|---|---|
| F3.1 | HTML sémantique, `lang="fr"`, titres hiérarchisés, tableaux avec en-têtes | M |
| F3.2 | 100 % clavier, focus visible, lien d'évitement | M |
| F3.3 | Contraste AA sur **chaque combinaison** de couleurs des 3 paliers (§7) | M |
| F3.4 | **Mode épuré** = blocs obligatoires + **3 blocs** classés par `score × lisibilité` (technique = 0) | M |
| F3.5 | **Lecture audio** d'un résumé adapté (Web Speech API), avec lecture, pause et arrêt | S |
| F3.6 | Réglages typographiques (taille, interlignage, police lisible), stockés localement | S |
| F3.7 | `prefers-reduced-motion`, `prefers-contrast` | S |

### 4.4 Niveau 4 : personnalisation et IA (bonus)
| ID | Exigence | Prio |
|---|---|---|
| F4.1 | **Bascule explicite débutant / expert** qui change **les blocs et les textes**. Garanti **par construction** : places réservées au niveau (§5.5) | M |
| F4.2 | Niveau de départ **neutre** (e = 0,5). Le niveau visé par le produit est **affiché**, mais n'initialise pas l'utilisateur | M |
| F4.3 | **Textes par niveau** pré-générés à partir d'une fiche de faits identifiés (§6) | M |
| F4.4 | **Bloc « specs en sensations »** pour les débutants, alimenté par une **table fermée spec → sensation** rédigée et sourcée par l'équipe (§6) | M |
| F4.5 | Avis par thèmes, triés selon le niveau, chaque thème relié à ses avis (démo étiquetée) | S |
| F4.6 | Régénération **en direct** par LLM via proxy, avec validation (§6) | C |
| F4.7 | Détection implicite du niveau (suggestion seulement, §5.4) | C |
| F4.8 | Mentions « Reformulé par IA » et « voir les données sources » | M |

### 4.5 Transverse
| ID | Exigence | Prio |
|---|---|---|
| F5.1 | **« Pourquoi cette page ? »** : axes, blocs retenus ou écartés, raison, chemin JSON | M |
| F5.2 | Provenance de chaque donnée affichée : JSON (chemin) / calculé / démo / IA | M |
| F5.3 | Pied de page : « Prototype Nuit de l'Info 2026, non officiel » | M |

---

## 5. ⭐ Le Moteur Caméléon

### 5.1 Principes
1. **Pas de bloc sans donnée** : l'éligibilité est **binaire** et repose sur des **faits tracés** (valeur + chemin JSON + méthode d'extraction). Seule exception : les avis de démo étiquetés (§2.3).
2. **Doser avec des scores continus** : l'importance et l'ordre sont continus, d'où des pages intermédiaires que personne n'a écrites à la main.
3. **Écart débutant / expert garanti par construction** : places réservées au niveau, **avec des blocs de repli**. Pour tout produit avec T ≥ 0,4, les pages débutant et expert sont **toujours** différentes (§5.5).
4. **Le prix ne décide ni de la longueur ni du contenu.** Il pondère seulement la réassurance (avis, cycle de vie).
5. **Déterministe, explicable, paramétré** : `engine.config.json`, trace complète, **empreinte de toutes les surfaces de réglage** (§5.8).
6. **Absent ≠ faux** : une donnée non extraite rend le bloc inéligible. Elle ne fait jamais planter le moteur.
7. **Toujours achetable si le stock le permet** : le sélecteur ne propose que des SKU **réellement achetables**. Sans aucun SKU achetable, le CTA devient « Indisponible, m'alerter ».

### 5.2 Pipeline
```
JSON Decathlon ──(1) Adaptateur──► Faits tracés {valeur, chemin, méthode}
                                        │
                              (2) Axes T, E, S, D, C ∈ [0,1]
                                        │        Niveau (débutant | neutre | expert), mode
                              (3) Éligibilité ──► (4) Importance ──► (5) Places de niveau puis budget de base
                                        │
                              PagePlan + Transaction + Trace ──► React
```

### 5.3 Adaptateur et axes
**Adaptateur** (cas adverses testés, voir `cas_adverses`) :
- **Achetabilité d'un SKU** : `availability` **et** (`availableInStores` **ou** `minimumDeliveryCosts`).
  - Sur le vélo, le XXL a `availability = true`, mais ni magasin ni livraison : il est **exclu**.
  - XS : magasin seulement. M et XL : 2 j. S et L : 11 j.
  - Chaussettes : 8 SKU achetables sur 12.
- **Prix de référence** : prix du SKU achetable le moins cher. On prend `previousPrice` s'il est **supérieur** au prix (sinon il est ignoré). Les prix en texte (« 1149,99 ») sont acceptés.
- **Garantie** : « Garantie à vie (pour …) » → 99 ; « N an(s) » → N ; sinon `None`. « Durée de vie … à vie » n'est **pas** une garantie à vie.
- **Type de guide de taille**, classé **d'abord par les valeurs de taille**. Le texte libre ne sert que pour la stature et les mensurations, donc « bidon 1 L » ne fait plus d'un maillot un produit à capacité.
  - `unique` ;
  - `stature` : ≥ 2 plages en cm par lettre. Formats acceptés : `XS : 154 - 165 cm`, `XS (154-165 cm)`, `XS : 154 à 165 cm` ;
  - `capacite` : les tailles elles-mêmes sont `15 L` ou `2 places` ;
  - `mensuration` : `53-56 cm`, ou tour de tête / taille dans le texte ;
  - `pointure_exacte` : `42`, `42,5`, `40 2/3` ;
  - `pointure_large` : `35/38` ;
  - `taille_lettre` : `XS…XXL`, `2XL`, `XS/S` ;
  - `autre`.
- **Pression** : formats « mini : X bar … maxi : Y bar », « X - Y bar » et « X-Y psi » (converti).
- **Références citées** : 7 chiffres dans `functionalities`, **avec leur phrase source**.
- **Contextes** : `sportDisciplines` ∪ terrains d'un **lexique fermé**, cherchés en mots entiers.
- **Champs absents, `null` ou d'un type inattendu** : aucun plantage. Testé sur 6 JSON dégradés, JSON vide compris.

**Axes** (`sat(x) = min(1, max(0, x))`) :
| Axe | Formule |
|---|---|
| **T** Technicité | `0,5·sat(ln(1+n_fonc)/ln 21) + 0,5·sat(ln(1+n_specs)/ln 81)` ; `n_specs` = couples (nombre, unité) dédupliqués, hors « non concerné » |
| **E** Engagement | `sat(log10(1+prix_ref)/log10 2001)` |
| **S** Criticité de taille | stature 1 · pointure exacte / mensuration 0,7 · capacité 0,6 · taille lettre 0,5 · pointure large / autre 0,3 · unique 0 |
| **D** Cycle de vie | `0,6·sat(ln(g+1)/ln 100) + 0,2·[notice] + 0,2·[entretien technique]` |
| **C** Contexte | `0,6·[pression trouvée] + 0,4·sat(n_contextes/4)` |

| | T | E | S | D | C |
|---|---|---|---|---|---|
| Chaussettes | 0,11 | 0,21 | 0,30 | 0,09 | 0,40 |
| Vélo | 0,89 | 0,95 | 1,00 | 1,00 | 1,00 |

### 5.4 Niveau de l'utilisateur
- `e ∈ {débutant 0,2 ; neutre 0,5 ; expert 0,85}`. On démarre en **neutre**. Le niveau change **uniquement par un clic**.
- *(C)* Détection implicite : `e_détecté` est séparé, chaque signal compte une fois par session, et elle ne fait que **proposer** de changer de niveau. Elle ne recompose jamais la page sans clic.

### 5.5 Registre et sélection
**Obligatoires, hors budget :**
- `Galerie` et `TitrePrixNote` ;
- `ChoixVariante` : uniquement les SKU achetables ; les autres sont listés comme « indisponibles » ;
- `DisponibiliteLivraison` : délai **par taille** ;
- `CTA` : « Ajouter au panier », ou « Indisponible, m'alerter » si aucun SKU n'est achetable.

**Groupe** = un seul bloc par groupe sur une page (pas de doublon « bénéfices simples » + « bénéfices expliqués »).

| Bloc | Type | Groupe | Éligible si… | Importance |
|---|---|---|---|---|
| `CalculateurTailleCycliste` | decision | taille | guide stature (≥ 2 tailles) | `max(0,6 ; S)` |
| `GuideTaille` | decision | taille | pointure exacte, mensuration, capacité, taille lettre | `max(0,5 ; S)` |
| `SelecteurContexte` | neutre | | ≥ 3 contextes, ou 2 si un réglage (pression) en dépend | `max(C ; 0,5)` |
| `ReglagesUsage` | decision | | pression **ou** charge max extraite | max de `0,5 + 0,5·√(C·T)` (pression) et `0,45 + 0,4·C` (charge) |
| `AccessoiresCites` | neutre | | ≥ 1 référence citée | `0,4 + 0,4·C` |
| `CycleDeVie` | neutre | | D ≥ 0,3 | `D·(0,4 + 0,6·E)` |
| `TestsQualite` | neutre | | `labTests` | `0,4 + 0,4·(1−T)` |
| `BeneficesSimples` | neutre | benefices | ≥ 1 bénéfice | `max(1−T ; 0,8·(1−e))` |
| `AvisParThemes` | neutre | | ≥ 3 avis texte (démo) | `0,3 + 0,5·sat(log10(1+n_avis)/4) + 0,2·E` |
| `ImpactCO2` | neutre | | CO₂e cohérent | `0,4` (*inéligible aujourd'hui*) |
| `SpecsEnSensations` | **pedagogie** | | ≥ 2 règles SENSATIONS **étayées** | `T·(1−e) + 0,1·n_règles` |
| `Glossaire` | **pedagogie** | | ≥ 3 termes du glossaire | `T·(1−e)` |
| `BeneficesExpliques` | **pedagogie** (repli) | benefices | ≥ 1 bénéfice | `T·(1−e) − 0,05` |
| `Composants` | **technique** | fiche | ≥ 3 fonctionnalités | `T·e + 0,1` |
| `SpecsParTaille` | **technique** | | ≥ 2 valeurs pour ≥ 3 tailles | `√(T·S)·e` |
| `CaracteristiquesBrutes` | **technique** (repli) | fiche | ≥ 6 couples nombre+unité | `T·e` |

`PlagePression` et `CalculCharge` (v3) sont **fusionnés** en `ReglagesUsage` : même source, même intention (« comment l'utiliser »). Le fusionner libère une place, et **les accessoires du vélo (F2.5, M) réapparaissent par une règle, sans toucher aux poids**.

**Pourquoi les replis garantissent l'écart.** Si T ≥ 0,4, alors soit n_fonc ≥ 3 (`Composants` éligible), soit n_specs ≥ 6 (`CaracteristiquesBrutes` éligible). Il y a donc toujours un bloc technique pour l'expert, et jamais pour le débutant. Débutant ≠ expert est donc **toujours vrai**. Côté débutant, `BeneficesExpliques` assure la pédagogie dès qu'il existe un bénéfice. C'est le cas d'une montre GPS ou d'un kayak, que la table SENSATIONS ne connaît pas.

**Sélection (mode standard) :**
1. **Places réservées au niveau**, en premier : `N_niveau = 0` si T < 0,4, `1` si T < 0,7, `2` sinon. Les places vont aux meilleurs blocs `pedagogie` pour le débutant, aux meilleurs `technique` pour l'expert, et au meilleur de chaque (ou au meilleur des deux s'il n'y a qu'une place) pour le neutre. Ces blocs réservent leur groupe.
2. **Budget de base** : les **5** meilleurs blocs `decision` / `neutre` au-dessus de **τ = 0,4**, à raison d'un bloc par groupe.
3. Ordre final par importance. En cas d'égalité, ordre du registre.
4. **Mode épuré** : les 3 meilleurs selon `importance × lisibilité` (technique exclu ; decision et neutre 1 ; pedagogie 1,2).

**Règle de présentation (après le moteur, sans effet sur la sélection).** La page affiche les blocs de référence technique (`Composants`, `SpecsParTaille`, `CaracteristiquesBrutes`) après les autres, donc après les avis. L'ordre du moteur est conservé à l'intérieur de chaque groupe. Le bloc `Composants` regroupe les fonctionnalités en familles d'après leur titre : cadre, fourche et poste de pilotage ; transmission ; freinage ; roues et pneus ; autres. Le texte n'est pas réécrit. Les tests golden portent sur la sélection, qui ne change pas.

**Pages produites** (sortie réelle de `moteur_v4.py`) :
| Produit | Débutant | Neutre (page d'arrivée) | Expert | Épuré |
|---|---|---|---|---|
| Chaussettes | Bénéfices, Avis, Tests qualité, Sélecteur sport | *identique* | *identique* | Bénéfices, Avis, Tests |
| Vélo | Taille, Terrain, **Sensations**, Réglages, Cycle de vie, **Accessoires**, **Glossaire** | Taille, Terrain, Réglages, Cycle de vie, **Sensations**, **Accessoires**, **Composants** | Taille, Terrain, Réglages, Cycle de vie, **Composants**, **Accessoires**, **Specs par taille** | Sensations, Taille, Terrain |
| Montre GPS (calibration) | Avis, **Bénéfices expliqués**, Contexte, Tests | Avis, Composants, Contexte, Tests, Bénéfices expliqués | Avis, **Composants**, Contexte, Tests | Avis, Contexte, Tests |

**Avis du vélo (tranché en v4.2)** : en v4.1, `AvisParThemes` (0,757) était **6ᵉ** des blocs de base, donc hors budget. Les deux juges de la revue de l'interface (consommateur et Decathlon) l'ont relevé comme le premier manque de confiance à 1 150 €. La règle retenue n'est **pas** un réglage de poids : la **décision de taille** (`CalculateurTailleCycliste` / `GuideTaille`, groupe « taille ») est rendue dans le panneau d'achat ; elle est donc **hors budget de base** et retenue dès qu'elle passe τ. Les 5 places de base reviennent au contenu de la fiche, et les avis du vélo y entrent. Effets mesurés : contrats, invariants, oracle et 8/8 mutants inchangés ; diagnostic de réglage 41,6 % → 39,2 % ; `n_base = 4` modifie 25 % des pages au lieu de 34 %.

### 5.6 Calculateur de taille cycliste
- Intervalles semi-ouverts du JSON : XS [154,165[ · S [165,173[ · M [173,180[ · L [180,188[ · XL [188,200].
- **À moins de 1 cm au-dessus d'une frontière**, on recommande **la plus petite** (règle fabricant « entre 2 tailles », interprétée par l'équipe et annoncée comme telle).
- Hors plage, ou taille absente du guide (XXL) : jamais recommandée. On propose un « essai en magasin ».
- Sortie : taille, raison, confiance, **achetable oui/non** et **délai réel** de la taille (exemple : 195 cm → XL, achetable, 2 j).
- **13 cas testés** (`test_taille`) : 150, 154, 164, 165,5, 166, 172,9, 173,4, 180, 187, 188,5, 199, 200 et 201 cm.

### 5.7 Trace
Pour chaque bloc, la trace donne :
- `bloc`, `type`, `groupe`, `éligible`, `score` ;
- `faits: {fait → {valeur, chemin, méthode}}` ;
- `retenu`, `marginal` ;
- `raison`, parmi une liste **fermée** :
  - « donnée absente : *condition* » ;
  - « sous le seuil τ » ;
  - « hors budget de base (5 places) » ;
  - « doublon : même groupe » ;
  - « place de niveau non attribuée » ;
  - « réservé au niveau expert / débutant » ;
  - « exclu du mode épuré » ;
  - « retenu ».

Un bloc est **marginal** s'il est à moins de 0,05 de τ, ou s'il est le dernier retenu ou le premier écarté quand leur écart est inférieur à 0,05. Le panneau « Pourquoi cette page ? » le signale (« de justesse »). `test_trace` vérifie que les faits de la trace sont ceux de l'adaptateur et que chaque raison correspond au cas réel.

### 5.8 ⭐ Protocole de justesse
1. **Contrats « doit / ne doit pas »** par produit et par niveau, écrits **avant** le code, et **à partir des exigences** (F2.5 accessoires, recette N2), pas à partir de la sortie. Ceux des 8 produits actuels sont dans `CONTRATS`.
2. **Gel des surfaces de réglage** : `empreinte()` calcule un SHA-256 de tout ce qui façonne la page : paramètres, SENSATIONS, GLOSSAIRE, TERRAINS, regex de l'adaptateur, registre. L'empreinte est commitée **avant** les JSON en aveugle. Toute modification ultérieure change l'empreinte et doit être déclarée dans le README comme une **contamination**.
3. **Produits en aveugle** : au moins 3 vrais JSON Decathlon passés par l'adaptateur, choisis et contractualisés par un membre qui ne règle pas les poids, commités avant 21 h, dans des catégories différentes de la calibration.
4. **Chiffre de justesse annoncé** = taux de clauses respectées sur les produits en aveugle × 3 niveaux, **avec le nombre de clauses**.
5. **Jugement extérieur** : 2 personnes hors réglage, grille sur 5, seuil ≥ 4. Repli : juges IA, **indiqué comme tel**.
6. **Tests automatiques** (tous exécutés par `moteur_v4.py`) :
   - **contrats** ;
   - **invariants stricts** : obligatoires présents, aucun bloc sans donnée, chaque bloc avec une raison, CTA cohérent avec le stock, épuré ≤ 3 blocs sans technique. Si T ≥ 0,4 : expert avec technique, débutant avec pédagogie dès qu'il existe un bénéfice, débutant ≠ expert **sans condition**. Pas de croisement de niveaux ;
   - **oracle de spécification** : il ré-encode ce tableau §5.5 **indépendamment du registre**, puis vérifie l'éligibilité, les planchers, le seuil, le remplissage du budget, la monotonie en e (sensations ↓, composants ↑) et en T ;
   - **1 000 JSON aléatoires passés par l'adaptateur** : 3 gabarits (50 % simples, 30 % intermédiaires, 20 % techniques), 10 formats de taille, 8 formats de garantie, 10 % de champs manquants, environ 12 % de produits sans SKU achetable. Le générateur connaît ce qu'il a inséré (guide, pression, référence) et vérifie que l'adaptateur le retrouve ;
   - **cas adverses sur les vrais JSON**, avec un **résultat métier attendu** :
     - achetabilité par taille, tout épuisé ;
     - vélo de route en 28 mm avec un passage de roue de 50 mm (pas de « pneus larges ») ;
     - citations présentes mot pour mot ;
     - formats de guide et de pression, tailles ambiguës, garanties ;
     - 6 JSON dégradés ;
   - **promotion via l'adaptateur**, **calculateur (13 cas)**, **trace** ;
   - **tests par mutants** : 8 erreurs volontaires injectées dans le moteur (calculateur masqué, cycle de vie partout, tests qualité masqués, τ ignoré, une seule place, composants inversés, sensations croissantes avec l'expertise, réglages masqués). **Critère de recette : ≥ 7/8 détectées. Résultat : 8/8.**
7. **Stabilité** (revue §13 ; analyse de Codex dans [recherche/stabilite-codex.md](recherche/stabilite-codex.md)). Trois mesures distinctes, car **seules les deux premières concernent l'utilisateur** :
   - **Déterminisme à empreinte gelée** : même JSON → même page, à **100 %**. Testé avec listes et clés mélangées, 20 répétitions × 2 produits (`test_determinisme`).
   - **Stabilité aux données** (`stabilite_donnees`) : une petite variation réaliste à la fois (prix ±10 %, avis +1 ou +20 %, une fonctionnalité, une spec ou un contexte de plus), sur 4 vues, sur les 8 produits **et 500 JSON aléatoires**.
     - Un changement de page est **de fond** si une éligibilité change (la donnée ouvre ou ferme un bloc) ou si le nombre de places de niveau change.
     - Sinon, c'est une **dérive de classement**, comptée comme instabilité.
     - **Critère : dérive ≤ 10 % des vues pour chaque type de variation.**
     - Résultat : dérive **≤ 1,8 %** partout. Pages modifiées : 0 à 0,6 % pour le prix, 1,8 % pour les avis, 6 % pour une fonctionnalité, 13 % pour un contexte. Ces deux derniers cas sont presque entièrement des changements de fond.
   - **Diagnostic de réglage, ce n'est pas un indicateur utilisateur** : tous les paramètres continus ±20 % simultanés donnent 39,2 % de vues modifiées (v4.2 ; 41,6 % en v4.1) et 3,8 % de plus d'un échange. Paramètres les plus influents : τ, puis les seuils de niveau. `n_base = 4` modifie 25 % des pages, `6` en modifie 16 %. Les réglages étant gelés par empreinte, ce chiffre sert à savoir **où** une recalibration serait délicate, pas à juger la page vue par l'utilisateur.

   **Bascules de niveau « de justesse »** (T à moins de 0,05 de 0,4 ou 0,7) : gourde, tente, chambre à air. `marges()` les expose, et « Pourquoi cette page ? » les annonce. Pas d'hystérésis : le moteur est sans état, et l'hystérésis masquerait une vraie évolution des données.

---

## 6. Intelligence artificielle
| Usage | Mise en œuvre | Garde-fous |
|---|---|---|
| **Specs en sensations** (M) | **Table fermée** `SENSATIONS` : chaque règle affiche une **définition fermée**, vraie pour tout produit qui a la caractéristique (jamais une promesse de performance), et, quand elle existe, la **citation mot pour mot** de la phrase du fabricant qui l'étaye. Une règle « fabricant » sans phrase d'appui ne se déclenche pas. Une ligne qui décrit un maximum ou une compatibilité (« jusqu'à 50 mm ») est exclue | Aucune affirmation causale inventée (« même sous la pluie », « filtre les vibrations » : supprimées). Le LLM éventuel ne reformule que la définition ; la citation reste intacte |
| **Textes par niveau** (M) | Pré-générés hors ligne et livrés avec l'app | Entrée = **fiche de faits identifiés** `[f1…fn]` (valeur, unité, chemin JSON). Chaque phrase doit citer ses faits. **Validateur** : tout nombre de la sortie appartient à un fait cité, avec la même unité. Sinon, rejet |
| **Régénération live** (C) | Fonction serverless (clé côté serveur), cache par `(produit, bloc, niveau)`, délai max 4 s | Même validateur. Repli sur le texte pré-généré |
| **Thèmes d'avis** (S) | Pré-calculés sur les avis de démo | ≥ 3 avis par thème ; liens vers les avis ; étiquette « démo » |
| **Résumé audio** (S) | Texte pré-généré par niveau, lu par le navigateur | Le même texte est disponible à l'écran |
| **Résumé « D'après votre visite »** (v4.3) | Pré-généré hors ligne (`npm run ia:generer`) à partir d'un **dossier de faits** (réponses de la fiche choisies par la détection d'historique) | Nombres du dossier seulement ; **seules les phrases du fabricant** peuvent être entre guillemets ; aucun nom absent du dossier ; empreinte du dossier, sinon texte de l'équipe |
| **Expert produit** (v4.3, question libre) | Consignes uniques : skill `expert-produit`. Serveur local (`/api/expert`), clé côté serveur, sortie JSON `{reponse, conseil, citations, dans_la_fiche}` | **Validateur sur le fond** (`src/ia/verification.ts`) : chaque nombre de la réponse figure **dans une citation, avec la même unité** (un nombre repris de la question est toléré) ; aucune marque ou référence absente de la fiche ; citations retrouvées dans la fiche ; conseil général sans chiffre ni marque, affiché à part ; pas de promesse. Sinon la réponse est écartée et le client voit pourquoi. 16 questions pièges en test |
| **Lecture adaptée** (v4.4) | Chaque section de la fiche (bénéfices, caractéristiques) **réécrite par l'IA** pour le niveau : « expliquée simplement » (débutant) ou « fiche technique condensée » (expert). Pré-générée (`npm run ia:contenu`, `src/ia/lecture.json`) ; si le cache manque, réécriture en direct (`/api/lecture`). Le niveau vient du moteur ou de l'internaute, jamais de l'IA | Section par section, contre **sa** section d'origine : nombres, noms, citations, pas de promesse ni de nombre écrit en lettres, français non dégradé (accents), et pour le débutant **tout jargon expliqué entre parenthèses**. Section refusée : non réécrite. Empreinte de la fiche |
| **Tri intelligent des avis** (v4.4) | L'IA lit chaque avis : thèmes, profil de l'auteur, terrain ou sport, points forts et faibles (extraits), utilité 0 à 3 ; synthèse par thème. Le **tri reste déterministe** : utilité + 3 si même niveau + 2 si même terrain + 1 par sujet d'intérêt ; chaque avis affiche pourquoi il est mis en avant | Extraits retrouvés mot pour mot dans l'avis ; étiquettes dans des listes fermées ; synthèse appuyée sur ≥ 2 avis du thème, sans nombre ni nom absent de ces avis. Analyse refusée : étiquettes de l'équipe |
| **Résumé IA à la demande** (v4.5) | 3 à 5 points pour le niveau de lecture et 1 à 3 phrases du fabricant, sur clic. Pré-générés (`src/ia/resume.json`), sinon en direct (`/api/resume`). Écoute possible à voix haute | Nombres, noms, citations retrouvés dans la fiche ; ni promesse, ni prix, ni capitales, ni français dégradé ; jargon expliqué pour le débutant. Refusé : « L'IA ne peut pas résumer ce produit », avec la raison |
| **Question à la voix** (v4.5) | Micro (reconnaissance vocale du navigateur, fr-FR) dans le champ de l'expert ; réponse lisible à voix haute | Même vérification que la question tapée. Rien d'enregistré par la page ; envoi de l'audio à Google sur Chrome signalé |
| **Assistant « Adapter la page »** (v4.6) | Bouton flottant ; demande dite ou tapée, traduite par l'IA en réglages pris dans des **listes fermées** (`/api/assistant`) ; confirmation dite à voix haute | Chaque champ revérifié dans la page (`nettoyer`), valeur hors liste ignorée ; l'IA ne choisit jamais les blocs ; phrase de confirmation construite par la page ; repli par mots-clés sans IA |
| **Import d'un produit Decathlon** (v4.6) | Lien collé, puis favori « Voir en Caméléon » lu dans le navigateur de l'internaute (pas de contournement de la protection anti-robots) ; conversion au format du défi (`src/import/decathlon.ts`), même moteur | Origine du message contrôlée (decathlon.*) ; taille bornée ; produits suggérés écartés ; fiche marquée « importée » avec sa source ; aucun avis inventé ; l'IA reçoit la fiche avec la question et la vérification se fait contre cette fiche |

**Ce n'est pas un agent conversationnel** : une question, une réponse vérifiée, sans mémoire de conversation. **L'IA ne décide jamais de la mise en page** : le moteur compose seul. Aucune donnée personnelle n'est envoyée (l'historique est simulé et reste dans le navigateur ; la page invite à ne rien écrire de personnel dans la question). Limite assumée : la vérification prouve que chaque chiffre et chaque nom viennent de la fiche, pas qu'une phrase sans chiffre ni nom est juste ; d'où une formulation honnête des badges (« Réponse IA · vérifiée » = sources contrôlées).

---

## 7. Charte graphique (decathlon.fr, relevée le 03/12/2026)
| Élément | Valeur |
|---|---|
| Bleu de marque / CTA | `#3643BA` (7,87:1 sur blanc) · survol `#313DAA` |
| Accent | menthe `#7AFFA6` |
| Texte | `#000000` · secondaire `#4E5D6B` (sur fond clair uniquement) |
| Succès / alerte | `#378D2E` (grand texte ou icône) · `#D70321` (sur fond clair uniquement) |
| Police | **Inter** (repli officiel de « Decathlon VF ») · titres 26 px / 600 · corps 16 px / 400 |
| Bouton | Pilule `999px`, 16 px / 600, padding 20 × 32 px |

**3 paliers de thème (discrets, avec marge)**, choisis par T : quotidien si T < 0,3 · polyvalent de 0,3 à 0,75 · technique si T ≥ 0,75. Un contrat de produit peut figer le palier.
| Palier | Fonds | Texte | Accents | Focus |
|---|---|---|---|---|
| Quotidien | blanc / `#F5F4F5` | noir | menthe (fond), cobalt (CTA, 7,9:1) | anneau cobalt 2 px |
| Polyvalent | blanc + cartes `#F5F4F5` | noir | cobalt (7,2:1 sur `#F5F4F5`) | anneau cobalt 2 px |
| Technique | sections `#1A2A34` | **blanc** (14,7:1), secondaire `#B3BAC3` (7,5:1) | **menthe** (11,7:1) | **anneau menthe 2 px** (11,7:1) |

**Interdits (contrastes mesurés) :**
- cobalt sur `#1A2A34` (1,87:1) ;
- rouge `#D70321` sur `#1A2A34` (2,75:1) : prix barrés et alertes **toujours sur carte claire** ;
- texte secondaire `#4E5D6B` sur fond sombre (2,18:1) ;
- vert `#378D2E` : grand texte ou icône uniquement (4,19:1 sur blanc, 3,82:1 sur `#F5F4F5`).

Un test automatique vérifie chaque paire couleur/fond utilisée dans les tokens.

Design system Vitamin exclu (ancienne identité). Mention « non officiel » obligatoire.

---

## 8. Exigences non fonctionnelles
| Domaine | Exigence |
|---|---|
| Fiabilité | Démo fonctionnelle sans réseau vers le LLM |
| Accessibilité | WCAG 2.1 AA visé (référence de l'EAA) ; audit Lighthouse + test au clavier |
| Sécurité | Clé API jamais côté client ; préférences seulement en `localStorage` |
| Qualité | TypeScript strict ; tests du moteur (Vitest) |
| Compatibilité | Chrome, Firefox, Safari récents ; mobile |

---

## 9. Architecture (à valider selon l'équipe)
| Couche | Choix |
|---|---|
| Front | React + TypeScript + Vite |
| Style | Tailwind CSS + tokens de la charte |
| Moteur | Module TS pur `src/engine/`, **port de `moteur_v4.py`** (mêmes tests, mêmes sorties sur les 7 produits) |
| Tests | Vitest |
| IA | Fonction serverless Vercel |
| Hébergement | Vercel · repo GitHub public |

```
src/engine/   adapter · facts · axes · eligibility · composer · trace · engine.config.json
src/blocks/   un composant par bloc du registre
data/source/  JSON fournis (intacts)   data/fixtures/  ProductModel des produits ajoutés
prototype/    moteur_v4.py (spécification exécutable)   tests/  contrats · invariants · aveugles
```

---

## 10. Livrables et recette
| Livrable | Critère |
|---|---|
| Site en ligne | URL publique, mobile et desktop |
| Repo | Public, historique propre |
| README | Lancement, **fonctionnement du moteur + résultats du protocole de justesse**, usage de l'IA, difficultés, liens |
| Vidéo (C) | ≤ 2 min : chaussettes → vélo → produit en aveugle, débutant / expert, épuré, « Pourquoi cette page ? » |

**Recette :**
- **N1** : les pages chaussettes, vélo et fixtures respectent leurs contrats.
- **N2** : le calculateur de taille réussit les 13 cas tests (§5.6) et indique si la taille est achetable et son délai ; les accessoires affichent leur phrase source.
- **N3** : contraste AA de toutes les paires des 3 paliers ; achat au clavier ; le mode épuré respecte les invariants.
- **N4** : débutant ≠ expert selon l'invariant ; le validateur rejette un texte contenant un chiffre inventé (test dédié).

---

## 11. Planning de la nuit (≈ 16 h → 8 h)
| Créneau | Moteur ⭐ | UI | Données / IA / A11y |
|---|---|---|---|
| 16 h-18 h | Port TS : adaptateur, faits, axes + tests | Vite, Tailwind, tokens, blocs obligatoires | Contrats des produits + **≥ 3 vrais JSON en aveugle, choisis par un non-régleur, commités** |
| 18 h-21 h | Éligibilité, composeur, trace, **table SENSATIONS figée** | Blocs chaussettes + vélo | Fiches de faits + textes par niveau |
| **21 h** | **Calibration** sur les produits de calibration, puis **1er déploiement** | | |
| 21 h-0 h | Calculateur de taille + tests (SENSATIONS, glossaire et lexique **gelés à 21 h** avec l'empreinte, §5.8) | Bascule de niveau, mode épuré, « Pourquoi ? » | Avis de démo + thèmes |
| 0 h-3 h | **Évaluation des produits en aveugle** + sensibilité | Thèmes, transitions | Audio, typo (S) ; LLM live (C) |
| 3 h-5 h | Gel du moteur | Responsive, a11y | Audit contraste et clavier |
| 5 h-8 h | – | Polish | **README avec résultats**, déploiement final, vidéo (C) |

---

## 12. Risques
| Risque | Parade |
|---|---|
| **Taille de l'équipe inconnue (1er risque)** | La trancher avant 16 h. Répartir les 14 blocs : obligatoires et vélo d'abord, puis chaussettes, bonus ensuite |
| Pas de juge extérieur disponible la nuit | Repli : juges IA avec la même grille, signalé comme tel dans le README |
| Moteur trop long à porter en TS | Le prototype Python sert de spécification exécutable ; on porte les mêmes tests |
| Résultat décevant sur les produits en aveugle | C'est une information honnête à mettre dans le README. On ajuste ensuite, en le signalant |
| L'IA invente | Validateur à fiche de faits + repli pré-généré |
| Panne réseau en démo | Tout est local par défaut |
| Données de démo prises pour réelles | Étiquette « démo » systématique |

## 13. Questions ouvertes
1. Taille et compétences de l'équipe (la stack est-elle à ajuster ?).
2. Fournisseur LLM et budget.
3. Qui choisit les **≥ 3 produits en aveugle** (vrais JSON Decathlon, hors catégories de calibration) ? Ce doit être un membre qui ne règle pas les poids.
4. Qui seront les 2 juges extérieurs ?
5. Contrat vélo : les avis sont-ils attendus sur un achat à 1 350 € (§5.5, point de calibration) ?

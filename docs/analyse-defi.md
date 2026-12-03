# Analyse du défi Decathlon : « La Description Produit Caméléon »

> Nuit de l'Info 2026. Synthèse de deux analyses indépendantes (Claude et Codex) confrontées le 03/12/2026.
> L'analyse brute de Codex est conservée dans [recherche/analyse-codex.md](recherche/analyse-codex.md).

---

## 1. Ce que le défi demande vraiment

**L'idée centrale :** une seule sous-page « fiche produit » dont la **mise en page**, le **discours** et les **fonctionnalités** changent selon le produit. Des chaussettes et un vélo gravel Van Rysel ne doivent plus partager le même moule figé.

| Niveau | Attendu | Statut |
|---|---|---|
| 1. Géométrie variable | Mise en page qui s'adapte : chaussettes (lots, résistance) ↔ vélo (géométrie, composants, atelier) | Obligatoire |
| 2. Créativité UX & écosystème | Guide des tailles intelligent, accessoires contextuels, Seconde Vie / réparabilité, mise en situation terrain | Obligatoire |
| 3. Accessibilité augmentée | Clavier, contrastes, sémantique + modes adaptatifs (lecture épurée, audio, typo) | Bonus |
| 4. IA contextuelle | Contenu transformé **en temps réel** selon le niveau (débutant / expert) + tri intelligent des avis. **Pas un simple chatbot** | Bonus |

**Rendu :** URL en ligne, repo Git, README détaillé (lancement, choix techniques, usage de l'IA, difficultés, liens). Vidéo de démo optionnelle.

**Contrainte d'équipe :** reprendre **la charte graphique actuelle de Decathlon** (voir §6).

### Attentes implicites du jury (les deux analyses convergent)
- **La page doit être pilotée par les données.** Deux pages codées à la main seraient le piège n°1. Le jury doit sentir qu'un 3ᵉ produit ajouté au JSON s'afficherait correctement tout seul.
- **La métamorphose doit sauter aux yeux.** Passer d'un produit à l'autre en un clic pendant la démo.
- **La pertinence compte plus que la quantité.** Une fiche chaussettes surchargée d'outils serait aussi ratée qu'une fiche vélo trop pauvre.
- **Des fonctions réelles, pas décoratives.** Un calculateur de taille qui calcule vraiment, des accessoires vraiment compatibles, un bouton audio qui lit vraiment.
- **La confiance.** Il faut distinguer données vérifiées, conseils indicatifs et contenu généré par IA, et ne jamais inventer de spécifications.
- **L'intégration naturelle** (mot du brief) : ça doit ressembler à decathlon.fr.

---

## 2. Decathlon.fr aujourd'hui : le constat

Deux constats complémentaires : le premier vient de Claude, le second de Codex.

**a) Un seul gabarit pour tout (relevé en direct sur decathlon.fr).**
Le vélo GRVL AF GRX et les chaussettes DKT ONE ont exactement la même structure : galerie, avantages, accordéons (Description / Caractéristiques / Entretien / Impact environnemental), recommandés, « Choisir ma panoplie », avis. Seuls quelques blocs apparaissent en plus côté vélo (« Points forts », « Conçu pour durer », « Découvrez ce produit en visio »). La fiche vélo n'a **ni calculateur de taille, ni géométrie interactive, ni réservation atelier**.

**b) Un contenu riche, mais dispersé.**
Decathlon possède déjà presque toutes les briques, mais **hors de la fiche** : guide de choix de taille vélo, page SAV dédiée au GRVL AF, Seconde Vie / vélos reconditionnés, reprise de vélo, bonus réparation, ateliers en magasin, rendez-vous visio avec un expert. Pour décider, le client doit naviguer entre plusieurs pages.

👉 **Notre angle :** *« Decathlon connaît déjà le produit, la pratique et les services. La fiche caméléon rassemble les bons éléments, au bon moment, sous la bonne forme. »*

**Contexte stratégique :** Decathlon déploie une nouvelle plateforme e-commerce en France en 2026 et explore filtres intelligents, assistant conversationnel et recommandations personnalisées (source LSA). L'entreprise utilise déjà Amazon Bedrock (dont des modèles Claude) pour générer les métadonnées de 25 millions d'images (blog AWS). Notre projet tombe donc pile dans leurs préoccupations actuelles.

---

## 3. Benchmark : qui fait quoi, et ce qu'on reprend

### Tailles, fit et géométrie (niveaux 1-2)
| Entreprise | Ce qu'ils font | Ce qu'on reprend |
|---|---|---|
| **Canyon** (PPS) | Calculateur intégré **en haut de chaque fiche vélo** : taille + entrejambe → taille de cadre + hauteur de selle. Mesures **mémorisées** et réutilisées sur toutes les fiches. Gère le cas « entre deux tailles ». | Calculateur dans la fiche vélo. Mémoriser le profil en `localStorage` pour qu'il suive l'utilisateur. |
| **Specialized** (S-Sizing) *(trouvé par Codex)* | Le choix de taille dépend aussi du **comportement recherché** (maniabilité ou stabilité), pas seulement de la morphologie. | Quand on est entre deux tailles, demander « plutôt agile ou plutôt stable ? » et expliquer le compromis. |
| **Trek** | Size Finder, schéma de cadre et tableau de géométrie (stack, reach, empattement) sur la fiche. | Schéma SVG annoté du cadre, dont les cotes s'allument au survol, avec explication en langage courant. |
| **Zalando** | Conseil de taille par machine learning (« taille petit, prenez la taille au-dessus »), basé sur les retours et les mesures. Revendique **-10 % de retours liés à la taille**. | Côté chaussettes : un simple « taille normalement / petit / grand » issu des avis. C'est un argument chiffré à citer. |
| **Rapha** *(Codex)* | Mini-formulaire « Find my size » dans la fiche, avec intégration de True Fit. | Peu de champs, et le raisonnement affiché. |

### Seconde vie et réparabilité (niveau 2)
| Entreprise | Ce qu'ils font | Ce qu'on reprend |
|---|---|---|
| **Patagonia** (Worn Wear) | La fiche neuve renvoie à la version d'occasion. Fond de couleur différent pour l'occasion. Réparation, tutoriels et reprise reliés au produit. | Bloc « Cycle de vie » dans la fiche : occasion dispo → réparer → revendre. |
| **REI** | 4 grades d'état pour l'occasion, crédits de reprise. | Badges d'état pour un GRVL reconditionné. |
| **Fnac-Darty** / État français | Indice de réparabilité : note /10 + pictogramme normé ; baromètre SAV. | Un score de réparabilité « maison » pour le vélo (pièces dispo, tutoriels, atelier), **présenté comme inspiré** de l'indice officiel et non comme l'indice légal. |
| **Decathlon** | Reconditionnés garantis 2 ans, reprise, bonus réparation, ateliers. | Les **remonter dans la fiche** : c'est exactement notre angle. |

### Mise en situation (niveau 2)
| Entreprise | Ce qu'ils font | Ce qu'on reprend |
|---|---|---|
| **IKEA Kreativ** *(Codex)* | Scan de la pièce + placement des meubles. | Trop lourd pour une nuit, mais l'idée de « contexte » reste. |
| **Single Speed Cycles** (Plattar) | Viewer 3D + « View in home » en AR. Revendique **+30 % d'ajouts au panier**. | Version réaliste : un **sélecteur de terrain** (route / chemin / sentier / bikepacking) qui change visuel, discours et accessoires. |

### IA et contenu (niveau 4)
| Entreprise | Ce qu'ils font | Ce qu'on reprend |
|---|---|---|
| **Amazon** (Review Highlights) | Résumé IA « Customers say » + **chips d'attributs cliquables** qui filtrent les avis. Un thème n'apparaît que si plusieurs clients le partagent. | Chips de thèmes **reliées aux avis sources** (traçabilité) et tri selon le profil débutant ou expert. |
| **Amazon** (Hear the Highlights) *(Codex)* | Synthèse **audio** du produit générée par LLM à partir de la fiche et des avis. | Notre bouton audio du niveau 3 : lire un **résumé adapté**, pas toute la page. |
| **Amazon** (Rufus → « Alexa for Shopping » depuis mai 2026) | Questions suggérées sur la fiche. | À éviter comme cœur du projet : le brief dit « au-delà du chatbot ». |
| **Recherche** | Brevet USPTO 10248983 (descriptions selon le niveau de compétence) ; arXiv 2608.06091 (conseillers produit qui s'adaptent au niveau de connaissance). | Justification académique du mode débutant / expert, **à citer dans le README**. |

### Architecture « template par type » (niveau 1)
| Entreprise | Ce qu'ils font | Ce qu'on reprend |
|---|---|---|
| **Shopify** | Templates alternatifs par type de produit + metafields + sections masquées si la donnée est absente. | Même principe en React : un **registre de blocs** activés par les données. |

### Accessibilité (niveau 3)
- **Cadre légal :** l'**European Accessibility Act** s'applique au e-commerce depuis le **28 juin 2025** (référence EN 301 549 ≈ WCAG 2.1 AA ; WCAG 2.2 recommandé). Decathlon est directement concerné : c'est un **argument fort pour le jury**.
- **Le marché :** widgets plaqués (AccessiWidget, Accessibility Enabler…) proposant mode lecture, masque, police dyslexie, synthèse vocale. La Commission rappelle qu'**aucun overlay ne garantit la conformité**.
- **Notre différence :** des modes **natifs et contextuels**. Le mode épuré garde les 3 infos clés *de ce produit-là*, et l'audio lit un résumé adapté (API `SpeechSynthesis` du navigateur, gratuite).

---

## 4. Confrontation Claude ↔ Codex

### Points d'accord
1. Une page unique **pilotée par les données**, avec des modules conditionnels. Pas deux pages en dur.
2. Le vrai manque de Decathlon, c'est que **conseil, achat et cycle de vie sont séparés**.
3. Un conseil de taille **qui explique son raisonnement et ses limites**.
4. Des résumés d'avis **reliés aux avis sources**.
5. Une synthèse vocale via l'API du navigateur. Une bascule débutant / expert qui **change vraiment la page**.

### Apports propres à chacun
| Claude | Codex |
|---|---|
| Relevé en direct du gabarit identique vélo / chaussettes | Inventaire du contenu Decathlon dispersé (SAV GRVL, guide de taille, circularité) |
| Tokens exacts de la charte (cobalt `#3643BA`, etc.) | Dossier officiel de la nouvelle identité (symbole « Orbite ») |
| Canyon (profil mémorisé), Zalando (-10 % retours), Plattar (+30 % panier) | Specialized S-Sizing (taille selon comportement), Rapha, IKEA, Adidas |
| EAA 2025 comme argument légal | Amazon « Hear the Highlights » (audio généré) |
| Contexte Decathlon : nouvelle plateforme 2026, Bedrock / Claude | Liste de pièges très concrète (bonus décoratifs, données inventées) |
| Brevet + papier arXiv sur l'adaptation au niveau | « Traduire les specs en sensations » (stack ↔ stabilité) |

### Le désaccord : IA en direct ou contenu pré-généré ?
- **Codex** recommande surtout du **contenu pré-rédigé par niveau**, avec génération live optionnelle. Raisons : fiabilité de la démo et zéro hallucination.
- **Claude** recommandait un **appel LLM live** avec cache et repli.
- **Arbitrage :** le brief dit explicitement « **en temps réel** » et « API LLM ou moteur intelligent ». Du contenu 100 % pré-écrit risque d'être jugé comme un simple switch.
  → **Solution hybride retenue :**
  1. Contenu **pré-généré par niveau, livré avec l'app** : la démo marche toujours, même hors ligne.
  2. **Génération live** via un petit proxy serverless (la clé API n'est jamais dans le navigateur), **ancrée strictement sur le JSON** du produit (prompt « n'utilise que ces données »).
  3. Une mention visible « Reformulé par IA à partir de la fiche » + un lien « voir les données sources ».
  4. Une détection du niveau **implicite** en plus du bouton : par exemple, si l'utilisateur ouvre la géométrie, proposer le mode expert (idée du brevet).

### Points à vérifier
- Certains liens cités par Codex n'ont pas été rouverts (par exemple `patagonia.com/returns-old-2.html`). Il faut les vérifier avant de les citer dans le README.
- Les chiffres Zalando (-10 %), Plattar (+30 %) et Canyon (98 %) sont **déclarés par les entreprises elles-mêmes**, sans vérification indépendante.
- Les specs du GRVL AF (prix, pneus max) varient selon les sources. **Le JSON fourni fait foi.**

---

## 5. Recommandation d'implémentation

### Architecture : « schema-driven page »
```
JSON produit ──► profil produit (quotidien / technique / …)
                     │
Profil utilisateur ──┼──► moteur de composition ──► liste ordonnée de blocs ──► rendu
(niveau, taille,     │                                (thème, densité, ton)
 préférences a11y)   │
                     └──► couche IA (reformulation par niveau, tri des avis)
```
- Un **registre de blocs** : `Galerie`, `ChoixLot`, `ChoixPointure`, `CalculateurTailleVelo`, `GeometrieInteractive`, `Composants`, `SelecteurTerrain`, `KitSortie` (accessoires), `CycleDeVie` (occasion / réparer / atelier), `AvisParTheme`, `Entretien`…
- Chaque type de produit déclare **quels blocs, dans quel ordre, avec quelle densité**. Un bloc sans données ne s'affiche pas.
- Il faut ajouter **un 3ᵉ produit intermédiaire** (casque, gourde ou chaussures) pour prouver que le système généralise.

### Trois axes de variation à rendre visibles
| Axe | Chaussettes (quotidien) | Vélo GRVL (technique) |
|---|---|---|
| **Mise en page** | Courte, aérée, achat au-dessus de la ligne de flottaison | Longue, navigation par ancres, sections denses |
| **Discours** | Bénéfices simples, ton léger, coût par paire | Specs traduites en sensations, vocabulaire expliqué |
| **Fonctionnalités** | Lots, pointure, « tient combien de lavages » | Calculateur de taille, géométrie, terrain, atelier, occasion |
| **Thème (dans la charte)** | Blanc, touches menthe `#7AFFA6` | Sections gris foncé, cobalt dominant |

---

## 6. Charte graphique Decathlon (relevée sur decathlon.fr le 03/12/2026)
| Élément | Valeur |
|---|---|
| Bleu de marque / CTA | Cobalt `#3643BA` (survol `#313DAA`) |
| Accent | Menthe `#7AFFA6` |
| Fonds | Blanc `#FFFFFF`, alternatif `#F5F4F5` |
| Texte | Noir `#000000` |
| Alerte | Rouge `#D70321` |
| Police | « Decathlon VF » (propriétaire) → on utilise **Inter**, leur police de repli officielle |
| Titres / corps | 26 px / 600 · 16 px / 400 |
| Bouton panier | Pilule (radius 999px), 16 px / 600, padding 20 × 32 px |

⚠️ Le design system open source **Vitamin** (`@vtmn/*`) correspond à l'**ancienne** identité : on ne s'en sert pas.
⚠️ Il faut ajouter en pied de page : *« Prototype réalisé pour la Nuit de l'Info 2026, non officiel »*.

---

## 7. Les idées les plus différenciantes (fusion des deux analyses)
1. **La bascule débutant / expert qui transforme vraiment la page**, avec détection implicite du niveau. C'est le cœur du niveau 4.
2. **Le calculateur de taille vélo « à la Canyon + Specialized »** : morphologie + préférence agile / stable, raisonnement affiché, profil mémorisé.
3. **Le sélecteur de terrain** (mise en situation) : il change visuel, discours, pression de pneus conseillée et **kit d'accessoires compatibles**, chacun avec sa raison.
4. **Le bloc « Cycle de vie » intégré** : occasion disponible, score de réparabilité, RDV atelier, reprise. Il rapatrie dans la fiche tout ce que Decathlon a déjà.
5. **Des avis par thèmes, triés selon le profil**, chaque thème renvoyant à ses avis sources.
6. **Une accessibilité native et contextuelle** : mode épuré qui garde les 3 infos clés du produit, audio qui lit un résumé adapté, typo réglable, 100 % clavier. On cite l'EAA dans le README.

---

## 8. Questions ouvertes pour le cahier des charges
- [ ] Récupérer le **fichier JSON fourni** et voir sa structure réelle
- [ ] **Stack** selon le niveau de l'équipe (proposition : React + Tailwind + Vercel)
- [ ] **Taille de l'équipe** et répartition
- [ ] **Fournisseur LLM** et budget d'API pour la nuit
- [ ] Choix du **3ᵉ produit** pour prouver la généralisation

---

## Sources
**Decathlon** : [fiche GRVL AF GRX](https://www.decathlon.fr/p/velo-gravel-shimano-grx-2x12v-grvl-af-noir/343001/c381m8766972) · [chaussettes DKT ONE](https://www.decathlon.fr/p/chaussettes-de-sport-hautes-lot-de-4-dkt-one-rose-blanc-bordeaux/343508/m9034572) · [vélos reconditionnés](https://www.decathlon.fr/produits-reconditionnes/velos-reconditionnes) · [reprise vélo](https://www.decathlon.fr/reprise-velo_lp-17TL6E) · [bonus réparation](https://www.decathlon.fr/lp/c/bonus-reparation) · [ateliers](https://www.decathlon.fr/Service_Faire-reparer_lp-GQ49XU) · [SAV GRVL AF Discover](https://support.decathlon.fr/grvl-af-discover) · [guide taille vélo](https://www.decathlon.fr/c/htc/comment-choisir-la-taille-de-son-velo-adulte_e0d13755-425e-41b3-a707-0ad27770fd54) · [Second life](https://www.decathlon.fr/circularity/second-life) · [nouvelle identité](https://www.decathlon.media/Static/dossier-presse/2024/new-identity/v1.7.1/) · [LSA, nouvelle plateforme 2026](https://www.lsa-conso.fr/decathlon-devoile-le-fonctionnement-de-sa-nouvelle-plate-forme-e-commerce-attendue-en-france-debut-2026,461263) · [AWS, métadonnées Bedrock](https://aws.amazon.com/fr/blogs/france/comment-decathlon-automatise-la-generation-de-metadonnees-pour-25-millions-dimages-avec-amazon-bedrock) · [Vitamin (archivé)](https://github.com/decathlon/vitamin-design)

**Vélo** : [Canyon guide de taille gravel](https://www.canyon.com/en-us/blog-content/advice/gravel-bike-size/b06012023.html) · [Canyon PPS](https://www.canyon.com/en-hu/tools/pps/) · [Specialized S-Sizing](https://www.specialized.com/us/en/s-sizing) · [Trek Size Finder](https://www.trekbikes.com/us/en_US/mountain_buyers_guide/size/) · [Trek fitting](https://trekbikes.com/in/en_IN/owners-manual/fitting-your-bicycle) · [Plattar × Single Speed Cycles](https://www.plattar.com/case-study/single-speed-cycles/)

**Taille & mode** : [Zalando size advice](https://corporate.zalando.com/en/node/11013) · [Zalando mesures corporelles](https://corporate.zalando.com/en/node/10477) · [Rapha sizing](https://www.rapha.cc/gb/en/help/articles/550-rapha-sizing-and-fit-guide)

**Seconde vie** : [Patagonia Worn Wear](https://www.patagonia.com/worn-wear/) · [Fast Company, redesign Worn Wear](https://fastcompany.com/91622922/patagonia-worn-wear-resale-site-redesign) · [Outside, REI & Patagonia](https://www.outsideonline.com/2248621/rei-and-patagonia-want-you-buy-used-gear) · [Indice de réparabilité, ministère](https://www.ecologie.gouv.fr/indice-reparabilite) · [Fnac, indice](https://leclaireur.fnac.com/article/cp49846-indice-de-reparabilite-cest-quoi-et-a-quoi-ca-sert/)

**IA** : [Amazon Review Highlights](https://www.aboutamazon.com/news/amazon-ai/amazon-ai-generated-review-highlights) · [Amazon Hear the Highlights](https://www.aboutamazon.com/news/retail/amazon-ai-shopping-features-hear-the-highlights) · [Amazon Rufus](https://www.aboutamazon.com/news/retail/amazon-rufus) · [Search Engine Land](https://searchengineland.com/amazon-ai-generated-customer-review-highlights-430693) · [arXiv 2608.06091](https://arxiv.org/pdf/2608.06091) · [Brevet US 10248983](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10248983)

**Architecture & accessibilité** : [Shopify templates](https://shopify.dev/docs/themes/architecture/templates) · [Baymard Product Page](https://www.baymard.com/research/product-page) · [Baymard spec sheets](https://baymard.com/blog/product-spec-sheet-ux-design) · [EAA & e-commerce (Siteimprove)](https://www.siteimprove.com/blog/european-accessibility-act-e-commerce/) · [Level Access, EAA](https://www.levelaccess.com/blog/european-accessibility-act/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [MDN SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) · [AccessiWidget](https://apps.shopify.com/accessiwidget)

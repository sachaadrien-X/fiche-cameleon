# Fiche Produit Caméléon

> Nuit de l'Info 2026 · défi Decathlon « La Description Produit Caméléon (Smart description) »
> **Prototype non officiel** : projet étudiant, sans lien avec Decathlon. Les données inventées sont marquées « Démo ».

[![Vidéo de présentation (1 min 57)](docs/images/affiche.jpg)](https://github.com/sachaadrien-X/fiche-cameleon/raw/main/video/fiche-cameleon-presentation.mp4)

**▶ [Télécharger la vidéo de présentation](https://github.com/sachaadrien-X/fiche-cameleon/raw/main/video/fiche-cameleon-presentation.mp4)** (1 min 57, MP4, 14 Mo) · **🌐 Site en ligne : https://fiche-cameleon.vercel.app** ([chaussettes RS 100](https://fiche-cameleon.vercel.app/produit/chaussettes-rs100) · [vélo gravel GRVL AF](https://fiche-cameleon.vercel.app/produit/velo-grvl-af)) · **Code : https://github.com/sachaadrien-X/fiche-cameleon**

---

## Sommaire

1. [Le problème et notre idée](#1-le-problème-et-notre-idée)
2. [Ce que fait la page, niveau par niveau](#2-ce-que-fait-la-page-niveau-par-niveau)
3. [L'algorithme qui analyse le comportement](#3-lalgorithme-qui-analyse-le-comportement)
4. [Le moteur Caméléon](#4-le-moteur-caméléon)
5. [Une IA encadrée et vérifiée](#5-une-ia-encadrée-et-vérifiée)
6. [L'assistant « Adapter la page »](#6-lassistant--adapter-la-page-)
7. [Importer n'importe quel produit Decathlon](#7-importer-nimporte-quel-produit-decathlon)
8. [Accessibilité](#8-accessibilité)
9. [Seconde vie et réparabilité](#9-seconde-vie-et-réparabilité)
10. [Comment on sait que c'est juste](#10-comment-on-sait-que-cest-juste)
11. [Architecture](#11-architecture)
12. [Lancer le projet](#12-lancer-le-projet)
13. [Mise en ligne](#13-mise-en-ligne)
14. [Données et honnêteté](#14-données-et-honnêteté)
15. [Limites connues et feuille de route](#15-limites-connues-et-feuille-de-route)
16. [Équipe et travail en commun](#16-équipe-et-travail-en-commun)

---

## 1. Le problème et notre idée

Une fiche produit est la même pour tout le monde. Or une paire de chaussettes à 3,79 € et un vélo gravel à 1 149,99 € n'appellent pas les mêmes informations, et un débutant ne lit pas une fiche comme un cycliste confirmé.

**Notre réponse : une seule page qui se recompose**, à la fois selon **le produit** et selon **la personne qui la lit**, sans jamais lui demander son niveau.

- Pour les **chaussettes** : points forts, avis, tests qualité, choix du sport. Une page courte.
- Pour le **vélo** : calculateur de taille, pression des pneus, charge maximale avec les bagages, garantie, accessoires cités par le fabricant, réparabilité.
- Pour **un débutant**, la page explique les mots (lexique, « la fiche en clair »). Pour **un expert**, elle ajoute les cotes par taille et une fiche technique condensée.

Trois principes guident tout le projet :

| Principe | Concrètement |
|---|---|
| **Le moteur décide, l'IA reformule** | Un moteur déterministe et testé choisit les blocs de la page. L'IA ne choisit jamais ce qui est affiché : elle réécrit ou lit du contenu, et chaque texte est vérifié avant d'être montré. |
| **Rien d'inventé** | Chaque chiffre, nom et citation affichés viennent de la fiche du fabricant. Les citations sont reprises **mot pour mot**. Ce qui est fictif (avis, services, historique) est étiqueté « Démo ». |
| **Rien de caché, rien d'envoyé** | La page explique ses choix (panneau « Coulisses »). L'analyse du comportement se fait dans le navigateur, sans compte ni envoi de données. |

![La page produit du vélo](docs/images/page.jpg)

---

## 2. Ce que fait la page, niveau par niveau

| Niveau du défi | Réalisation |
|---|---|
| **1. Géométrie variable** | La page est **entièrement composée par le moteur** : quels blocs, dans quel ordre, combien. Trois thèmes visuels (quotidien, polyvalent, technique) choisis selon la technicité du produit. Transition animée entre produits et entre niveaux. Les 2 blocs les mieux notés restent ouverts, les autres sont repliés en menus par catégorie : moins de texte d'emblée, rien de retiré. |
| **2. UX et écosystème** | Conseil de taille dans le sélecteur ; une taille épuisée est expliquée avec les coloris où elle existe. Accessoires cités par le fabricant en cartes « + Ajouter » (noms lus dans sa phrase, photo de la vraie référence). Calculateur de taille cycliste avec la règle du fabricant « entre 2 tailles, la plus petite ». Sélecteur de pratique (route, chemins, voyage…). Pression des pneus, charge maximale et calcul des bagages. Garantie, entretien, tests qualité. « Faire durer » : atelier, pièces, reprise (services **démo**). |
| **3. Accessibilité** | HTML sémantique, lien d'évitement, 100 % clavier, focus visible. **Contrastes AA testés automatiquement** sur les 3 thèmes. Page simplifiée, résumé audio, taille du texte, interlignage et police lisible, réglables à la voix. Respect de `prefers-reduced-motion` et `prefers-contrast`. |
| **4. Personnalisation** | **Niveau déduit du comportement**, jamais demandé (voir [§3](#3-lalgorithme-qui-analyse-le-comportement)). Questions suggérées dont les réponses sont lues dans la fiche. Expert IA pour les questions libres. Lecture adaptée au niveau. Résumé IA. Avis triés par thèmes et par profil (avis **démo**). Historique de visite simulé (désactivé par défaut). |
| **Transverse** | Panneau **« Coulisses : comment cette page a été composée »** : ce que le moteur a lu, la décision et la raison pour chaque bloc, les chemins JSON, les signaux de lecture. La provenance est indiquée sous chaque bloc. |

![Même produit, deux lecteurs : débutant et expert](docs/images/niveaux.jpg)

---

## 3. L'algorithme qui analyse le comportement

La page **observe comment on la lit** et s'adapte en direct. Pas de questionnaire, pas de compte : un seul geste suffit.

![L'algorithme d'analyse du comportement](docs/images/algorithme.jpg)

### 3.1 Les signaux observés

| Ce que fait le visiteur | Ce que la page en déduit | Où c'est dans le code |
|---|---|---|
| Il **ouvre un détail technique** (cotes, géométrie, chiffres précis) | Lecture **experte** (signal `technique`) | `src/blocks/blocs.tsx`, `src/blocks/commun.tsx` |
| Il **demande ce que veut dire un mot** (lexique, « en clair ») | Lecture **débutante** (signal `pedagogie`) | `src/blocks/commun.tsx` |
| Il **ouvre une question suggérée** | Selon la question : technique ou pédagogique | `src/ui/Questions.tsx` |
| Il **parle à l'assistant** (« je n'y connais rien », « je roule sur route ») | Niveau ou pratique demandés en clair | `src/ia/assistant.ts` |
| **Historique de démo** (recherches, fiches vues, commandes) | Niveau de départ, pratique, taille déjà commandée | `src/profil/profil.ts` |

### 3.2 Ce que la page fait du signal

1. **Le niveau est déduit** : `technique` → expert, `pedagogie` → débutant (`signaler()` dans `src/App.tsx`).
2. **Le moteur recompose la page** pour ce niveau, avec exactement les mêmes règles que pour la page de départ.
3. **Seuls les blocs qui manquent sont ajoutés**, **juste après l'élément qui a déclenché le signal**, marqués « Ajouté pour vous ». **Rien ne disparaît** : on ne retire jamais ce que la personne était en train de lire.
4. Une **annonce** (lue aussi par les lecteurs d'écran) dit ce qui a été ajouté, avec deux boutons : **« Voir »** et **« Annuler »**.
5. Le **panneau « Coulisses »** affiche le signal reçu, le niveau déduit et la décision du moteur pour chaque bloc.

![Un bloc ajouté d'après la lecture](docs/images/algorithme-action.jpg)

### 3.3 L'historique de visite (démo)

Pour montrer ce que donnerait un vrai historique client, la page embarque **des historiques simulés**, **désactivés par défaut** et activés seulement par l'adresse :

- `?historique=route` : un cycliste sur route, qui a déjà regardé des fiches vélo et commandé une taille ;
- `?historique=tennis` : un joueur de tennis ;
- `?historique=aucun` : retour au comportement normal.

La détection est **déterministe** (pas d'IA) : mots des recherches, réponses déjà ouvertes sur une fiche voisine, pratique, niveau de départ, taille d'une commande de la même famille. Résultat :

- un bloc **« D'après votre visite »** remonte en tête les réponses **de cette fiche** qui correspondent à l'historique ;
- le sélecteur de pratique est pré-réglé (et reste modifiable) ;
- la taille d'une commande passée est proposée, avec son origine affichée (« d'après votre commande du … »).

![L'historique de démo](docs/images/historique.jpg)

### 3.4 Garanties de respect de la vie privée

- **Tout est calculé dans la page**, dans le navigateur. Aucun signal n'est envoyé à un serveur.
- **Aucun compte**, aucun cookie de suivi. Les réglages d'affichage sont enregistrés sur l'appareil (`localStorage`).
- **Pas de recommandation d'autres produits** : l'analyse sert seulement à mieux présenter *cette* fiche.
- **Chaque adaptation dit d'où elle vient** et peut être annulée.
- Le **journal de mesure** (`src/mesure/journal.ts`) reste dans l'onglet et s'affiche dans « Coulisses » : il montre ce qu'un vrai test A/B compterait ([docs/plan-de-mesure.md](docs/plan-de-mesure.md)), sans donnée personnelle.

---

## 4. Le moteur Caméléon

Le cœur du projet. Il est **déterministe** (même fiche, même page) et **explicable** (chaque décision a une raison affichée).

1. **Adaptateur** (`src/engine/adapter.ts`) : il lit le JSON Decathlon et en extrait des **faits**, chacun avec sa valeur, son chemin JSON et sa méthode d'extraction.
2. **Cinq axes** sont calculés à partir des faits : technicité, engagement, criticité de la taille, cycle de vie, contexte.
3. **Éligibilité** : un bloc n'est candidat que si une donnée le justifie. **Jamais de bloc sans donnée.**
4. **Importance** : chaque bloc candidat reçoit un score.
5. **Places réservées au niveau** de lecture, puis **décision de taille** (rendue dans le panneau d'achat), puis un **budget** de 5 blocs de contenu au-dessus d'un seuil.

Les blocs d'achat sont **toujours présents**. Le sélecteur ne propose **que les tailles réellement achetables** : sur le vélo, le XXL est marqué « disponible » dans le JSON mais n'a ni magasin ni livraison ; il est donc exclu.

La spécification complète est dans [docs/cahier-des-charges.md](docs/cahier-des-charges.md) (§5).

---

## 5. Une IA encadrée et vérifiée

L'IA sert à **reformuler et à lire**, jamais à décider de la page. Chaque texte d'IA passe par un **validateur** avant d'être affiché ; s'il échoue, la page affiche le texte du fabricant ou de l'équipe, et le dit.

![Les réponses de l'IA sont vérifiées](docs/images/ia-verifiee.jpg)

| Fonction | Ce que fait l'IA | Ce que vérifie la page |
|---|---|---|
| **La fiche, à votre niveau** (`src/ia/lecture.ts`) | Réécrit chaque section du fabricant : « expliquée simplement » pour le débutant, « fiche technique condensée » pour l'expert | Chiffres et noms retrouvés dans la section d'origine, jargon expliqué, pas de promesse. Le texte du fabricant reste accessible sous chaque section |
| **Résumé IA** (`src/ia/resume.ts`) | 3 à 5 points pour le niveau, plus 1 à 3 phrases du fabricant mot pour mot | Nombres, marques et citations retrouvés dans la fiche ; ni promesse, ni prix, ni mot en capitales |
| **Expert produit** (`src/ia/verification.ts`) | Répond à une question libre d'après la seule fiche, en citant | Chaque nombre prouvé par une citation avec la même unité, aucune marque absente de la fiche, citations retrouvées mot pour mot. 16 questions pièges en test |
| **Avis triés pour vous** (`src/ia/avis.ts`) | Lit chaque avis (thèmes, profil, terrain, points forts et faibles en extraits exacts) | Extraits retrouvés dans l'avis ; le tri lui-même est une règle fixe et testée |
| **D'après votre visite** (`src/ia/ia.ts`) | Reformule un dossier de faits en 2 phrases | Chaque nombre et citation dans le dossier, empreinte du dossier contrôlée |

**Quand l'IA ne peut pas répondre**, la page le dit en clair, avec la raison (information absente de la fiche, question sans rapport, réponse écartée par la vérification, service injoignable) et une solution de repli.

**Voix** : micro à côté du champ de l'expert (reconnaissance vocale du navigateur, en français) et bouton « Écouter » sur le résumé et les réponses. Sur Chrome, la dictée passe par les serveurs de Google, ce que la page signale ; sans prise en charge (Firefox), le micro n'apparaît pas.

**Fournisseurs** (`server/ia.ts`) : **Groq** d'abord (`openai/gpt-oss-120b`, puis `qwen/qwen3.8-27b`), **Gemini** en secours (`gemini-flash-latest` puis des modèles plus légers), **Claude** (`claude-opus-5-5`) seulement si aucune autre clé n'est présente. `IA_FOURNISSEUR=groq|gemini|anthropic` force un fournisseur. Mêmes consignes, même vérification pour tous.

**Consignes uniques** : le skill [`.claude/skills/expert-produit/SKILL.md`](.claude/skills/expert-produit/SKILL.md) sert à la fois au serveur de la page et à Claude Code (`/expert-produit`).

**Contenus pré-générés** : la lecture adaptée et les résumés des deux produits sont générés à l'avance (`npm run ia:contenu`), vérifiés, et stockés dans `src/ia/*.json`. Ils fonctionnent même sans clé d'IA. Rien n'entre dans le cache sans passer la vérification.

---

## 6. L'assistant « Adapter la page »

![L'assistant vocal](docs/images/assistant.jpg)

Bouton en bas à droite. On dit (micro) ou on tape ce qu'on veut :

- « je n'y connais rien » → page pour débutant ;
- « écris plus gros, je vois mal » → texte agrandi, police lisible ;
- « montre-moi les avis » → la page descend aux avis ;
- « je roule surtout sur route » → pratique réglée ;
- « résume-moi le produit » → résumé IA.

**L'IA traduit, elle ne décide pas** (`src/ia/assistant.ts`) : elle remplit des réglages pris dans des **listes fermées** (niveau, page simplifiée, taille du texte, police lisible, pratique, section, résumé, question). La page revérifie chaque champ et applique elle-même les réglages ; le moteur recompose ensuite comme d'habitude. La phrase de confirmation est construite par la page à partir de ce qui a **vraiment** changé. Sans IA, des mots-clés reconnaissent les demandes courantes. Une question sur le produit part à l'expert, avec la même vérification.

---

## 7. Importer n'importe quel produit Decathlon

![Importer un produit](docs/images/import.jpg)

- **« ＋ Un produit »** dans l'en-tête : on colle le lien d'une fiche Decathlon. Les deux produits de la démo s'ouvrent directement. Pour les autres, la page est composée par **le même moteur**, sans une ligne de code propre à ce produit : photos, prix, coloris, tailles, points forts, repères, garantie, expert, résumé et lecture adaptée.
- **Pourquoi un favori** : decathlon.fr protège ses pages contre la lecture par un serveur (défi anti-robots). **On ne contourne pas cette protection.** La fiche est lue dans le navigateur du visiteur, sur la page qu'il a lui-même ouverte, par le favori « Voir en Caméléon ». Celui-ci transmet les données de la page à `/importer` (`postMessage` limité à l'origine de la page caméléon).
- **Conversion** (`src/import/decathlon.ts`, 6 tests) : les variantes sont lues dans le flux de données de la page, puis converties au format des JSON du défi. Les produits suggérés par Decathlon sont écartés (`itemGroupId`). La fiche reste dans l'onglet (`sessionStorage`), marquée « Fiche importée » avec un lien vers la page d'origine. **Aucun avis de démo n'est inventé** pour ce produit.
- **Vérifié** sur une vraie fiche (porte-bidon vélo 500) : 7 variantes lues, 3 produits suggérés écartés, conversion en 4 ms, et l'expert répond « Non, les vis ne sont pas fournies » en citant la fiche.

---

## 8. Accessibilité

<p align="center"><img src="docs/images/capture-mobile.jpg" alt="La page sur mobile" width="300"></p>

- HTML sémantique (titres, régions, listes), **lien d'évitement**, navigation **100 % clavier**, focus visible.
- **Contrastes AA testés automatiquement** sur les 3 thèmes (`src/contrastes.test.ts`).
- **Page simplifiée** (3 sections), **résumé audio**, taille du texte, interlignage, police lisible, tous réglables à la voix par l'assistant.
- Annonces des changements de page en région `aria-live`.
- Respect de `prefers-reduced-motion` (animations coupées) et de `prefers-contrast`.
- Conçu d'abord pour le **mobile**.

---

## 9. Seconde vie et réparabilité

- **« Faire durer, réparer, transmettre »** (produits durables) : une frise Entretenir → Réparer → Revendre → Recycler, où chaque étape dit d'où vient son contenu (phrase de la fiche, repère général de l'équipe ou service de démo).
- Une **grille de 5 critères** inspirée de l'indice de réparabilité. Ce n'est pas un indice officiel : elle compte ce que la fiche documente.
- Les **pièces aux standards répandus** repérées dans la fiche (BSA, Center Lock, Flat Mount…), avec la phrase du fabricant.
- **Produits peu durables** (chaussettes) : une ligne « Faire durer », avec l'entretien d'après la fiche et la collecte textile en fin de vie.

---

## 10. Comment on sait que c'est juste

![Fiable et testé](docs/images/fiable.jpg)

- **181 tests automatiques** (`npm test`, vitest).
- **Spécification exécutable** : [prototype/moteur_v4.py](prototype/moteur_v4.py). Le moteur TypeScript ([src/engine/](src/engine/)) en est un port testé **à l'identique** sur les 2 produits, 6 fixtures de calibration et **300 JSON aléatoires** (`npm run golden` régénère les références).
- **Contrats** « doit / ne doit pas » par produit et par niveau, écrits à partir des exigences.
- **Invariants stricts** : achat toujours possible si le stock le permet, débutant ≠ expert, aucun bloc sans donnée.
- **Cas métier** sur les vrais JSON : tailles achetables, tout épuisé, vélo de route 28 mm (pas de « pneus larges »), citations présentes mot pour mot.
- **Tests par mutants** (côté Python) : 8 erreurs volontaires injectées, 8 détectées.
- **Stabilité** : une petite variation des données provoque au plus 1,8 % de changements non justifiés.
- **IA** : questions pièges (chiffre inventé, marque, promesse, jargon non expliqué, extrait d'avis inventé), cache vérifié (`src/ia/contenu.test.ts`).
- **Revue par des juges indépendants**, en trois tours. Voir [docs/revue-cdc.md](docs/revue-cdc.md).

---

## 11. Architecture

```mermaid
flowchart LR
  J[JSON Decathlon<br/>data/source ou import] --> A[Adaptateur<br/>faits + chemins JSON]
  A --> M[Moteur Caméléon<br/>axes, éligibilité, scores, budget]
  S[Signaux de lecture<br/>+ historique démo] --> M
  M --> P[Page React<br/>blocs composés]
  P <--> IA[Fonctions /api<br/>expert, résumé, lecture, assistant]
  IA --> V[Vérification<br/>chiffres, noms, citations]
  V --> P
```

| Dossier | Contenu |
|---|---|
| `src/engine/` | Adaptateur, moteur, configuration, contrats ; tests golden et métier |
| `src/blocks/` | Un composant par bloc du registre, savoirs (lexique, terrains) |
| `src/ui/` | Questions suggérées, expert, résumé, lecture adaptée, assistant, import, « Coulisses », d'après votre visite |
| `src/ia/` | Consignes, validateurs et contenus pré-générés (lecture, résumés, avis) |
| `src/profil/` | Historiques de démo et détection déterministe |
| `src/import/` | Lecture et conversion d'une fiche Decathlon importée |
| `src/mesure/` | Journal de mesure local |
| `server/` | Appel aux fournisseurs d'IA, routes Vercel ; `server/api/*.ts` → `api/*.js` |
| `scripts/` | Génération des contenus IA, export de la fiche, empaquetage des fonctions |
| `prototype/` | Spécification Python du moteur et export des références |
| `data/` | JSON fournis (intacts) et avis de démo |
| `docs/` | Analyse du défi, cahier des charges, plan de mesure, revues, images |
| `video/` | Vidéo de présentation |

**Technologies** : React 19, TypeScript, Vite 8, Tailwind CSS 4, Vitest ; fonctions serverless Vercel ; Python pour la spécification du moteur.

---

## 12. Lancer le projet

Prérequis : Node.js 22 ou plus récent (et Python 3 pour `npm run golden`).

```bash
npm install
```

```bash
npm run dev
```

Ouvrir http://localhost:5173, puis `/produit/chaussettes-rs100` ou `/produit/velo-grvl-af`. Ajouter `?historique=route` à l'adresse pour essayer l'historique de démo.

### Clés d'IA (facultatives)

Sans clé, la page fonctionne : résumés et lecture adaptée sont pré-générés, seuls l'expert et l'assistant en direct sont indisponibles. Pour les activer, créer un fichier `.env.local` à la racine (il est ignoré par git) :

| Variable | Rôle |
|---|---|
| `GROQ_API_KEY` | Fournisseur principal (offre gratuite de Groq) |
| `GEMINI_API_KEY` | Secours (offre gratuite de Google AI Studio) |
| `ANTHROPIC_API_KEY` | Claude, utilisé seulement si aucune autre clé n'est présente |
| `IA_FOURNISSEUR` | Force un fournisseur : `groq`, `gemini` ou `anthropic` |
| `GROQ_MODELE`, `GEMINI_MODELE` | Change le modèle principal |

### Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement (page et routes `/api/*`) |
| `npm test` | Tous les tests (moteur, métier, IA, import, contrastes…) |
| `npm run build` | Fonctions `/api`, vérification TypeScript, site dans `dist/` |
| `npm run preview` | Sert le site construit |
| `npm run golden` | Régénère les références du moteur depuis la spécification Python |
| `npm run ia:fiche velo` | Affiche la fiche telle que l'IA la reçoit |
| `npm run ia:contenu` | Régénère lecture adaptée, résumés et avis (vérifiés) |
| `npm run ia:dossiers` puis `npm run ia:generer` | Régénère les textes « D'après votre visite » |
| `npm run api` | Empaquette seulement les fonctions `api/*.js` |

---

## 13. Mise en ligne

- Hébergé sur **Vercel** : le site statique (`dist/`) et quatre fonctions, `/api/expert`, `/api/resume`, `/api/lecture`, `/api/assistant`, générées depuis `server/api/*.ts` avec la fiche, les avis de démo et les consignes embarqués.
- Les clés d'IA sont des **variables d'environnement secrètes** du projet Vercel, jamais dans la page ni dans le dépôt. `.vercelignore` exclut `.env*`.
- **Limite par visiteur** : 12 demandes toutes les 10 minutes, pour ne pas épuiser le quota gratuit ; au-delà, la page le dit clairement.
- **Déploiement** : `npx vercel deploy --prod` depuis l'ordinateur. Un workflow GitHub Actions ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) peut aussi le faire, lancé à la main depuis l'onglet Actions, une fois le secret `VERCEL_TOKEN` ajouté au dépôt.

---

## 14. Données et honnêteté

- [data/source/](data/source/) : les JSON fournis par le défi, **intacts**.
- [data/enriched/avis.json](data/enriched/avis.json) : **avis fictifs de démonstration**, étiquetés comme tels. La note et le nombre d'avis affichés sont les vrais chiffres du JSON.
- Les images viennent des URL présentes dans les JSON fournis ; les photos d'accessoires, de leurs pages produit publiques (`src/data/photos-accessoires.ts`).
- Services (atelier, reprise, location), historique et panier : **démo**, étiquetés.
- La colonne « Sur un vélo de route, en général » est un repère de l'équipe, pas une donnée produit.

---

## 15. Limites connues et feuille de route

**Limites**

- La justesse du moteur est **testable**, mais pas encore **démontrée** sur des produits inconnus : le protocole prévoit au moins 3 vrais JSON en aveugle et des juges extérieurs (CDC §5.8).
- La vérification de l'IA prouve l'origine des chiffres, citations et noms, pas la justesse d'une phrase vague sans chiffre ni nom. Le texte du fabricant reste toujours consultable.
- L'import passe par un favori ; le format des pages Decathlon peut changer sans préavis. Le clic sur le favori reste à essayer dans un navigateur classique.
- En offre gratuite, les fournisseurs d'IA peuvent utiliser les questions pour améliorer leurs modèles : à remplacer par un fournisseur sous contrat pour un usage réel.

**Ce qui demande des données réelles**

1. **Vrais avis** avec le profil déclaré de leur auteur, pour que les filtres « Débutants / Confirmés » aient un sens.
2. **Prix, stock et compatibilité des accessoires** cités par le fabricant.
3. **Services** (atelier, montage, location) : absents des JSON fournis.
4. **Motifs de retour** (« mauvaise taille ») pour mesurer l'effet du conseil de taille.
5. **Historique réel**, avec consentement explicite, à la place de l'historique simulé.
6. **Test A/B** décrit dans [docs/plan-de-mesure.md](docs/plan-de-mesure.md).

---

## 16. Équipe et travail en commun

**Équipe**

| Membre | Rôle |
|---|---|
| **Sacha ADRIEN** | Développement, cahier des charges, conception du moteur et de l'IA, vidéo de présentation |
| **Helios NOIRY** | Développement, cahier des charges, conception du moteur et de l'IA, vidéo de présentation |

Projet réalisé à deux, à parts égales : nous avons codé ensemble et rédigé ensemble le cahier des charges et la documentation.

**Contribuer**

1. Créer une branche par fonctionnalité : `git checkout -b ma-fonctionnalite`.
2. Lancer `npm test` avant de pousser. Si le moteur change, modifier **d'abord** `prototype/moteur_v4.py`, puis lancer `npm run golden`.
3. Ouvrir une Pull Request vers `main`.

**Documents** : [analyse du défi](docs/analyse-defi.md) · [cahier des charges](docs/cahier-des-charges.md) · [plan de mesure](docs/plan-de-mesure.md) · [revues](docs/revue-cdc.md)

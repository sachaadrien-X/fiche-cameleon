# Fiche Produit Caméléon

Nuit de l'Info 2026, défi Decathlon « La Description Produit Caméléon (Smart description) ».
**Prototype non officiel**, projet étudiant sans lien avec Decathlon.

**En ligne : https://fiche-cameleon.vercel.app** ([chaussettes](https://fiche-cameleon.vercel.app/produit/chaussettes-rs100) · [vélo](https://fiche-cameleon.vercel.app/produit/velo-grvl-af))

Une seule page produit qui **se recompose** selon le produit et le niveau de l'utilisateur. Le même moteur affiche :
- pour des chaussettes à 3,79 € : points forts, avis, tests qualité, choix du sport ;
- pour un vélo gravel à 1 149,99 € : calculateur de taille, pression des pneus, charge maximale, garantie, accessoires cités par le fabricant…

La page change aussi avec le lecteur, **sans jamais lui demander son niveau** : chaque section montre l'essentiel et replie le détail. Ouvrir un détail technique, ou demander ce que veut dire un mot, fait ajouter par le moteur les cotes par taille ou le lexique, juste après ce qui l'a déclenché.

## Mise en ligne (Vercel)

- Le site statique (`dist/`) et quatre fonctions : `/api/expert`, `/api/resume`, `/api/lecture`, `/api/assistant`. Elles sont générées par `npm run api` (rolldown) depuis `server/api/*.ts` dans `api/*.js`, avec la fiche, les avis de démo et les consignes embarqués ; `npm run build` les régénère.
- La clé d'IA est une variable d'environnement secrète du projet Vercel (`GROQ_API_KEY`, éventuellement `GEMINI_API_KEY` en secours), jamais dans la page ni dans le dépôt. `.vercelignore` exclut `.env*`.
- Limite par visiteur : 12 demandes toutes les 10 minutes et par instance, pour ne pas épuiser le quota gratuit ; au-delà, la page le dit clairement. Résumés et lecture adaptée sont pré-générés : ils fonctionnent même sans clé.
- **Mise à jour automatique** : chaque envoi sur `main` du dépôt GitHub redéploie le site (`.github/workflows/deploy.yml`, secret `VERCEL_TOKEN` du dépôt). À la main : `npx vercel deploy --prod`.
- Code source : https://github.com/sachaadrien-X/fiche-cameleon

## Équipe

- _à compléter avant le rendu (noms et rôles)_

## Lancer le projet

```bash
npm install
```

```bash
npm run dev
```

Ouvrir http://localhost:5173, puis `/produit/chaussettes-rs100` ou `/produit/velo-grvl-af`.

```bash
npm test
```

```bash
npm run build
```

## Ce que fait la page

| Niveau du défi | Réalisation |
|---|---|
| 1. Géométrie variable | La page est **entièrement composée par le moteur** : blocs, ordre et nombre. Trois thèmes (quotidien, polyvalent, technique) choisis par la technicité du produit. Transition animée entre produits et niveaux |
| 2. UX et écosystème | Conseil de taille dans le sélecteur ; taille épuisée expliquée avec les coloris où elle existe. Accessoires cités en cartes « + Ajouter » (noms lus dans la phrase du fabricant). « Faire durer votre vélo » : atelier, pièces, reprise (services **démo**). Calculateur de taille cycliste, avec la règle du fabricant « entre 2 tailles, la plus petite ». Sélecteur de pratique. Pression et charge maximale avec calcul des bagages. Garantie et entretien. Tests qualité |
| 3. Accessibilité | HTML sémantique, lien d'évitement, 100 % clavier, focus visible sur chaque palier. **Contrastes AA testés automatiquement** sur les 3 paliers. Page simplifiée (3 sections), résumé audio, taille du texte, interlignage et police lisible enregistrés localement. Prise en compte de `prefers-reduced-motion` et de `prefers-contrast` |
| 4. Personnalisation | **Niveau déduit de la lecture** (un détail technique ouvert ou une question posée suffit), jamais demandé : le moteur recompose et le bloc manquant s'insère **juste après ce qui l'a déclenché**, marqué « Ajouté pour vous », avec une annonce « Voir / Annuler » ; rien ne disparaît. Réglage de secours : l’assistant « Adapter la page ». **Questions suggérées** dont les réponses sont lues dans la fiche (citations testées mot pour mot). **Conseil de taille** dans le sélecteur de taille, stature mémorisée sur l'appareil. **Question d'usage** (terrain, sport) qui ajuste les conseils. L'écart débutant / expert est garanti par construction. Avis triés par thèmes et par niveau (**avis de démonstration étiquetés**). « Les caractéristiques, en clair » : définition fermée + citation mot pour mot du fabricant, sans aucune promesse inventée |
| Transverse | Panneau **« Comment cette page a été composée »** : ce que le moteur a lu, la décision pour chaque bloc et sa raison, les chemins JSON. La provenance est indiquée sous chaque bloc |

## Le Moteur Caméléon

Il est déterministe et explicable. Son fonctionnement :
1. **Adaptateur** : il lit le JSON Decathlon et en extrait des faits, chacun avec sa valeur, son chemin JSON et sa méthode d'extraction.
2. **Cinq axes** sont calculés à partir de ces faits : technicité, engagement, criticité de la taille, cycle de vie, contexte.
3. **Éligibilité** : un bloc n'est candidat que si une donnée le justifie. Jamais de bloc sans donnée.
4. **Importance** : chaque bloc candidat reçoit un score.
5. **Places réservées au niveau**, puis la **décision de taille** (rendue dans le panneau d'achat, hors budget), puis un **budget de base** de 5 blocs de contenu au-dessus d'un seuil (v4.2).

Les blocs d'achat sont **toujours présents**. Le sélecteur ne propose **que les tailles réellement achetables**. Exemple : sur le vélo, le XXL est marqué « disponible » dans le JSON mais n'a ni magasin ni livraison ; il est donc exclu.

La spécification complète est dans [docs/cahier-des-charges.md](docs/cahier-des-charges.md) (§5).

### Comment on sait qu'il est juste

- **Spécification exécutable** : [prototype/moteur_v4.py](prototype/moteur_v4.py). Le moteur TypeScript ([src/engine/](src/engine/)) en est un port testé **à l'identique** sur les 2 produits, les 6 fixtures de calibration et **300 JSON aléatoires**. Les sorties de référence sont régénérées par `npm run golden`.
- **Contrats** « doit / ne doit pas » par produit et par niveau, écrits à partir des exigences.
- **Invariants stricts** : achat toujours possible si le stock le permet, débutant ≠ expert, aucun bloc sans donnée.
- **Cas métier** sur les vrais JSON : tailles achetables, tout épuisé, vélo de route 28 mm (pas de « pneus larges »), citations présentes mot pour mot.
- **Tests par mutants** (côté Python) : 8 erreurs volontaires injectées, 8 détectées.
- **Stabilité** : même JSON, même page. Une petite variation des données provoque au plus 1,8 % de changements non justifiés.
- **Revue par des juges indépendants**, en trois tours : agent Claude neutre et Codex. Voir [docs/revue-cdc.md](docs/revue-cdc.md).

## Données

- [data/source/](data/source/) : les JSON fournis, **intacts**.
- [data/enriched/avis.json](data/enriched/avis.json) : **avis fictifs de démonstration**, étiquetés comme tels dans la page. La note et le nombre d'avis affichés sont les vrais chiffres du JSON.
- Les images viennent des URL présentes dans les JSON fournis.

## Limites connues

- La justesse du moteur est **testable**, mais pas encore **démontrée** sur des produits inconnus. Le protocole prévoit au moins 3 vrais JSON en aveugle et des juges extérieurs (CDC §5.8).
- Le moteur décide de la mise en page, l'IA ne fait que réécrire ou lire du contenu. Elle sert à quatre endroits, chacun avec un validateur (CDC §6) : la lecture adaptée au niveau, l'analyse des avis, le résumé « D'après votre visite » et l'expert produit. Les blocs pédagogiques (sensations, glossaire) restent rédigés par l'équipe.
- L'IA a besoin d'une clé côté serveur (`.env.local` en local, variables Vercel en ligne). L'import d'un autre produit passe par un favori, parce que Decathlon bloque la lecture de ses pages par un serveur ; le format de ses pages peut changer sans préavis. La vérification prouve l'origine des chiffres, citations et noms, pas la justesse d'une phrase sans chiffre ni nom.
- Le panier est fictif.
- Les avis (et leur tri par IA) sont fictifs. La réécriture par IA est vérifiée sur les chiffres, les noms et le jargon, mais une phrase vague ou approximative sans chiffre ni nom peut passer : le texte du fabricant reste toujours consultable. La colonne « Sur un vélo de route, en général » est un repère de l'équipe, pas une donnée produit.

## Feuille de route

Fait dans le prototype : composition déterministe, adaptation au niveau, historique de démo, résumé et expert IA vérifiés, comparaison « Vous venez de la route ? », avis filtrables (démo), journal de mesure local (`docs/plan-de-mesure.md`).

Ce qui demande des données réelles :

1. **Vrais avis** avec le profil déclaré de leur auteur, pour que les filtres « Débutants / Confirmés » aient un sens.
2. **Prix, stock et compatibilité des accessoires** cités par le fabricant (aujourd'hui seulement des références).
3. **Services** (atelier, montage, location) : absents des JSON fournis.
4. **Motifs de retour** (« mauvaise taille ») pour mesurer l'effet du conseil de taille.
5. **Historique réel** avec consentement explicite, à la place de l'historique simulé.
6. **Test A/B** décrit dans `docs/plan-de-mesure.md`.

## Structure

```
src/engine/    adaptateur, moteur, contrats + tests (golden, métier)
src/blocks/    un composant par bloc du registre
src/ui/        questions suggérées, « Comment cette page a été composée », réglages d'affichage
prototype/     spécification Python, résultats, export des références
docs/          analyse du défi, cahier des charges, revues
```

## Travailler ensemble

1. Créer une branche par fonctionnalité : `git checkout -b ma-fonctionnalite`.
2. Lancer `npm test` avant de pousser. Si le moteur change, modifier **d'abord** `prototype/moteur_v4.py`, puis lancer `npm run golden`.
3. Ouvrir une Pull Request vers `main`.

## Historique et IA encadrée (démo)

- **Historique simulé, désactivé par défaut** (activé par l'adresse : `?historique=route` / `?historique=tennis`). Aucune vraie donnée n'est lue ni envoyée.
- **Détection déterministe** (`src/profil/profil.ts`) : réponses déjà ouvertes sur une fiche voisine, mots des recherches, pratique, niveau de départ, taille d'une commande de la même famille. Pas de recommandation d'autres articles. Chaque adaptation affiche son origine.
- **« D'après votre visite »** remonte en tête les réponses de *cette* fiche qui correspondent, sans les répéter dans les questions suggérées.
- **IA** (`src/ia/`) : elle reformule seulement le dossier de faits en 2 phrases. `verifier()` exige que chaque nombre et chaque citation figurent dans le dossier, refuse les formules promotionnelles et les textes trop longs, et contrôle l'empreinte du dossier ; sinon le texte de l'équipe s'affiche. Textes en cache (`cache.json`, générés par Gemini avec `npm run ia:generer` ; le modèle est indiqué pour chaque texte), dossiers à jour vérifiés par `src/ia/dossiers.test.ts` (`IA_EXPORT=1` pour les réécrire).

### Lecture adaptée et tri des avis par IA

- **« La fiche, à votre niveau »** : l'IA réécrit chaque section du fabricant pour le niveau de lecture. Le débutant obtient une version « expliquée simplement », avec le jargon expliqué entre parenthèses. L'expert obtient une « fiche technique condensée », avec les chiffres exacts. La bascule est instantanée : le moteur choisit le niveau d'après la lecture, ou l'internaute le choisit avec les deux boutons (recliquer revient au texte du fabricant, déjà affiché dans la page). Chaque section est revérifiée dans la page contre sa section d'origine (`src/ia/lecture.ts`). Une section refusée n'est pas réécrite, et le texte du fabricant reste accessible sous chaque section.
- **Avis triés pour vous** : l'IA lit chaque avis (thèmes, profil de l'auteur, terrain, points forts et faibles en extraits exacts, utilité) et rédige une synthèse par thème (`src/ia/avis.ts`). Le tri lui-même est une règle fixe et testée, et chaque avis dit pourquoi il est en tête. Les avis restent fictifs (« Démo »).
- **Génération** : `npm run ia:contenu` (ou `node scripts/ia-contenu.ts lecture velo-grvl-af debutant`). Rien n'entre dans le cache sans passer la vérification. Les tests `src/ia/contenu.test.ts` contrôlent le cache et les pièges : chiffre inventé, marque, texte sans accents, promesse, jargon non expliqué, extrait d'avis inventé.

### Moins de texte : l'essentiel ouvert, le reste en menus

- Les **2 blocs de contenu les mieux notés par le moteur** (score d'importance de la composition) restent ouverts ; les autres blocs choisis s'affichent repliés, en menus à déplier par catégorie. C'est de la présentation : le moteur choisit toujours quels blocs figurent sur la page, rien n'est retiré, et les golden tests ne changent pas. Un bloc ajouté d'après la lecture reste ouvert ; un lien interne (« 137 avis ») ouvre le bloc visé.

### « Adapter la page » : l'assistant qui règle la page à votre place

- **Bouton « Adapter la page »** en bas à droite. On dit (micro) ou on tape ce qu'on veut : « je n'y connais rien », « écris plus gros, je vois mal », « montre-moi les avis », « je roule surtout sur route », « résume-moi le produit ». La réponse est dite à voix haute (désactivable).
- **L'IA traduit, elle ne décide pas** (`src/ia/assistant.ts`) : elle remplit des réglages pris dans des **listes fermées** (niveau, page simplifiée, taille du texte, police lisible, pratique, section à montrer, résumé, question). La page revérifie chaque champ et applique les réglages elle-même (l'ancien menu « Affichage » a été retiré : l'assistant le remplace). Le moteur recompose ensuite la page comme d'habitude. La phrase de confirmation est construite par la page à partir de ce qui a vraiment changé. Sans IA, des mots-clés reconnaissent les demandes courantes. Une question sur le produit part à l'expert, avec la même vérification.
- **« Ce que recommande le fabricant »** n'est plus replié : ce bloc passe en tête du contenu, toujours ouvert.

### Un autre produit Decathlon, à partir de son lien

- **« ＋ Un produit »** dans l'en-tête : on colle le lien d'une fiche Decathlon. Les deux produits de la démo s'ouvrent directement. Pour les autres, la page est composée par **le même moteur**, sans rien coder pour ce produit : photos, prix, coloris, tailles, points forts, repères, garantie, expert, résumé et lecture adaptée par IA.
- **Pourquoi un favori** : decathlon.fr protège ses pages contre la lecture par un serveur (défi anti-robots). On ne contourne pas cette protection. La fiche est lue **dans le navigateur de l'internaute**, sur la page qu'il a lui-même ouverte, par le favori « Voir en Caméléon » : il transmet les données de la page à `/importer` (`postMessage` limité à l'origine Decathlon).
- **Conversion** (`src/import/decathlon.ts`, testée) : les variantes sont lues dans le flux de données de la page, puis converties au format des JSON du défi. Les produits suggérés par Decathlon sont écartés (`itemGroupId`). La fiche reste dans l'onglet (`sessionStorage`) et est envoyée à l'IA avec chaque question. Elle est marquée « Fiche importée », avec un lien vers la page d'origine. Aucun avis de démonstration n'est inventé pour ce produit.
- **Vérifié** sur une vraie fiche (porte-bidon vélo 500 : 7 variantes lues, 3 produits suggérés écartés, conversion en 4 ms, expert qui répond « Non, les vis ne sont pas fournies » en citant la fiche). Le clic sur le favori lui-même reste à essayer dans un navigateur classique.
- **Repères de la fiche** : les caractéristiques structurées (« type de montage : sans vis fournies », « charge maximale : 110 kg ») sont désormais transmises à l'IA et servent aussi à vérifier ses réponses.

### Résumé IA, voix et réponses impossibles

- **« Résumer ce produit avec l'IA »** : 3 à 5 points pour le niveau de lecture, plus 1 à 3 phrases du fabricant mot pour mot (`src/ia/resume.ts`). Pré-générés (`npm run ia:contenu resume`, `src/ia/resume.json`) puis revérifiés dans la page ; à défaut, demandés en direct (`/api/resume`). Contrôles : nombres, marques et citations retrouvés dans la fiche, ni promesse, ni prix, ni mot en capitales, français correct, jargon expliqué pour le débutant.
- **Quand l'IA ne peut pas répondre**, la page le dit en clair : « L'IA ne peut pas répondre à cette question », avec la raison (information absente de la fiche, question sans rapport avec le produit, réponse écartée par la vérification, service injoignable) et une solution de repli.
- **À la voix** : bouton micro à côté du champ de l'expert (reconnaissance vocale du navigateur, en français ; la question part à la fin de la phrase). Le résumé et chaque réponse ont un bouton « Écouter ». Rien n'est enregistré par la page ; sur Chrome, la dictée passe par les serveurs de Google, ce que la page signale. Sans prise en charge (Firefox), le micro n'apparaît pas.

### Seconde vie et réparabilité

- **« Faire durer, réparer, transmettre »** (bloc du cycle de vie, produits durables). Il présente une frise Entretenir → Réparer → Revendre → Recycler, où chaque étape dit d'où vient son contenu : phrase de la fiche, repère général de l'équipe ou service de démo. Il affiche aussi une grille de 5 critères inspirée de l'indice de réparabilité. Ce n'est pas un indice officiel : la grille compte simplement ce que la fiche documente. Viennent ensuite les pièces aux standards répandus repérées dans la fiche (BSA, Center Lock, Flat Mount…), avec la phrase du fabricant, et un emplacement « ce modèle en seconde main » à côté du neuf.
- **Accessoires cités par le fabricant** : photo de chaque référence, relevée sur sa page produit publique (`src/data/photos-accessoires.ts`). La référence 8551979 (valves) n'a plus de page : la carte l'indique au lieu d'afficher une photo devinée.
- **Produits peu durables** (chaussettes) : une ligne « Faire durer », avec l'entretien d'après la fiche et la collecte textile en fin de vie.

### Expert IA (questions libres)

- **Skill `expert-produit`** (`.claude/skills/expert-produit/SKILL.md`) : la source unique des consignes. Il répond d'après la seule fiche, cite mot pour mot, dit « la fiche ne le précise pas » plutôt que deviner, et adapte le vocabulaire au niveau. Le même fichier sert au serveur de la page et à Claude Code (`/expert-produit`).
- **Page** : champ « Demandez à l'expert » sous les questions suggérées. La réponse ne s'affiche que si elle passe `verifierReponse()` (`src/ia/verification.ts`) : chaque nombre prouvé par une citation avec la même unité, aucune marque absente de la fiche, citations retrouvées, conseil général sans chiffre ni marque (affiché à part), pas de promesse. Sinon la page dit qu'elle l'a écartée et pourquoi. 16 questions pièges en test (`src/ia/ia.test.ts`).
- **Fournisseur** : Gemini (`GEMINI_API_KEY`, offre gratuite de Google AI Studio, modèle `GEMINI_MODELE`, par défaut `gemini-flash-latest`) ou Claude (`ANTHROPIC_API_KEY`). Choisi d'après la clé présente, ou forcé par `IA_FOURNISSEUR=gemini|anthropic`. Mêmes consignes, même vérification.
- **Serveur** : `POST /api/expert`, en développement seulement (`vite.config.ts` → `server/ia.ts`), sortie JSON structurée. Gemini : nouvel essai puis modèle de secours plus léger si Google est saturé. Claude : `claude-opus-5-5`, effort `low`, consignes et fiche en cache. La clé reste sur la machine (`.env.local` ou variable d'environnement). Sans clé, la page indique que l'expert est indisponible. En offre gratuite, Google peut utiliser les questions pour améliorer ses modèles : à remplacer par un fournisseur sous contrat pour un usage réel.
- **Scripts** : `npm run ia:fiche velo` (la fiche telle que l'expert la reçoit), `npm run ia:dossiers` puis `npm run ia:generer` (régénère les résumés « D'après votre visite » ; un texte refusé par la vérification n'entre pas dans le cache).

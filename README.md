# Fiche Produit Caméléon

Nuit de l'Info 2026, défi Decathlon « La Description Produit Caméléon (Smart description) ».
**Prototype non officiel**, projet étudiant sans lien avec Decathlon.

Une seule page produit qui **se recompose** selon le produit et le niveau de l'utilisateur. Le même moteur affiche :
- pour des chaussettes à 3,79 € : points forts, avis, tests qualité, choix du sport ;
- pour un vélo gravel à 1 149,99 € : calculateur de taille, pression des pneus, charge maximale, garantie, accessoires cités par le fabricant…

La page change aussi avec le lecteur, **sans jamais lui demander son niveau** : chaque section montre l'essentiel et replie le détail. Ouvrir des détails techniques, ou demander ce que veut dire un mot, fait ajouter par le moteur, en fin de fiche, les cotes par taille ou le lexique.

## Équipe

- _à compléter_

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
| 2. UX et écosystème | Calculateur de taille cycliste, avec la règle du fabricant « entre 2 tailles, la plus petite ». Sélecteur de pratique. Pression et charge maximale avec calcul des bagages. Accessoires cités **avec la phrase du fabricant**. Garantie et entretien. Tests qualité |
| 3. Accessibilité | HTML sémantique, lien d'évitement, 100 % clavier, focus visible sur chaque palier. **Contrastes AA testés automatiquement** sur les 3 paliers. Page simplifiée (3 sections), résumé audio, taille du texte, interlignage et police lisible enregistrés localement. Prise en compte de `prefers-reduced-motion` et de `prefers-contrast` |
| 4. Personnalisation | **Niveau déduit de la lecture** (détails ouverts, questions posées), jamais demandé : le moteur ajoute en fin de fiche les blocs du niveau déduit, sans rien déplacer au-dessus ; réglage de secours dans « Affichage ». **Questions suggérées** dont les réponses sont lues dans la fiche (citations testées mot pour mot). **Conseil de taille** dans le sélecteur de taille, stature mémorisée sur l'appareil. **Question d'usage** (terrain, sport) qui ajuste les conseils. L'écart débutant / expert est garanti par construction. Avis triés par thèmes et par niveau (**avis de démonstration étiquetés**). « Les caractéristiques, en clair » : définition fermée + citation mot pour mot du fabricant, sans aucune promesse inventée |
| Transverse | Panneau **« Comment cette page a été composée »** : ce que le moteur a lu, la décision pour chaque bloc et sa raison, les chemins JSON. La provenance est indiquée sous chaque bloc |

## Le Moteur Caméléon

Il est déterministe et explicable. Son fonctionnement :
1. **Adaptateur** : il lit le JSON Decathlon et en extrait des faits, chacun avec sa valeur, son chemin JSON et sa méthode d'extraction.
2. **Cinq axes** sont calculés à partir de ces faits : technicité, engagement, criticité de la taille, cycle de vie, contexte.
3. **Éligibilité** : un bloc n'est candidat que si une donnée le justifie. Jamais de bloc sans donnée.
4. **Importance** : chaque bloc candidat reçoit un score.
5. **Places réservées au niveau**, puis **budget de base** de 5 blocs au-dessus d'un seuil.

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
- Les textes par niveau sont rédigés par l'équipe à partir des faits. La génération par IA avec validateur (CDC §6) n'est pas branchée.
- Le panier est fictif.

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

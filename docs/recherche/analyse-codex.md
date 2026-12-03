# Analyse UX / e-commerce — « Description Produit Caméléon »

**Périmètre.** Cette analyse s’appuie sur le brief fourni et sur des pages accessibles pendant la recherche. Les fiches et services marchands peuvent évoluer selon le pays, le produit et la date. Les observations décrivent les pages consultées ; les attentes du jury et les recommandations sont des interprétations, pas des critères officiels publiés.

## 1. Ce que le défi demande — et ce que le jury pourrait regarder

Le cœur du défi est de faire varier **la structure et les fonctions de la page selon les besoins du produit**, et non de simplement remplacer une photo, un titre et quelques caractéristiques dans le même gabarit. Une paire de chaussettes appelle une décision rapide : quantité, pointure, confort, résistance. Un vélo technique appelle une aide à la décision plus engageante : taille et position, usage, composants, géométrie, compatibilité, disponibilité et entretien.

Les trois niveaux décrivent probablement une progression :

1. **Adaptation au produit** : les informations prioritaires, les interactions et la mise en page reflètent la catégorie.
2. **Aide à la pratique** : la page aide à choisir, s’équiper, réparer, acheter d’occasion ou se projeter dans une sortie.
3. **Accessibilité et personnalisation** : les contenus deviennent plus faciles à consulter et peuvent s’adapter au niveau de connaissance et aux préférences.

### Attentes implicites plausibles

- **Pertinence avant quantité** : afficher ce qui aide à choisir ce produit, au moment où il faut le choisir.
- **Hiérarchie lisible** : ne pas noyer les informations importantes du vélo dans une longue fiche technique ; ne pas surcharger une fiche chaussettes d’outils superflus.
- **Continuité entre conseil et achat** : le guide de taille, la sélection de variante, le prix et la disponibilité doivent fonctionner ensemble.
- **Confiance** : distinguer les caractéristiques vérifiées, les conseils indicatifs et les contenus générés. Les recommandations de taille ne doivent pas se présenter comme des certitudes.
- **Fidélité à Decathlon** : reprendre l’identité actuelle — notamment le bleu et le symbole Orbite — sans sacrifier la lisibilité ou l’accessibilité. Decathlon présente sa nouvelle identité et son nouveau bleu dans son [dossier officiel de marque](https://www.decathlon.media/Static/dossier-presse/2024/new-identity/v1.7.1/).
- **Démo convaincante** : le jury doit pouvoir passer d’un produit à l’autre et constater immédiatement la métamorphose, plutôt que devoir la chercher dans plusieurs écrans.

### Pièges à éviter

- Construire **deux pages indépendantes**, sans démontrer que l’interface est pilotée par les données produit.
- Faire une interface spectaculaire dont les fonctions sont factices : tailles sans logique, accessoires incompatibles, ou disponibilité inventée.
- Assimiler « adaptatif » à « IA ». Le moteur peut être déterministe et pourtant produire une expérience réellement adaptée.
- Mettre des caractéristiques techniques sans expliquer ce qu’elles changent pour la pratique.
- Ajouter des bonus qui restent décoratifs : un bouton audio qui ne lit rien, un mode épuré qui cache des commandes, ou une personnalisation qui ne modifie que le titre.
- Reprendre des chiffres ou des données produits sans source claire. La base JSON fournie doit rester la source de vérité pour la démo ; les contenus ajoutés devraient être explicitement présentés comme enrichissements ou données fictives.

**Incertitude :** je n’ai trouvé aucune grille publique détaillant la notation du défi. Les attentes ci-dessus sont déduites des niveaux, du rendu demandé et des exemples de fonctionnalités cités dans le brief.

## 2. Decathlon.fr aujourd’hui : une base riche, mais répartie entre plusieurs surfaces

Les pages consultées montrent que Decathlon dispose déjà de nombreux éléments utiles pour cette vision.

### Chaussettes : choix rapide et bénéfices concrets

La fiche des [chaussettes de randonnée Hike 100](https://www.decathlon.fr/p/chaussette-hike-100-low-marine-lot-de-2-paires/_/R-p-334386?c=BLEU) présente le lot de deux paires, les pointures, un guide des tailles, une indication « taille normalement », des avis et des bénéfices comme le confort, l’évacuation de la transpiration et la résistance. La composition et les conseils d’entretien figurent plus bas dans la page.

C’est déjà proche d’une fiche utile à une décision simple. Une adaptation caméléon pourrait encore mieux mettre en avant le **nombre de paires, le coût par paire, la pointure et les propriétés vraiment pertinentes à l’usage**, en reléguant les caractéristiques secondaires.

### Vélo gravel : de la richesse technique, mais dispersée

Decathlon publie des pages d’aide détaillées. Son [guide de choix de taille vélo](https://www.decathlon.fr/c/htc/comment-choisir-la-taille-de-son-velo-adulte_e0d13755-425e-41b3-a707-0ad27770fd54) explique que les règles diffèrent selon la pratique, aborde l’entrejambe, les tailles intermédiaires et la position. La page SAV du [Van Rysel GRVL AF Discover](https://support.decathlon.fr/grvl-af-discover) couvre le montage, le rodage des freins, la pression des pneus, les pièces et l’entretien.

Les services existent aussi hors de la fiche : [Seconde Vie](https://www.decathlon.fr/circularity/second-life) présente les produits d’occasion et leur état, tandis que le [service réparation](https://www.decathlon.fr/circularity/repair) oriente vers le diagnostic, l’atelier et les pièces.

### Limite observée par rapport au défi

Le problème n’est donc pas l’absence totale de contenu. C’est plutôt **la séparation entre la décision d’achat, le conseil pratique et le cycle de vie**. Les réponses utiles peuvent demander d’ouvrir un guide, une page SAV ou un service distinct. Le défi invite à rapprocher ces informations du contexte du produit et de la question du client.

Cette appréciation reste fondée sur les pages consultées, et ne prétend pas décrire toutes les variantes de fiches Decathlon, tous les parcours de compte ou toutes les expériences en magasin.

## 3. Benchmark : 9 exemples réutilisables

| Entreprise | Élément observé et implémentation UX | Ce qu’une équipe peut reprendre |
|---|---|---|
| **Decathlon** | La fiche Hike 100 associe choix de pointure, indication de coupe, lot, bénéfices produit et avis. Des guides vélo, pages SAV, réparation et Seconde Vie complètent les fiches. [Chaussettes](https://www.decathlon.fr/p/chaussette-hike-100-low-marine-lot-de-2-paires/_/R-p-334386?c=BLEU), [guide vélo](https://www.decathlon.fr/c/htc/comment-choisir-la-taille-de-son-velo-adulte_e0d13755-425e-41b3-a707-0ad27770fd54), [réparation](https://www.decathlon.fr/circularity/repair). | Réunir les informations déjà disponibles autour de la décision, plutôt que réécrire des données sans valeur ajoutée. |
| **Rapha** | Guide de taille dans la fiche, repères par type de coupe, mesures et outil « Find my size ». Rapha indique aussi l’intégration de **True Fit**, qui utilise un profil et des achats antérieurs pour recommander une taille. [Guide produit](https://www.rapha.cc/gb/en/help/articles/550-rapha-sizing-and-fit-guide), [aide True Fit](https://support.rapha.cc/en/articles/518-how-to-find-your-rapha-size). | Un petit formulaire contextuel peut être plus utile qu’un tableau isolé. Pour la démo, demander deux mesures et afficher le raisonnement est faisable sans prétendre reproduire True Fit. |
| **Trek** | Le **Size Finder** accompagne le choix d’un vélo ; la page produit peut présenter un schéma et un tableau de géométrie avec reach, stack, empattement, etc. [Guide tailles](https://www.trekbikes.com/us/en_US/mountain_buyers_guide/size/), [exemple de fiche et géométrie](https://www.trekbikes.com/us/en_US/%E8%87%AA%E8%A1%8C%E8%BD%A6/%E5%B1%B1%E5%9C%B0%E8%BD%A6/%E5%B1%B1%E9%81%93%E5%B1%B1%E5%9C%B0%E8%BD%A6/fuel-ex/f/F360/fuel-ex-9-xt/79590/). | Afficher un schéma annoté et une comparaison de tailles avec des explications en langage courant. |
| **Specialized** | **S-Sizing** permet de choisir selon la taille du cycliste mais aussi le comportement recherché. Le Geometry Finder rend les réglages et mesures consultables selon taille, terrain et préférences. [S-Sizing](https://www.specialized.com/us/en/s-sizing), [Geometry Finder](https://www.specialized.com/us/en/app/turbo-levo-geometry?hp=1&ht=1&ws=0). | Faire traduire une préférence — maniabilité ou stabilité — en compromis explicite. Pour un gravel, on peut proposer un comparateur simple si les données sont présentes. |
| **Patagonia** | Le parcours **Worn Wear** relie réparation en magasin ou par courrier, tutoriels de réparation et reprise d’articles. [Réparations et guides](https://www.patagonia.com/returns-old-2.html), [formulaire de réparation](https://www.patagonia.com/start-repair/). | Intégrer la réparabilité et le service après-vente dans le parcours produit, avec une prochaine étape concrète plutôt qu’un badge isolé. |
| **IKEA** | **IKEA Kreativ** permet de photographier ou scanner un espace, d’effacer des éléments et de placer des produits dans une mise en situation. Le scan 3D complet dépend du LiDAR ; le web permet aussi de construire une pièce avec ses dimensions. [Présentation et démarrage](https://www.ikea.com/us/en/customer-service/knowledge/articles/982f84a7-5941-45a8-a34a-1727c57dcc7f.html), [détails du scan](https://www.ikea.com/us/en/customer-service/knowledge/articles/e86d70g6-3673-4306-b373-20f7cg7fd5ed.html). | Donner à voir le produit dans son contexte. Pour une nuit, une illustration statique ou un choix de terrain est beaucoup plus réaliste qu’une expérience AR. |
| **Amazon** | Les **Review Highlights** résument les thèmes récurrents, puis laissent ouvrir les avis associés à un aspect. Amazon dit s’appuyer sur les avis écrits de produits achetés et n’afficher un résumé que lorsque plusieurs clients partagent une opinion. [Fonctionnement des résumés](https://www.aboutamazon.com/news/retail/amazon-ai-generated-review-highlights), [avis et filtres](https://www.aboutamazon.com/news/retail/amazon-customer-reviews-star-ratings). | Résumer les avis par thèmes, mais relier chaque thème aux avis sources. Pour une démo sans modèle génératif, préparer un résumé éditorial et afficher les avis correspondants. |
| **Amazon** | **Hear the Highlights** est une synthèse audio de contenus produit, avis et autres informations ; Amazon indique des scripts générés à partir de ces sources par des modèles de langage. [Annonce et fonctionnement](https://www.aboutamazon.com/news/retail/amazon-ai-shopping-features-hear-the-highlights). | Pour une équipe étudiante, le navigateur peut lire un texte déjà affiché. Il faut donner accès au texte équivalent et aux commandes lecture/pause. |
| **Adidas** | Sa politique de confidentialité décrit des widgets de recommandation de taille utilisant des algorithmes de machine learning et des données de taille et d’achat, fournis par un tiers. [Politique de confidentialité](https://www.adidas.com/kw/en/privacy-policy.html). | C’est un exemple utile d’une personnalisation qui s’appuie sur des données structurées et un service spécialisé. Le copier en une nuit n’est ni nécessaire ni réaliste. |

### Repères pour l’accessibilité

Ce benchmark n’identifie pas un marchand unique comme référence complète sur un « mode accessibilité adaptatif ». Pour les exigences de base, la référence normative est **WCAG 2.2** : accès clavier, focus visible, contrastes et autres critères de contenu accessible. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/). Pour la synthèse vocale côté navigateur, l’API **SpeechSynthesis** de Web Speech est documentée par MDN, avec une disponibilité qui dépend du navigateur et des voix installées : [MDN SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis).

## 4. Implémentation conseillée pour une nuit

### Modéliser les différences dans les données

Utiliser un schéma partagé pour les informations communes, puis des blocs propres aux familles de produits. Par exemple :

```json
{
  "id": "produit-exemple",
  "category": "bike",
  "name": "...",
  "price": "...",
  "images": [],
  "variants": [],
  "benefits": [],
  "reviews": [],
  "bikeData": {
    "geometry": [],
    "components": [],
    "fitGuide": {},
    "serviceLinks": []
  }
}
```

Pour les chaussettes, `category: "socks"` pourrait activer des champs comme le nombre de paires, les tailles, les matières, la résistance et l’usage. Les données absentes doivent masquer le bloc correspondant, plutôt que générer une valeur de remplacement.

### Construire une page commune avec des modules conditionnels

Garder un socle partagé — navigation, identité, images, titre, prix, avis, achat — et composer le reste selon `category` ou selon les blocs de données disponibles. Prévoir des composants sémantiques réutilisables, par exemple `SizeSelector`, `FitGuide`, `GeometryPanel`, `CareAndRepair`, `ReviewThemes`.

C’est une implémentation raisonnable d’une **page à géométrie variable** : l’ordre, la densité et les modules changent, au lieu de créer un gabarit monolithique rempli de champs inutiles.

### Prioriser les fonctions de la démo

Pour la nuit, viser un chemin de démonstration complet sur les deux produits :

- **Chaussettes** : choix de pointure, lot, coût par paire, trois bénéfices et avis par thème.
- **Vélo** : explication de l’usage, sélecteur de taille avec entrées simples, mini-tableau géométrique si les données sont disponibles, accessoires déclarés compatibles et raccourci vers entretien/réparation.
- **Transversal** : commande « niveau débutant / expert », mode lecture épurée, taille de texte réglable, contrôles clavier et synthèse vocale.

Les interactions doivent fonctionner au clavier et garder un focus visible. Les commandes et boutons doivent avoir des libellés accessibles, et le mode épuré ne doit pas supprimer une information essentielle à l’achat. WCAG 2.2 est un référentiel utile pour cadrer ces choix ; la conformité ne se prouve pas simplement en ajoutant quelques boutons.

### IA contextuelle sans chatbot

Une solution crédible en une nuit consiste à conserver des **contenus rédigés ou générés à l’avance**, organisés par niveau : résumé novice, détails expert, explication des composants. Le contrôle de niveau change effectivement le contenu affiché. Si du texte est généré en direct, il faut le limiter aux données disponibles, éviter d’inventer des spécifications et rendre visible la source des faits.

Pour le tri des avis, classer des avis fournis dans le JSON selon des thèmes simples, ou créer des étiquettes éditoriales vérifiables. Un résumé inventé à partir d’avis absents serait trompeur.

## 5. Cinq idées pour se différencier

1. **Une bascule de niveau qui change vraiment la page** : un débutant voit les bénéfices et le vocabulaire expliqué ; un expert accède aux mesures, composants et détails.
2. **Un conseil de taille expliqué, avec ses limites** : afficher la recommandation et les données qui l’ont produite. Pour un vélo, signaler qu’une taille indicative ne remplace pas un essai ou un réglage personnalisé.
3. **Des caractéristiques traduites en sensations et en usages** : relier une mesure ou un composant du vélo à la stabilité, au confort ou au type de terrain, au lieu de laisser une table technique seule.
4. **Un “kit pour la sortie” contextuel** : proposer des accessoires réellement compatibles en fonction du terrain choisi, avec la raison de chaque proposition.
5. **Un mode léger et accessible, utilisable au clavier et à l’oral** : lecture épurée, contraste contrôlé, typographie ajustable et bouton de synthèse vocale, sans supprimer les commandes essentielles.

La proposition la plus cohérente est de faire sentir une idée simple : **Decathlon connaît déjà le produit, sa pratique et ses services ; la fiche caméléon rassemble les bons éléments au bon moment, sous une forme adaptée au sportif et à son niveau**.
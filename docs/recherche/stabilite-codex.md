## 1. La mesure actuelle est-elle la bonne ?

**[MESURÉ]** `sensibilite()` perturbe simultanément les paramètres continus **et** les multiplicateurs de blocs, puis compare les pages à la configuration de référence. Elle trouve 41,6 % de pages différentes et 5,2 % avec plus d’un échange. Elle explore aussi séparément `n_base` : 34,4 % de pages changent à 4 places, 15,6 % à 6. J’ai relancé `python3 -I prototype/moteur_v4.py` : ces chiffres et les vérifications annoncées sont reproductibles, dont **8 mutants détectés sur 8**.

**[OPINION]** C’est un test de robustesse des réglages, pas une mesure directe de stabilité utilisateur. Les réglages étant gelés par empreinte, leur variation simultanée de ±20 % ne décrit pas une évolution normale des pages en production. Elle montre plutôt que certaines pages dépendent de choix de réglage proches. Modifier tous les poids à la fois est en outre un scénario large, difficile à interpréter : il ne permet pas de savoir quel changement a provoqué une bascule.

Je mesurerais séparément :

1. **Stabilité de service à configuration gelée** : même JSON et même empreinte → même page, **100 %** des répétitions. C’est une exigence de déterminisme, pas un score de sensibilité.
2. **Stabilité aux petites variations de données** : un changement réaliste à la fois, pages comparées par vue. Seuil de départ défendable : **au plus 10 % des vues changent de blocs** pour une modification qui ne change pas le sens métier, et aucune variation d’avis ou de prix ne doit faire apparaître un bloc sans rapport. À évaluer sur un jeu plus large que ces huit produits.
3. **Pertinence des bascules** : pour chaque changement de blocs, vérifier s’il suit une donnée qui justifie ce changement. Une page qui change parce qu’une nouvelle fonctionnalité rend les composants plus pertinents n’est pas nécessairement instable.

Sur les huit produits actuels, j’ai simulé séparément ±10 % sur le prix, un avis de plus et une fonctionnalité de plus, sur les quatre vues. **[MESURÉ]** Le prix ±10 % et l’avis +1 ne changent aucune page ; la fonctionnalité +1 change 3 vues sur 4 pour la gourde et 2 sur 4 pour la chambre à air, les six autres produits ne changent pas. Cette simulation modifie les faits déjà adaptés, et non le JSON source complet ; elle isole l’effet du nombre de fonctionnalités, sans prétendre couvrir les variations de texte ou de catégories.

## 2. D’où vient l’instabilité ?

**[MESURÉ]** Les exemples ci-dessous viennent des scores et pages de référence exécutés.

| Mécanisme | Cas observé | Conséquence |
|---|---|---|
| Budget de base saturé | Vélo : cinq blocs de base retenus ; `AvisParThemes` (0,757), `TestsQualite` (0,446) et `BeneficesSimples` (0,400) sont écartés. | Un faible déplacement de score peut changer le bloc en bordure, même si les candidats restent pertinents. Le vélo montre aussi la saturation : plusieurs scores valent 1, et l’ordre du registre départage les égalités. |
| Seuil τ = 0,4 | Chambre à air : T = 0,402 ; `BeneficesSimples` vaut 0,598 et `BeneficesExpliques` apparaît en débutant. Chaussures : `SelecteurContexte` vaut 0,200 et reste sous τ. | Les changements de paramètres qui déplacent un score autour de τ peuvent modifier l’éligibilité à la sélection. Les égalités exactes à 0,4 sont acceptées (`score < τ` est le rejet). |
| Seuils de niveau T | Chambre à air : T = 0,402, juste au-dessus de T₁ = 0,4. Tente : T = 0,732, près de T₂ = 0,7. Gourde : T = 0,364, sous T₁. | Une petite variation de T peut changer le nombre de places réservées au niveau. C’est particulièrement visible près de T₁ et T₂. |
| Scores plafonnés à 1 | Vélo : calculateur et sélecteur à 1 ; réglages à 0,970, cycle de vie à 0,969. | Le plafond crée des égalités ou quasi-égalités ; le départage stable par ordre du registre devient déterminant. Il stabilise aussi certains scores déjà plafonnés. |

**[OPINION]** L’égalité n’est pas un défaut si la règle de départage est stable, explicite et assumée. Le défaut serait de traiter une différence minuscule comme une différence de pertinence importante, ou de laisser le départage dépendre accidentellement de l’ordre des données. Dans ce moteur, le départage par ordre du registre est déterministe, mais sa signification éditoriale mérite d’être documentée.

## 3. Changements concrets et effets mesurés

Les chiffres ci-dessous mesurent les propositions que l’on peut évaluer directement avec le code et les données actuels. Je n’ai pas modifié le moteur : les variantes de sélection ci-dessous ne sont donc pas des résultats « après » mesurés.

| Proposition | Règle ou pseudo-code | Effet mesuré / limite |
|---|---|---|
| **1. Remplacer le chiffre global par deux mesures séparées** | Publier, d’une part, la stabilité à empreinte gelée ; d’autre part, les bascules par petites perturbations de données. `taux = vues dont l’ensemble des blocs diffère / vues perturbées`. | **[MESURÉ]** Sur les perturbations isolées testées : prix ±10 % = 0/32 vues ; avis +1 = 0/32 ; fonctionnalité +1 = 5/32, concentrées sur la gourde et la chambre à air. Ce n’est pas un remplacement de l’algorithme, mais c’est une mesure plus proche du comportement utilisateur. |
| **2. Rendre les bascules de frontière visibles dans le rapport** | Conserver les pages, mais publier pour chaque vue la marge au seuil et à la frontière : `m_tau = score − τ` ; `m_budget = score dernier retenu − score premier écarté` ; `m_niveau = |T − T₁|` ou `|T − T₂|`. | **[MESURÉ]** Le rapport actuel signale déjà des blocs marginaux. Le vélo fournit l’exemple concret du budget saturé ; chambre à air et tente exposent les marges de niveau. Le code de sensibilité ne donne pas les scores min/max par tirage : je ne peux donc pas chiffrer un « après » sans instrumenter le moteur. |
| **3. Garder un départage déterministe, mais le nommer et le tester comme règle produit** | En cas d’égalité après clamp : `(-score, priorité_explicite[bloc])`. Fixer et documenter `priorité_explicite`, au lieu de faire dépendre la règle de la position dans `REGISTRE`. | **[MESURÉ]** Le départage actuel est déjà déterministe par index ; aucun essai exécuté ne montre qu’un départage explicite réduirait le 41,6 %. Il ne faut donc pas lui attribuer un gain mesuré. Les égalités à 1 du vélo en font néanmoins un cas à couvrir. |
| **4. Ne pas ajouter d’hystérésis au rendu stateless sans état utilisateur** | Si deux recalculs sont possibles, conserver le choix précédent seulement si le nouveau candidat ne le dépasse pas d’une marge définie ; sinon appliquer le classement normal. | **[OPINION]** Ce correctif peut éviter des oscillations lors d’actualisations répétées, mais la page est composée depuis un JSON et des réglages fixes : l’hystérésis nécessiterait de conserver un état antérieur. Elle ne s’applique pas au cas mesuré ici et pourrait masquer une vraie évolution des données. Je ne la recommande pas pour ce moteur sans besoin de recalcul en continu. |

**Contrats, invariants et diversité.** **[MESURÉ]** Dans le moteur actuel, contrats respectés, zéro échec d’invariants ou d’oracle sur les produits et fixtures, mutants à **8/8**. Aucune variante d’algorithme n’ayant été appliquée, je ne peux pas affirmer ces résultats pour un « après » hypothétique ; ils devront être recontrôlés avant d’adopter un changement de sélection.

La diversité de référence montre pourquoi une stabilisation brutale serait risquée :

| Mesure sur les 8 produits | Résultat actuel |
|---|---:|
| Blocs différents débutant ↔ expert, moyenne (distance symétrique) | **2,6** |
| Blocs différents entre produits, débutant, moyenne par paire | **4,7** |
| Blocs différents entre produits, neutre, moyenne par paire | **5,0** |
| Blocs différents entre produits, expert, moyenne par paire | **4,5** |

La distance débutant ↔ expert vaut zéro pour les chaussettes et la gourde, mais atteint 5 pour la tente et 4 pour le vélo. Rendre toutes les pages semblables ferait baisser le taux de changement, mais effacerait aussi cette adaptation utile.

## Recommandation

1. **[OPINION]** Garder le 41,6 % comme diagnostic de sensibilité aux réglages, pas comme indicateur principal de stabilité utilisateur.
2. Mesurer séparément le déterminisme à empreinte gelée et les perturbations de données réalistes ; viser **≤ 10 %** de vues modifiées pour les changements non substantiels.
3. Avant de modifier les seuils ou le budget, instrumenter les marges de sélection et vérifier contrats, invariants, mutants et diversité sur un jeu plus large.
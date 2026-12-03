# Plan de mesure : prouver que la fiche caméléon aide

Le prototype ne mesure rien en vrai : il n'a ni trafic ni ventes. Ce document décrit le test qu'on mènerait en production, et ce qu'on compterait. Dans la démo, ces événements s'affichent dans « Coulisses → Journal de mesure ». Ils restent dans l'onglet et rien n'est envoyé (`src/mesure/journal.ts`).

## Hypothèses

1. Une page adaptée au niveau de l'internaute fait **plus d'ajouts au panier** qu'une fiche fixe.
2. Le conseil de taille, éventuellement prérempli d'après une commande passée, fait **moins de retours pour mauvaise taille**.
3. L'expert IA vérifié **répond aux questions** que la fiche ne mettait pas en avant, **sans affirmation fausse**.

## Test A/B

| | Groupe A (témoin) | Groupe B (caméléon) |
|---|---|---|
| Page | Fiche actuelle, même ordre pour tous | Page composée par le moteur, adaptation au niveau, « D'après votre visite » si l'internaute l'accepte |
| Répartition | 50 % des visites, tirage par visiteur | 50 % |
| Durée | 4 semaines au moins, pour couvrir les jours de semaine et les week-ends | idem |

## Indicateurs

| Indicateur | Événement du journal | Décision |
|---|---|---|
| Taux d'ajout au panier | `ajout_panier` / visites | Indicateur principal |
| Taille choisie dès la première visite | `taille_choisie` | Indicateur secondaire |
| Retours pour mauvaise taille à 30 jours | (données de retour, hors prototype) | Indicateur principal pour le vélo |
| Questions posées à l'expert | `expert_affichee` + `expert_ecartee` + `expert_sans_reponse` | Usage |
| Part des réponses écartées | `expert_ecartee` / questions | Garde-fou : au-delà de 10 %, on revoit le skill ou le modèle |
| Réponses « la fiche ne le précise pas » | `expert_affichee` avec le détail « hors fiche » | Liste des manques de la fiche à transmettre aux équipes produit |
| Adaptations déclenchées | `adaptation` | Vérifie que l'adaptation se déclenche sans gêner |

Garde-fous : pas de baisse du taux de conversion final ni hausse des contacts au service client dans le groupe B.

## Ce qui exige des données réelles

- **Avis** : les textes sont fictifs (étiquetés « Démo »). Les filtres par profil n'auront de sens qu'avec les vrais avis et le profil déclaré par leurs auteurs.
- **Retours produits** : le motif « mauvaise taille » n'existe pas dans les JSON fournis.
- **Prix et stock des accessoires** : seules les références citées par le fabricant sont connues.
- **Historique** : il est simulé. En production, il faudrait le consentement explicite de l'internaute (RGPD) et les données de son compte.
- **Services** (atelier, montage, location) : absents des données.

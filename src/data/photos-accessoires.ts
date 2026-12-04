/**
 * Photos des accessoires cités par le fabricant (références à 7 chiffres de la fiche).
 * Les JSON du défi n'en contiennent pas : chaque photo a été relevée à la main sur la page produit publique
 * correspondant à la référence (même numéro de modèle « m<ref> » dans l'URL), le 04/12/2026.
 * Une référence dont la page n'existe plus n'a pas de photo : on n'en devine pas une.
 */
export type PhotoAccessoire = { url: string; page: string };

export const PHOTOS_ACCESSOIRES: Record<string, PhotoAccessoire> = {
  "8486947": {
    url: "https://contents.mediadecathlon.com/p2736287/k$f96ad6d107b9b3c3c611b9a7bc48529e/picture.jpg",
    page: "https://www.decathlon.fr/p/protection-transparent-cadre-velo/143125/m8486947",
  },
  "8363393": {
    url: "https://contents.mediadecathlon.com/p830323/k$1c1b118c56f67faf5fff00be53fec619/picture.jpg",
    page: "https://www.decathlon.fr/p/liquide-preventif-pour-pneu-velo-protect-air-max-tubeless-1l/X8363393/m8363393",
  },
  // 8551979 (valves) : la page produit redirige vers une catégorie (référence plus en vente en France) : pas de photo.
};

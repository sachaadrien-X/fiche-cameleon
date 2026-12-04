/**
 * Voix, pour les personnes malvoyantes ou qui préfèrent parler :
 * - dicter une question (reconnaissance vocale du navigateur, en français) ;
 * - écouter une réponse ou un résumé (synthèse vocale du navigateur).
 * Rien n'est enregistré par la page. Attention : selon le navigateur, la reconnaissance vocale passe par un service
 * en ligne (Chrome envoie l'audio aux serveurs de Google) ; la page le signale à côté du bouton.
 */
type Reconnaissance = {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};

const Classe = (): (new () => Reconnaissance) | undefined =>
  typeof window === "undefined" ? undefined
    : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Reconnaissance) | undefined;

export const dicteeDisponible = () => !!Classe();
export const lectureDisponible = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Écoute une question. `partiel` reçoit le texte au fil de la dictée ; `fin` le texte final (vide si rien compris). */
export function dicter({ partiel, fin, erreur }: { partiel: (t: string) => void; fin: (t: string) => void; erreur: (message: string) => void }): () => void {
  const C = Classe();
  if (!C) { erreur("La dictée vocale n'est pas prise en charge par ce navigateur."); return () => {}; }
  const r = new C();
  r.lang = "fr-FR";
  r.interimResults = true;
  r.maxAlternatives = 1;
  r.continuous = false;
  let texte = "";
  r.onresult = (e) => {
    texte = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim();
    partiel(texte);
  };
  r.onerror = (e) => {
    const m: Record<string, string> = {
      "not-allowed": "Le micro est bloqué. Autorisez-le dans le navigateur, puis réessayez.",
      "service-not-allowed": "Le micro est bloqué. Autorisez-le dans le navigateur, puis réessayez.",
      "no-speech": "Aucune parole entendue. Réessayez en parlant près du micro.",
      "audio-capture": "Aucun micro détecté.",
      network: "La dictée a besoin d'une connexion internet sur ce navigateur.",
    };
    if (e.error !== "aborted") erreur(m[e.error] ?? "La dictée n'a pas fonctionné. Réessayez ou tapez la question.");
  };
  r.onend = () => fin(texte);
  r.start();
  return () => r.stop();
}

/** Lit un texte à voix haute, en français. Renvoie de quoi l'arrêter. */
export function lireAVoixHaute(texte: string, auBout?: () => void): () => void {
  if (!lectureDisponible()) return () => {};
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = "fr-FR";
  const voix = speechSynthesis.getVoices().find((v) => v.lang?.startsWith("fr"));
  if (voix) u.voice = voix;
  u.onend = () => auBout?.();
  u.onerror = () => auBout?.();
  speechSynthesis.speak(u);
  return () => { speechSynthesis.cancel(); auBout?.(); };
}

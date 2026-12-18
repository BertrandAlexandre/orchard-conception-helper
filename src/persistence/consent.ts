/**
 * Choix de l'utilisateur pour les cookies et le stockage du navigateur.
 *
 * L'accord comme le refus sont mémorisés 6 mois dans le cookie `orchard-consent`,
 * comme le recommande la CNIL. Ce cookie, qui ne sert qu'à retenir le choix,
 * est dispensé de consentement : il est donc écrit même après un refus.
 */

export type Consent = 'accepted' | 'refused';

const COOKIE_NAME = 'orchard-consent';

/** 6 mois. */
const MAX_AGE_SECONDS = 183 * 24 * 60 * 60;

/** Choix mémorisé, ou `null` si l'utilisateur n'a pas encore répondu ou si son choix a expiré. */
export function readConsent(): Consent | null {
  const value = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
  return value === 'accepted' || value === 'refused' ? value : null;
}

/** Vrai si l'utilisateur a accepté les cookies. */
export function hasConsent(): boolean {
  return readConsent() === 'accepted';
}

export function saveConsent(consent: Consent): void {
  document.cookie = `${COOKIE_NAME}=${consent}; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax`;
}

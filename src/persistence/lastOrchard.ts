/**
 * Mémorise dans le navigateur le dernier verger ouvert, sous sa forme encodée pour l'URL.
 * Rien n'est lu ni écrit sans l'accord de l'utilisateur pour les cookies.
 */
import { hasConsent } from './consent';

const STORAGE_KEY = 'orchard-last';

// L'accès au stockage peut lever une erreur s'il est bloqué ou plein : l'application
// fonctionne alors normalement, mais sans cette reprise.

/** Verger encodé, ou une chaîne vide s'il n'y en a pas. */
export function readLastOrchard(): string {
  if (!hasConsent()) return '';
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Une chaîne vide (verger vidé) efface le verger mémorisé. */
export function saveLastOrchard(encoded: string): void {
  if (!hasConsent()) return;
  try {
    if (encoded) localStorage.setItem(STORAGE_KEY, encoded);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Voir ci-dessus.
  }
}

/** Efface le verger mémorisé, par exemple après un refus des cookies. */
export function clearLastOrchard(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Voir ci-dessus.
  }
}

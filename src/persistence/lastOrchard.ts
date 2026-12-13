/** Mémorise dans le navigateur le dernier verger ouvert, sous sa forme encodée pour l'URL. */

const STORAGE_KEY = 'orchard-last';

// L'accès au stockage peut lever une erreur s'il est bloqué ou plein : l'application
// fonctionne alors normalement, mais sans cette reprise.

/** Verger encodé, ou une chaîne vide s'il n'y en a pas. */
export function readLastOrchard(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Une chaîne vide (verger vidé) efface le verger mémorisé. */
export function saveLastOrchard(encoded: string): void {
  try {
    if (encoded) localStorage.setItem(STORAGE_KEY, encoded);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Voir ci-dessus.
  }
}

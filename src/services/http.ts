/** Requêtes vers les services de l'IGN. */

const TIMEOUT_MS = 5000;
const ATTEMPTS = 4;
/** Pause entre deux tentatives : les erreurs passagères durent souvent quelques instants. */
const RETRY_DELAY_MS = 700;

/**
 * Télécharge une ressource et la convertit avec `read`.
 *
 * Les serveurs de l'IGN laissent parfois une requête sans réponse, ou
 * s'interrompent au milieu : on l'abandonne après un délai et on recommence.
 * Lève une erreur si toutes les tentatives échouent.
 */
export async function fetchWithRetry<T>(
  url: string,
  read: (response: Response) => Promise<T>,
  attempts = ATTEMPTS,
): Promise<T> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Réponse ${response.status} du service IGN`);
    // La lecture fait partie de la tentative : elle peut aussi rester bloquée.
    return await read(response);
  } catch (error) {
    if (attempts <= 1) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return fetchWithRetry(url, read, attempts - 1);
  }
}

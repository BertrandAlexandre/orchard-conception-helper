/** Sauvegarde du verger dans la partie « # » de l'URL, qui n'est jamais envoyée au serveur. */
import { EMPTY_ORCHARD } from '../domain/orchard';
import type { Orchard } from '../domain/types';
import { readLastOrchard, saveLastOrchard } from './lastOrchard';
import { decodeOrchard, encodeOrchard } from './orchardCodec';

/**
 * Lit le verger de l'URL. À la racine du site, reprend le dernier verger ouvert et
 * rétablit son URL. Lève une erreur si le lien est illisible.
 */
export function readOrchardFromUrl(): Orchard {
  const encoded = location.hash.slice(1);
  if (!encoded) return restoreLastOrchard();
  const orchard = decodeOrchard(encoded);
  saveLastOrchard(encoded);
  return orchard;
}

function restoreLastOrchard(): Orchard {
  const encoded = readLastOrchard();
  try {
    const orchard = decodeOrchard(encoded);
    if (encoded) history.replaceState(null, '', `#${encoded}`);
    return orchard;
  } catch {
    // Illisible : on l'oublie, sinon l'erreur reviendrait à chaque visite.
    saveLastOrchard('');
    return EMPTY_ORCHARD;
  }
}

/**
 * Remplace l'URL sans créer d'entrée dans l'historique du navigateur :
 * l'annulation est gérée par l'application.
 */
export function writeOrchardToUrl(orchard: Orchard): void {
  const encoded = encodeOrchard(orchard);
  saveLastOrchard(encoded);
  history.replaceState(null, '', encoded ? `#${encoded}` : location.pathname + location.search);
}

/** Prévient quand l'utilisateur colle un autre lien dans le même onglet. */
export function onUrlChange(listener: () => void): void {
  // `replaceState` ne déclenche pas cet événement : seules les actions de l'utilisateur comptent.
  window.addEventListener('hashchange', listener);
}

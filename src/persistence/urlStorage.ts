/** Sauvegarde du verger dans la partie « # » de l'URL, qui n'est jamais envoyée au serveur. */
import type { Orchard } from '../domain/types';
import { decodeOrchard, encodeOrchard } from './orchardCodec';

/** Lève une erreur si le lien est illisible. */
export function readOrchardFromUrl(): Orchard {
  return decodeOrchard(location.hash.slice(1));
}

/**
 * Remplace l'URL sans créer d'entrée dans l'historique du navigateur :
 * l'annulation est gérée par l'application.
 */
export function writeOrchardToUrl(orchard: Orchard): void {
  const encoded = encodeOrchard(orchard);
  history.replaceState(null, '', encoded ? `#${encoded}` : location.pathname + location.search);
}

/** Prévient quand l'utilisateur colle un autre lien dans le même onglet. */
export function onUrlChange(listener: () => void): void {
  // `replaceState` ne déclenche pas cet événement : seules les actions de l'utilisateur comptent.
  window.addEventListener('hashchange', listener);
}

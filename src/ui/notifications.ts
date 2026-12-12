/** Messages brefs affichés en bas de l'écran. */
import { getRequired, h } from './dom';

const DURATION_MS = { info: 3500, error: 7000 };

let hideTimer: number | undefined;

/** Affiche un message, qui remplace le précédent. */
export function notify(message: string, type: 'info' | 'error' = 'info'): void {
  const container = getRequired('notifications');
  container.replaceChildren(h('div', { className: `notification notification--${type}` }, message));
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => container.replaceChildren(), DURATION_MS[type]);
}

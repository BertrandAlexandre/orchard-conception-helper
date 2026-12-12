/** Icônes des boutons (bibliothèque Lucide). */
import { createElement, type IconNode } from 'lucide';

/** Crée une icône décorative : le texte du bouton suffit aux lecteurs d'écran. */
export function icon(node: IconNode): SVGElement {
  return createElement(node, { class: 'icon', 'aria-hidden': 'true' });
}

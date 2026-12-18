/** Icônes des boutons (bibliothèque Lucide, et quelques dessins propres à l'application). */
import { createElement, type IconNode } from 'lucide';

/** Crée une icône décorative : le texte du bouton suffit aux lecteurs d'écran. */
export function icon(node: IconNode): SVGElement {
  return createElement(node, { class: 'icon', 'aria-hidden': 'true' });
}

/**
 * Cookie croqué, dessiné dans le style du logo (angles coupés, traits droits),
 * avec des traits plus fins. Sa couleur suit celle du logo, clair ou sombre.
 */
export function cookieIcon(): SVGElement {
  const svg = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" stroke-linejoin="miter" class="icon icon--logo" aria-hidden="true">
      <path d="M14 3H9L3 9V15L9 21H15L21 15V12H18L14 8Z"/>
      <path d="M7 10h2M11 13h2M8 16h2M15 16h2"/>
    </svg>`,
    'image/svg+xml',
  ).documentElement;
  return document.importNode(svg, true) as unknown as SVGElement;
}

/** Boutons posés sur la carte : recentrer et désactiver des arbres. */
import L from 'leaflet';
import { EyeOff, LocateFixed } from 'lucide';
import type { MapView } from '../map/mapView';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { h } from './dom';
import { icon } from './icons';
import { notify } from './notifications';
import { addTooltip } from './tooltip';

/** Renvoie la fonction qui recentre la carte, pour le raccourci clavier. */
export function createRecenterControl(mapView: MapView, orchard: OrchardStore): () => void {
  /** Cadre la zone ou, si elle n'est pas définie, les arbres. */
  const recenter = (): void => {
    const { zone, trees } = orchard.value;
    mapView.fitOrchard({ zone, trees: zone.length > 0 ? [] : trees });
  };
  const button = h(
    'button',
    { className: 'button', onclick: recenter },
    icon(LocateFixed),
    'Recentrer',
  );
  addTooltip(button, 'R', 'Recentrer la carte sur la zone');

  const sync = (): void => {
    const { zone, trees } = orchard.value;
    button.disabled = zone.length === 0 && trees.length === 0;
  };
  orchard.subscribe(sync);
  sync();
  addToMap(mapView.map, button);
  return recenter;
}

/**
 * Bouton du mode où un clic désactive ou réactive un arbre supprimable.
 * Renvoie la fonction qui active ou quitte ce mode, pour le raccourci clavier.
 */
export function createDisableControl(
  map: L.Map,
  orchard: OrchardStore,
  session: SessionStore,
): () => void {
  const toggle = (): void => {
    const { step, disableMode } = session.value;
    if (step === 1) return;
    if (!disableMode && !orchard.value.trees.some(({ status }) => status === 'removable')) {
      notify("Aucun arbre supprimable. Vous pouvez en placer à l'étape 2.");
      return;
    }
    session.patch({
      disableMode: !disableMode,
      armedKind: null,
      copiedTree: null,
      selectedTreeId: null,
    });
    if (!disableMode) {
      notify('Cliquez sur un arbre supprimable (pointillés) pour le désactiver ou le réactiver.');
    }
  };
  const button = h(
    'button',
    { className: 'button button--toggle', onclick: toggle },
    icon(EyeOff),
    'Désactiver des arbres',
  );
  addTooltip(button, 'D', 'Ignorer des arbres supprimables');

  const sync = (): void => {
    const { step, disableMode } = session.value;
    button.hidden = step === 1;
    button.ariaPressed = String(disableMode);
  };
  session.subscribe(sync);
  sync();
  addToMap(map, button);
  return toggle;
}

function addToMap(map: L.Map, button: HTMLElement): void {
  const container = h('div', { className: 'leaflet-control' }, button);
  // Sans cela, un clic sur le bouton placerait aussi un arbre en dessous.
  L.DomEvent.disableClickPropagation(container);
  const control = new L.Control({ position: 'topleft' });
  control.onAdd = () => container;
  control.addTo(map);
}

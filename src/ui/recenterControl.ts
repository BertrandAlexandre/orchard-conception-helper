/** Bouton « Recentrer » posé sur la carte. */
import L from 'leaflet';
import { LocateFixed } from 'lucide';
import type { MapView } from '../map/mapView';
import type { OrchardStore } from '../state/orchardStore';
import { h } from './dom';
import { icon } from './icons';

export function createRecenterControl(mapView: MapView, orchard: OrchardStore): void {
  /** Cadre la zone ou, si elle n'est pas définie, les arbres. */
  const recenter = (): void => {
    const { zone, trees } = orchard.value;
    mapView.fitOrchard({ zone, trees: zone.length > 0 ? [] : trees });
  };
  const button = h(
    'button',
    { className: 'button', title: 'Recentrer la carte sur la zone', onclick: recenter },
    icon(LocateFixed),
    'Recentrer',
  );

  const sync = (): void => {
    const { zone, trees } = orchard.value;
    button.disabled = zone.length === 0 && trees.length === 0;
  };
  orchard.subscribe(sync);
  sync();

  const container = h('div', { className: 'leaflet-control' }, button);
  // Sans cela, un clic sur le bouton placerait aussi un arbre en dessous.
  L.DomEvent.disableClickPropagation(container);
  const control = new L.Control({ position: 'topleft' });
  control.onAdd = () => container;
  control.addTo(mapView.map);
}

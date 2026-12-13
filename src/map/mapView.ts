/** Carte Leaflet : fonds, cadastre et cadrage. */
import L from 'leaflet';
import { contentPositions } from '../domain/geo';
import type { Orchard, Position } from '../domain/types';
import { t } from '../i18n';
import {
  AERIAL_SOURCE,
  CADASTRE_SOURCE,
  IGN_ATTRIBUTION,
  MAX_TILE_ZOOM,
  PLAN_SOURCE,
  type TileSource,
} from './tileSources';

const MAX_ZOOM = 22;
/** Vu de plus loin, le cadastre est illisible ou absent. */
const MIN_CADASTRE_ZOOM = 14;
/** Espace laissé entre un arbre et la fiche qui le cachait, en pixels. */
const REVEAL_MARGIN = 60;
const FRANCE: L.LatLngBoundsExpression = [
  [42.2, -5],
  [51.2, 8.4],
];

export class MapView {
  readonly map: L.Map;
  private readonly cadastre = createTileLayer(CADASTRE_SOURCE, MIN_CADASTRE_ZOOM);
  private activeSource = AERIAL_SOURCE;

  constructor(container: HTMLElement) {
    this.map = L.map(container, { maxZoom: MAX_ZOOM, zoomControl: false });
    this.map.fitBounds(FRANCE);

    const aerial = createTileLayer(AERIAL_SOURCE).addTo(this.map);
    const plan = createTileLayer(PLAN_SOURCE);
    L.control.zoom({ position: 'topright', zoomInTitle: t('map.zoomIn'), zoomOutTitle: t('map.zoomOut') })
      .addTo(this.map);
    const layers = L.control
      .layers(
        { [AERIAL_SOURCE.name]: aerial, [PLAN_SOURCE.name]: plan },
        { [CADASTRE_SOURCE.name]: this.cadastre },
      )
      .addTo(this.map);
    layers.getContainer()!.querySelector<HTMLElement>('.leaflet-control-layers-toggle')!.title =
      t('map.layers');
    L.control.scale({ imperial: false, position: 'bottomright' }).addTo(this.map);

    this.map.on('baselayerchange', ({ layer }) => {
      this.activeSource = layer === plan ? PLAN_SOURCE : AERIAL_SOURCE;
    });
  }

  /** Fond de carte actuellement affiché. */
  get baseSource(): TileSource {
    return this.activeSource;
  }

  showCadastre(visible: boolean): void {
    if (visible) this.cadastre.addTo(this.map);
    else this.cadastre.remove();
  }

  /** Cadre la zone et les arbres. Ne fait rien si le verger est vide. */
  fitOrchard({ zone, trees }: Orchard): void {
    const positions = contentPositions(zone, trees);
    if (positions.length === 0) return;
    const bounds = L.latLngBounds(positions.map(({ lat, lng }) => [lat, lng]));
    this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 21 });
  }

  /** Décale la carte vers la gauche si un panneau flottant à droite cache cette position. */
  revealBeside(position: Position, panel: HTMLElement): void {
    const map = this.map.getContainer().getBoundingClientRect();
    const { left, top, bottom } = panel.getBoundingClientRect();
    const point = this.map.latLngToContainerPoint(position);
    const x = map.left + point.x;
    const y = map.top + point.y;
    if (x > left && y > top && y < bottom) this.map.panBy([x - left + REVEAL_MARGIN, 0]);
  }

  centerOn(position: Position, zoom: number): void {
    this.map.setView(position, zoom);
  }
}

function createTileLayer({ url }: TileSource, minZoom = 0): L.TileLayer {
  return L.tileLayer(url, {
    minZoom,
    maxZoom: MAX_ZOOM,
    maxNativeZoom: MAX_TILE_ZOOM,
    attribution: IGN_ATTRIBUTION,
  });
}

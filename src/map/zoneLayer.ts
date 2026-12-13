/** Affichage, modification et dessin de la zone du verger. */
import L from 'leaflet';
import { ZONE_COLOR } from '../domain/appearance';
import { moveZone, replaceRing } from '../domain/orchard';
import type { Position, Ring } from '../domain/types';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';

const RING_STYLE: L.PolylineOptions = {
  color: ZONE_COLOR,
  weight: 3,
  fillOpacity: 0.06,
  interactive: false,
};

const MOVABLE_RING_STYLE: L.PolylineOptions = {
  ...RING_STYLE,
  fillOpacity: 0.25,
  interactive: true,
  className: 'zone--movable',
};

export class ZoneLayer {
  private readonly rings: L.LayerGroup;
  private readonly handles: L.LayerGroup;

  constructor(
    private readonly map: L.Map,
    private readonly orchard: OrchardStore,
    private readonly session: SessionStore,
  ) {
    this.rings = L.layerGroup().addTo(map);
    this.handles = L.layerGroup().addTo(map);
    orchard.subscribe((value, previous) => {
      if (value.zone !== previous.zone) this.render();
    });
    session.subscribe((value, previous) => {
      if (value.step !== previous.step || value.zoneTool !== previous.zoneTool) this.render();
    });
    this.render();
  }

  private render(): void {
    this.rings.clearLayers();
    this.handles.clearLayers();
    const { step, zoneTool } = this.session.value;
    const isEditable = step === 1 && zoneTool === 'edit';
    const isMovable = step === 1 && zoneTool === 'move';
    const style = isMovable ? MOVABLE_RING_STYLE : RING_STYLE;
    this.map.getContainer().classList.toggle('map--moving-zone', isMovable);

    const polygons = this.orchard.value.zone.map((ring, index) => {
      const polygon = L.polygon(toLatLngs(ring), style).addTo(this.rings);
      if (isEditable) this.addHandles(polygon, ring, index);
      return polygon;
    });
    if (isMovable) polygons.forEach((polygon) => this.makeMovable(polygon, polygons));
  }

  /**
   * Faire glisser un contour déplace toute la zone. Les événements « pointer »
   * fonctionnent à la souris comme au doigt, ce que Leaflet ne gère pas pour un polygone.
   */
  private makeMovable(polygon: L.Polygon, all: readonly L.Polygon[]): void {
    const element = polygon.getElement() as SVGElement;
    let start: L.LatLng | null = null;
    const offsetAt = (event: PointerEvent, from: L.LatLng): Position => {
      const { lat, lng } = this.map.mouseEventToLatLng(event);
      return { lat: lat - from.lat, lng: lng - from.lng };
    };

    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      start = this.map.mouseEventToLatLng(event);
      element.setPointerCapture(event.pointerId);
      // Sinon la carte défilerait en même temps que la zone.
      this.map.dragging.disable();
    });
    element.addEventListener('pointermove', (event) => {
      if (!start) return;
      const { zone } = moveZone(this.orchard.value, offsetAt(event, start));
      zone.forEach((ring, index) => all[index]?.setLatLngs(toLatLngs(ring)));
    });
    element.addEventListener('pointerup', (event) => {
      if (!start) return;
      const offset = offsetAt(event, start);
      start = null;
      // Avant la mise à jour, qui redessine la zone et supprime cet élément.
      this.map.dragging.enable();
      this.orchard.update((orchard) => moveZone(orchard, offset));
    });
    // Geste interrompu par le navigateur : la zone reprend sa place.
    element.addEventListener('pointercancel', () => {
      if (!start) return;
      start = null;
      this.map.dragging.enable();
      this.render();
    });
  }

  /** Ajoute une poignée par sommet, et une plus petite au milieu de chaque côté. */
  private addHandles(polygon: L.Polygon, ring: Ring, ringIndex: number): void {
    ring.forEach((vertex, index) => {
      const next = ring[(index + 1) % ring.length]!;
      const middle = { lat: (vertex.lat + next.lat) / 2, lng: (vertex.lng + next.lng) / 2 };
      this.addHandle(polygon, ringIndex, middle, 'zone-handle zone-handle--middle', (position) =>
        ring.toSpliced(index + 1, 0, position),
      );
    });
    ring.forEach((vertex, index) => {
      const handle = this.addHandle(polygon, ringIndex, vertex, 'zone-handle', (position) =>
        ring.with(index, position),
      );
      // Clic droit, ou appui long sur un écran tactile.
      handle.on('contextmenu', () => {
        if (ring.length > 3) this.commit(ringIndex, ring.toSpliced(index, 1));
      });
    });
  }

  /** @param buildRing contour obtenu quand la poignée est déplacée à une position. */
  private addHandle(
    polygon: L.Polygon,
    ringIndex: number,
    position: Position,
    className: string,
    buildRing: (position: Position) => Ring,
  ): L.Marker {
    const icon = L.divIcon({ className, iconSize: [16, 16] });
    return L.marker(position, { icon, draggable: true, keyboard: false })
      .on('drag', ({ target }) => polygon.setLatLngs(toLatLngs(buildRing(target.getLatLng()))))
      .on('dragend', ({ target }) => this.commit(ringIndex, buildRing(target.getLatLng())))
      .addTo(this.handles);
  }

  private commit(ringIndex: number, ring: Ring): void {
    this.orchard.update((orchard) => replaceRing(orchard, ringIndex, ring));
  }
}

/** Dessin d'un nouveau contour, point par point. */
export class ZoneDrawing {
  private points: L.LatLng[] = [];
  private readonly outline: L.Polygon;
  private readonly vertices: L.LayerGroup;

  constructor(
    map: L.Map,
    private readonly onFinish: (ring: Ring) => void,
    private readonly onProgress: (pointCount: number) => void,
  ) {
    this.outline = L.polygon([], { ...RING_STYLE, dashArray: '6 6' }).addTo(map);
    this.vertices = L.layerGroup().addTo(map);
    // Aperçu du prochain côté.
    map.on('mousemove', ({ latlng }) => {
      if (this.points.length > 0) this.outline.setLatLngs([...this.points, latlng]);
    });
  }

  get isActive(): boolean {
    return this.points.length > 0;
  }

  addPoint(point: L.LatLng): void {
    // Un double-clic envoie deux fois le même point.
    if (this.points.at(-1)?.equals(point)) return;
    this.points.push(point);
    this.outline.setLatLngs(this.points);

    const icon = L.divIcon({ className: 'zone-handle', iconSize: [16, 16] });
    const marker = L.marker(point, { icon, keyboard: false }).addTo(this.vertices);
    if (this.points.length === 1) marker.on('click', () => this.finish());
    this.onProgress(this.points.length);
  }

  /** Ferme le contour s'il a au moins trois points. */
  finish(): void {
    if (this.points.length < 3) return;
    const ring = this.points.map(({ lat, lng }) => ({ lat, lng }));
    this.cancel();
    this.onFinish(ring);
  }

  cancel(): void {
    this.points = [];
    this.outline.setLatLngs([]);
    this.vertices.clearLayers();
    this.onProgress(0);
  }
}

function toLatLngs(ring: Ring): L.LatLngTuple[] {
  return ring.map(({ lat, lng }) => [lat, lng]);
}

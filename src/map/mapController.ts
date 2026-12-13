/** Interprète les clics sur la carte selon l'étape et l'outil actifs. */
import type L from 'leaflet';
import { findDimensions } from '../domain/catalog';
import { ringContains } from '../domain/geo';
import { addRings, addTree, createTree } from '../domain/orchard';
import type { Position, TreeKind } from '../domain/types';
import { fetchParcelAt } from '../services/ign';
import type { CatalogStore } from '../state/catalogStore';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { notify } from '../ui/notifications';
import type { ZoneDrawing } from './zoneLayer';

/** En dessous de ce zoom, les parcelles sont trop petites pour être choisies. */
const MIN_PARCEL_ZOOM = 15;

export class MapController {
  private isLoadingParcel = false;

  constructor(
    private readonly map: L.Map,
    private readonly orchard: OrchardStore,
    private readonly session: SessionStore,
    private readonly catalog: CatalogStore,
    private readonly drawing: ZoneDrawing,
  ) {
    map.on('click', ({ latlng }) => this.handleClick(latlng));
    session.subscribe(() => this.applyMode());
    this.applyMode();
  }

  /** Adapte le curseur et abandonne le dessin en cours si l'outil change. */
  private applyMode(): void {
    const { step, zoneTool, armedKind } = this.session.value;
    const isDrawing = step === 1 && zoneTool === 'draw';
    const isPointing = armedKind !== null || (step === 1 && (zoneTool === 'parcel' || zoneTool === 'draw'));
    this.map.getContainer().classList.toggle('map--pointing', isPointing);
    if (isDrawing) {
      this.map.doubleClickZoom.disable();
    } else {
      this.map.doubleClickZoom.enable();
      if (this.drawing.isActive) this.drawing.cancel();
    }
  }

  private handleClick(latlng: L.LatLng): void {
    const { step, zoneTool, armedKind } = this.session.value;
    if (step === 1) {
      if (zoneTool === 'parcel') void this.addParcel(latlng);
      else if (zoneTool === 'draw') this.drawing.addPoint(latlng);
    } else if (armedKind) {
      this.placeTree(armedKind, latlng);
    } else {
      this.session.patch({ selectedTreeId: null });
    }
  }

  private async addParcel(position: Position): Promise<void> {
    if (this.isLoadingParcel) return;
    if (this.map.getZoom() < MIN_PARCEL_ZOOM) {
      notify('Zoomez davantage pour choisir une parcelle.');
      return;
    }
    if (this.orchard.value.zone.some((ring) => ringContains(ring, position))) {
      notify('Cet endroit fait déjà partie de la zone.');
      return;
    }

    this.isLoadingParcel = true;
    notify('Recherche de la parcelle…');
    try {
      const parcel = await fetchParcelAt(position);
      if (parcel) {
        this.orchard.update((orchard) => addRings(orchard, parcel.rings));
        notify(`Parcelle ${parcel.label} ajoutée.`);
      } else {
        notify('Aucune parcelle cadastrale à cet endroit. Vous pouvez dessiner la zone.', 'error');
      }
    } catch {
      notify('Le cadastre ne répond pas. Réessayez ou dessinez la zone à la main.', 'error');
    } finally {
      this.isLoadingParcel = false;
    }
  }

  private placeTree(kind: TreeKind, position: Position): void {
    const dimensions = findDimensions(this.catalog.value, kind);
    if (!dimensions) return;
    const { step, plannedStatus } = this.session.value;
    const tree = createTree({
      ...kind,
      ...dimensions,
      position,
      status: step === 2 ? 'kept' : plannedStatus,
      locked: false,
      origin: '',
      plantingYear: null,
    });
    this.orchard.update((orchard) => addTree(orchard, tree));
    // Le placement est terminé : l'arbre peut être déplacé tout de suite.
    this.session.patch({ armedKind: null, selectedTreeId: tree.id });
  }
}

/** Interprète les clics sur la carte selon l'étape et l'outil actifs. */
import type L from 'leaflet';
import { findDimensions } from '../domain/catalog';
import { ringContains } from '../domain/geo';
import { addRings, addTree, createTree } from '../domain/orchard';
import type { Position, Tree, TreeKind } from '../domain/types';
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
  /** Dernière position de la souris dans la fenêtre, pour y coller un arbre. */
  private pointer = { clientX: -1, clientY: -1 };

  constructor(
    private readonly map: L.Map,
    private readonly orchard: OrchardStore,
    private readonly session: SessionStore,
    private readonly catalog: CatalogStore,
    private readonly drawing: ZoneDrawing,
  ) {
    map.on('click', ({ latlng }) => this.handleClick(latlng));
    document.addEventListener('pointermove', ({ clientX, clientY }) => {
      this.pointer = { clientX, clientY };
    });
    session.subscribe(() => this.applyMode());
    this.applyMode();
  }

  /** Adapte le curseur et abandonne le dessin en cours si l'outil change. */
  private applyMode(): void {
    const { step, zoneTool, armedKind, copiedTree } = this.session.value;
    const isDrawing = step === 1 && zoneTool === 'draw';
    const isPointing =
      step === 1
        ? zoneTool === 'parcel' || zoneTool === 'draw'
        : armedKind !== null || copiedTree !== null;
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
    const { step, existingStatus } = this.session.value;
    this.addAndSelect({
      ...kind,
      ...dimensions,
      position,
      status: step === 2 ? existingStatus : 'future',
      locked: false,
      disabled: false,
      origin: '',
      plantingYear: null,
    });
  }

  /**
   * Colle l'arbre copié sous la souris et quitte le mode copie. Son statut suit l'étape, comme pour un
   * arbre du catalogue : un arbre en place copié à l'étape 3 devient à planter.
   */
  pasteTree(): void {
    const { step, copiedTree, existingStatus } = this.session.value;
    if (!copiedTree) return;
    if (step === 1) {
      notify("Passez à l'étape 2 ou 3 pour coller un arbre.");
      return;
    }
    const position = this.pointedPosition();
    if (!position) {
      notify('Placez la souris sur la carte pour coller un arbre.');
      return;
    }
    const { id: _, ...data } = copiedTree;
    const existing = data.status === 'future' ? existingStatus : data.status;
    const status = step === 2 ? existing : 'future';
    this.addAndSelect({
      ...data,
      position,
      status,
      locked: false,
      disabled: false,
      // L'année d'un arbre en place n'a pas de sens pour un arbre à planter, et inversement.
      plantingYear: status === 'future' === (data.status === 'future') ? data.plantingYear : null,
    });
  }

  /** Position sous la souris, ou `null` si elle n'est pas sur la carte ou est sur un bouton. */
  private pointedPosition(): Position | null {
    const { clientX, clientY } = this.pointer;
    const target = document.elementFromPoint(clientX, clientY);
    const isOnMap = target !== null && this.map.getContainer().contains(target);
    if (!isOnMap || target.closest('.leaflet-control')) return null;
    return this.map.mouseEventToLatLng(new MouseEvent('mousemove', this.pointer));
  }

  private addAndSelect(data: Omit<Tree, 'id'>): void {
    const tree = createTree(data);
    this.orchard.update((orchard) => addTree(orchard, tree));
    // Le placement est terminé : l'arbre peut être déplacé tout de suite.
    this.session.patch({ armedKind: null, copiedTree: null, selectedTreeId: tree.id });
  }
}

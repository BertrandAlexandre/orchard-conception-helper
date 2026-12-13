/**
 * Affichage, sélection et déplacement des arbres.
 *
 * Chaque arbre est dessiné par un cercle en mètres (la ramure), recouvert d'un
 * marqueur rond de même taille qui reçoit la souris et porte le nom.
 */
import L from 'leaflet';
import {
  CROWN_FILL_OPACITY,
  RATING_LABELS,
  STATUS_LABELS,
  treeAppearance,
} from '../domain/appearance';
import { metersPerPixel, snapPosition } from '../domain/geo';
import { treeDetails, updateTree } from '../domain/orchard';
import { assessTrees, type TreeAssessment } from '../domain/spacing';
import type { Tree } from '../domain/types';
import { t } from '../i18n';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { h } from '../ui/dom';

/** Diamètre minimal de la zone cliquable, en pixels. */
const MIN_HIT_SIZE = 14;
/**
 * Diamètre à partir duquel les détails sont affichés, en pixels. En dessous,
 * seule l'espèce est écrite : sinon les textes des arbres voisins se mélangent.
 */
const MIN_DETAILS_SIZE = 40;

interface TreeView {
  readonly crown: L.Circle;
  readonly marker: L.Marker;
}

export class TreeLayer {
  private readonly views = new Map<string, TreeView>();
  private readonly group: L.LayerGroup;

  constructor(
    private readonly map: L.Map,
    private readonly orchard: OrchardStore,
    private readonly session: SessionStore,
  ) {
    this.group = L.layerGroup().addTo(map);
    const render = (): void => this.render(this.orchard.value.trees);
    orchard.subscribe(render);
    session.subscribe(render);
    map.on('zoomend', render);
    render();
  }

  /** Met la carte en accord avec la liste d'arbres, en réutilisant les éléments existants. */
  private render(trees: readonly Tree[]): void {
    const assessments = assessTrees(trees);
    const currentIds = new Set(trees.map(({ id }) => id));
    for (const [id, view] of this.views) {
      if (currentIds.has(id)) continue;
      this.group.removeLayer(view.crown).removeLayer(view.marker);
      this.views.delete(id);
    }
    for (const tree of trees) this.renderTree(tree, assessments.get(tree.id));

    // À l'étape 1, pendant un placement ou une copie, la souris traverse les arbres.
    const { step, armedKind, copiedTree } = this.session.value;
    const isPassive = step === 1 || armedKind !== null || copiedTree !== null;
    this.map.getContainer().classList.toggle('trees-passive', isPassive);
  }

  private renderTree(tree: Tree, assessment: TreeAssessment | undefined): void {
    const { crown, marker } = this.views.get(tree.id) ?? this.createView(tree);
    const isSelected = this.session.value.selectedTreeId === tree.id;
    const { color, opacity, dashed } = treeAppearance(tree, assessment?.rating);

    crown.setLatLng(tree.position).setRadius(tree.diameter / 2);
    crown.setStyle({
      color: isSelected ? '#ffffff' : color,
      weight: isSelected ? 4 : 2.5,
      fillColor: color,
      opacity,
      fillOpacity: opacity * CROWN_FILL_OPACITY,
      dashArray: dashed ? '7 6' : '',
    });

    marker.setLatLng(tree.position);
    // Les petits arbres passent devant les grands, pour rester accessibles.
    marker.setZIndexOffset(-Math.round(tree.diameter * 1000));
    marker.setOpacity(opacity);
    // Dans le mode de désactivation, un clic un peu glissé ne doit pas déplacer l'arbre.
    const isFixed = tree.locked || this.canToggle(tree);
    if (isFixed) marker.dragging?.disable();
    else marker.dragging?.enable();
    const element = marker.getElement()!;
    element.classList.toggle('tree-marker--fixed', isFixed);
    this.renderMarkerElement(element, tree, assessment, isSelected);
  }

  private renderMarkerElement(
    element: HTMLElement,
    tree: Tree,
    assessment: TreeAssessment | undefined,
    isSelected: boolean,
  ): void {
    const diameter = tree.diameter / metersPerPixel(tree.position.lat, this.map.getZoom());
    const size = Math.max(MIN_HIT_SIZE, diameter);
    Object.assign(element.style, {
      width: `${size}px`,
      height: `${size}px`,
      marginLeft: `${-size / 2}px`,
      marginTop: `${-size / 2}px`,
    });

    const status = assessment ? RATING_LABELS[assessment.rating] : STATUS_LABELS[tree.status];
    const details = treeDetails(tree);
    const states = [tree.disabled && t('map.disabled'), tree.locked && t('map.locked')];
    const description = [tree.species, ...details, status, ...states]
      .filter(Boolean)
      .join(' – ');
    element.title = description;
    element.setAttribute('aria-label', description);
    element.setAttribute('aria-pressed', String(isSelected));

    const icons = `${assessment?.rating === 'tooClose' ? '⚠ ' : ''}${tree.locked ? '🔒 ' : ''}`;
    const visibleDetails = diameter >= MIN_DETAILS_SIZE ? details : [];
    const label = h(
      'span',
      { className: 'tree-marker__label' },
      h('strong', {}, icons + tree.species),
      ...visibleDetails.map((detail) => h('span', {}, detail)),
    );
    // Le texte peut dépasser d'une petite ramure, sans devenir plus large qu'un grand arbre.
    label.style.maxWidth = `${Math.max(110, size)}px`;
    element.replaceChildren(label);
  }

  private createView(tree: Tree): TreeView {
    const crown = L.circle(tree.position, { radius: tree.diameter / 2, interactive: false });
    const marker = L.marker(tree.position, {
      icon: L.divIcon({ className: 'tree-marker' }),
      draggable: true,
    });
    marker.on('click', () => this.handleClick(tree.id));
    marker.on('drag', () => this.previewMove(tree.id, marker.getLatLng()));
    marker.on('dragend', () => {
      const position = snapPosition(marker.getLatLng());
      this.orchard.update((orchard) => updateTree(orchard, tree.id, { position }));
      this.session.patch({ selectedTreeId: tree.id });
    });
    this.group.addLayer(crown).addLayer(marker);

    const view = { crown, marker };
    this.views.set(tree.id, view);
    return view;
  }

  /** Indique si un clic doit désactiver ou réactiver l'arbre au lieu de le sélectionner. */
  private canToggle({ status }: Tree): boolean {
    return this.session.value.disableMode && status === 'removable';
  }

  private handleClick(id: string): void {
    const tree = this.orchard.value.trees.find((item) => item.id === id);
    if (!tree) return;
    if (this.canToggle(tree)) {
      this.orchard.update((orchard) => updateTree(orchard, id, { disabled: !tree.disabled }));
    } else {
      this.session.patch({ selectedTreeId: id });
    }
  }

  /** Pendant un déplacement, recalcule les couleurs sans modifier le verger enregistré. */
  private previewMove(id: string, { lat, lng }: L.LatLng): void {
    const { trees } = updateTree(this.orchard.value, id, { position: { lat, lng } });
    this.render(trees);
  }
}

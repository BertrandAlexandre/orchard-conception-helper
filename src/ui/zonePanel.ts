/** Panneau de l'étape 1 : outils et liste des contours de la zone. */
import { ArrowRight, Check, LandPlot, Move, PencilLine, Spline, Trash2, type IconNode } from 'lucide';
import { ringArea } from '../domain/geo';
import { removeRing } from '../domain/orchard';
import type { ZoneDrawing } from '../map/zoneLayer';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore, ZoneTool } from '../state/session';
import { h } from './dom';
import { formatArea } from './format';
import { icon } from './icons';

const TOOLS: readonly { tool: ZoneTool; node: IconNode; label: string; help: string }[] = [
  {
    tool: 'parcel',
    node: LandPlot,
    label: 'Cadastre',
    help: "Zoomez, puis cliquez sur une parcelle pour l'ajouter. Vous pouvez en ajouter plusieurs.",
  },
  {
    tool: 'draw',
    node: PencilLine,
    label: 'Dessiner',
    help: 'Cliquez pour poser chaque point. Cliquez sur le premier point pour fermer le contour.',
  },
  {
    tool: 'edit',
    node: Spline,
    label: 'Modifier',
    help: "Faites glisser un point blanc pour le déplacer, ou un point jaune pour en ajouter un. Clic droit sur un point blanc pour le supprimer.",
  },
  {
    tool: 'move',
    node: Move,
    label: 'Déplacer',
    help: 'Faites glisser la zone pour la déplacer en entier, par exemple si le cadastre est décalé par rapport à la photo. Les arbres ne bougent pas.',
  },
];

export class ZonePanel {
  readonly element: HTMLElement;
  private readonly help = h('p', { className: 'help' });
  private readonly list = h('ul', { className: 'zone-list' });
  private readonly finishButton: HTMLButtonElement;
  private readonly toolButtons: readonly { tool: ZoneTool; element: HTMLButtonElement }[];

  constructor(
    private readonly orchard: OrchardStore,
    private readonly session: SessionStore,
    drawing: ZoneDrawing,
    searchBox: HTMLElement,
  ) {
    this.toolButtons = TOOLS.map(({ tool, node, label }) => ({
      tool,
      element: h('button', { onclick: () => session.patch({ zoneTool: tool }) }, icon(node), label),
    }));
    this.finishButton = h(
      'button',
      { className: 'button button--primary', hidden: true, onclick: () => drawing.finish() },
      icon(Check),
      'Fermer le contour',
    );
    this.element = h(
      'section',
      { className: 'panel' },
      h('h2', {}, 'Définir la zone'),
      searchBox,
      h('div', { className: 'segmented segmented--grid' }, ...this.toolButtons.map(({ element }) => element)),
      this.help,
      this.finishButton,
      this.list,
      h(
        'button',
        { className: 'button button--primary', onclick: () => session.goToStep(2) },
        "Continuer vers l'état actuel",
        icon(ArrowRight),
      ),
    );
    orchard.subscribe(() => this.renderList());
    session.subscribe(() => this.syncTool());
    this.renderList();
    this.syncTool();
  }

  /** Affiche le bouton de fermeture dès que le dessin a trois points. */
  setDrawingPointCount(count: number): void {
    this.finishButton.hidden = count < 3;
  }

  private syncTool(): void {
    const { zoneTool } = this.session.value;
    for (const { tool, element } of this.toolButtons) {
      element.ariaPressed = String(tool === zoneTool);
    }
    this.help.textContent = TOOLS.find(({ tool }) => tool === zoneTool)!.help;
  }

  private renderList(): void {
    const areas = this.orchard.value.zone.map(ringArea);
    const items = areas.map((area, index) => {
      const onclick = (): void => this.orchard.update((orchard) => removeRing(orchard, index));
      const ariaLabel = `Retirer le contour ${index + 1}`;
      return h(
        'li',
        {},
        h('span', {}, `Contour ${index + 1}`),
        h('span', { className: 'muted' }, formatArea(area)),
        h('button', { className: 'link link--danger', ariaLabel, onclick }, icon(Trash2), 'Retirer'),
      );
    });
    if (areas.length > 1) {
      const total = areas.reduce((sum, area) => sum + area, 0);
      items.push(h('li', {}, h('strong', {}, 'Total'), h('strong', {}, formatArea(total))));
    }
    this.list.replaceChildren(...items);
  }
}

/** Panneau de l'étape 1 : outils et liste des contours de la zone. */
import { ArrowRight, Check, LandPlot, Move, PencilLine, Spline, Trash2, type IconNode } from 'lucide';
import { ringArea } from '../domain/geo';
import { removeRing } from '../domain/orchard';
import { t } from '../i18n';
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
    label: t('zone.parcel'),
    help: t('zone.parcelHelp'),
  },
  {
    tool: 'draw',
    node: PencilLine,
    label: t('zone.draw'),
    help: t('zone.drawHelp'),
  },
  {
    tool: 'edit',
    node: Spline,
    label: t('zone.edit'),
    help: t('zone.editHelp'),
  },
  {
    tool: 'move',
    node: Move,
    label: t('zone.move'),
    help: t('zone.moveHelp'),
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
    onContinue: () => void,
  ) {
    this.toolButtons = TOOLS.map(({ tool, node, label }) => ({
      tool,
      element: h('button', { onclick: () => session.patch({ zoneTool: tool }) }, icon(node), label),
    }));
    this.finishButton = h(
      'button',
      { className: 'button button--primary', hidden: true, onclick: () => drawing.finish() },
      icon(Check),
      t('zone.finish'),
    );
    this.element = h(
      'section',
      { className: 'panel' },
      h('h2', {}, t('zone.title')),
      searchBox,
      h('div', { className: 'segmented segmented--grid' }, ...this.toolButtons.map(({ element }) => element)),
      this.help,
      this.finishButton,
      this.list,
      h(
        'button',
        { className: 'button button--primary', onclick: onContinue },
        t('zone.continue'),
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
      const ariaLabel = t('zone.removeOutline', { number: index + 1 });
      return h(
        'li',
        {},
        h('span', {}, t('zone.outline', { number: index + 1 })),
        h('span', { className: 'muted' }, formatArea(area)),
        h('button', { className: 'link link--danger', ariaLabel, onclick }, icon(Trash2), t('zone.remove')),
      );
    });
    if (areas.length > 1) {
      const total = areas.reduce((sum, area) => sum + area, 0);
      items.push(h('li', {}, h('strong', {}, t('zone.total')), h('strong', {}, formatArea(total))));
    }
    this.list.replaceChildren(...items);
  }
}

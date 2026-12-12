/** Panneau des étapes 2 et 3 : choix d'un arbre du catalogue à placer sur la carte. */
import { Axe, Sprout } from 'lucide';
import { KEPT_COLOR, RATING_COLORS, RATING_LABELS, STATUS_LABELS } from '../domain/appearance';
import { groupByCategory } from '../domain/catalog';
import { fullTreeName } from '../domain/orchard';
import type { Catalog, CatalogSpecies, TreeKind } from '../domain/types';
import type { CatalogStore } from '../state/catalogStore';
import type { SessionStore } from '../state/session';
import { h } from './dom';
import { formatMeters } from './format';
import { icon } from './icons';

const PLANNED_STATUSES = [
  { status: 'future', node: Sprout },
  { status: 'removable', node: Axe },
] as const;

export class LibraryPanel {
  readonly element: HTMLElement;
  private readonly title = h('h2');
  private readonly help = h('p', { className: 'help' });
  private readonly statusButtons = PLANNED_STATUSES.map(({ status, node }) => ({
    status,
    element: h(
      'button',
      { onclick: () => this.session.patch({ plannedStatus: status }) },
      icon(node),
      STATUS_LABELS[status],
    ),
  }));
  private readonly statusChoice = h(
    'div',
    { className: 'segmented' },
    ...this.statusButtons.map(({ element }) => element),
  );
  private readonly legend = createLegend();
  private readonly filter = h('input', {
    type: 'search',
    placeholder: 'Filtrer les arbres',
    ariaLabel: 'Filtrer les arbres',
  });
  private readonly list = h('div', { className: 'library' });
  private kindButtons: { kind: TreeKind; element: HTMLButtonElement }[] = [];
  /** Catégories et espèces dépliées, pour les conserver quand la liste est reconstruite. */
  private readonly openSections = new Set<string>();

  constructor(
    private readonly catalog: CatalogStore,
    private readonly session: SessionStore,
  ) {
    this.element = h(
      'section',
      { className: 'panel' },
      this.title,
      this.statusChoice,
      this.legend,
      this.help,
      this.filter,
      this.list,
    );
    this.filter.addEventListener('input', () => this.renderList());
    catalog.subscribe((value, previous) => {
      // L'arbre en cours de placement a pu être renommé ou supprimé.
      session.patch({ armedKind: null });
      this.revealChange(value, previous);
    });
    session.subscribe(() => this.sync());
    this.renderList();
  }

  /**
   * Met à jour la liste. Si une seule espèce a été ajoutée ou modifiée, la déplie
   * et la montre : sinon elle pourrait rester cachée dans une catégorie repliée.
   */
  private revealChange(catalog: Catalog, previous: Catalog): void {
    // Les espèces inchangées restent les mêmes objets d'un catalogue à l'autre.
    const changed = catalog.species.filter((species) => !previous.species.includes(species));
    const [species] = changed;
    if (!species || changed.length > 1) {
      this.renderList();
      return;
    }
    const key = speciesKey(species.name);
    this.openSections.add(categoryKey(species.category)).add(key);
    this.filter.value = '';
    this.renderList();
    this.list.querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  private renderList(): void {
    const query = normalize(this.filter.value);
    this.kindButtons = [];
    const items = groupByCategory(this.catalog.value.species).flatMap(({ category, species }) => {
      const sections = species.flatMap((item) => this.createSpecies(item, query));
      if (sections.length === 0) return [];
      const title = category || 'Sans catégorie';
      const count = String(sections.length);
      const section = this.createSection(categoryKey(category), title, count, query, sections);
      section.classList.add('library__category');
      section.querySelector('summary')!.title = `${count} espèce${sections.length > 1 ? 's' : ''}`;
      return [section];
    });
    if (items.length > 0) this.list.replaceChildren(...items);
    else this.list.replaceChildren(h('p', { className: 'muted' }, 'Aucun arbre ne correspond.'));
    this.sync();
  }

  /** Renvoie une liste vide si ni l'espèce ni ses variétés ne correspondent au filtre. */
  private createSpecies({ name, height, varieties }: CatalogSpecies, query: string): HTMLElement[] {
    const speciesMatches = normalize(name).includes(query);
    const visibleVarieties = varieties.filter(
      (variety) => speciesMatches || normalize(variety.name).includes(query),
    );
    if (!speciesMatches && visibleVarieties.length === 0) return [];

    const chips = h(
      'div',
      { className: 'library__varieties' },
      this.createKindButton({ species: name, variety: '' }, 'Sans variété'),
      ...visibleVarieties.map((variety) =>
        this.createKindButton({ species: name, variety: variety.name }, variety.name),
      ),
    );
    const size = `${formatMeters(height)} de haut`;
    return [this.createSection(speciesKey(name), name, size, query, [chips])];
  }

  /** Partie dépliable ; `key` l'identifie dans `openSections`. */
  private createSection(
    key: string,
    title: string,
    note: string,
    query: string,
    content: readonly HTMLElement[],
  ): HTMLElement {
    const summary = h(
      'summary',
      {},
      h('span', { className: 'library__title' }, title),
      h('span', { className: 'library__note' }, note),
    );
    const open = query !== '' || this.openSections.has(key);
    const details = h('details', { open }, summary, ...content);
    details.dataset.key = key;
    // Seuls les clics comptent : le filtre déplie aussi tout, mais provisoirement.
    summary.addEventListener('click', () => {
      if (details.open) this.openSections.delete(key);
      else this.openSections.add(key);
    });
    return details;
  }

  private createKindButton(kind: TreeKind, label: string): HTMLButtonElement {
    // Un second clic sur le même arbre arrête le placement.
    const onclick = (): void =>
      this.session.patch({ armedKind: this.isArmed(kind) ? null : kind, selectedTreeId: null });
    const element = h('button', { className: 'chip', onclick }, label);
    this.kindButtons.push({ kind, element });
    return element;
  }

  private isArmed({ species, variety }: TreeKind): boolean {
    const { armedKind } = this.session.value;
    return armedKind?.species === species && armedKind.variety === variety;
  }

  private sync(): void {
    const { step, armedKind, plannedStatus } = this.session.value;
    this.title.textContent = step === 2 ? 'Placer les arbres conservés' : 'Concevoir le verger';
    this.statusChoice.hidden = step !== 3;
    this.legend.hidden = step !== 3;
    this.help.textContent = armedKind
      ? `Cliquez sur la carte pour placer : ${fullTreeName(armedKind)}. Clic droit ou Échap pour annuler.`
      : 'Choisissez un arbre ci-dessous, puis cliquez sur la carte. Cliquez sur un arbre de la carte pour le modifier.';
    this.help.classList.toggle('help--active', armedKind !== null);
    for (const { status, element } of this.statusButtons) {
      element.ariaPressed = String(status === plannedStatus);
    }
    for (const { kind, element } of this.kindButtons) {
      element.ariaPressed = String(this.isArmed(kind));
    }
  }
}

/** Identifiants des parties dépliables de la liste. */
function categoryKey(category: string): string {
  return `category:${category}`;
}

function speciesKey(name: string): string {
  return `species:${name}`;
}

function createLegend(): HTMLElement {
  const entry = (color: string, label: string): HTMLElement => {
    const swatch = h('span', { className: 'swatch' });
    swatch.style.setProperty('--swatch', color);
    return h('li', {}, swatch, label);
  };
  return h(
    'ul',
    { className: 'legend', ariaLabel: 'Légende' },
    entry(RATING_COLORS.tooClose, RATING_LABELS.tooClose),
    entry(RATING_COLORS.good, RATING_LABELS.good),
    entry(RATING_COLORS.wide, RATING_LABELS.wide),
    entry(KEPT_COLOR, `${STATUS_LABELS.kept} (non évalué)`),
  );
}

/** Minuscules et sans accents, pour que « peche » trouve « Pêcher ». */
function normalize(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

/** Panneau des étapes 2 et 3 : choix d'un arbre du catalogue à placer sur la carte. */
import { Axe, TreeDeciduous } from 'lucide';
import { addVariant, filterByName, findDimensions, groupByCategory } from '../domain/catalog';
import { fullTreeName } from '../domain/orchard';
import type { Catalog, CatalogSpecies, TreeKind } from '../domain/types';
import type { CatalogStore } from '../state/catalogStore';
import type { SessionStore } from '../state/session';
import { h } from './dom';
import { formatMeters } from './format';
import { icon } from './icons';
import { KindPicker, type Choice } from './kindPicker';
import { createLegend } from './legend';

/** Choix proposés à l'étape 2 ; à l'étape 3, les arbres sont toujours à planter. */
const EXISTING_STATUSES = [
  { status: 'kept', label: 'À conserver', node: TreeDeciduous },
  { status: 'removable', label: 'Supprimable', node: Axe },
] as const;

export class LibraryPanel {
  readonly element: HTMLElement;
  private readonly title = h('h2');
  private readonly help = h('p', { className: 'help' });
  private readonly statusButtons = EXISTING_STATUSES.map(({ status, label, node }) => ({
    status,
    element: h(
      'button',
      { onclick: () => this.session.patch({ existingStatus: status }) },
      icon(node),
      label,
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
  private pickers: KindPicker[] = [];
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
    this.renderList();
    // Le filtre est conservé, sauf s'il cache justement cette espèce.
    if (!this.pickers.some((picker) => picker.species === species)) {
      this.filter.value = '';
      this.renderList();
    }
    this.list.querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  private renderList(): void {
    const query = this.filter.value.trim();
    this.pickers = [];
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
  private createSpecies(species: CatalogSpecies, query: string): HTMLElement[] {
    const { name, height, varieties } = species;
    const speciesMatches = filterByName([species], query).length > 0;
    if (!speciesMatches && filterByName(varieties, query).length === 0) return [];

    const picker = new KindPicker(
      species,
      {
        choose: (choice, value) => this.choose(name, choice, value),
        add: (choice, value) => this.addToCatalog(name, choice, value),
        stop: () => this.session.arm(null),
      },
      speciesMatches ? '' : query,
    );
    this.pickers.push(picker);
    const size = `${formatMeters(height)} de haut`;
    const section = this.createSection(speciesKey(name), name, size, query, [picker.element]);
    if (varieties.length === 0) this.armOnClick(section, name);
    return [section];
  }

  /**
   * Une espèce sans variété n'offre pas de choix : cliquer sur son nom la prépare
   * directement. Un second clic abandonne le placement et replie l'espèce.
   */
  private armOnClick(section: HTMLDetailsElement, species: string): void {
    section.querySelector('summary')!.addEventListener('click', (event) => {
      if (this.session.value.armedKind?.species === species) {
        this.session.arm(null);
        return;
      }
      this.session.arm({ species, variety: '', rootstock: '' });
      // Déjà dépliée (après un placement ou avec le filtre) : elle le reste.
      if (section.open) {
        event.preventDefault();
        this.openSections.add(speciesKey(species));
      }
    });
  }

  /** Partie dépliable ; `key` l'identifie dans `openSections`. */
  private createSection(
    key: string,
    title: string,
    note: string,
    query: string,
    content: readonly HTMLElement[],
  ): HTMLDetailsElement {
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

  /** Change la variété ou le porte-greffe, en gardant l'autre si l'espèce est la même. */
  private choose(species: string, choice: Choice, name: string): void {
    const { armedKind } = this.session.value;
    const current =
      armedKind?.species === species ? armedKind : { species, variety: '', rootstock: '' };
    this.session.arm({ ...current, [choice]: name });
  }

  private addToCatalog(species: string, choice: Choice, name: string): void {
    const { armedKind } = this.session.value;
    const list = choice === 'variety' ? 'varieties' : 'rootstocks';
    this.catalog.save(addVariant(this.catalog.value, species, list, name));
    // Modifier le catalogue abandonne le placement : on le reprend avec le nouveau nom.
    this.session.arm(armedKind);
    this.choose(species, choice, name);
  }

  private sync(): void {
    const { step, armedKind, existingStatus } = this.session.value;
    this.title.textContent = step === 2 ? 'État actuel du verger' : 'Concevoir le verger';
    this.statusChoice.hidden = step !== 2;
    this.legend.hidden = step !== 3;
    this.help.textContent = this.helpText();
    this.help.classList.toggle('help--active', armedKind !== null);
    for (const { status, element } of this.statusButtons) {
      element.ariaPressed = String(status === existingStatus);
    }
    for (const picker of this.pickers) {
      picker.sync(armedKind?.species === picker.species.name ? armedKind : null);
    }
  }

  private helpText(): string {
    const { step, armedKind } = this.session.value;
    if (armedKind) {
      return `Cliquez sur la carte pour placer : ${this.describe(armedKind)}. Clic droit ou Échap pour annuler.`;
    }
    const trees = step === 2 ? 'les arbres déjà en place' : 'les arbres à planter';
    return `Placez ${trees} : choisissez une espèce, puis cliquez sur la carte. Cliquez sur un arbre de la carte pour le modifier, puis Ctrl+C et Ctrl+V pour le copier.`;
  }

  /** Par exemple « Pommier Golden sur M9 (hauteur 2,5 m, diamètre 2 m) ». */
  private describe(kind: TreeKind): string {
    const dimensions = findDimensions(this.catalog.value, kind);
    if (!dimensions) return fullTreeName(kind);
    const { height, diameter } = dimensions;
    return `${fullTreeName(kind)} (hauteur ${formatMeters(height)}, diamètre ${formatMeters(diameter)})`;
  }
}

/** Identifiants des parties dépliables de la liste. */
function categoryKey(category: string): string {
  return `category:${category}`;
}

function speciesKey(name: string): string {
  return `species:${name}`;
}

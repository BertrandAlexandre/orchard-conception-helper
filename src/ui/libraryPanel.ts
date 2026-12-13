/** Panneau des étapes 2 et 3 : choix d'un arbre du catalogue à placer sur la carte. */
import { Axe, Sprout } from 'lucide';
import { KEPT_COLOR, RATING_COLORS, RATING_LABELS, STATUS_LABELS } from '../domain/appearance';
import {
  findDimensions,
  groupByCategory,
  matchName,
  MAX_NAME_LENGTH,
} from '../domain/catalog';
import { fullTreeName } from '../domain/orchard';
import type { Catalog, CatalogSpecies, CatalogVariant, TreeKind } from '../domain/types';
import type { CatalogStore } from '../state/catalogStore';
import type { SessionStore } from '../state/session';
import { h } from './dom';
import { formatMeters } from './format';
import { icon } from './icons';

const PLANNED_STATUSES = [
  { status: 'future', node: Sprout },
  { status: 'removable', node: Axe },
] as const;

/** Partie de l'arbre choisie par un bouton ou un champ de la liste. */
type Choice = 'variety' | 'rootstock';

interface ChoiceButton {
  readonly species: string;
  readonly choice: Choice;
  readonly name: string;
  readonly element: HTMLButtonElement;
}

interface ChoiceInput {
  readonly species: string;
  readonly choice: Choice;
  /** Noms du catalogue : ils ont déjà leur bouton et ne sont pas repris dans le champ. */
  readonly known: readonly CatalogVariant[];
  readonly element: HTMLInputElement;
}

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
  private choiceButtons: ChoiceButton[] = [];
  private choiceInputs: ChoiceInput[] = [];
  /** Champ en cours de saisie, à ne pas réécrire. */
  private typingInput: HTMLInputElement | null = null;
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
    this.choiceButtons = [];
    this.choiceInputs = [];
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
    const { name, height, varieties, rootstocks } = species;
    const speciesMatches = normalize(name).includes(query);
    const visibleVarieties = varieties.filter(
      (variety) => speciesMatches || normalize(variety.name).includes(query),
    );
    if (!speciesMatches && visibleVarieties.length === 0) return [];

    const varietyChoices = h(
      'div',
      { className: 'library__choices' },
      this.createChoiceButton(name, 'variety', '', 'Sans variété'),
      ...visibleVarieties.map((variety) =>
        this.createChoiceButton(name, 'variety', variety.name, variety.name),
      ),
      this.createChoiceInput(name, 'variety', varieties, 'Autre variété'),
    );
    const rootstockChoices = h(
      'div',
      { className: 'library__choices' },
      h('span', { className: 'library__label' }, 'Porte-greffe'),
      ...rootstocks.map((rootstock) =>
        this.createChoiceButton(name, 'rootstock', rootstock.name, rootstock.name),
      ),
      this.createChoiceInput(name, 'rootstock', rootstocks, 'Autre porte-greffe'),
    );
    const size = `${formatMeters(height)} de haut`;
    const section = this.createSection(speciesKey(name), name, size, query, [
      varietyChoices,
      rootstockChoices,
    ]);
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
        this.session.patch({ armedKind: null });
        return;
      }
      this.arm({ species, variety: '', rootstock: '' });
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

  private createChoiceButton(
    species: string,
    choice: Choice,
    name: string,
    label: string,
  ): HTMLButtonElement {
    const onclick = (): void => {
      const isPressed = element.ariaPressed === 'true';
      // Un second clic arrête le placement (variété) ou retire le porte-greffe.
      if (isPressed && choice === 'variety') this.session.patch({ armedKind: null });
      else this.choose(species, choice, isPressed ? '' : name);
    };
    const element = h('button', { className: 'chip', onclick }, label);
    this.choiceButtons.push({ species, choice, name, element });
    return element;
  }

  /** Champ pour un nom absent du catalogue, pris en compte pendant la saisie. */
  private createChoiceInput(
    species: string,
    choice: Choice,
    known: readonly CatalogVariant[],
    label: string,
  ): HTMLInputElement {
    const element = h('input', {
      type: 'text',
      className: 'library__other',
      placeholder: `${label}…`,
      ariaLabel: `${label} (${species})`,
      maxLength: MAX_NAME_LENGTH,
    });
    element.addEventListener('input', () => {
      this.typingInput = element;
      this.choose(species, choice, matchName(known, element.value));
      this.typingInput = null;
    });
    element.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') this.session.patch({ armedKind: null });
    });
    this.choiceInputs.push({ species, choice, known, element });
    return element;
  }

  /** Change la variété ou le porte-greffe, en gardant l'autre si l'espèce est la même. */
  private choose(species: string, choice: Choice, name: string): void {
    const { armedKind } = this.session.value;
    const current =
      armedKind?.species === species ? armedKind : { species, variety: '', rootstock: '' };
    this.arm({ ...current, [choice]: name });
  }

  private arm(armedKind: TreeKind): void {
    this.session.patch({ armedKind, selectedTreeId: null });
  }

  private sync(): void {
    const { step, armedKind, plannedStatus } = this.session.value;
    this.title.textContent = step === 2 ? 'Placer les arbres conservés' : 'Concevoir le verger';
    this.statusChoice.hidden = step !== 3;
    this.legend.hidden = step !== 3;
    this.help.textContent = armedKind
      ? `Cliquez sur la carte pour placer : ${this.describe(armedKind)}. Clic droit ou Échap pour annuler.`
      : 'Choisissez un arbre ci-dessous, puis cliquez sur la carte. Cliquez sur un arbre de la carte pour le modifier.';
    this.help.classList.toggle('help--active', armedKind !== null);
    for (const { status, element } of this.statusButtons) {
      element.ariaPressed = String(status === plannedStatus);
    }
    for (const { species, choice, name, element } of this.choiceButtons) {
      element.ariaPressed = String(armedKind?.species === species && armedKind[choice] === name);
    }
    for (const { species, choice, known, element } of this.choiceInputs) {
      if (element === this.typingInput) continue;
      const chosen = armedKind?.species === species ? armedKind[choice] : '';
      element.value = known.some(({ name }) => name === chosen) ? '' : chosen;
    }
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

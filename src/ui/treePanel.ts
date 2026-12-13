/** Panneau de modification de l'arbre sélectionné. */
import { Lock, LockOpen, Trash2, X } from 'lucide';
import { RATING_COLORS, RATING_LABELS, STATUS_LABELS } from '../domain/appearance';
import {
  DIMENSION_LIMITS,
  findDimensions,
  matchName,
  MAX_NAME_LENGTH,
  normalizeDimension,
} from '../domain/catalog';
import { fullTreeName, PLANTING_YEAR_LIMITS, removeTree, updateTree } from '../domain/orchard';
import { assessTrees, type NeighborSpacing } from '../domain/spacing';
import type { Dimensions, Tree, TreeKind, TreeStatus } from '../domain/types';
import { t } from '../i18n';
import type { CatalogStore } from '../state/catalogStore';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { field, h } from './dom';
import { formatMeters } from './format';
import { icon } from './icons';
import { NameSelect } from './nameSelect';
import { addTooltip } from './tooltip';

const MAX_LISTED_NEIGHBORS = 5;

/**
 * Les champs sont créés une seule fois puis mis à jour : les recréer ferait
 * perdre le focus quand on passe d'un champ à l'autre avec la touche Tab.
 */
export class TreePanel {
  private readonly element: HTMLElement;
  private readonly title = h('h2');
  private readonly species = h('select');
  private readonly variety = new NameSelect(t('common.variety'), t('tree.noVariety'), (variety) =>
    this.changeKind({ variety }),
  );
  private readonly rootstock = new NameSelect(t('common.rootstock'), t('tree.noRootstock'), (rootstock) =>
    this.changeKind({ rootstock }),
  );
  private readonly status = h('select');
  /** Masqué à l'étape 3, réservée aux arbres à planter. */
  private readonly statusField = field(t('tree.status'), this.status);
  private readonly height = createDimensionInput('height');
  private readonly diameter = createDimensionInput('diameter');
  private readonly origin = h('input', {
    type: 'text',
    maxLength: MAX_NAME_LENGTH,
    placeholder: t('tree.originPlaceholder'),
  });
  private readonly year = h('input', {
    type: 'number',
    min: String(PLANTING_YEAR_LIMITS.min),
    max: String(PLANTING_YEAR_LIMITS.max),
    placeholder: t('tree.unknownYear'),
  });
  private readonly lock = h('button', { className: 'button', onclick: () => this.toggleLock() });
  private readonly spacing = h('div', { className: 'spacing' });

  constructor(
    container: HTMLElement,
    private readonly orchard: OrchardStore,
    private readonly session: SessionStore,
    private readonly catalog: CatalogStore,
  ) {
    this.status.append(
      ...Object.entries(STATUS_LABELS).map(([value, label]) => h('option', { value }, label)),
    );
    const close = (): void => session.patch({ selectedTreeId: null });
    const closeButton = h('button', { className: 'link', onclick: close }, icon(X), t('common.close'));
    addTooltip(closeButton, t('keys.escape'));
    const removeButton = h(
      'button',
      { className: 'button button--danger', onclick: () => this.remove() },
      icon(Trash2),
      t('common.remove'),
    );
    addTooltip(removeButton, t('keys.delete'));
    this.element = h(
      'section',
      { className: 'panel panel--tree', hidden: true },
      h(
        'div',
        { className: 'panel__header' },
        this.title,
        closeButton,
      ),
      this.spacing,
      h(
        'div',
        { className: 'fields' },
        field(t('common.species'), this.species),
        field(t('common.variety'), this.variety.element),
        field(t('common.rootstock'), this.rootstock.element),
        field(t('common.height'), this.height),
        field(t('tree.crownDiameter'), this.diameter),
        field(t('tree.origin'), this.origin),
        field(t('tree.plantingYear'), this.year),
        this.statusField,
      ),
      h(
        'div',
        { className: 'panel__actions' },
        this.lock,
        removeButton,
      ),
    );
    container.append(this.element);

    this.listenToFields();
    const sync = (): void => this.sync();
    orchard.subscribe(sync);
    session.subscribe(sync);
    catalog.subscribe(sync);
    sync();
  }

  private get selectedTree(): Tree | undefined {
    const { selectedTreeId } = this.session.value;
    return this.orchard.value.trees.find(({ id }) => id === selectedTreeId);
  }

  private listenToFields(): void {
    this.species.addEventListener('change', () =>
      this.changeKind({ species: this.species.value, variety: '', rootstock: '' }),
    );
    this.status.addEventListener('change', () =>
      this.change({ status: this.status.value as TreeStatus, disabled: false }),
    );
    this.origin.addEventListener('change', () => this.change({ origin: this.origin.value.trim() }));
    this.height.addEventListener('change', () => this.changeDimension('height', this.height));
    this.diameter.addEventListener('change', () => this.changeDimension('diameter', this.diameter));
    this.year.addEventListener('change', () => this.changeYear());
  }

  private change(changes: Partial<Omit<Tree, 'id'>>): void {
    const tree = this.selectedTree;
    if (!tree) return;
    this.orchard.update((orchard) => updateTree(orchard, tree.id, changes));
  }

  /**
   * Change l'espèce, la variété ou le porte-greffe. Les dimensions suivent le
   * catalogue, sauf si l'utilisateur les avait personnalisées.
   */
  private changeKind(changes: Partial<TreeKind>): void {
    const tree = this.selectedTree;
    if (!tree) return;
    const { species, variety, rootstock } = { ...tree, ...changes };
    const known = this.catalog.value.species.find(({ name }) => name === species);
    const kind: TreeKind = {
      species,
      variety: matchName(known?.varieties ?? [], variety),
      rootstock: matchName(known?.rootstocks ?? [], rootstock),
    };
    const previous = findDimensions(this.catalog.value, tree);
    const isCustomized =
      previous !== null && (previous.height !== tree.height || previous.diameter !== tree.diameter);
    const dimensions = isCustomized ? null : findDimensions(this.catalog.value, kind);
    this.change({ ...kind, ...dimensions });
  }

  private changeDimension(kind: keyof Dimensions, input: HTMLInputElement): void {
    const value = normalizeDimension(kind, input.valueAsNumber);
    if (value === null) this.sync();
    else this.change({ [kind]: value });
  }

  private changeYear(): void {
    const { min, max } = PLANTING_YEAR_LIMITS;
    const isEmpty = this.year.value === '' && !this.year.validity.badInput;
    const year = Math.round(this.year.valueAsNumber);
    if (isEmpty) this.change({ plantingYear: null });
    else if (year >= min && year <= max) this.change({ plantingYear: year });
    else this.sync();
  }

  private toggleLock(): void {
    const tree = this.selectedTree;
    if (tree) this.change({ locked: !tree.locked });
  }

  private remove(): void {
    const tree = this.selectedTree;
    if (!tree) return;
    this.orchard.update((orchard) => removeTree(orchard, tree.id));
    this.session.patch({ selectedTreeId: null });
  }

  /** Reporte l'état de l'arbre sélectionné dans les champs. */
  private sync(): void {
    const tree = this.selectedTree;
    this.element.hidden = !tree;
    if (!tree) return;

    this.title.textContent = fullTreeName(tree);
    const { species } = this.catalog.value;
    const known = species.find(({ name }) => name === tree.species);
    setOptions(this.species, species.map(({ name }) => name), tree.species);
    this.variety.update(known?.varieties.map(({ name }) => name) ?? [], tree.variety);
    this.rootstock.update(known?.rootstocks.map(({ name }) => name) ?? [], tree.rootstock);
    this.status.value = tree.status;
    this.statusField.hidden = this.session.value.step === 3;
    this.height.value = String(tree.height);
    this.diameter.value = String(tree.diameter);
    this.origin.value = tree.origin;
    this.year.value = tree.plantingYear === null ? '' : String(tree.plantingYear);
    this.lock.replaceChildren(
      icon(tree.locked ? LockOpen : Lock),
      tree.locked ? t('tree.unlock') : t('tree.lock'),
    );
    this.lock.title = tree.locked ? t('tree.unlockTooltip') : t('tree.lockTooltip');
    this.renderSpacing(tree);
  }

  /** Explique la couleur de l'arbre en citant les voisins en cause. */
  private renderSpacing(tree: Tree): void {
    const assessment = assessTrees(this.orchard.value.trees).get(tree.id);
    this.spacing.hidden = !assessment;
    if (!assessment) return;
    const { rating, neighbors } = assessment;
    const relevant = neighbors
      .filter((neighbor) => neighbor.rating === rating)
      .slice(0, MAX_LISTED_NEIGHBORS);
    this.spacing.style.setProperty('--rating', RATING_COLORS[rating]);
    this.spacing.replaceChildren(
      h('strong', {}, RATING_LABELS[rating]),
      h('ul', {}, ...relevant.map((neighbor) => h('li', {}, describe(neighbor)))),
    );
  }
}

/** Par exemple « Noyer, au sud, lui fait de l'ombre : 1,2 m entre les ramures (3 m à 4,5 m conseillés) ». */
function describe({ neighbor, gap, min, max, shade }: NeighborSpacing): string {
  const name = fullTreeName(neighbor);
  const subject = {
    received: t('tree.shadedBy', { name }),
    cast: t('tree.shades', { name }),
    none: name,
  }[shade];
  const distance =
    gap < 0
      ? t('tree.overlap', { distance: formatMeters(-gap) })
      : t('tree.gap', { distance: formatMeters(gap) });
  return t('tree.neighbor', {
    subject,
    distance,
    min: formatMeters(min),
    max: formatMeters(max),
  });
}

function createDimensionInput(kind: keyof Dimensions): HTMLInputElement {
  const { min, max } = DIMENSION_LIMITS[kind];
  return h('input', { type: 'number', step: '0.1', min: String(min), max: String(max) });
}

/** Remplit une liste ; la valeur actuelle y figure même si elle n'est plus au catalogue. */
function setOptions(select: HTMLSelectElement, names: readonly string[], selected: string): void {
  const all = names.includes(selected) ? names : [...names, selected];
  select.replaceChildren(...all.map((name) => h('option', { value: name }, name)));
  select.value = selected;
}

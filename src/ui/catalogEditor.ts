/** Fenêtre de gestion du catalogue : ajout, modification, suppression, import et export. */
import {
  ChevronDown,
  ChevronUp,
  Download,
  GripVertical,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
  type IconNode,
} from 'lucide';
import {
  DIMENSION_LIMITS,
  listCategories,
  MAX_NAME_LENGTH,
  moveItem,
  normalizeDimension,
  parseCatalogJson,
  sameName,
} from '../domain/catalog';
import type { CatalogSpecies, CatalogVariant, Dimensions, VariantList } from '../domain/types';
import type { CatalogStore } from '../state/catalogStore';
import { downloadFile, field, h } from './dom';
import { icon } from './icons';

const CATEGORY_LIST_ID = 'category-suggestions';

/** Les variétés et les porte-greffes d'une espèce se modifient de la même façon. */
const VARIANT_LABELS = {
  varieties: {
    title: 'Variétés',
    add: 'Nouvelle variété',
    name: 'Nom de la variété',
    help: "Les dimensions laissées vides sont celles de l'espèce. Placez les variétés les plus populaires en haut : les 5 premières sont proposées d'abord.",
  },
  rootstocks: {
    title: 'Porte-greffes',
    add: 'Nouveau porte-greffe',
    name: 'Nom du porte-greffe',
    help: "Leur hauteur (H) et leur diamètre (D) remplacent ceux de la variété ; laissés vides, ce sont ceux de l'espèce. Placez les plus populaires en haut : les 5 premiers sont proposés d'abord.",
  },
} as const;

const NEW_SPECIES_DIMENSIONS: Dimensions = { height: 5, diameter: 5 };

export class CatalogEditor {
  private readonly dialog: HTMLDialogElement;
  private readonly speciesList = h('ul', { className: 'editor__species' });
  private readonly details = h('div', { className: 'editor__details' });
  /** Catégories existantes, proposées pendant la saisie. */
  private readonly categorySuggestions = h('datalist', { id: CATEGORY_LIST_ID });
  private selectedIndex = 0;
  /** Ligne en cours de déplacement. */
  private dragged: { list: VariantList; index: number } | null = null;
  /** Listes repliées, conservées d'une espèce à l'autre. */
  private readonly closedLists = new Set<VariantList>();

  constructor(private readonly catalog: CatalogStore) {
    const action = (node: IconNode, label: string, onclick: () => void): HTMLButtonElement =>
      h('button', { className: 'button', onclick }, icon(node), label);

    this.dialog = h(
      'dialog',
      { className: 'editor', ariaLabel: 'Catalogue' },
      h(
        'header',
        { className: 'panel__header' },
        h('h2', {}, 'Catalogue'),
        h('button', { className: 'link', onclick: () => this.dialog.close() }, icon(X), 'Fermer'),
      ),
      h(
        'div',
        { className: 'editor__actions' },
        action(Upload, 'Importer un JSON', () => this.importFile()),
        action(Download, 'Exporter en JSON', () => this.exportFile()),
        action(RotateCcw, 'Catalogue par défaut', () => this.reset()),
      ),
      h(
        'div',
        { className: 'editor__body' },
        h(
          'div',
          { className: 'editor__column' },
          this.speciesList,
          createAddForm('Nouvelle espèce', (name) => this.addSpecies(name)),
        ),
        this.details,
      ),
      this.categorySuggestions,
    );
    document.body.append(this.dialog);
  }

  open(): void {
    this.render();
    this.dialog.showModal();
  }

  private get species(): readonly CatalogSpecies[] {
    return this.catalog.value.species;
  }

  /** Espèce affichée. À n'utiliser que si le catalogue n'est pas vide. */
  private get current(): CatalogSpecies {
    return this.species[this.selectedIndex]!;
  }

  // --- Affichage -----------------------------------------------------------

  /**
   * Reconstruit toute la fenêtre. Appelé seulement quand la structure change,
   * pour ne pas perdre le focus pendant la modification d'un champ.
   */
  private render(): void {
    this.selectedIndex = Math.max(0, Math.min(this.selectedIndex, this.species.length - 1));
    this.renderSpeciesList();
    this.renderDetails();
    this.renderCategorySuggestions();
  }

  private renderSpeciesList(): void {
    this.speciesList.replaceChildren(
      ...this.species.map(({ name }, index) => {
        const ariaPressed = String(index === this.selectedIndex);
        const onclick = (): void => {
          this.selectedIndex = index;
          this.render();
        };
        return h('li', {}, h('button', { ariaPressed, onclick }, name));
      }),
    );
  }

  private renderCategorySuggestions(): void {
    this.categorySuggestions.replaceChildren(
      ...listCategories(this.species).map((value) => h('option', { value })),
    );
  }

  private renderDetails(): void {
    if (this.species.length === 0) {
      this.details.replaceChildren(
        h('p', { className: 'muted' }, 'Le catalogue est vide. Ajoutez une espèce.'),
      );
      return;
    }
    const { name } = this.current;
    this.details.replaceChildren(
      h(
        'div',
        { className: 'fields' },
        field('Espèce', createNameInput(name, (value) => this.renameSpecies(value))),
        field('Catégorie', this.createCategoryInput()),
        field('Hauteur (m)', this.createSpeciesDimension('height')),
        field('Diamètre (m)', this.createSpeciesDimension('diameter')),
      ),
      h(
        'button',
        { className: 'link link--danger', onclick: () => this.removeSpecies() },
        icon(Trash2),
        "Supprimer l'espèce",
      ),
      this.createVariantSection('rootstocks'),
      this.createVariantSection('varieties'),
    );
  }

  /** Met à jour l'espèce affichée sans perdre la position de défilement. */
  private refreshDetails(): void {
    const { scrollTop } = this.details;
    this.renderDetails();
    this.details.scrollTop = scrollTop;
  }

  private createVariantSection(list: VariantList): HTMLElement {
    const labels = VARIANT_LABELS[list];
    const variants = this.current[list];
    const rows = variants.map((variant, index) => this.createVariantRow(list, variant, index));
    const section = h(
      'details',
      { className: 'editor__section', open: !this.closedLists.has(list) },
      h('summary', {}, h('h3', {}, `${labels.title} (${variants.length})`)),
      h('p', { className: 'help' }, labels.help),
      h('div', { className: 'editor__variants' }, ...rows),
      createAddForm(labels.add, (name) => this.addVariant(list, name)),
    );
    section.dataset.list = list;
    section.addEventListener('toggle', () => {
      if (section.open) this.closedLists.delete(list);
      else this.closedLists.add(list);
    });
    return section;
  }

  private createVariantRow(list: VariantList, variant: CatalogVariant, index: number): HTMLElement {
    const name = createNameInput(variant.name, (value) => this.renameVariant(list, index, value));
    name.ariaLabel = VARIANT_LABELS[list].name;
    const action = (
      node: IconNode,
      title: string,
      onclick: () => void,
      disabled = false,
      className = 'icon-button',
    ): HTMLButtonElement => {
      const ariaLabel = `${title} : ${variant.name}`;
      return h('button', { className, title, ariaLabel, disabled, onclick }, icon(node));
    };
    const isLast = index === this.current[list].length - 1;
    const grip = h('span', { className: 'editor__grip', title: 'Glisser pour ranger' }, icon(GripVertical));
    const row = h(
      'div',
      { className: 'editor__variant' },
      grip,
      name,
      this.createVariantDimension(list, index, 'height'),
      this.createVariantDimension(list, index, 'diameter'),
      action(ChevronUp, 'Monter', () => this.moveVariant(list, index, index - 1), index === 0),
      action(ChevronDown, 'Descendre', () => this.moveVariant(list, index, index + 1), isLast),
      action(
        Trash2,
        'Supprimer',
        () => this.removeVariant(list, index),
        false,
        'icon-button icon-button--danger',
      ),
    );
    this.makeDraggable(row, grip, list, index);
    return row;
  }

  /** Permet de ranger une ligne en la faisant glisser par sa poignée. */
  private makeDraggable(
    row: HTMLElement,
    grip: HTMLElement,
    list: VariantList,
    index: number,
  ): void {
    // La ligne n'est déplaçable que par la poignée, pour pouvoir sélectionner le texte des champs.
    grip.addEventListener('pointerdown', () => (row.draggable = true));
    grip.addEventListener('pointerup', () => (row.draggable = false));
    row.addEventListener('dragstart', (event) => {
      this.dragged = { list, index };
      event.dataTransfer!.effectAllowed = 'move';
      row.classList.add('editor__variant--dragged');
    });
    row.addEventListener('dragend', () => {
      this.dragged = null;
      row.draggable = false;
      row.classList.remove('editor__variant--dragged');
    });
    row.addEventListener('dragover', (event) => {
      if (this.dragged?.list !== list) return;
      event.preventDefault();
      // Le trait indique de quel côté de cette ligne l'autre va se placer.
      row.dataset.drop = this.dragged.index < index ? 'after' : 'before';
    });
    row.addEventListener('dragleave', () => delete row.dataset.drop);
    row.addEventListener('drop', (event) => {
      event.preventDefault();
      delete row.dataset.drop;
      if (this.dragged?.list === list) this.moveVariant(list, this.dragged.index, index);
    });
  }

  private createCategoryInput(): HTMLInputElement {
    const input = h('input', {
      type: 'text',
      value: this.current.category,
      maxLength: MAX_NAME_LENGTH,
      placeholder: 'Sans catégorie',
    });
    input.setAttribute('list', CATEGORY_LIST_ID);
    input.addEventListener('change', () => {
      const typed = input.value.trim();
      // Reprend l'écriture existante, pour ne pas créer « fruitiers » à côté de « Fruitiers ».
      const category =
        listCategories(this.species).find((existing) => sameName(existing, typed)) ?? typed;
      input.value = category;
      this.changeSpecies({ category });
      this.renderCategorySuggestions();
    });
    return input;
  }

  private createSpeciesDimension(kind: keyof Dimensions): HTMLInputElement {
    const input = createDimensionInput(kind, this.current[kind]);
    input.addEventListener('change', () => {
      const value = normalizeDimension(kind, input.valueAsNumber);
      if (value !== null) {
        this.changeSpecies({ [kind]: value });
        this.details
          .querySelectorAll<HTMLInputElement>(`.editor__variant [data-kind="${kind}"]`)
          .forEach((element) => (element.placeholder = inheritedLabel(kind, value)));
      }
      input.value = String(this.current[kind]);
    });
    return input;
  }

  private createVariantDimension(
    list: VariantList,
    index: number,
    kind: keyof Dimensions,
  ): HTMLInputElement {
    const input = createDimensionInput(kind, this.current[list][index]![kind]);
    input.ariaLabel = kind === 'height' ? 'Hauteur (m)' : 'Diamètre (m)';
    input.placeholder = inheritedLabel(kind, this.current[kind]);
    input.dataset.kind = kind;
    input.addEventListener('change', () => {
      // Un champ vide rétablit la dimension de l'espèce.
      const value = normalizeDimension(kind, input.valueAsNumber) ?? undefined;
      this.changeVariant(list, index, { [kind]: value });
      input.value = value === undefined ? '' : String(value);
    });
    return input;
  }

  // --- Modifications ---------------------------------------------------------
  // Les méthodes d'ajout et de renommage renvoient `false` si le nom est refusé.

  private addSpecies(name: string): boolean {
    if (isDuplicate(this.species, name)) return false;
    const species = { name, category: '', ...NEW_SPECIES_DIMENSIONS, varieties: [], rootstocks: [] };
    this.saveSpecies([...this.species, species]);
    this.selectedIndex = this.species.findIndex((species) => species.name === name);
    this.render();
    return true;
  }

  private renameSpecies(name: string): boolean {
    if (isDuplicate(this.species, name, this.selectedIndex)) return false;
    this.changeSpecies({ name });
    // Le tri alphabétique a pu déplacer l'espèce.
    this.selectedIndex = this.species.findIndex((species) => species.name === name);
    this.renderSpeciesList();
    return true;
  }

  private removeSpecies(): void {
    this.saveSpecies(this.species.toSpliced(this.selectedIndex, 1));
    this.render();
  }

  private addVariant(list: VariantList, name: string): boolean {
    const variants = this.current[list];
    if (isDuplicate(variants, name)) return false;
    this.changeSpecies({ [list]: [...variants, { name }] });
    this.refreshDetails();
    // Le formulaire a été recréé : on peut enchaîner les ajouts.
    this.details.querySelector<HTMLElement>(`[data-list="${list}"] .editor__add input`)?.focus();
    return true;
  }

  private renameVariant(list: VariantList, index: number, name: string): boolean {
    if (isDuplicate(this.current[list], name, index)) return false;
    this.changeVariant(list, index, { name });
    return true;
  }

  private removeVariant(list: VariantList, index: number): void {
    this.changeSpecies({ [list]: this.current[list].toSpliced(index, 1) });
    this.refreshDetails();
  }

  private moveVariant(list: VariantList, from: number, to: number): void {
    if (from === to) return;
    const focusedTitle = (document.activeElement as HTMLElement | null)?.title;
    this.changeSpecies({ [list]: moveItem(this.current[list], from, to) });
    this.refreshDetails();
    // Rend le focus au même bouton, pour monter un élément de plusieurs rangs.
    const row = this.details.querySelector(
      `[data-list="${list}"] .editor__variant:nth-child(${to + 1})`,
    );
    const buttons = [...(row?.querySelectorAll('button') ?? [])];
    buttons.find(({ title }) => title === focusedTitle)?.focus();
  }

  private changeVariant(list: VariantList, index: number, changes: Partial<CatalogVariant>): void {
    const variants = this.current[list];
    this.changeSpecies({ [list]: variants.with(index, { ...variants[index]!, ...changes }) });
  }

  private changeSpecies(changes: Partial<CatalogSpecies>): void {
    this.saveSpecies(this.species.with(this.selectedIndex, { ...this.current, ...changes }));
  }

  /** Enregistre les espèces, toujours triées par ordre alphabétique. */
  private saveSpecies(species: readonly CatalogSpecies[]): void {
    this.catalog.save({
      ...this.catalog.value,
      species: species.toSorted((a, b) => a.name.localeCompare(b.name, 'fr')),
    });
  }

  // --- Fichiers --------------------------------------------------------------

  private importFile(): void {
    const input = h('input', { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) void this.loadFile(file);
    });
    input.click();
  }

  private async loadFile(file: File): Promise<void> {
    try {
      const imported = parseCatalogJson(await file.text());
      this.catalog.save(imported);
      this.selectedIndex = 0;
      this.render();
    } catch (error) {
      // `alert` plutôt qu'une notification, qui serait cachée derrière la fenêtre.
      alert(error instanceof Error ? error.message : "L'import a échoué.");
    }
  }

  private exportFile(): void {
    const json = JSON.stringify(this.catalog.value, null, 2);
    downloadFile(new Blob([json], { type: 'application/json' }), 'catalogue-verger.json');
  }

  private reset(): void {
    const question = 'Revenir au catalogue par défaut ? Vos modifications seront perdues.';
    if (!confirm(question)) return;
    this.catalog.reset();
    this.selectedIndex = 0;
    this.render();
  }
}

/** Formulaire d'ajout ; `add` renvoie `false` si le nom est refusé. */
function createAddForm(placeholder: string, add: (name: string) => boolean): HTMLFormElement {
  const input = h('input', {
    type: 'text',
    placeholder,
    ariaLabel: placeholder,
    required: true,
    maxLength: MAX_NAME_LENGTH,
  });
  const button = h('button', { className: 'button' }, icon(Plus), 'Ajouter');
  const form = h('form', { className: 'editor__add' }, input, button);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (name && add(name)) input.value = '';
  });
  return form;
}

/** Champ de nom qui reprend sa valeur précédente si la nouvelle est refusée. */
function createNameInput(initial: string, rename: (name: string) => boolean): HTMLInputElement {
  let current = initial;
  const input = h('input', { type: 'text', value: initial, maxLength: MAX_NAME_LENGTH });
  input.addEventListener('change', () => {
    const name = input.value.trim();
    if (name && rename(name)) current = name;
    input.value = current;
  });
  return input;
}

function createDimensionInput(kind: keyof Dimensions, value: number | undefined): HTMLInputElement {
  const { min, max } = DIMENSION_LIMITS[kind];
  return h('input', {
    type: 'number',
    step: '0.1',
    min: String(min),
    max: String(max),
    value: value === undefined ? '' : String(value),
  });
}

/** Texte grisé d'une dimension reprise de l'espèce, par exemple « H 5 ». */
function inheritedLabel(kind: keyof Dimensions, value: number): string {
  return `${kind === 'height' ? 'H' : 'D'} ${value}`;
}

/** Indique si un nom est déjà pris, et prévient alors l'utilisateur. */
function isDuplicate(items: readonly { name: string }[], name: string, ignoredIndex = -1): boolean {
  const exists = items.some((item, index) => index !== ignoredIndex && sameName(item.name, name));
  if (exists) alert(`« ${name} » existe déjà.`);
  return exists;
}

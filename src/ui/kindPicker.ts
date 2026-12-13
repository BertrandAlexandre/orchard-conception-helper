/** Choix du porte-greffe et de la variété d'une espèce, dans la liste des arbres. */
import { Plus } from 'lucide';
import { filterByName, matchName, MAX_NAME_LENGTH, sameName } from '../domain/catalog';
import type { CatalogSpecies, CatalogVariant, TreeKind } from '../domain/types';
import { t, tCount } from '../i18n';
import { h } from './dom';
import { icon } from './icons';

/** Nombre de noms proposés : le catalogue est rangé du plus au moins populaire. */
const MAX_PROPOSALS = 5;

export type Choice = 'rootstock' | 'variety';

const PLACEHOLDERS: Record<Choice, string> = {
  rootstock: t('library.searchRootstock'),
  variety: t('library.searchVariety'),
};

export interface PickerActions {
  /** Choisit un nom du catalogue ; un nom vide retire le choix. */
  choose(choice: Choice, name: string): void;
  /** Ajoute un nom au catalogue et le choisit. */
  add(choice: Choice, name: string): void;
  /** Abandonne le placement. */
  stop(): void;
}

export class KindPicker {
  readonly element: HTMLElement;
  private readonly withoutVariety: HTMLButtonElement;
  private readonly rootstock: VariantSearch;
  private readonly variety: VariantSearch;

  /** @param varietyQuery recherche de variété déjà remplie, venant du filtre de la liste */
  constructor(
    readonly species: CatalogSpecies,
    actions: PickerActions,
    varietyQuery: string,
  ) {
    const { name, rootstocks, varieties } = species;
    this.withoutVariety = createChip(t('library.withoutVariety'), () => {
      if (this.withoutVariety.ariaPressed === 'true') actions.stop();
      else actions.choose('variety', '');
    });
    this.rootstock = new VariantSearch('rootstock', name, rootstocks, actions, '');
    this.variety = new VariantSearch('variety', name, varieties, actions, varietyQuery);
    this.element = h(
      'div',
      { className: 'picker' },
      h('div', { className: 'picker__choices' }, this.withoutVariety),
      this.rootstock.element,
      this.variety.element,
    );
  }

  /** Reflète l'arbre prêt à être placé, ou `null` s'il n'est pas de cette espèce. */
  sync(kind: TreeKind | null): void {
    this.withoutVariety.ariaPressed = String(kind?.variety === '');
    this.rootstock.sync(kind?.rootstock ?? '');
    this.variety.sync(kind?.variety ?? '');
  }
}

/** Champ de recherche suivi des noms les plus populaires qui correspondent. */
class VariantSearch {
  readonly element: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly choices = h('div', { className: 'picker__choices' });
  private selected = '';

  constructor(
    private readonly choice: Choice,
    species: string,
    private readonly variants: readonly CatalogVariant[],
    private readonly actions: PickerActions,
    query: string,
  ) {
    const placeholder = PLACEHOLDERS[choice];
    this.input = h('input', {
      type: 'search',
      value: query,
      placeholder,
      ariaLabel: `${placeholder} (${species})`,
      maxLength: MAX_NAME_LENGTH,
    });
    this.input.addEventListener('input', () => this.render());
    this.input.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') this.validate();
      else if (key === 'Escape') actions.stop();
    });
    this.element = h('div', { className: 'picker__group' }, this.input, this.choices);
    this.render();
  }

  sync(selected: string): void {
    if (selected === this.selected) return;
    this.selected = selected;
    this.render();
  }

  private get query(): string {
    return this.input.value.trim();
  }

  /** Touche Entrée : choisit le premier nom proposé, ou ajoute le nom s'il n'y en a aucun. */
  private validate(): void {
    if (!this.query) return;
    const exact = this.variants.find(({ name }) => sameName(name, this.query));
    const found = exact ?? filterByName(this.variants, this.query)[0];
    if (found) this.actions.choose(this.choice, found.name);
    else this.addQuery();
  }

  private addQuery(): void {
    this.actions.add(this.choice, matchName([], this.query));
  }

  private render(): void {
    const matches = filterByName(this.variants, this.query).map(({ name }) => name);
    const names = matches.slice(0, MAX_PROPOSALS);
    const hiddenCount = matches.length - names.length;
    // Le nom choisi reste visible même s'il n'est pas parmi les premiers.
    if (this.selected && !names.includes(this.selected)) names.push(this.selected);

    const isNew = this.query !== '' && !this.variants.some(({ name }) => sameName(name, this.query));
    // Les boutons sont recréés : celui qui avait le focus doit le retrouver.
    const focusedName = this.choices.contains(document.activeElement)
      ? document.activeElement?.textContent
      : null;
    const chips = names.map((name) => this.createNameChip(name));
    this.choices.replaceChildren(
      ...chips,
      ...(isNew
        ? [
            h(
              'button',
              { className: 'chip chip--add', onclick: () => this.addQuery() },
              icon(Plus),
              t('library.addName', { name: this.query }),
            ),
          ]
        : []),
      ...(hiddenCount > 0
        ? [h('span', { className: 'muted' }, tCount('library.more', hiddenCount))]
        : []),
    );
    chips.find(({ textContent }) => textContent === focusedName)?.focus();
  }

  private createNameChip(name: string): HTMLButtonElement {
    const isSelected = name === this.selected;
    const chip = createChip(name, () => {
      if (!isSelected) this.actions.choose(this.choice, name);
      // Un second clic retire le porte-greffe, ou arrête le placement pour une variété.
      else if (this.choice === 'rootstock') this.actions.choose('rootstock', '');
      else this.actions.stop();
    });
    chip.ariaPressed = String(isSelected);
    return chip;
  }
}

function createChip(label: string, onclick: () => void): HTMLButtonElement {
  return h('button', { className: 'chip', ariaPressed: 'false', onclick }, label);
}

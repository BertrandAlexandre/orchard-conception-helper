/** Liste de noms dont la dernière option, « Autre… », permet d'en saisir un nouveau. */
import { MAX_NAME_LENGTH } from '../domain/catalog';
import { t } from '../i18n';
import { h } from './dom';

export class NameSelect {
  readonly element: HTMLElement;
  private readonly select = h('select');
  private readonly input = h('input', { type: 'text', maxLength: MAX_NAME_LENGTH, hidden: true });
  private selected = '';

  /**
   * @param label nom du champ, pour les lecteurs d'écran
   * @param emptyLabel texte de l'option vide
   * @param onChange reçoit le nom choisi ou saisi ; il est vide pour l'option vide
   */
  constructor(
    label: string,
    private readonly emptyLabel: string,
    private readonly onChange: (name: string) => void,
  ) {
    this.select.ariaLabel = label;
    this.input.ariaLabel = t('tree.otherLabel', { label });
    this.input.placeholder = t('tree.otherPlaceholder');
    this.element = h('div', { className: 'name-select' }, this.select, this.input);

    this.select.addEventListener('change', () => {
      const isOther = this.select.selectedIndex === this.select.options.length - 1;
      if (isOther) this.startTyping();
      else this.onChange(this.select.value);
    });
    this.input.addEventListener('blur', () => this.finishTyping(this.input.value.trim()));
    this.input.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') this.finishTyping(this.input.value.trim());
      else if (key === 'Escape') this.finishTyping('');
    });
  }

  /** Remplit la liste ; `selected` y figure même s'il n'est pas au catalogue. */
  update(names: readonly string[], selected: string): void {
    this.selected = selected;
    const known = ['', ...names];
    const all = known.includes(selected) ? known : [...known, selected];
    this.select.replaceChildren(
      ...all.map((value) => h('option', { value }, value || this.emptyLabel)),
      h('option', {}, t('tree.other')),
    );
    this.showSelect();
  }

  private startTyping(): void {
    this.input.value = '';
    this.input.hidden = false;
    this.select.hidden = true;
    this.input.focus();
  }

  /** Termine la saisie ; un nom vide rétablit le choix précédent. */
  private finishTyping(name: string): void {
    // Masquer le champ déclenche aussi `blur` : la saisie est alors déjà terminée.
    if (this.input.hidden) return;
    this.showSelect();
    if (name) this.onChange(name);
  }

  private showSelect(): void {
    this.input.hidden = true;
    this.select.hidden = false;
    this.select.value = this.selected;
  }
}

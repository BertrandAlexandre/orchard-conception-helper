/** Info-bulles des boutons qui ont un raccourci clavier (affichées par la feuille de style). */
import { t } from '../i18n';

/**
 * @param shortcut raccourci affiché, par exemple « Ctrl+Z »
 * @param description précision facultative, placée avant le raccourci
 */
export function addTooltip(button: HTMLElement, shortcut: string, description = ''): void {
  button.dataset.tooltip = description ? `${description} (${shortcut})` : shortcut;
  // Noms de touches attendus par les lecteurs d'écran.
  const keys = shortcut
    .replace('Ctrl', 'Control')
    .replace(t('keys.escape'), 'Escape')
    .replace(t('keys.delete'), 'Delete');
  button.setAttribute('aria-keyshortcuts', keys);
}

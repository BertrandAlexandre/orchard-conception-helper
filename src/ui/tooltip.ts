/** Info-bulles des boutons qui ont un raccourci clavier (affichées par la feuille de style). */

/**
 * @param shortcut raccourci affiché, par exemple « Ctrl+Z »
 * @param description précision facultative, placée avant le raccourci
 */
export function addTooltip(button: HTMLElement, shortcut: string, description = ''): void {
  button.dataset.tooltip = description ? `${description} (${shortcut})` : shortcut;
  // Noms de touches attendus par les lecteurs d'écran.
  const keys = shortcut
    .replace('Ctrl', 'Control')
    .replace('Échap', 'Escape')
    .replace('Suppr', 'Delete');
  button.setAttribute('aria-keyshortcuts', keys);
}

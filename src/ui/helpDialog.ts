/** Fenêtre d'aide : fonctionnement de l'application et raccourcis. */
import { X } from 'lucide';
import { t } from '../i18n';
import { h } from './dom';
import { icon } from './icons';
import { createLegend } from './legend';

/** Touches (plusieurs si elles ont le même effet) et action. */
const SHORTCUTS: readonly { keys: readonly string[]; action: string }[] = [
  { keys: ['Ctrl+Z'], action: t('toolbar.undo') },
  { keys: ['Ctrl+Y'], action: t('toolbar.redo') },
  { keys: ['Ctrl+C'], action: t('help.copyTree') },
  { keys: ['Ctrl+V'], action: t('help.pasteTree') },
  { keys: [t('keys.delete')], action: t('help.removeTree') },
  { keys: [t('keys.escape'), t('keys.rightClick')], action: t('help.cancel') },
  { keys: ['R'], action: t('map.recenterTooltip') },
  { keys: ['D'], action: t('help.disable') },
  { keys: ['Alt+N'], action: t('help.new') },
  { keys: ['Alt+C'], action: t('help.openCatalog') },
  { keys: ['Alt+L'], action: t('toolbar.copyLink') },
  { keys: ['Alt+P'], action: t('toolbar.savePng') },
  { keys: ['?'], action: t('help.openHelp') },
];

/** Crée la fenêtre et renvoie la fonction qui l'ouvre. */
export function createHelpDialog(): () => void {
  const close = (): void => dialog.close();
  const dialog = h(
    'dialog',
    { className: 'help-dialog', ariaLabel: t('help.title') },
    h(
      'header',
      { className: 'panel__header' },
      h('h2', {}, t('help.title')),
      h('button', { className: 'link', onclick: close }, icon(X), t('common.close')),
    ),
    h(
      'div',
      { className: 'help-dialog__content' },
      section(
        t('help.stepsTitle'),
        h(
          'ol',
          {},
          step(t('steps.zone'), t('help.stepZone')),
          step(t('steps.existing'), t('help.stepExisting')),
          step(t('steps.design'), t('help.stepDesign')),
        ),
      ),
      section(
        t('help.treesTitle'),
        h(
          'ul',
          {},
          h('li', {}, t('help.treesPlace')),
          h('li', {}, t('help.treesAdd')),
          h('li', {}, t('help.treesEdit')),
          h('li', {}, t('help.treesSize')),
        ),
      ),
      section(
        t('help.colorsTitle'),
        createLegend(),
        h('p', {}, t('help.colorsRule')),
        h('p', {}, t('help.colorsDisable')),
      ),
      section(t('help.catalogTitle'), h('p', {}, t('help.catalogText'))),
      section(
        t('help.savingTitle'),
        h('p', {}, t('help.savingLink')),
        h('p', {}, t('help.savingCatalog')),
      ),
      section(t('help.shortcutsTitle'), createShortcutTable()),
    ),
  );
  document.body.append(dialog);
  return () => {
    dialog.showModal();
    dialog.querySelector('.help-dialog__content')!.scrollTop = 0;
  };
}

function section(title: string, ...content: HTMLElement[]): HTMLElement {
  return h('section', {}, h('h3', {}, title), ...content);
}

function step(name: string, description: string): HTMLElement {
  return h('li', {}, h('strong', {}, name), t('common.colon') + description);
}

function createShortcutTable(): HTMLElement {
  const rows = SHORTCUTS.map(({ keys, action }) => {
    const names = keys.flatMap((key, index) => [index > 0 && t('common.or'), h('kbd', {}, key)]);
    const header = h('th', { scope: 'row' }, ...names);
    return h('tr', {}, header, h('td', {}, action));
  });
  return h('table', { className: 'shortcuts' }, h('tbody', {}, ...rows));
}

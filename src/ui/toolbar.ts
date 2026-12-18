/** Actions générales : annuler, nouveau, partager, exporter, catalogue, aide, cookies. */
import { BookOpen, CircleQuestionMark, FilePlus2, ImageDown, Link, Redo2, Undo2, type IconNode } from 'lucide';
import { EMPTY_ORCHARD } from '../domain/orchard';
import { exportPng } from '../export/pngExport';
import { t } from '../i18n';
import type { MapView } from '../map/mapView';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { downloadFile, h } from './dom';
import { cookieIcon, icon } from './icons';
import { notify } from './notifications';
import { addTooltip } from './tooltip';

/** Remplit la barre et renvoie ses actions, par lettre de raccourci (avec Alt). */
export function createToolbar(
  container: HTMLElement,
  orchard: OrchardStore,
  session: SessionStore,
  mapView: MapView,
  openCatalog: () => void,
  openHelp: () => void,
  openCookies: () => void,
): Record<string, () => void> {
  const startOver = (): void => {
    const { zone, trees } = orchard.value;
    const isEmpty = zone.length === 0 && trees.length === 0;
    if (!isEmpty && !confirm(t('toolbar.newConfirm'))) return;
    orchard.update(() => EMPTY_ORCHARD);
    session.goToStep(1);
    notify(t('toolbar.emptied'));
  };

  const copyLink = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(location.href);
      notify(t('toolbar.linkCopied'));
    } catch {
      notify(t('toolbar.linkNotCopied'), 'error');
    }
  };

  const savePng = async (): Promise<void> => {
    // Le raccourci clavier ne tient pas compte du bouton désactivé.
    if (exportButton.disabled) return;
    exportButton.disabled = true;
    notify(t('toolbar.pngCreating'));
    try {
      const { blob, missingTiles } = await exportPng(
        orchard.value,
        mapView.baseSource,
        mapView.map.getBounds(),
      );
      downloadFile(blob, t('toolbar.pngFileName'));
      if (missingTiles === 0) notify(t('toolbar.pngSaved'));
      else notify(t('toolbar.pngIncomplete'), 'error');
    } catch {
      notify(t('toolbar.pngFailed'), 'error');
    } finally {
      exportButton.disabled = false;
    }
  };

  const createButton = (
    node: IconNode,
    label: string,
    onclick: () => void,
    shortcut: string,
    description = '',
  ): HTMLButtonElement => {
    const button = h('button', { className: 'button', onclick }, icon(node), label);
    addTooltip(button, shortcut, description);
    return button;
  };
  const createGroup = (label: string, ...buttons: HTMLElement[]): HTMLElement => {
    const group = h('div', { className: 'toolbar__group', ariaLabel: label }, ...buttons);
    group.setAttribute('role', 'group');
    return group;
  };

  const undo = createButton(Undo2, t('toolbar.undo'), () => orchard.undo(), 'Ctrl+Z');
  const redo = createButton(Redo2, t('toolbar.redo'), () => orchard.redo(), 'Ctrl+Y');
  const exportButton = createButton(ImageDown, t('toolbar.savePng'), () => void savePng(), 'Alt+P');

  const syncHistory = (): void => {
    undo.disabled = !orchard.canUndo;
    redo.disabled = !orchard.canRedo;
  };
  orchard.subscribe(syncHistory);
  syncHistory();

  container.append(
    createGroup(t('toolbar.history'), undo, redo),
    createGroup(
      t('toolbar.orchard'),
      createButton(FilePlus2, t('toolbar.new'), startOver, 'Alt+N', t('toolbar.newTooltip')),
      createButton(BookOpen, t('toolbar.catalog'), openCatalog, 'Alt+C'),
    ),
    createGroup(
      t('toolbar.share'),
      createButton(Link, t('toolbar.copyLink'), () => void copyLink(), 'Alt+L'),
      exportButton,
    ),
    createGroup(
      t('toolbar.help'),
      createButton(CircleQuestionMark, t('toolbar.help'), openHelp, '?'),
      createCookieButton(openCookies),
    ),
  );
  return {
    n: startOver,
    c: openCatalog,
    l: () => void copyLink(),
    p: () => void savePng(),
  };
}

/** Bouton sans texte : son nom est lu par les lecteurs d'écran et affiché au survol. */
function createCookieButton(onclick: () => void): HTMLButtonElement {
  const label = t('cookies.manage');
  const button = h('button', { className: 'button button--icon', onclick, ariaLabel: label }, cookieIcon());
  button.dataset.tooltip = label;
  return button;
}

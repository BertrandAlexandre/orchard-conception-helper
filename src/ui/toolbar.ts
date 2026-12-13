/** Actions générales : annuler, nouveau, partager, exporter, catalogue, aide. */
import { BookOpen, CircleQuestionMark, FilePlus2, ImageDown, Link, Redo2, Undo2, type IconNode } from 'lucide';
import { EMPTY_ORCHARD } from '../domain/orchard';
import { exportPng } from '../export/pngExport';
import type { MapView } from '../map/mapView';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { downloadFile, h } from './dom';
import { icon } from './icons';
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
): Record<string, () => void> {
  const startOver = (): void => {
    orchard.update(() => EMPTY_ORCHARD);
    session.goToStep(1);
    notify('Verger vidé. « Annuler » permet de le retrouver.');
  };

  const copyLink = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(location.href);
      notify('Lien copié : il contient tout le verger.');
    } catch {
      notify("Copie impossible : copiez l'adresse depuis la barre du navigateur.", 'error');
    }
  };

  const savePng = async (): Promise<void> => {
    // Le raccourci clavier ne tient pas compte du bouton désactivé.
    if (exportButton.disabled) return;
    exportButton.disabled = true;
    notify("Création de l'image…");
    try {
      const { blob, missingTiles } = await exportPng(
        orchard.value,
        mapView.baseSource,
        mapView.map.getBounds(),
      );
      downloadFile(blob, 'verger.png');
      if (missingTiles === 0) notify('Image enregistrée.');
      else notify('Image enregistrée, mais une partie du fond de carte manque.', 'error');
    } catch {
      notify("L'image n'a pas pu être créée. Réessayez.", 'error');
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

  const undo = createButton(Undo2, 'Annuler', () => orchard.undo(), 'Ctrl+Z');
  const redo = createButton(Redo2, 'Rétablir', () => orchard.redo(), 'Ctrl+Y');
  const exportButton = createButton(ImageDown, 'Enregistrer en PNG', () => void savePng(), 'Alt+P');

  const syncHistory = (): void => {
    undo.disabled = !orchard.canUndo;
    redo.disabled = !orchard.canRedo;
  };
  orchard.subscribe(syncHistory);
  syncHistory();

  container.append(
    createGroup('Historique', undo, redo),
    createGroup(
      'Verger et catalogue',
      createButton(FilePlus2, 'Nouveau', startOver, 'Alt+N', 'Vider le verger'),
      createButton(BookOpen, 'Catalogue', openCatalog, 'Alt+C'),
    ),
    createGroup(
      'Partage',
      createButton(Link, 'Copier le lien', () => void copyLink(), 'Alt+L'),
      exportButton,
    ),
    createGroup('Aide', createButton(CircleQuestionMark, 'Aide', openHelp, '?')),
  );
  return {
    n: startOver,
    c: openCatalog,
    l: () => void copyLink(),
    p: () => void savePng(),
  };
}

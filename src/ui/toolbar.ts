/** Actions générales : annuler, nouveau, partager, exporter, catalogue. */
import { BookOpen, FilePlus2, ImageDown, Link, Redo2, Undo2, type IconNode } from 'lucide';
import { EMPTY_ORCHARD } from '../domain/orchard';
import { exportPng } from '../export/pngExport';
import type { MapView } from '../map/mapView';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { downloadFile, h } from './dom';
import { icon } from './icons';
import { notify } from './notifications';

export function createToolbar(
  container: HTMLElement,
  orchard: OrchardStore,
  session: SessionStore,
  mapView: MapView,
  openCatalog: () => void,
): void {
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
    title = '',
  ): HTMLButtonElement => h('button', { className: 'button', onclick, title }, icon(node), label);

  const undo = createButton(Undo2, 'Annuler', () => orchard.undo(), 'Ctrl+Z');
  const redo = createButton(Redo2, 'Rétablir', () => orchard.redo(), 'Ctrl+Y');
  const exportButton = createButton(ImageDown, 'Enregistrer en PNG', () => void savePng());

  const syncHistory = (): void => {
    undo.disabled = !orchard.canUndo;
    redo.disabled = !orchard.canRedo;
  };
  orchard.subscribe(syncHistory);
  syncHistory();

  container.append(
    undo,
    redo,
    createButton(FilePlus2, 'Nouveau', startOver, 'Vider le verger'),
    createButton(BookOpen, 'Catalogue', openCatalog),
    createButton(Link, 'Copier le lien', () => void copyLink()),
    exportButton,
  );
}

/** Raccourcis du clavier et du clic droit. */
import { removeTree } from '../domain/orchard';
import type { MapController } from '../map/mapController';
import type { ZoneDrawing } from '../map/zoneLayer';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';
import { notify } from './notifications';

export interface ShortcutActions {
  /**
   * Actions appelées avec Alt et une lettre. Ctrl+N ou Ctrl+L sont réservés par
   * les navigateurs ; ces lettres-ci n'ouvrent pas leurs menus.
   */
  readonly withAlt: Readonly<Record<string, () => void>>;
  readonly toggleDisableMode: () => void;
  readonly recenter: () => void;
  readonly openHelp: () => void;
}

export function installShortcuts(
  orchard: OrchardStore,
  session: SessionStore,
  drawing: ZoneDrawing,
  mapController: MapController,
  { withAlt, toggleDisableMode, recenter, openHelp }: ShortcutActions,
): void {
  // Le clic droit abandonne l'action en cours au lieu d'ouvrir le menu du navigateur.
  document.addEventListener('contextmenu', (event) => {
    // Dans un champ, ce menu reste utile, par exemple pour coller.
    if (event.target instanceof Element && event.target.closest('input')) return;
    if (session.cancelAction()) event.preventDefault();
  });

  const copy = (event: KeyboardEvent): void => {
    const { selectedTreeId } = session.value;
    const tree = orchard.value.trees.find(({ id }) => id === selectedTreeId);
    // Sans arbre sélectionné, ou si du texte l'est, le navigateur copie normalement.
    if (!tree || getSelection()?.toString()) return;
    event.preventDefault();
    session.patch({ copiedTree: tree, disableMode: false });
    notify('Arbre copié. Ctrl+V le colle sous la souris ; Échap ou clic droit pour annuler.');
  };

  document.addEventListener('keydown', (event) => {
    // Les fenêtres du catalogue et de l'aide gardent leurs propres raccourcis.
    if (document.querySelector('dialog[open]')) return;

    const key = event.key.toLowerCase();
    const withControl = event.ctrlKey || event.metaKey;
    const { selectedTreeId } = session.value;

    if (event.altKey) {
      // Sur Mac, Alt change le caractère : on regarde aussi la touche elle-même.
      const action = withAlt[key] ?? withAlt[event.code.replace('Key', '').toLowerCase()];
      if (!action || withControl || event.repeat) return;
      event.preventDefault();
      action();
      return;
    }

    if (event.target instanceof Element && event.target.closest('input, select')) return;

    if (withControl && (key === 'y' || (key === 'z' && event.shiftKey))) {
      event.preventDefault();
      orchard.redo();
    } else if (withControl && key === 'z') {
      event.preventDefault();
      orchard.undo();
    } else if (withControl && key === 'c') {
      copy(event);
    } else if (withControl && key === 'v') {
      if (!session.value.copiedTree) return;
      event.preventDefault();
      mapController.pasteTree();
    } else if (withControl) {
      return;
    } else if (key === 'd' && !event.repeat) {
      toggleDisableMode();
    } else if (key === 'r') {
      recenter();
    } else if (key === '?') {
      event.preventDefault();
      openHelp();
    } else if (key === 'escape') {
      if (drawing.isActive) drawing.cancel();
      else if (!session.cancelAction()) session.patch({ selectedTreeId: null });
    } else if (key === 'delete' && selectedTreeId) {
      orchard.update((value) => removeTree(value, selectedTreeId));
      session.patch({ selectedTreeId: null });
    }
  });
}

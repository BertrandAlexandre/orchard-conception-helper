/** Raccourcis du clavier et du clic droit. */
import { removeTree } from '../domain/orchard';
import type { ZoneDrawing } from '../map/zoneLayer';
import type { OrchardStore } from '../state/orchardStore';
import type { SessionStore } from '../state/session';

export function installShortcuts(
  orchard: OrchardStore,
  session: SessionStore,
  drawing: ZoneDrawing,
): void {
  // Pendant un placement, le clic droit l'abandonne au lieu d'ouvrir le menu du navigateur.
  document.addEventListener('contextmenu', (event) => {
    if (!session.value.armedKind) return;
    // Dans un champ, le menu du navigateur reste utile, par exemple pour coller.
    if (event.target instanceof Element && event.target.closest('input')) return;
    event.preventDefault();
    session.patch({ armedKind: null });
  });

  document.addEventListener('keydown', (event) => {
    // Les champs et la fenêtre du catalogue gardent leurs propres raccourcis.
    if (event.target instanceof Element && event.target.closest('input, select, dialog')) return;

    const key = event.key.toLowerCase();
    const withControl = event.ctrlKey || event.metaKey;
    const { armedKind, selectedTreeId } = session.value;

    if (withControl && (key === 'y' || (key === 'z' && event.shiftKey))) {
      event.preventDefault();
      orchard.redo();
    } else if (withControl && key === 'z') {
      event.preventDefault();
      orchard.undo();
    } else if (key === 'escape') {
      if (drawing.isActive) drawing.cancel();
      else if (armedKind) session.patch({ armedKind: null });
      else session.patch({ selectedTreeId: null });
    } else if (key === 'delete' && selectedTreeId) {
      orchard.update((value) => removeTree(value, selectedTreeId));
      session.patch({ selectedTreeId: null });
    }
  });
}

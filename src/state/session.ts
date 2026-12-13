/** État de l'interface : il n'est ni sauvegardé ni annulable. */
import type { Orchard, Tree, TreeKind } from '../domain/types';
import { Observable } from './observable';

/** 1 : zone ; 2 : arbres en place (conservés ou supprimables) ; 3 : arbres à planter. */
export type Step = 1 | 2 | 3;

/**
 * Outil de l'étape 1 : choisir une parcelle, dessiner un contour, modifier les
 * points existants ou déplacer toute la zone.
 */
export type ZoneTool = 'parcel' | 'draw' | 'edit' | 'move';

export interface Session {
  readonly step: Step;
  readonly zoneTool: ZoneTool;
  /** Arbre du catalogue prêt à être placé au prochain clic sur la carte. */
  readonly armedKind: TreeKind | null;
  /** Statut des arbres placés à l'étape 2. */
  readonly existingStatus: 'kept' | 'removable';
  readonly selectedTreeId: string | null;
  /** Mode où un clic désactive ou réactive un arbre supprimable. */
  readonly disableMode: boolean;
  /** Copie de l'arbre au moment du Ctrl+C, jusqu'à ce qu'il soit collé ou abandonné. */
  readonly copiedTree: Tree | null;
}

export class SessionStore extends Observable<Session> {
  constructor() {
    super({
      step: 1,
      zoneTool: 'parcel',
      armedKind: null,
      existingStatus: 'kept',
      selectedTreeId: null,
      disableMode: false,
      copiedTree: null,
    });
  }

  patch(changes: Partial<Session>): void {
    this.set({ ...this.value, ...changes });
  }

  /** Prépare un arbre à placer, ou abandonne le placement avec `null`. */
  arm(armedKind: TreeKind | null): void {
    this.patch({ armedKind, selectedTreeId: null, disableMode: false, copiedTree: null });
  }

  /** Change d'étape en abandonnant l'action en cours ; un arbre copié reste disponible. */
  goToStep(step: Step): void {
    this.patch({ step, armedKind: null, selectedTreeId: null, disableMode: false });
  }

  /** Abandonne une seule action : placement, désactivation ou copie. Renvoie `false` s'il n'y en a pas. */
  cancelAction(): boolean {
    const { armedKind, disableMode, copiedTree } = this.value;
    if (armedKind) this.patch({ armedKind: null });
    else if (disableMode) this.patch({ disableMode: false });
    else if (copiedTree) this.patch({ copiedTree: null });
    else return false;
    return true;
  }
}

/** Étape la plus utile à l'ouverture d'un verger. */
export function suggestStep({ zone, trees }: Orchard): Step {
  if (trees.some(({ status }) => status === 'future')) return 3;
  return zone.length > 0 || trees.length > 0 ? 2 : 1;
}

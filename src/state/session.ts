/** État de l'interface : il n'est ni sauvegardé ni annulable. */
import type { Orchard, TreeKind } from '../domain/types';
import { Observable } from './observable';

/** 1 : zone ; 2 : arbres conservés ; 3 : arbres supprimables et futurs. */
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
  /** Statut des arbres placés à l'étape 3. */
  readonly plannedStatus: 'future' | 'removable';
  readonly selectedTreeId: string | null;
}

export class SessionStore extends Observable<Session> {
  constructor() {
    super({
      step: 1,
      zoneTool: 'parcel',
      armedKind: null,
      plannedStatus: 'future',
      selectedTreeId: null,
    });
  }

  patch(changes: Partial<Session>): void {
    this.set({ ...this.value, ...changes });
  }

  /** Change d'étape en abandonnant l'action en cours. */
  goToStep(step: Step): void {
    this.patch({ step, armedKind: null, selectedTreeId: null });
  }
}

/** Étape la plus utile à l'ouverture d'un verger. */
export function suggestStep({ zone, trees }: Orchard): Step {
  if (trees.some(({ status }) => status !== 'kept')) return 3;
  return zone.length > 0 || trees.length > 0 ? 2 : 1;
}

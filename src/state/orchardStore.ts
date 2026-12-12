/** Verger en cours d'édition, avec annulation et rétablissement. */
import { EMPTY_ORCHARD } from '../domain/orchard';
import type { Orchard } from '../domain/types';
import { Observable } from './observable';

const MAX_HISTORY = 100;

export class OrchardStore extends Observable<Orchard> {
  private past: Orchard[] = [];
  private future: Orchard[] = [];

  constructor() {
    super(EMPTY_ORCHARD);
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  /** Applique une modification annulable. */
  update(change: (orchard: Orchard) => Orchard): void {
    const next = change(this.value);
    if (next === this.value) return;
    this.past = [...this.past, this.value].slice(-MAX_HISTORY);
    this.future = [];
    this.set(next);
  }

  /** Charge un autre verger et oublie l'historique. */
  load(orchard: Orchard): void {
    this.past = [];
    this.future = [];
    this.set(orchard);
  }

  undo(): void {
    const previous = this.past.pop();
    if (!previous) return;
    this.future.push(this.value);
    this.set(previous);
  }

  redo(): void {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(this.value);
    this.set(next);
  }
}

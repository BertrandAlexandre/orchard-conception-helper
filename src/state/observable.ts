/** Valeur dont les changements peuvent être suivis. */
export class Observable<T> {
  private readonly listeners = new Set<(value: T, previous: T) => void>();

  constructor(private current: T) {}

  get value(): T {
    return this.current;
  }

  set(value: T): void {
    if (Object.is(value, this.current)) return;
    const previous = this.current;
    this.current = value;
    this.listeners.forEach((listener) => listener(value, previous));
  }

  /** Appelle `listener` à chaque changement, mais pas immédiatement. */
  subscribe(listener: (value: T, previous: T) => void): void {
    this.listeners.add(listener);
  }
}

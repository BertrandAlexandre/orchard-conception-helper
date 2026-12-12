/** Navigation entre les trois étapes. */
import type { SessionStore, Step } from '../state/session';
import { h } from './dom';

const STEPS: readonly { step: Step; label: string }[] = [
  { step: 1, label: 'Zone' },
  { step: 2, label: 'Arbres conservés' },
  { step: 3, label: 'Conception' },
];

export function createStepNavigation(container: HTMLElement, session: SessionStore): void {
  const buttons = STEPS.map(({ step, label }) => ({
    step,
    element: h(
      'button',
      { className: 'steps__item', onclick: () => session.goToStep(step) },
      h('span', { className: 'steps__number' }, String(step)),
      label,
    ),
  }));
  const sync = (): void => {
    for (const { step, element } of buttons) {
      element.ariaCurrent = step === session.value.step ? 'step' : 'false';
    }
  };
  session.subscribe(sync);
  sync();
  container.append(...buttons.map(({ element }) => element));
}

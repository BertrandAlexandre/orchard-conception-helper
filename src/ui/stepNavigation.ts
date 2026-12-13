/** Navigation entre les trois étapes. */
import { t } from '../i18n';
import type { SessionStore, Step } from '../state/session';
import { h } from './dom';

const STEPS: readonly { step: Step; label: string }[] = [
  { step: 1, label: t('steps.zone') },
  { step: 2, label: t('steps.existing') },
  { step: 3, label: t('steps.design') },
];

export function createStepNavigation(
  container: HTMLElement,
  session: SessionStore,
  goToStep: (step: Step) => void,
): void {
  const buttons = STEPS.map(({ step, label }) => ({
    step,
    element: h(
      'button',
      { className: 'steps__item', onclick: () => goToStep(step) },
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
  container.ariaLabel = t('steps.label');
  container.append(...buttons.map(({ element }) => element));
}

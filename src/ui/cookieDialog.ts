/** Fenêtre qui demande à l'utilisateur d'accepter ou de refuser les cookies. */
import { t } from '../i18n';
import type { Consent } from '../persistence/consent';
import { h } from './dom';

/**
 * Ouvre la fenêtre. `onClose` reçoit le choix, ou `null` si elle est fermée
 * sans choisir (touche Échap).
 */
export function openCookieDialog(onClose: (choice: Consent | null) => void): void {
  let choice: Consent | null = null;
  const choose = (value: Consent) => (): void => {
    choice = value;
    dialog.close();
  };

  const dialog = h(
    'dialog',
    { className: 'help-dialog cookie-dialog', ariaLabel: t('cookies.title') },
    h('header', { className: 'panel__header' }, h('h2', {}, t('cookies.title'))),
    h(
      'div',
      { className: 'help-dialog__content cookie-dialog__content' },
      h('p', {}, t('cookies.intro')),
      h(
        'section',
        {},
        h('p', {}, t('cookies.withoutTitle')),
        h('ul', {}, h('li', {}, t('cookies.noAutosave')), h('li', {}, t('cookies.noCatalog'))),
        h('p', {}, t('cookies.alternative')),
      ),
      h('p', {}, t('cookies.privacy')),
      h('p', {}, t('cookies.duration')),
    ),
    // Même apparence pour les deux boutons : refuser doit être aussi simple qu'accepter.
    h(
      'footer',
      { className: 'cookie-dialog__actions' },
      h('button', { className: 'button', onclick: choose('refused') }, t('cookies.refuse')),
      h('button', { className: 'button', onclick: choose('accepted') }, t('cookies.accept')),
    ),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose(choice);
  });
  document.body.append(dialog);
  dialog.showModal();
}

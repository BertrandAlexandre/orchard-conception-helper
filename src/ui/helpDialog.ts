/** Fenêtre d'aide : fonctionnement de l'application et raccourcis. */
import { X } from 'lucide';
import { h } from './dom';
import { icon } from './icons';
import { createLegend } from './legend';

/** Touches (plusieurs si elles ont le même effet ou se suivent) et action. */
const SHORTCUTS: readonly { keys: readonly string[]; action: string }[] = [
  { keys: ['Ctrl+Z'], action: 'Annuler' },
  { keys: ['Ctrl+Y'], action: 'Rétablir' },
  { keys: ['Ctrl+C'], action: "Copier l'arbre sélectionné" },
  { keys: ['Ctrl+V'], action: "Coller l'arbre sous la souris" },
  { keys: ['Suppr'], action: "Supprimer l'arbre sélectionné" },
  { keys: ['Échap', 'Clic droit'], action: 'Abandonner le placement, la copie ou la désactivation' },
  { keys: ['R'], action: 'Recentrer la carte sur la zone' },
  { keys: ['D'], action: 'Activer ou quitter la désactivation des arbres' },
  { keys: ['Alt+N'], action: 'Nouveau verger' },
  { keys: ['Alt+C'], action: 'Ouvrir le catalogue' },
  { keys: ['Alt+L'], action: 'Copier le lien' },
  { keys: ['Alt+P'], action: 'Enregistrer en PNG' },
  { keys: ['?'], action: 'Ouvrir cette aide' },
];

/** Crée la fenêtre et renvoie la fonction qui l'ouvre. */
export function createHelpDialog(): () => void {
  const close = (): void => dialog.close();
  const dialog = h(
    'dialog',
    { className: 'help-dialog', ariaLabel: 'Aide' },
    h(
      'header',
      { className: 'panel__header' },
      h('h2', {}, 'Aide'),
      h('button', { className: 'link', onclick: close }, icon(X), 'Fermer'),
    ),
    h(
      'div',
      { className: 'help-dialog__content' },
      section(
        'Les trois étapes',
        h(
          'ol',
          {},
          item(
            'Zone',
            'cherchez votre commune, puis cliquez sur vos parcelles cadastrales ou dessinez le contour. « Modifier » ajuste les points, « Déplacer » fait glisser toute la zone.',
          ),
          item(
            'État actuel',
            'placez les arbres déjà en place, « À conserver » ou « Supprimable ».',
          ),
          item(
            'Conception',
            "placez les arbres à planter. Leur couleur indique s'ils ont assez de place et de lumière.",
          ),
        ),
      ),
      section(
        'Placer et modifier un arbre',
        h(
          'ul',
          {},
          h('li', {}, 'Dans la liste, ouvrez une espèce, choisissez une variété ou un porte-greffe, puis cliquez sur la carte.'),
          h('li', {}, "Si un nom n'existe pas, cherchez-le puis cliquez sur « Ajouter » : il est enregistré dans le catalogue."),
          h('li', {}, 'Faites glisser un arbre pour le déplacer. Cliquez dessus pour modifier sa fiche, le verrouiller ou le supprimer.'),
          h('li', {}, "Les dimensions viennent du porte-greffe, sinon de la variété, sinon de l'espèce. Vous pouvez les changer dans la fiche."),
        ),
      ),
      section(
        'Couleurs et espacement',
        createLegend(),
        h(
          'p',
          {},
          "La couleur d'un arbre à planter dépend de l'espace entre sa ramure et celle de son voisin le plus gênant. Un arbre placé au nord d'un plus grand est dans son ombre : il lui faut plus d'espace.",
        ),
        h(
          'p',
          {},
          'Pour tester le verger sans un arbre supprimable, activez « Désactiver des arbres » sur la carte, puis cliquez dessus. Un second clic le réactive.',
        ),
      ),
      section(
        'Catalogue',
        h(
          'p',
          {},
          'Ajoutez et modifiez vos espèces, porte-greffes et variétés. Rangez les plus populaires en haut : les 5 premiers sont proposés dans la liste. Le catalogue peut être exporté et importé en JSON.',
        ),
      ),
      section(
        'Sauvegarde',
        h(
          'p',
          {},
          "Tout le verger est contenu dans l'adresse de la page. Utilisez « Copier le lien » pour le garder ou le partager : toute personne qui a ce lien peut voir le verger et son emplacement.",
        ),
        h(
          'p',
          {},
          "Le catalogue, lui, est mémorisé dans ce navigateur et n'est pas dans le lien : exportez-le pour en garder une copie.",
        ),
      ),
      section('Raccourcis', createShortcutTable()),
    ),
  );
  document.body.append(dialog);
  return () => {
    dialog.showModal();
    dialog.querySelector('.help-dialog__content')!.scrollTop = 0;
  };
}

function section(title: string, ...content: HTMLElement[]): HTMLElement {
  return h('section', {}, h('h3', {}, title), ...content);
}

function item(name: string, description: string): HTMLElement {
  return h('li', {}, h('strong', {}, name), ` : ${description}`);
}

function createShortcutTable(): HTMLElement {
  const rows = SHORTCUTS.map(({ keys, action }) => {
    const names = keys.flatMap((key, index) => [index > 0 && ' ou ', h('kbd', {}, key)]);
    const header = h('th', { scope: 'row' }, ...names);
    return h('tr', {}, header, h('td', {}, action));
  });
  return h('table', { className: 'shortcuts' }, h('tbody', {}, ...rows));
}

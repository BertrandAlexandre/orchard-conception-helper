/** Création d'éléments HTML. */

type Child = Node | string | null | false;

/**
 * Crée un élément, par exemple `h('button', { className: 'button', onclick }, 'Valider')`.
 *
 * Les textes sont toujours insérés comme du texte, jamais comme du HTML : les
 * noms venant d'un lien ou d'un catalogue importé ne peuvent pas exécuter de code.
 */
export function h<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  properties: Partial<Omit<HTMLElementTagNameMap[Tag], 'style'>> = {},
  ...children: Child[]
): HTMLElementTagNameMap[Tag] {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

/** Retrouve un élément de `index.html`. */
export function getRequired(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Élément #${id} introuvable`);
  return element;
}

/** Champ précédé de son libellé. */
export function field(label: string, control: HTMLElement): HTMLLabelElement {
  return h('label', { className: 'field' }, h('span', {}, label), control);
}

/** Propose un fichier au téléchargement. */
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: fileName }).click();
  // Laisse au navigateur le temps de commencer le téléchargement.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

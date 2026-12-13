/** Création et modification d'un verger. Toutes les fonctions renvoient un nouvel objet. */
import { t } from '../i18n';
import { snapPosition } from './geo';
import type { Orchard, Position, Ring, Tree, TreeKind } from './types';

export const EMPTY_ORCHARD: Orchard = { zone: [], trees: [] };

export const PLANTING_YEAR_LIMITS = { min: 1500, max: 2200 } as const;

let nextTreeNumber = 1;

/** Crée un arbre avec un identifiant unique pour la session. */
export function createTree(data: Omit<Tree, 'id'>): Tree {
  return { ...data, position: snapPosition(data.position), id: `tree-${nextTreeNumber++}` };
}

export function addTree(orchard: Orchard, tree: Tree): Orchard {
  return { ...orchard, trees: [...orchard.trees, tree] };
}

export function updateTree(
  orchard: Orchard,
  id: string,
  changes: Partial<Omit<Tree, 'id'>>,
): Orchard {
  return {
    ...orchard,
    trees: orchard.trees.map((tree) => (tree.id === id ? { ...tree, ...changes } : tree)),
  };
}

export function removeTree(orchard: Orchard, id: string): Orchard {
  return { ...orchard, trees: orchard.trees.filter((tree) => tree.id !== id) };
}

export function addRings(orchard: Orchard, rings: readonly Ring[]): Orchard {
  return { ...orchard, zone: [...orchard.zone, ...rings.map((ring) => ring.map(snapPosition))] };
}

export function replaceRing(orchard: Orchard, index: number, ring: Ring): Orchard {
  return {
    ...orchard,
    zone: orchard.zone.map((current, i) => (i === index ? ring.map(snapPosition) : current)),
  };
}

/** Décale toute la zone, par exemple si le cadastre ne correspond pas à la photo aérienne. */
export function moveZone(orchard: Orchard, offset: Position): Orchard {
  // Un décalage aligné sur la grille conserve exactement la forme des contours.
  const { lat, lng } = snapPosition(offset);
  if (lat === 0 && lng === 0) return orchard;
  return {
    ...orchard,
    zone: orchard.zone.map((ring) =>
      ring.map((vertex) => snapPosition({ lat: vertex.lat + lat, lng: vertex.lng + lng })),
    ),
  };
}

export function removeRing(orchard: Orchard, index: number): Orchard {
  return { ...orchard, zone: orchard.zone.filter((_, i) => i !== index) };
}

/** Informations complémentaires renseignées : variété, porte-greffe, puis provenance et année. */
export function treeDetails({ variety, rootstock, origin, plantingYear }: Tree): string[] {
  const provenance = [origin, plantingYear].filter(Boolean).join(', ');
  return [variety, rootstock && graftedOn(rootstock), provenance].filter(Boolean);
}

/** Nom complet, par exemple « Pommier Reinette grise sur M9 ». */
export function fullTreeName({ species, variety, rootstock }: TreeKind): string {
  return [species, variety, rootstock && graftedOn(rootstock)].filter(Boolean).join(' ');
}

function graftedOn(rootstock: string): string {
  return t('common.onRootstock', { rootstock });
}

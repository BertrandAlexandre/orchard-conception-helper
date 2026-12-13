/**
 * Règles d'espacement entre les arbres.
 *
 * L'espace mesuré est celui entre les deux ramures (distance entre les troncs
 * moins les deux rayons). Avec M = moyenne des deux rayons, soit un
 * quart de la somme des diamètres, l'espace conseillé va de M/2 à M.
 *
 * Il augmente par tranches (voir `SHADE_TIERS`) quand un arbre est au nord d'un
 * plus grand, donc dans son ombre : plus l'écart de hauteur est important, plus
 * il faut d'espace.
 */
import { offsetInMeters } from './geo';
import type { Tree } from './types';

/** `tooClose` : sous le min ; `good` : entre min et max ; `wide` : au-dessus du max. */
export type SpacingRating = 'tooClose' | 'good' | 'wide';

/** Relation d'un arbre avec un voisin. */
export interface NeighborSpacing {
  readonly neighbor: Tree;
  /** Espace entre les ramures en mètres, négatif si elles se chevauchent. */
  readonly gap: number;
  readonly min: number;
  readonly max: number;
  readonly rating: SpacingRating;
  /** Ombre portée : subie par l'arbre évalué, projetée sur son voisin, ou aucune. */
  readonly shade: 'received' | 'cast' | 'none';
}

export interface TreeAssessment {
  /** Pire note parmi tous les voisins. */
  readonly rating: SpacingRating;
  /** Voisins dont l'espacement est inférieur au max, du plus gênant au moins gênant. */
  readonly neighbors: readonly NeighborSpacing[];
}

/** Espace conseillé sans ombre, en multiples de M. */
const NORMAL_FACTORS = { min: 0.5, max: 1 };

/**
 * Espace conseillé avec ombre, en multiples de M, selon l'écart de hauteur par
 * rapport au plus grand des deux arbres. En dessous de la première tranche,
 * l'ombre est négligée. À garder par ordre croissant.
 */
const SHADE_TIERS = [
  { difference: 0.2, min: 0.6, max: 1.1 },
  { difference: 0.3, min: 0.7, max: 1.2 },
  { difference: 0.4, min: 0.8, max: 1.3 },
  { difference: 0.5, min: 0.9, max: 1.4 },
  { difference: 0.6, min: 1, max: 1.5 },
] as const;

/** Évalue l'espacement de `tree` par rapport à `neighbor`. */
export function compareTrees(tree: Tree, neighbor: Tree): NeighborSpacing {
  const { east, north } = offsetInMeters(tree.position, neighbor.position);
  const gap = Math.hypot(east, north) - (tree.diameter + neighbor.diameter) / 2;
  const averageRadius = (tree.diameter + neighbor.diameter) / 4;
  const tier = findShadeTier(tree, neighbor);
  const shade = tier ? findShade(tree, neighbor, east, north) : 'none';

  const factors = tier && shade !== 'none' ? tier : NORMAL_FACTORS;
  const min = averageRadius * factors.min;
  const max = averageRadius * factors.max;
  const rating = gap < min ? 'tooClose' : gap <= max ? 'good' : 'wide';

  return { neighbor, gap, min, max, rating, shade };
}

/** Tranche correspondant à l'écart de hauteur, s'il est assez grand pour tenir compte de l'ombre. */
function findShadeTier(a: Tree, b: Tree): (typeof SHADE_TIERS)[number] | undefined {
  const difference = Math.abs(a.height - b.height) / Math.max(a.height, b.height);
  // La marge compense les arrondis : 5,6 m est bien 20 % plus petit que 7 m.
  return SHADE_TIERS.findLast((tier) => difference >= tier.difference - 1e-9);
}

/**
 * Le « nord » est le quart de cercle centré sur le nord (du nord-ouest au
 * nord-est) ; le reste est considéré comme sud, est ou ouest.
 */
function findShade(
  tree: Tree,
  neighbor: Tree,
  east: number,
  north: number,
): NeighborSpacing['shade'] {
  const inNorthSouthAxis = Math.abs(north) >= Math.abs(east);
  if (!inNorthSouthAxis || north === 0) return 'none';

  const neighborIsNorth = north > 0;
  const treeIsSmaller = tree.height < neighbor.height;
  if (treeIsSmaller && !neighborIsNorth) return 'received';
  if (!treeIsSmaller && neighborIsNorth) return 'cast';
  return 'none';
}

/**
 * Évalue les arbres à planter. Les arbres en place comptent comme voisins mais ne
 * sont pas évalués, et ceux qui sont désactivés sont ignorés.
 */
export function assessTrees(trees: readonly Tree[]): Map<string, TreeAssessment> {
  const assessments = new Map<string, TreeAssessment>();
  const activeTrees = trees.filter(({ disabled }) => !disabled);
  for (const tree of activeTrees) {
    if (tree.status !== 'future') continue;
    const neighbors = activeTrees
      .filter((other) => other !== tree)
      .map((other) => compareTrees(tree, other))
      .filter(({ rating }) => rating !== 'wide')
      .sort((a, b) => a.gap - a.min - (b.gap - b.min));
    assessments.set(tree.id, { rating: neighbors[0]?.rating ?? 'wide', neighbors });
  }
  return assessments;
}

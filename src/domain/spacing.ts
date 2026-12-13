/**
 * Règles d'espacement entre les arbres.
 *
 * L'espace mesuré est celui entre les deux ramures (distance entre les troncs
 * moins les deux rayons). Avec M = moyenne des deux rayons, soit un
 * quart de la somme des diamètres :
 *
 * | Situation                                                   | min | max     |
 * | ----------------------------------------------------------- | --- | ------- |
 * | Même hauteur, ou plus petit au sud, à l'est ou à l'ouest     | M/2 | M       |
 * | Plus petit au nord du plus grand (il est dans son ombre)     | M   | 1,5 × M |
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

/** Deux hauteurs plus proches que cela (en mètres) sont considérées comme égales. */
const SAME_HEIGHT_TOLERANCE = 0.01;

/** Évalue l'espacement de `tree` par rapport à `neighbor`. */
export function compareTrees(tree: Tree, neighbor: Tree): NeighborSpacing {
  const { east, north } = offsetInMeters(tree.position, neighbor.position);
  const gap = Math.hypot(east, north) - (tree.diameter + neighbor.diameter) / 2;
  const averageRadius = (tree.diameter + neighbor.diameter) / 4;
  const shade = findShade(tree, neighbor, east, north);

  const min = shade === 'none' ? averageRadius / 2 : averageRadius;
  const max = shade === 'none' ? averageRadius : averageRadius * 1.5;
  const rating = gap < min ? 'tooClose' : gap <= max ? 'good' : 'wide';

  return { neighbor, gap, min, max, rating, shade };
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
  if (Math.abs(tree.height - neighbor.height) < SAME_HEIGHT_TOLERANCE) return 'none';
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

/** Apparence des arbres, commune à la carte, à la légende et à l'export PNG. */
import type { SpacingRating } from './spacing';
import type { TreeStatus } from './types';

export const RATING_COLORS: Record<SpacingRating, string> = {
  tooClose: '#d92d20',
  good: '#8fe04a',
  wide: '#12652d',
};

/** Couleur des arbres conservés, qui ne sont pas évalués. */
export const KEPT_COLOR = '#4f7fd1';

export const ZONE_COLOR = '#ffd23f';

export const RATING_LABELS: Record<SpacingRating, string> = {
  tooClose: 'Trop proche ou trop ombragé',
  good: 'Bon espacement',
  wide: 'Espacement large',
};

export const STATUS_LABELS: Record<TreeStatus, string> = {
  kept: 'En place, conservé',
  removable: 'En place, supprimable',
  future: 'À planter',
};

export interface TreeAppearance {
  readonly color: string;
  readonly fillOpacity: number;
  /** Les arbres supprimables ont un contour en pointillés. */
  readonly dashed: boolean;
}

export function treeAppearance(
  status: TreeStatus,
  rating: SpacingRating | undefined,
): TreeAppearance {
  return {
    color: rating ? RATING_COLORS[rating] : KEPT_COLOR,
    fillOpacity: 0.5,
    dashed: status === 'removable',
  };
}

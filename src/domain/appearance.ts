/** Apparence des arbres, commune à la carte, à la légende et à l'export PNG. */
import { t } from '../i18n';
import type { SpacingRating } from './spacing';
import type { Tree, TreeStatus } from './types';

export const RATING_COLORS: Record<SpacingRating, string> = {
  tooClose: '#d92d20',
  good: '#8fe04a',
  wide: '#12652d',
};

/** Couleur des arbres en place, qui ne sont pas évalués. */
export const KEPT_COLOR = '#4f7fd1';

export const ZONE_COLOR = '#ffd23f';

export const RATING_LABELS: Record<SpacingRating, string> = {
  tooClose: t('rating.tooClose'),
  good: t('rating.good'),
  wide: t('rating.wide'),
};

export const STATUS_LABELS: Record<TreeStatus, string> = {
  kept: t('status.kept'),
  removable: t('status.removable'),
  future: t('status.future'),
};

export interface TreeAppearance {
  readonly color: string;
  /** Opacité de tout l'arbre, réduite s'il est désactivé. */
  readonly opacity: number;
  /** Les arbres supprimables ont un contour en pointillés. */
  readonly dashed: boolean;
}

/** Opacité du remplissage des ramures, à multiplier par celle de l'arbre. */
export const CROWN_FILL_OPACITY = 0.5;

export function treeAppearance(
  { status, disabled }: Pick<Tree, 'status' | 'disabled'>,
  rating: SpacingRating | undefined,
): TreeAppearance {
  return {
    color: rating ? RATING_COLORS[rating] : KEPT_COLOR,
    opacity: disabled ? 0.35 : 1,
    dashed: status === 'removable',
  };
}

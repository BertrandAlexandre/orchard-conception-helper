/** Légende des couleurs des arbres. */
import { KEPT_COLOR, RATING_COLORS, RATING_LABELS, STATUS_LABELS } from '../domain/appearance';
import { t } from '../i18n';
import { h } from './dom';

export function createLegend(): HTMLElement {
  const entry = (color: string, label: string, modifier = ''): HTMLElement => {
    const swatch = h('span', { className: `swatch ${modifier}` });
    swatch.style.setProperty('--swatch', color);
    return h('li', {}, swatch, label);
  };
  return h(
    'ul',
    { className: 'legend', ariaLabel: t('library.legend') },
    entry(RATING_COLORS.tooClose, RATING_LABELS.tooClose),
    entry(RATING_COLORS.good, RATING_LABELS.good),
    entry(RATING_COLORS.wide, RATING_LABELS.wide),
    entry(KEPT_COLOR, STATUS_LABELS.kept),
    entry(KEPT_COLOR, STATUS_LABELS.removable, 'swatch--dashed'),
  );
}

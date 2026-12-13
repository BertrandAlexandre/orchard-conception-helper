/** Recherche d'une adresse ou d'une commune. */
import { t } from '../i18n';
import type { MapView } from '../map/mapView';
import { Search } from 'lucide';
import { searchPlaces, type Place } from '../services/ign';
import { h } from './dom';
import { icon } from './icons';
import { notify } from './notifications';

const PLACE_ZOOM = 17;

export function createSearchBox(mapView: MapView): HTMLElement {
  const input = h('input', {
    type: 'search',
    placeholder: t('search.placeholder'),
    ariaLabel: t('search.placeholder'),
    required: true,
    minLength: 3,
  });
  const results = h('ul', { className: 'search__results', hidden: true });
  const form = h(
    'form',
    { className: 'search' },
    input,
    h('button', { className: 'button' }, icon(Search), t('search.submit')),
    results,
  );

  const close = (): void => {
    results.hidden = true;
  };
  const goTo = ({ position }: Place): void => {
    mapView.centerOn(position, PLACE_ZOOM);
    close();
  };
  const search = async (): Promise<void> => {
    try {
      const places = await searchPlaces(input.value.trim());
      results.replaceChildren(
        ...places.map((place) =>
          h('li', {}, h('button', { type: 'button', onclick: () => goTo(place) }, place.label)),
        ),
      );
      results.hidden = places.length === 0;
      if (places.length === 0) notify(t('search.noResult'));
    } catch {
      notify(t('search.failed'), 'error');
    }
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void search();
  });
  form.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') close();
  });
  document.addEventListener('pointerdown', ({ target }) => {
    if (!form.contains(target as Node)) close();
  });
  return form;
}

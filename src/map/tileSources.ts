/** Fonds de carte de l'IGN, utilisés par la carte et par l'export PNG. */
import { t } from '../i18n';

export interface TileSource {
  readonly name: string;
  /** Adresse d'une tuile, avec les repères {x}, {y} et {z}. */
  readonly url: string;
}

/** Au-delà de ce zoom, l'IGN ne fournit plus de tuiles : les dernières sont agrandies. */
export const MAX_TILE_ZOOM = 19;

export const IGN_ATTRIBUTION = '© IGN – Géoplateforme';

function wmtsUrl(layer: string, format: 'jpeg' | 'png'): string {
  return (
    'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal' +
    `&TILEMATRIXSET=PM&LAYER=${layer}&FORMAT=image/${format}` +
    '&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'
  );
}

export const AERIAL_SOURCE: TileSource = {
  name: t('map.aerial'),
  url: wmtsUrl('ORTHOIMAGERY.ORTHOPHOTOS', 'jpeg'),
};

export const PLAN_SOURCE: TileSource = {
  name: t('map.plan'),
  url: wmtsUrl('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'png'),
};

export const CADASTRE_SOURCE: TileSource = {
  name: t('map.cadastre'),
  url: wmtsUrl('CADASTRALPARCELS.PARCELLAIRE_EXPRESS', 'png'),
};

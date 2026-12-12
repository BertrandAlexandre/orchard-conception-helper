/** Accès aux services publics de l'IGN : parcelles du cadastre et recherche d'adresses. */
import type { Position, Ring } from '../domain/types';
import { fetchWithRetry } from './http';

const PARCEL_API = 'https://apicarto.ign.fr/api/cadastre/parcelle';
const GEOCODING_API = 'https://data.geopf.fr/geocodage/search';

/** Coordonnées GeoJSON : longitude puis latitude. */
type LngLat = [number, number];

interface FeatureCollection<Geometry, Properties> {
  features: { geometry: Geometry; properties: Properties }[];
}

type ParcelGeometry =
  | { type: 'Polygon'; coordinates: LngLat[][] }
  | { type: 'MultiPolygon'; coordinates: LngLat[][][] };

export interface Parcel {
  /** Par exemple « ZB 0131 (Venesmes) ». */
  readonly label: string;
  readonly rings: readonly Ring[];
}

export interface Place {
  readonly label: string;
  readonly position: Position;
}

/** Cherche la parcelle cadastrale située sous un point ; `null` s'il n'y en a pas. */
export async function fetchParcelAt({ lat, lng }: Position): Promise<Parcel | null> {
  const point = JSON.stringify({ type: 'Point', coordinates: [lng, lat] });
  const data = await fetchJson<
    FeatureCollection<ParcelGeometry, { section: string; numero: string; nom_com: string }>
  >(`${PARCEL_API}?${new URLSearchParams({ geom: point })}`);

  const feature = data.features[0];
  if (!feature) return null;
  const { geometry, properties } = feature;
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return {
    label: `${properties.section} ${properties.numero} (${properties.nom_com})`,
    // Seul le contour extérieur est gardé : les trous éventuels sont ignorés.
    rings: polygons.flatMap(([outline]) => (outline ? [toRing(outline)] : [])),
  };
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const data = await fetchJson<FeatureCollection<{ coordinates: LngLat }, { label: string; context?: string }>>(
    `${GEOCODING_API}?${new URLSearchParams({ q: query, limit: '5' })}`,
  );
  return data.features.map(({ geometry, properties }) => ({
    label: properties.context ? `${properties.label} (${properties.context})` : properties.label,
    position: { lat: geometry.coordinates[1], lng: geometry.coordinates[0] },
  }));
}

/** En GeoJSON, le dernier point répète le premier : on le retire. */
function toRing(outline: LngLat[]): Ring {
  return outline.slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
}

async function fetchJson<T>(url: string): Promise<T> {
  return fetchWithRetry(url, (response) => response.json() as Promise<T>);
}

/** Calculs géographiques. À l'échelle d'un verger, la Terre est considérée comme plane. */
import type { Position, Ring } from './types';

/** Rayon terrestre utilisé par Leaflet : nos distances correspondent ainsi aux cercles affichés. */
export const EARTH_RADIUS = 6_371_000;

const DEGREES_TO_RADIANS = Math.PI / 180;

/** Pas de la grille des positions (1e-6° ≈ 11 cm), identique à la précision de l'URL. */
export const POSITION_SCALE = 1e6;

/**
 * Aligne une position sur la grille de sauvegarde. L'état en mémoire est ainsi
 * strictement identique à celui relu depuis l'URL.
 */
export function snapPosition({ lat, lng }: Position): Position {
  return {
    lat: Math.round(lat * POSITION_SCALE) / POSITION_SCALE,
    lng: Math.round(lng * POSITION_SCALE) / POSITION_SCALE,
  };
}

/** Décalage en mètres de `from` vers `to` : `east` et `north` sont positifs vers l'est et le nord. */
export function offsetInMeters(from: Position, to: Position): { east: number; north: number } {
  const middleLatitude = ((from.lat + to.lat) / 2) * DEGREES_TO_RADIANS;
  return {
    east: (to.lng - from.lng) * DEGREES_TO_RADIANS * EARTH_RADIUS * Math.cos(middleLatitude),
    north: (to.lat - from.lat) * DEGREES_TO_RADIANS * EARTH_RADIUS,
  };
}

/** Taille au sol d'un pixel de carte (tuiles de 256 px, projection Web Mercator). */
export function metersPerPixel(latitude: number, zoom: number): number {
  const circumference = 2 * Math.PI * EARTH_RADIUS;
  return (circumference * Math.cos(latitude * DEGREES_TO_RADIANS)) / (256 * 2 ** zoom);
}

/** Surface d'un contour en m² (formule des lacets). */
export function ringArea(ring: Ring): number {
  const origin = ring[0];
  if (!origin) return 0;
  const points = ring.map((position) => offsetInMeters(origin, position));
  let doubleArea = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length]!;
    doubleArea += point.east * next.north - next.east * point.north;
  });
  return Math.abs(doubleArea) / 2;
}

/** Indique si un point est à l'intérieur d'un contour (lancer de rayon). */
export function ringContains(ring: Ring, { lat, lng }: Position): boolean {
  let inside = false;
  ring.forEach((a, index) => {
    const b = ring[(index + 1) % ring.length]!;
    const crosses = a.lat > lat !== b.lat > lat;
    if (crosses && lng < ((b.lng - a.lng) * (lat - a.lat)) / (b.lat - a.lat) + a.lng) {
      inside = !inside;
    }
  });
  return inside;
}

/** Toutes les positions à englober pour afficher la zone et les ramures en entier. */
export function contentPositions(
  zone: readonly Ring[],
  trees: readonly { position: Position; diameter: number }[],
): Position[] {
  const crownCorners = trees.flatMap(({ position, diameter }) => {
    const latDelta = diameter / 2 / EARTH_RADIUS / DEGREES_TO_RADIANS;
    const lngDelta = latDelta / Math.cos(position.lat * DEGREES_TO_RADIANS);
    return [
      { lat: position.lat - latDelta, lng: position.lng - lngDelta },
      { lat: position.lat + latDelta, lng: position.lng + lngDelta },
    ];
  });
  return [...zone.flat(), ...crownCorners];
}

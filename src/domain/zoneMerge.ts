/** Fusion des contours adjacents de la zone, par exemple des parcelles voisines. */
import { union, type Geom } from 'polyclip-ts';
import { offsetInMeters, POSITION_SCALE, ringArea, snapPosition } from './geo';
import type { Orchard, Position, Ring } from './types';

/**
 * Écart maximal, en mètres, entre deux bords considérés comme communs. Les bords de
 * parcelles voisines ne coïncident pas exactement : leurs points sont arrondis et
 * ne sont pas toujours placés aux mêmes endroits.
 */
const BORDER_TOLERANCE = 0.5;

/** Surface en m² sous laquelle un trou n'est qu'une imprécision des bords. */
const NEGLIGIBLE_HOLE_AREA = 1;

/** Fusionne les contours adjacents ; renvoie le même verger s'il n'y en a pas. */
export function mergeAdjacentRings(orchard: Orchard): Orchard {
  const zone = [...orchard.zone];
  // Après une fusion, on réessaie tout : un contour refusé peut devenir acceptable.
  while (mergeFirstPair(zone));
  return zone.length === orchard.zone.length ? orchard : { ...orchard, zone };
}

/** Fusionne sur place les deux premiers contours qui peuvent l'être. */
function mergeFirstPair(zone: Ring[]): boolean {
  for (let i = 0; i < zone.length; i++) {
    for (let j = i + 1; j < zone.length; j++) {
      const merged = mergeRings(zone[i]!, zone[j]!);
      if (!merged) continue;
      zone[i] = merged;
      zone.splice(j, 1);
      return true;
    }
  }
  return false;
}

/**
 * Réunit deux contours qui ont un bord commun ou se chevauchent. Renvoie `null` s'ils
 * sont séparés, ne se touchent qu'en un point, ou entourent un terrain hors de la
 * zone : un contour ne peut pas avoir de trou, ce terrain serait donc ajouté à tort.
 */
function mergeRings(first: Ring, second: Ring): Ring | null {
  const snapped = snapToVertices(second, first);
  const a = insertVertices(first, snapped);
  const b = insertVertices(snapped, a);
  if (a.length < 3 || b.length < 3) return null;

  const polygons = tryUnion(a, b);
  if (polygons?.length !== 1) return null;
  const [outline, ...holes] = polygons[0]!.map(toRing);
  if (!outline || holes.some((hole) => ringArea(hole) > NEGLIGIBLE_HOLE_AREA)) return null;
  return outline;
}

/** Un contour dessiné de travers peut faire échouer le calcul : il n'est alors pas fusionné. */
function tryUnion(a: Ring, b: Ring): ReturnType<typeof union> | null {
  try {
    return union(toGeometry(a), toGeometry(b));
  } catch {
    return null;
  }
}

/** Remplace chaque point par le sommet de `target` le plus proche, s'il est assez près. */
function snapToVertices(ring: Ring, target: Ring): Ring {
  const snapped = ring.map((point) => {
    let nearest = point;
    let nearestDistance = BORDER_TOLERANCE;
    for (const vertex of target) {
      const distance = distanceToSegment(point, vertex, vertex);
      if (distance > nearestDistance) continue;
      nearest = vertex;
      nearestDistance = distance;
    }
    return nearest;
  });
  return withoutRepeats(snapped);
}

/** Fait passer `ring` par les points situés le long de ses côtés. */
function insertVertices(ring: Ring, points: Ring): Ring {
  let result = ring;
  for (const point of points) {
    if (result.some((vertex) => isSame(vertex, point))) continue;
    let nearestSide = -1;
    let nearestDistance = BORDER_TOLERANCE;
    result.forEach((start, index) => {
      const distance = distanceToSegment(point, start, result[(index + 1) % result.length]!);
      if (distance > nearestDistance) return;
      nearestSide = index;
      nearestDistance = distance;
    });
    if (nearestSide >= 0) result = result.toSpliced(nearestSide + 1, 0, point);
  }
  return result;
}

/** Distance en mètres d'un point à un segment. */
function distanceToSegment(point: Position, start: Position, end: Position): number {
  const a = offsetInMeters(point, start);
  const b = offsetInMeters(point, end);
  const east = b.east - a.east;
  const north = b.north - a.north;
  const squaredLength = east ** 2 + north ** 2;
  const ratio = squaredLength === 0 ? 0 : -(a.east * east + a.north * north) / squaredLength;
  const clamped = Math.min(1, Math.max(0, ratio));
  return Math.hypot(a.east + clamped * east, a.north + clamped * north);
}

function isSame(a: Position, b: Position): boolean {
  return a.lat === b.lat && a.lng === b.lng;
}

function withoutRepeats(ring: Ring): Ring {
  return ring.filter((point, index) => !isSame(point, ring[(index + 1) % ring.length]!));
}

/** Les calculs se font en pas de la grille de sauvegarde, donc sur des entiers. */
function toGeometry(ring: Ring): Geom {
  return [
    ring.map(({ lat, lng }): [number, number] => [
      Math.round(lng * POSITION_SCALE),
      Math.round(lat * POSITION_SCALE),
    ]),
  ];
}

/** Le dernier point répète le premier : `withoutRepeats` le retire. */
function toRing(outline: [number, number][]): Ring {
  return withoutRepeats(
    outline.map(([lng, lat]) => snapPosition({ lat: lat / POSITION_SCALE, lng: lng / POSITION_SCALE })),
  );
}

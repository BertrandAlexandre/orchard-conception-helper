import { EARTH_RADIUS } from '../src/domain/geo';
import { createTree } from '../src/domain/orchard';
import type { Tree } from '../src/domain/types';

const ORIGIN = { lat: 46.85, lng: 2.29 };
const DEGREES = 180 / Math.PI;

/** Crée un arbre de test, placé à une distance en mètres d'une origine fixe. */
export function treeAt(east: number, north: number, data: Partial<Omit<Tree, 'id'>> = {}): Tree {
  return createTree({
    species: 'Pommier',
    variety: '',
    rootstock: '',
    height: 5,
    diameter: 4,
    status: 'future',
    locked: false,
    disabled: false,
    origin: '',
    plantingYear: null,
    position: {
      lat: ORIGIN.lat + (north / EARTH_RADIUS) * DEGREES,
      lng:
        ORIGIN.lng + ((east / EARTH_RADIUS) * DEGREES) / Math.cos(ORIGIN.lat / DEGREES),
    },
    ...data,
  });
}

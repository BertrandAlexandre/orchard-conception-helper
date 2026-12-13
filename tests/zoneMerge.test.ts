import { describe, expect, it } from 'vitest';
import { ringArea } from '../src/domain/geo';
import { addRings, EMPTY_ORCHARD } from '../src/domain/orchard';
import type { Orchard, Ring } from '../src/domain/types';
import { mergeAdjacentRings } from '../src/domain/zoneMerge';
import { treeAt } from './helpers';

const ring = (...points: [number, number][]): Ring =>
  points.map(([east, north]) => treeAt(east, north).position);
const rectangle = (west: number, south: number, east: number, north: number): Ring =>
  ring([west, south], [east, south], [east, north], [west, north]);
const orchardWith = (...rings: Ring[]): Orchard => addRings(EMPTY_ORCHARD, rings);
const totalArea = ({ zone }: Orchard): number =>
  zone.reduce((sum, outline) => sum + ringArea(outline), 0);

/** Vérifie le nombre de contours, et la surface à 0,5 % près. */
function expectMerge(orchard: Orchard, count: number, area = totalArea(orchard)): void {
  const merged = mergeAdjacentRings(orchard);
  expect(merged.zone).toHaveLength(count);
  expect(Math.abs(totalArea(merged) / area - 1)).toBeLessThan(0.005);
}

describe('mergeAdjacentRings', () => {
  it('fusionne deux contours ayant un côté commun', () => {
    expectMerge(orchardWith(rectangle(0, 0, 50, 50), rectangle(50, 0, 90, 50)), 1);
  });

  it('fusionne un côté partiellement commun, même en biais', () => {
    const left = ring([0, 0], [50, 0], [63, 97], [0, 97]);
    // Points à environ 1/3 et 2/3 du côté en biais, arrondis à la grille.
    const right = ring([54.33, 32.33], [100, 30], [100, 70], [58.67, 64.67]);
    expectMerge(orchardWith(left, right), 1);
  });

  it('tolère un petit écart entre les bords, mais pas un chemin', () => {
    expectMerge(orchardWith(rectangle(0, 0, 50, 50), rectangle(50.3, 0, 90, 50)), 1);
    expectMerge(orchardWith(rectangle(0, 0, 50, 50), rectangle(52, 0, 90, 50)), 2);
  });

  it('fusionne de proche en proche, quel que soit l’ordre', () => {
    const [a, b, c] = [0, 50, 100].map((west) => rectangle(west, 0, west + 50, 50));
    expectMerge(orchardWith(a!, c!, b!, rectangle(300, 0, 350, 50)), 2);
  });

  it('fusionne les contours qui se chevauchent', () => {
    expectMerge(orchardWith(rectangle(0, 0, 50, 50), rectangle(25, 25, 75, 75)), 1, 4375);
  });

  it('renvoie le même verger si rien ne se touche, ou seulement par un coin', () => {
    const apart = orchardWith(rectangle(0, 0, 50, 50), rectangle(80, 0, 90, 50));
    const corner = orchardWith(rectangle(0, 0, 50, 50), rectangle(50, 50, 90, 90));
    expect(mergeAdjacentRings(apart)).toBe(apart);
    expect(mergeAdjacentRings(corner)).toBe(corner);
  });

  it("n'ajoute pas un terrain entouré par la zone", () => {
    const around = [
      rectangle(0, 0, 90, 30),
      rectangle(0, 60, 90, 90),
      rectangle(0, 30, 30, 60),
      rectangle(60, 30, 90, 60),
    ];
    expectMerge(orchardWith(...around), 2);
    expectMerge(orchardWith(...around, rectangle(30, 30, 60, 60)), 1);
  });
});

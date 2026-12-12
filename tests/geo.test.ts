import { describe, expect, it } from 'vitest';
import { offsetInMeters, ringArea, ringContains } from '../src/domain/geo';
import { treeAt } from './helpers';

const square = [treeAt(0, 0), treeAt(100, 0), treeAt(100, 100), treeAt(0, 100)].map(
  ({ position }) => position,
);

describe('geo', () => {
  it("oriente les décalages vers l'est et le nord", () => {
    const { east, north } = offsetInMeters(square[0]!, square[2]!);
    expect(east).toBeCloseTo(100, 0);
    expect(north).toBeCloseTo(100, 0);
  });

  it("calcule la surface d'un carré de 100 m", () => {
    expect(ringArea(square) / 10_000).toBeCloseTo(1, 2);
  });

  it('distingue intérieur et extérieur', () => {
    expect(ringContains(square, treeAt(50, 50).position)).toBe(true);
    expect(ringContains(square, treeAt(150, 50).position)).toBe(false);
  });
});

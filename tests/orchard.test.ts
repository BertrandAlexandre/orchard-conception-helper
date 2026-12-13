import { describe, expect, it } from 'vitest';
import { offsetInMeters } from '../src/domain/geo';
import { addRings, EMPTY_ORCHARD, moveZone } from '../src/domain/orchard';
import { treeAt } from './helpers';

describe('moveZone', () => {
  const ring = [treeAt(0, 0), treeAt(50, 0), treeAt(0, 50)].map(({ position }) => position);
  const tree = treeAt(10, 10);
  const orchard = { ...addRings(EMPTY_ORCHARD, [ring, ring]), trees: [tree] };

  it('décale tous les contours sans les déformer ni bouger les arbres', () => {
    const moved = moveZone(orchard, { lat: 0.00012345, lng: -0.0002 });
    expect(moved.trees).toEqual([tree]);
    moved.zone.forEach((movedRing, i) =>
      movedRing.forEach((vertex, j) => {
        const before = orchard.zone[i]![j]!;
        expect(vertex.lat - before.lat).toBeCloseTo(0.000123, 9);
        expect(vertex.lng - before.lng).toBeCloseTo(-0.0002, 9);
      }),
    );
    expect(offsetInMeters(orchard.zone[0]![0]!, moved.zone[0]![0]!).north).toBeCloseTo(13.7, 1);
  });

  it('ne change rien pour un décalage nul', () => {
    expect(moveZone(orchard, { lat: 0, lng: 0 })).toBe(orchard);
  });
});

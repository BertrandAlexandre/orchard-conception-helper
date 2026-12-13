import { describe, expect, it } from 'vitest';
import { assessTrees, compareTrees } from '../src/domain/spacing';
import { treeAt } from './helpers';

// Diamètres de 4 m, donc rayons de 2 m : moyenne M = 2, et espace entre ramures = distance - 4.
const tall = treeAt(0, 0, { height: 10 });

describe('compareTrees', () => {
  it('utilise M/2 et M pour deux arbres de même hauteur', () => {
    const result = compareTrees(treeAt(0, 0), treeAt(0, 10));
    expect(result).toMatchObject({ min: 1, max: 2, shade: 'none' });
    expect(result.gap).toBeCloseTo(6, 0);
  });

  it.each([
    ['au sud', 0, -10],
    ["à l'est", 10, 0],
    ["à l'ouest", -10, 0],
    ['au sud-est', 7, -7],
  ])('utilise M/2 et M quand le plus petit est %s', (_, east, north) => {
    const small = treeAt(east, north, { height: 3 });
    expect(compareTrees(small, tall)).toMatchObject({ min: 1, max: 2, shade: 'none' });
    expect(compareTrees(tall, small)).toMatchObject({ min: 1, max: 2, shade: 'none' });
  });

  it('utilise M et 1,5 M quand le plus petit est au nord', () => {
    const small = treeAt(2, 10, { height: 3 });
    expect(compareTrees(small, tall)).toMatchObject({ min: 2, max: 3, shade: 'received' });
    expect(compareTrees(tall, small)).toMatchObject({ min: 2, max: 3, shade: 'cast' });
  });

  it.each([
    [4.5, 'tooClose'],
    [5.5, 'good'],
    [6.5, 'wide'],
  ])('à %s m de distance sans ombre, la note est %s', (distance, rating) => {
    expect(compareTrees(treeAt(0, 0), treeAt(distance, 0)).rating).toBe(rating);
  });

  it.each([
    [5.5, 'tooClose'],
    [6.5, 'good'],
    [7.5, 'wide'],
  ])('à %s m au nord d’un arbre plus grand, la note est %s', (distance, rating) => {
    expect(compareTrees(treeAt(0, distance, { height: 3 }), tall).rating).toBe(rating);
  });
});

describe("tranches de l'ombre", () => {
  // Ici M = 2 : les espaces conseillés sont le double des coefficients.
  it.each([
    [5, 5, 1, 2],
    [10, 8.1, 1, 2],
    [10, 8, 1.2, 2.2],
    [7, 5.6, 1.2, 2.2],
    [10, 7.1, 1.2, 2.2],
    [10, 7, 1.4, 2.4],
    [10, 6, 1.6, 2.6],
    [3, 1.8, 1.6, 2.6],
    [10, 5, 1.8, 2.8],
    [10, 4, 2, 3],
    [10, 1, 2, 3],
  ])('grand de %s m au sud, petit de %s m au nord : de %s à %s m', (tallHeight, smallHeight, min, max) => {
    const tall = treeAt(0, 0, { height: tallHeight });
    const small = treeAt(0, 6, { height: smallHeight });
    // La même règle vaut dans les deux sens.
    for (const result of [compareTrees(small, tall), compareTrees(tall, small)]) {
      expect(result.min).toBeCloseTo(min);
      expect(result.max).toBeCloseTo(max);
    }
  });
});

describe('arbres de diamètres différents', () => {
  it('calcule M à partir des rayons', () => {
    // Rayons de 1 et 3 m : M = 2, espace = 10 - 4.
    const result = compareTrees(treeAt(0, 0, { diameter: 2 }), treeAt(10, 0, { diameter: 6 }));
    expect(result).toMatchObject({ min: 1, max: 2 });
    expect(result.gap).toBeCloseTo(6, 0);
  });
});

describe('assessTrees', () => {
  it.each(['kept', 'removable'] as const)(
    "n'évalue pas un arbre en place (%s), mais le compte comme voisin",
    (status) => {
      const existing = treeAt(0, 0, { status });
      const future = treeAt(4.5, 0);
      const result = assessTrees([existing, future]);
      expect(result.has(existing.id)).toBe(false);
      expect(result.get(future.id)?.rating).toBe('tooClose');
    },
  );

  it('ignore un arbre désactivé', () => {
    const disabled = treeAt(0, 0, { status: 'removable', disabled: true });
    const future = treeAt(4.5, 0);
    expect(assessTrees([disabled, future]).get(future.id)?.rating).toBe('wide');
  });

  it('retient la pire note et cite le voisin le plus gênant en premier', () => {
    const tree = treeAt(0, 0);
    const near = treeAt(4.5, 0);
    const assessment = assessTrees([tree, treeAt(-5.5, 0), near]).get(tree.id)!;
    expect(assessment.rating).toBe('tooClose');
    expect(assessment.neighbors.map(({ neighbor }) => neighbor)).toHaveLength(2);
    expect(assessment.neighbors[0]?.neighbor).toBe(near);
  });

  it('note « large » un arbre isolé', () => {
    const tree = treeAt(0, 0);
    expect(assessTrees([tree]).get(tree.id)).toEqual({ rating: 'wide', neighbors: [] });
  });
});

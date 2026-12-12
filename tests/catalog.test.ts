import { describe, expect, it } from 'vitest';
import defaultCatalog from '../src/data/default-catalog.json';
import {
  addMissingCategories,
  findDimensions,
  groupByCategory,
  parseCatalogJson,
  validateCatalog,
} from '../src/domain/catalog';
import { decodeCatalog, encodeCatalog } from '../src/persistence/catalogCookie';

describe('catalogue', () => {
  it('le catalogue par défaut est valide et tient dans un seul cookie', () => {
    const catalog = validateCatalog(defaultCatalog);
    expect(catalog.species.length).toBeGreaterThan(20);
    expect(decodeCatalog(encodeCatalog(catalog))).toEqual(catalog);
    expect(encodeCatalog(catalog).length).toBeLessThan(3800);
  });

  it("les dimensions de la variété remplacent celles de l'espèce", () => {
    const catalog = validateCatalog({
      version: 1,
      species: [{ name: 'Noyer', height: 16, diameter: 6, varieties: [{ name: 'Lara', height: 10 }] }],
    });
    expect(findDimensions(catalog, { species: 'Noyer', variety: 'Lara' })).toEqual({
      height: 10,
      diameter: 6,
    });
    expect(findDimensions(catalog, { species: 'Absent', variety: '' })).toBeNull();
  });

  const uncategorized = {
    version: 1,
    species: [
      { name: 'Noyer', height: 16, diameter: 6 },
      { name: 'Inconnu', height: 5, diameter: 2 },
    ],
  };

  it('convertit le rayon des anciens catalogues en diamètre', () => {
    const { species } = validateCatalog({
      version: 1,
      species: [{ name: 'A', height: 3, radius: 1.5, varieties: [{ name: 'B', radius: 0.7 }] }],
    });
    expect(species[0]).toMatchObject({ diameter: 3, varieties: [{ name: 'B', diameter: 1.4 }] });
    expect(species[0]).not.toHaveProperty('radius');
  });

  it('regroupe par catégorie, les espèces non classées à la fin', () => {
    const { species } = validateCatalog({
      version: 1,
      species: [
        { name: 'A', height: 1, diameter: 1 },
        { name: 'B', category: 'Fruitiers', height: 1, diameter: 1 },
        { name: 'C', category: 'Arbustes', height: 1, diameter: 1 },
        { name: 'D', category: 'Fruitiers', height: 1, diameter: 1 },
      ],
    });
    const groups = groupByCategory(species).map((group) => [
      group.category,
      group.species.map(({ name }) => name).join(),
    ]);
    expect(groups).toEqual([['Arbustes', 'C'], ['Fruitiers', 'B,D'], ['', 'A']]);
  });

  it("classe un catalogue enregistré avant l'ajout des catégories", () => {
    const reference = validateCatalog(defaultCatalog);
    const migrated = addMissingCategories(validateCatalog(uncategorized), reference);
    expect(migrated.species.map(({ category }) => category)).toEqual(['Arbres à fruits à coque', '']);
    expect(addMissingCategories(migrated, reference)).toBe(migrated);
  });

  it.each([
    ['texte quelconque', 'bonjour'],
    ['liste absente', '{"version":1}'],
    ['version inconnue', '{"version":9,"species":[]}'],
    ['nom absent', '{"version":1,"species":[{"height":1,"diameter":1}]}'],
    ['diamètre négatif', '{"version":1,"species":[{"name":"A","height":1,"diameter":-1}]}'],
    [
      'doublon',
      '{"version":1,"species":[{"name":"A","height":1,"diameter":1},{"name":"a","height":1,"diameter":1}]}',
    ],
  ])('refuse un fichier invalide : %s', (_, json) => {
    expect(() => parseCatalogJson(json)).toThrow();
  });
});

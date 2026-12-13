import { describe, expect, it } from 'vitest';
import defaultCatalog from '../src/data/default-catalog.json';
import {
  addMissingCategories,
  addVariant,
  filterByName,
  findDimensions,
  groupByCategory,
  matchName,
  moveItem,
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
    expect(findDimensions(catalog, { species: 'Noyer', variety: 'Lara', rootstock: '' })).toEqual({
      height: 10,
      diameter: 6,
    });
    expect(findDimensions(catalog, { species: 'Absent', variety: '', rootstock: '' })).toBeNull();
  });

  it.each([
    ['porte-greffe et variété : le porte-greffe', 'Golden', 'M9', 2.5, 2],
    ['porte-greffe seul', '', 'M9', 2.5, 2],
    ['variété seule', 'Golden', '', 6, 5],
    ["dimension absente du porte-greffe : celle de l'espèce", 'Golden', 'MM106', 4, 7],
    ["variété saisie : l'espèce", 'Inconnue', '', 8, 7],
    ["porte-greffe saisi : l'espèce", 'Golden', 'Inconnu', 8, 7],
    ['variété saisie sur un porte-greffe connu : le porte-greffe', 'Inconnue', 'M9', 2.5, 2],
  ])('choisit les dimensions – %s', (_, variety, rootstock, height, diameter) => {
    const catalog = validateCatalog({
      version: 1,
      species: [
        {
          name: 'Pommier',
          height: 8,
          diameter: 7,
          varieties: [{ name: 'Golden', height: 6, diameter: 5 }],
          rootstocks: [{ name: 'M9', height: 2.5, diameter: 2 }, { name: 'MM106', height: 4 }],
        },
      ],
    });
    expect(decodeCatalog(encodeCatalog(catalog))).toEqual(catalog);
    expect(findDimensions(catalog, { species: 'Pommier', variety, rootstock })).toEqual({
      height,
      diameter,
    });
  });

  it("reprend l'écriture du catalogue pour un nom saisi", () => {
    expect(matchName([{ name: 'M9' }], ' m9 ')).toBe('M9');
    expect(matchName([{ name: 'M9' }], ' Franc ')).toBe('Franc');
  });

  it('cherche un nom sans tenir compte des accents, en gardant le rang de popularité', () => {
    const items = [{ name: 'Reinette grise' }, { name: 'Pêche' }, { name: 'Reinette dorée' }];
    expect(filterByName(items, ' REINETTE ').map(({ name }) => name)).toEqual([
      'Reinette grise',
      'Reinette dorée',
    ]);
    expect(filterByName(items, 'peche')).toEqual([{ name: 'Pêche' }]);
    expect(filterByName(items, '')).toHaveLength(3);
  });

  it("ajoute un porte-greffe à la fin de la liste de l'espèce", () => {
    const catalog = validateCatalog(defaultCatalog);
    const changed = addVariant(catalog, 'Pommier', 'rootstocks', 'Pajam 2');
    const rootstocks = (value: typeof catalog) =>
      value.species.find(({ name }) => name === 'Pommier')!.rootstocks;
    expect(rootstocks(changed)).toEqual([...rootstocks(catalog), { name: 'Pajam 2' }]);
  });

  it('déplace un élément vers le haut ou vers le bas', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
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

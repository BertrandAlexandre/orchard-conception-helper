import { describe, expect, it } from 'vitest';
import defaultCatalog from '../src/data/default-catalog.json';
import { createDefaultCatalog } from '../src/data/defaultCatalog';
import { validateCatalog } from '../src/domain/catalog';
import { detectLanguage, translate } from '../src/i18n';
import catalogNames from '../src/i18n/catalog.en.json';
import en from '../src/i18n/en.json';
import fr from '../src/i18n/fr.json';

/** Liste les textes avec leur clé complète. */
function flatten(node: object, prefix = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as [string, string]]
      : flatten(value as object, `${prefix}${key}.`),
  );
}

const markers = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();

describe('langue', () => {
  it.each([
    ['fr', 'fr'],
    ['fr-FR', 'fr'],
    ['fr-BE', 'fr'],
    ['FR-ca', 'fr'],
    ['en-GB', 'en'],
    ['de-CH', 'en'],
    ['fy-NL', 'en'],
    ['frr', 'en'],
  ])('%s → %s', (locale, language) => {
    expect(detectLanguage(locale)).toBe(language);
  });
});

describe('traductions', () => {
  it('toutes les langues ont les mêmes clés et les mêmes repères', () => {
    const english = new Map(flatten(en));
    const french = flatten(fr);
    expect([...english.keys()].sort()).toEqual(french.map(([key]) => key).sort());
    for (const [key, text] of french) {
      expect(markers(english.get(key)!), key).toEqual(markers(text));
      expect(english.get(key), key).not.toBe('');
    }
  });

  it('remplace les repères, même si le nom contient des caractères spéciaux', () => {
    expect(translate('fr', 'library.addName', { name: '$& {x}' })).toBe('Ajouter « $& {x} »');
    expect(translate('en', 'library.addName', { name: 'M9' })).toBe('Add “M9”');
  });
});

describe('catalogue par défaut en anglais', () => {
  const catalog = createDefaultCatalog('en');

  it('traduit toutes les espèces et les catégories', () => {
    for (const { name, category } of defaultCatalog.species) {
      expect(catalogNames).toHaveProperty([name]);
      expect(catalogNames).toHaveProperty([category]);
    }
    expect(catalog.species[0]?.name).toBe('Almond');
  });

  it('reste valide, sans doublon', () => {
    expect(validateCatalog(catalog)).toEqual(catalog);
  });

  it('ne traduit que des noms présents dans le catalogue', () => {
    const names = new Set(
      createDefaultCatalog('fr').species.flatMap(({ name, category, varieties, rootstocks }) => [
        name,
        category,
        ...[...varieties, ...rootstocks].map((variant) => variant.name),
      ]),
    );
    expect(Object.keys(catalogNames).filter((name) => !names.has(name))).toEqual([]);
  });
});

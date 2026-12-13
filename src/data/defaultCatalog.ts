/** Catalogue par défaut, dans la langue de l'interface. */
import { sortByName, validateCatalog } from '../domain/catalog';
import type { Catalog } from '../domain/types';
import type { Language } from '../i18n';
import englishNames from '../i18n/catalog.en.json';
import defaultCatalogData from './default-catalog.json';

/** Noms traduits ; un nom absent (la plupart des variétés) reste en français. */
const TRANSLATED_NAMES: Record<Language, Readonly<Record<string, string>>> = {
  en: englishNames,
  fr: {},
};

export function createDefaultCatalog(language: Language): Catalog {
  const names = TRANSLATED_NAMES[language];
  const translate = <T extends { name: string }>(item: T): T => ({
    ...item,
    name: names[item.name] ?? item.name,
  });
  const catalog = validateCatalog(defaultCatalogData);
  return {
    ...catalog,
    species: sortByName(
      catalog.species.map((species) => ({
        ...translate(species),
        category: names[species.category] ?? species.category,
        varieties: species.varieties.map(translate),
        rootstocks: species.rootstocks.map(translate),
      })),
    ),
  };
}

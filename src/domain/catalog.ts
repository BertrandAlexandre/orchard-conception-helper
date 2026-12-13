/** Lecture, validation et recherche dans un catalogue d'arbres. */
import { LANGUAGE, t } from '../i18n';
import type {
  Catalog,
  CatalogSpecies,
  CatalogVariant,
  Dimensions,
  TreeKind,
  VariantList,
} from './types';

export const DIMENSION_LIMITS = {
  height: { min: 0.1, max: 60 },
  diameter: { min: 0.1, max: 60 },
} as const;

export const MAX_NAME_LENGTH = 80;

/** Arrondit au décimètre (précision de l'URL) et ramène dans les limites ; `null` si illisible. */
export function normalizeDimension(kind: keyof Dimensions, value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const { min, max } = DIMENSION_LIMITS[kind];
  return Math.min(max, Math.max(min, Math.round(value * 10) / 10));
}

/** Compare deux noms sans tenir compte de la casse. */
export function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Nettoie un nom saisi et reprend l'écriture du catalogue s'il y figure (« golden » → « Golden »). */
export function matchName(items: readonly { name: string }[], typed: string): string {
  return items.find(({ name }) => sameName(name, typed))?.name ?? cleanName(typed);
}

/** Éléments dont le nom contient `query`, sans tenir compte des accents ni de la casse. */
export function filterByName<T extends { name: string }>(items: readonly T[], query: string): T[] {
  const searched = simplify(query);
  return items.filter(({ name }) => simplify(name).includes(searched));
}

/** Minuscules et sans accents, pour que « peche » trouve « Pêcher ». */
function simplify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

/** Trie par ordre alphabétique, dans la langue de l'interface. */
export function sortByName<T extends { name: string }>(items: readonly T[]): T[] {
  return items.toSorted((a, b) => a.name.localeCompare(b.name, LANGUAGE));
}

/** Ajoute une variété ou un porte-greffe sans dimensions, en fin de liste. */
export function addVariant(
  catalog: Catalog,
  speciesName: string,
  list: VariantList,
  name: string,
): Catalog {
  return {
    ...catalog,
    species: catalog.species.map((species) =>
      species.name === speciesName ? { ...species, [list]: [...species[list], { name }] } : species,
    ),
  };
}

/** Déplace un élément ; `to` est sa position finale. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  return items.toSpliced(from, 1).toSpliced(to, 0, items[from]!);
}

/**
 * Dimensions d'un arbre, ou `null` si l'espèce n'est pas au catalogue :
 * - porte-greffe du catalogue : les siennes, quelle que soit la variété ;
 * - porte-greffe saisi hors catalogue : celles de l'espèce ;
 * - sans porte-greffe : celles de la variété, ou de l'espèce si elle est hors catalogue.
 *
 * Une dimension non renseignée est toujours reprise de l'espèce.
 */
export function findDimensions(catalog: Catalog, kind: TreeKind): Dimensions | null {
  const species = catalog.species.find(({ name }) => name === kind.species);
  if (!species) return null;
  const variety = species.varieties.find(({ name }) => name === kind.variety);
  const rootstock = species.rootstocks.find(({ name }) => name === kind.rootstock);
  const source = (kind.rootstock ? rootstock : variety) ?? species;
  return {
    height: source.height ?? species.height,
    diameter: source.diameter ?? species.diameter,
  };
}

export interface CategoryGroup {
  /** Vide pour les espèces non classées. */
  readonly category: string;
  readonly species: readonly CatalogSpecies[];
}

/** Catégories utilisées, par ordre alphabétique. */
export function listCategories(species: readonly CatalogSpecies[]): string[] {
  const categories = new Set(species.map(({ category }) => category).filter(Boolean));
  return [...categories].sort((a, b) => a.localeCompare(b, LANGUAGE));
}

/** Regroupe les espèces par catégorie ; celles qui ne sont pas classées sont à la fin. */
export function groupByCategory(species: readonly CatalogSpecies[]): CategoryGroup[] {
  return [...listCategories(species), '']
    .map((category) => ({
      category,
      species: species.filter((item) => item.category === category),
    }))
    .filter((group) => group.species.length > 0);
}

/**
 * Classe les espèces d'un catalogue enregistré avant l'ajout des catégories,
 * d'après un catalogue de référence. Un catalogue déjà classé n'est pas modifié.
 */
export function addMissingCategories(catalog: Catalog, reference: Catalog): Catalog {
  if (listCategories(catalog.species).length > 0) return catalog;
  const categories = new Map(reference.species.map(({ name, category }) => [name, category]));
  return {
    ...catalog,
    species: catalog.species.map((species) => ({
      ...species,
      category: categories.get(species.name) ?? '',
    })),
  };
}

export function parseCatalogJson(json: string): Catalog {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error(t('catalogError.notJson'));
  }
  return validateCatalog(data);
}

/**
 * Vérifie des données externes (fichier importé, cookie) et n'en garde que les
 * champs connus. Lève une erreur lisible par l'utilisateur si elles sont invalides.
 */
export function validateCatalog(data: unknown): Catalog {
  if (!isRecord(data) || !Array.isArray(data.species)) {
    throw new Error(t('catalogError.noSpecies'));
  }
  if (data.version !== 1) {
    throw new Error(t('catalogError.version'));
  }
  const species = data.species.map(validateSpecies);
  assertUniqueNames(species, (name) => t('catalogError.duplicateSpecies', { name }));
  return {
    version: 1,
    name: typeof data.name === 'string' && data.name.trim() ? cleanName(data.name) : t('catalog.title'),
    species,
  };
}

function validateSpecies(data: unknown, index: number): CatalogSpecies {
  const name = readName(data, t('catalogError.speciesNoName', { number: index + 1 }));
  const record = convertRadius(data as Record<string, unknown>);
  return {
    name,
    // Absente des catalogues créés avant l'ajout des catégories.
    category: typeof record.category === 'string' ? cleanName(record.category) : '',
    height: readDimension(record, 'height', name),
    diameter: readDimension(record, 'diameter', name),
    varieties: validateVariants(record.varieties, 'varieties', name),
    // Absents des catalogues créés avant l'ajout des porte-greffes.
    rootstocks: validateVariants(record.rootstocks, 'rootstocks', name),
  };
}

/** Lit les variétés ou les porte-greffes d'une espèce ; la liste est facultative. */
function validateVariants(data: unknown, list: VariantList, species: string): CatalogVariant[] {
  const items = data ?? [];
  if (!Array.isArray(items)) {
    throw new Error(t(`catalogError.${list}NotList`, { species }));
  }
  const noNameKey =
    list === 'varieties' ? 'catalogError.varietyNoName' : 'catalogError.rootstockNoName';
  const variants = items.map((item, index) =>
    validateVariant(item, t(noNameKey, { number: index + 1, species })),
  );
  assertUniqueNames(variants, (name) => t('catalogError.duplicateVariant', { name, species }));
  return variants;
}

function validateVariant(data: unknown, noNameError: string): CatalogVariant {
  const name = readName(data, noNameError);
  const record = convertRadius(data as Record<string, unknown>);
  return {
    name,
    ...(record.height !== undefined && { height: readDimension(record, 'height', name) }),
    ...(record.diameter !== undefined && { diameter: readDimension(record, 'diameter', name) }),
  };
}

/** Les anciens catalogues indiquaient le rayon de la ramure au lieu du diamètre. */
function convertRadius(record: Record<string, unknown>): Record<string, unknown> {
  if (record.diameter !== undefined || typeof record.radius !== 'number') return record;
  return { ...record, diameter: record.radius * 2 };
}

function readName(data: unknown, noNameError: string): string {
  if (!isRecord(data) || typeof data.name !== 'string' || !data.name.trim()) {
    throw new Error(noNameError);
  }
  return cleanName(data.name);
}

function readDimension(
  record: Record<string, unknown>,
  kind: keyof Dimensions,
  owner: string,
): number {
  const value = record[kind];
  const normalized = typeof value === 'number' && value > 0 ? normalizeDimension(kind, value) : null;
  if (normalized === null) throw new Error(t(`catalogError.${kind}`, { name: owner }));
  return normalized;
}

function assertUniqueNames(
  items: readonly { name: string }[],
  duplicateError: (name: string) => string,
): void {
  const seen = new Set<string>();
  for (const { name } of items) {
    const key = name.toLowerCase();
    if (seen.has(key)) throw new Error(duplicateError(name));
    seen.add(key);
  }
}

function cleanName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

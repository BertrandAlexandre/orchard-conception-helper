/** Lecture, validation et recherche dans un catalogue d'arbres. */
import type { Catalog, CatalogSpecies, CatalogVariety, Dimensions, TreeKind } from './types';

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
  return a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
}

/** Dimensions d'un arbre du catalogue, ou `null` si l'espèce n'y est pas. */
export function findDimensions(catalog: Catalog, kind: TreeKind): Dimensions | null {
  const species = catalog.species.find(({ name }) => name === kind.species);
  if (!species) return null;
  const variety = species.varieties.find(({ name }) => name === kind.variety);
  return {
    height: variety?.height ?? species.height,
    diameter: variety?.diameter ?? species.diameter,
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
  return [...categories].sort((a, b) => a.localeCompare(b, 'fr'));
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
    throw new Error("Le fichier n'est pas un JSON valide.");
  }
  return validateCatalog(data);
}

/**
 * Vérifie des données externes (fichier importé, cookie) et n'en garde que les
 * champs connus. Lève une erreur lisible par l'utilisateur si elles sont invalides.
 */
export function validateCatalog(data: unknown): Catalog {
  if (!isRecord(data) || !Array.isArray(data.species)) {
    throw new Error('Catalogue invalide : la liste « species » est absente.');
  }
  if (data.version !== 1) {
    throw new Error('Catalogue invalide : seule la version 1 est prise en charge.');
  }
  const species = data.species.map(validateSpecies);
  assertUniqueNames(species, 'le catalogue');
  return {
    version: 1,
    name: typeof data.name === 'string' && data.name.trim() ? cleanName(data.name) : 'Catalogue',
    species,
  };
}

function validateSpecies(data: unknown, index: number): CatalogSpecies {
  const name = readName(data, `l'espèce n° ${index + 1}`);
  const record = convertRadius(data as Record<string, unknown>);
  const varieties = record.varieties ?? [];
  if (!Array.isArray(varieties)) {
    throw new Error(`Catalogue invalide : les variétés de « ${name} » doivent être une liste.`);
  }
  const result: CatalogSpecies = {
    name,
    // Absente des catalogues créés avant l'ajout des catégories.
    category: typeof record.category === 'string' ? cleanName(record.category) : '',
    height: readDimension(record, 'height', name),
    diameter: readDimension(record, 'diameter', name),
    varieties: varieties.map((variety, i) => validateVariety(variety, i, name)),
  };
  assertUniqueNames(result.varieties, `« ${name} »`);
  return result;
}

function validateVariety(data: unknown, index: number, species: string): CatalogVariety {
  const name = readName(data, `la variété n° ${index + 1} de « ${species} »`);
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

function readName(data: unknown, label: string): string {
  if (!isRecord(data) || typeof data.name !== 'string' || !data.name.trim()) {
    throw new Error(`Catalogue invalide : ${label} n'a pas de nom.`);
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
  if (normalized === null) {
    const label = kind === 'height' ? 'la hauteur' : 'le diamètre';
    throw new Error(`Catalogue invalide : ${label} de « ${owner} » doit être un nombre positif.`);
  }
  return normalized;
}

function assertUniqueNames(items: readonly { name: string }[], container: string): void {
  const seen = new Set<string>();
  for (const { name } of items) {
    const key = name.toLocaleLowerCase('fr');
    if (seen.has(key)) {
      throw new Error(`Catalogue invalide : « ${name} » est en double dans ${container}.`);
    }
    seen.add(key);
  }
}

function cleanName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Types métier partagés par toute l'application. */

/** Position géographique en degrés (WGS84). */
export interface Position {
  readonly lat: number;
  readonly lng: number;
}

/** Contour fermé ; le premier point n'est pas répété à la fin. */
export type Ring = readonly Position[];

/**
 * Rôle d'un arbre dans le projet :
 * - `kept` : en place et à conserver (étape 2) ;
 * - `removable` : en place mais pouvant être supprimé (étape 2) ;
 * - `future` : à planter (étape 3).
 */
export type TreeStatus = 'kept' | 'removable' | 'future';

/** Dimensions d'un arbre, en mètres. */
export interface Dimensions {
  readonly height: number;
  /** Diamètre de la ramure. */
  readonly diameter: number;
}

/**
 * Espèce, variété et porte-greffe. Les deux derniers sont vides s'ils ne sont pas
 * précisés, et peuvent être des noms saisis par l'utilisateur, absents du catalogue.
 */
export interface TreeKind {
  readonly species: string;
  readonly variety: string;
  readonly rootstock: string;
}

/** Arbre placé sur la carte. */
export interface Tree extends TreeKind, Dimensions {
  /** Identifiant de session : il n'est pas sauvegardé dans l'URL. */
  readonly id: string;
  readonly position: Position;
  readonly status: TreeStatus;
  readonly locked: boolean;
  /** Arbre supprimable ignoré dans le calcul des distances, comme s'il était enlevé. */
  readonly disabled: boolean;
  /** Provenance (pépinière, greffe...), vide si inconnue. */
  readonly origin: string;
  readonly plantingYear: number | null;
}

/** Tout ce qui est sauvegardé dans l'URL. */
export interface Orchard {
  /** La zone peut être composée de plusieurs parcelles. */
  readonly zone: readonly Ring[];
  readonly trees: readonly Tree[];
}

/**
 * Variété ou porte-greffe du catalogue ; ses dimensions remplacent celles de
 * l'espèce si elles existent.
 */
export interface CatalogVariant extends Partial<Dimensions> {
  readonly name: string;
}

/** Listes d'une espèce, rangées de l'élément le plus populaire au moins populaire. */
export type VariantList = 'varieties' | 'rootstocks';

export interface CatalogSpecies extends Dimensions {
  readonly name: string;
  /** Par exemple « Arbres fruitiers » ; vide si l'espèce n'est pas classée. */
  readonly category: string;
  readonly varieties: readonly CatalogVariant[];
  readonly rootstocks: readonly CatalogVariant[];
}

export interface Catalog {
  readonly version: 1;
  readonly name: string;
  readonly species: readonly CatalogSpecies[];
}

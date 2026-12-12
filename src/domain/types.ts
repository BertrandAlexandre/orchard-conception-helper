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
 * - `removable` : en place mais pouvant être supprimé (étape 3) ;
 * - `future` : à planter (étape 3).
 */
export type TreeStatus = 'kept' | 'removable' | 'future';

/** Dimensions d'un arbre, en mètres. */
export interface Dimensions {
  readonly height: number;
  /** Diamètre de la ramure. */
  readonly diameter: number;
}

/** Espèce et variété ; `variety` est vide si elle n'est pas précisée. */
export interface TreeKind {
  readonly species: string;
  readonly variety: string;
}

/** Arbre placé sur la carte. */
export interface Tree extends TreeKind, Dimensions {
  /** Identifiant de session : il n'est pas sauvegardé dans l'URL. */
  readonly id: string;
  readonly position: Position;
  readonly status: TreeStatus;
  readonly locked: boolean;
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

/** Variété du catalogue ; ses dimensions remplacent celles de l'espèce si elles existent. */
export interface CatalogVariety extends Partial<Dimensions> {
  readonly name: string;
}

export interface CatalogSpecies extends Dimensions {
  readonly name: string;
  /** Par exemple « Arbres fruitiers » ; vide si l'espèce n'est pas classée. */
  readonly category: string;
  readonly varieties: readonly CatalogVariety[];
}

export interface Catalog {
  readonly version: 1;
  readonly name: string;
  readonly species: readonly CatalogSpecies[];
}

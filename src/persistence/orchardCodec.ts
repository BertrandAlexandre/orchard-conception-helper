/**
 * Conversion d'un verger en texte très court, et inversement.
 *
 * Format (tous les nombres sont des varints) :
 *   1. octet d'en-tête : version × 2 + 1 si la suite est compressée ;
 *   2. table des textes (espèces, variétés, porte-greffes, provenances), chacun écrit une seule fois ;
 *   3. contours de la zone ;
 *   4. arbres.
 *
 * Pour gagner de la place, chaque position est écrite comme un écart avec la
 * précédente, et un arbre identique au précédent (espèce, variété, porte-greffe,
 * dimensions) n'écrit que sa position.
 *
 * Les noms sont inclus dans le texte : un lien reste lisible même si le
 * destinataire n'a pas le même catalogue.
 */
import { deflateSync, inflateSync } from 'fflate';
import { normalizeDimension } from '../domain/catalog';
import { POSITION_SCALE } from '../domain/geo';
import { createTree, EMPTY_ORCHARD } from '../domain/orchard';
import type {
  Dimensions,
  Orchard,
  Position,
  Ring,
  Tree,
  TreeKind,
  TreeStatus,
} from '../domain/types';
import { ByteReader, ByteWriter, fromBase64Url, toBase64Url } from './binary';
import { COMPRESSION_DICTIONARY } from './compressionDictionary';

/**
 * Versions du format, toutes lisibles :
 * 1. rayon des ramures ;
 * 2. diamètre à la place du rayon ;
 * 3. ajout du porte-greffe ;
 * 4. ajout des arbres désactivés.
 */
const FORMAT_VERSION = 4;
const RADIUS_FORMAT_VERSION = 1;

/** L'ordre fait partie du format : ne pas le modifier. */
const STATUSES: readonly TreeStatus[] = ['kept', 'removable', 'future'];

/** Indicateurs d'un arbre ; les deux bits de poids faible contiennent le statut. */
const FLAG_LOCKED = 4;
const FLAG_SAME_AS_PREVIOUS = 8;
const FLAG_HAS_YEAR = 16;
const FLAG_HAS_ORIGIN = 32;
/** Absent si l'arbre est identique au précédent, dont il reprend alors le porte-greffe. */
const FLAG_HAS_ROOTSTOCK = 64;
const FLAG_DISABLED = 128;

/** Les années proches de celle-ci tiennent sur un octet. */
const REFERENCE_YEAR = 2010;

export function encodeOrchard(orchard: Orchard): string {
  if (orchard.zone.length === 0 && orchard.trees.length === 0) return '';

  const body = writeBody(orchard);
  const compressed = deflateSync(body, { level: 9, dictionary: COMPRESSION_DICTIONARY });
  // Sur un très petit verger, la compression peut allonger les données.
  const isCompressed = compressed.length < body.length;
  const payload = isCompressed ? compressed : body;

  const bytes = new Uint8Array(payload.length + 1);
  bytes[0] = FORMAT_VERSION * 2 + (isCompressed ? 1 : 0);
  bytes.set(payload, 1);
  return toBase64Url(bytes);
}

/** Lève une erreur si le texte est incomplet, altéré ou d'une version inconnue. */
export function decodeOrchard(text: string): Orchard {
  if (!text) return EMPTY_ORCHARD;
  const bytes = fromBase64Url(text);
  const header = bytes[0] ?? 0;
  const version = Math.floor(header / 2);
  if (version < RADIUS_FORMAT_VERSION || version > FORMAT_VERSION) {
    throw new Error('Version de lien inconnue');
  }

  const payload = bytes.subarray(1);
  const isCompressed = header % 2 === 1;
  return readBody(
    isCompressed ? inflateSync(payload, { dictionary: COMPRESSION_DICTIONARY }) : payload,
    version,
  );
}

function writeBody({ zone, trees }: Orchard): Uint8Array {
  const writer = new ByteWriter();
  const positions = new PositionWriter(writer);

  const texts = [
    ...new Set(trees.flatMap((tree) => [tree.species, tree.variety, tree.rootstock, tree.origin])),
  ];
  writer.unsigned(texts.length);
  texts.forEach((text) => writer.text(text));

  writer.unsigned(zone.length);
  for (const ring of zone) {
    writer.unsigned(ring.length);
    ring.forEach((position) => positions.write(position));
  }

  writer.unsigned(trees.length);
  let previous: Tree | undefined;
  for (const tree of trees) {
    const sameAsPrevious = previous !== undefined && hasSameKind(tree, previous);
    writer.unsigned(
      STATUSES.indexOf(tree.status) +
        (tree.locked ? FLAG_LOCKED : 0) +
        (sameAsPrevious ? FLAG_SAME_AS_PREVIOUS : 0) +
        (tree.plantingYear !== null ? FLAG_HAS_YEAR : 0) +
        (tree.origin ? FLAG_HAS_ORIGIN : 0) +
        (tree.rootstock && !sameAsPrevious ? FLAG_HAS_ROOTSTOCK : 0) +
        (tree.disabled ? FLAG_DISABLED : 0),
    );
    positions.write(tree.position);
    if (!sameAsPrevious) {
      writer.unsigned(texts.indexOf(tree.species));
      writer.unsigned(texts.indexOf(tree.variety));
      if (tree.rootstock) writer.unsigned(texts.indexOf(tree.rootstock));
      // Dimensions en décimètres.
      writer.unsigned(Math.round(tree.height * 10));
      writer.unsigned(Math.round(tree.diameter * 10));
    }
    if (tree.plantingYear !== null) writer.signed(tree.plantingYear - REFERENCE_YEAR);
    if (tree.origin) writer.unsigned(texts.indexOf(tree.origin));
    previous = tree;
  }
  return writer.toBytes();
}

function readBody(bytes: Uint8Array, version: number): Orchard {
  const reader = new ByteReader(bytes);
  const positions = new PositionReader(reader);

  // Un rayon lu dans un ancien lien est doublé pour obtenir le diamètre.
  const crownFactor = version === RADIUS_FORMAT_VERSION ? 2 : 1;

  const texts = readList(reader, () => reader.text());
  const readText = (): string => {
    const text = texts[reader.unsigned()];
    if (text === undefined) throw new Error('Texte introuvable');
    return text;
  };

  const zone: Ring[] = readList(reader, () => {
    const ring = readList(reader, () => positions.read());
    if (ring.length < 3) throw new Error('Contour invalide');
    return ring;
  });

  let previous: Tree | undefined;
  const trees = readList(reader, () => {
    const flags = reader.unsigned();
    const status = STATUSES[flags % 4];
    if (!status) throw new Error('Statut inconnu');
    const position = positions.read();

    let kind: TreeKind & Dimensions;
    if (flags & FLAG_SAME_AS_PREVIOUS) {
      if (!previous) throw new Error('Arbre de référence absent');
      const { species, variety, rootstock, height, diameter } = previous;
      kind = { species, variety, rootstock, height, diameter };
    } else {
      kind = {
        species: readText(),
        variety: readText(),
        rootstock: flags & FLAG_HAS_ROOTSTOCK ? readText() : '',
        height: normalizeDimension('height', reader.unsigned() / 10)!,
        diameter: normalizeDimension('diameter', (reader.unsigned() * crownFactor) / 10)!,
      };
    }

    const tree = createTree({
      ...kind,
      position,
      status,
      locked: (flags & FLAG_LOCKED) !== 0,
      disabled: (flags & FLAG_DISABLED) !== 0,
      plantingYear: flags & FLAG_HAS_YEAR ? reader.signed() + REFERENCE_YEAR : null,
      origin: flags & FLAG_HAS_ORIGIN ? readText() : '',
    });
    previous = tree;
    return tree;
  });

  if (!reader.isAtEnd) throw new Error('Données en trop');
  return { zone, trees };
}

function hasSameKind(a: Tree, b: Tree): boolean {
  return (
    a.species === b.species &&
    a.variety === b.variety &&
    a.rootstock === b.rootstock &&
    a.height === b.height &&
    a.diameter === b.diameter
  );
}

/** Lit une liste précédée de sa longueur. */
function readList<T>(reader: ByteReader, readItem: () => T): T[] {
  const length = reader.unsigned();
  const items: T[] = [];
  // Une longueur mensongère s'arrête d'elle-même : le lecteur échoue en fin de données.
  for (let i = 0; i < length; i++) items.push(readItem());
  return items;
}

/** Écrit chaque position comme un écart avec la précédente. */
class PositionWriter {
  private lat = 0;
  private lng = 0;

  constructor(private readonly writer: ByteWriter) {}

  write(position: Position): void {
    const lat = Math.round(position.lat * POSITION_SCALE);
    const lng = Math.round(position.lng * POSITION_SCALE);
    this.writer.signed(lat - this.lat);
    this.writer.signed(lng - this.lng);
    this.lat = lat;
    this.lng = lng;
  }
}

class PositionReader {
  private lat = 0;
  private lng = 0;

  constructor(private readonly reader: ByteReader) {}

  read(): Position {
    this.lat += this.reader.signed();
    this.lng += this.reader.signed();
    const position = { lat: this.lat / POSITION_SCALE, lng: this.lng / POSITION_SCALE };
    if (Math.abs(position.lat) > 90 || Math.abs(position.lng) > 180) {
      throw new Error('Position invalide');
    }
    return position;
  }
}

import { describe, expect, it } from 'vitest';
import { addRings, EMPTY_ORCHARD } from '../src/domain/orchard';
import type { Orchard } from '../src/domain/types';
import { decodeOrchard, encodeOrchard } from '../src/persistence/orchardCodec';
import { treeAt } from './helpers';

/** Les identifiants sont propres à la session : on ne les compare pas. */
const withoutIds = ({ zone, trees }: Orchard) => ({
  zone,
  trees: trees.map(({ id: _, ...tree }) => tree),
});

const sample: Orchard = {
  ...addRings(EMPTY_ORCHARD, [
    [
      { lat: 46.8591134, lng: 2.2941163 },
      { lat: 46.8586194, lng: 2.2950974 },
      { lat: 46.8578628, lng: 2.29428 },
    ],
  ]),
  trees: [
    treeAt(0, 0, { status: 'kept', locked: true, plantingYear: 1887, origin: 'Pépinière Été 🌳' }),
    treeAt(5, 3, { variety: "Cox's Orange", height: 7.3, diameter: 6.8 }),
    treeAt(12, 3, { variety: "Cox's Orange", height: 7.3, diameter: 6.8, plantingYear: 2027 }),
    treeAt(-80, -40, { species: '<b>Inconnu</b>', status: 'removable' }),
  ],
};

describe('orchardCodec', () => {
  it("restitue exactement l'état sauvegardé", () => {
    expect(withoutIds(decodeOrchard(encodeOrchard(sample)))).toEqual(withoutIds(sample));
  });

  it("gère les positions à l'ouest de Greenwich et dans l'hémisphère sud", () => {
    const orchard = { zone: [], trees: [treeAt(0, 0, { position: { lat: -21.1, lng: -55.5 } })] };
    expect(withoutIds(decodeOrchard(encodeOrchard(orchard)))).toEqual(withoutIds(orchard));
  });

  it('représente un verger vide par un texte vide', () => {
    expect(encodeOrchard(EMPTY_ORCHARD)).toBe('');
    expect(decodeOrchard('')).toEqual(EMPTY_ORCHARD);
  });

  it("n'utilise que des caractères sûrs et reste court", () => {
    const trees = Array.from({ length: 100 }, (_, i) => treeAt((i % 10) * 6, Math.floor(i / 10) * 6));
    const encoded = encodeOrchard({ ...sample, trees });
    expect(encoded).toMatch(/^[\w-]+$/);
    expect(encoded.length).toBeLessThan(600);
  });

  // Ces liens ont été créés avec chaque version du format : ils doivent rester lisibles pour toujours.
  it.each([
    ['version 1, avec des rayons', 'A2Nlh0oyiAUcXlkA1AYq7hQOd5YAk_iH-T2beZDTFZ9Nkp1nXjIwNZfa6CfZMTJf6r2hc6J1BtNt9lX8z7kf8rCYvK1678TAaCTylZGJyayFkYHZU0mKYQejEmMr22chFqAEAA'],
    ['version 2, avec des diamètres', 'BWNlh0oyiAUcXlkA1AYq7hQOd5YAk_iH-T2beZDTFZ9Nkp1nXjIwNZfa6CfZMTJf6r2hc6J1BtNt9lX8z7kf8rCYvK1678TAaKTxlZGJyayFkYHZ00WKYQejEmMr22chFqAEAA'],
  ])('relit un ancien lien (%s)', (_, link) => {
    expect(withoutIds(decodeOrchard(link))).toEqual(withoutIds(sample));
  });

  const grafted: Orchard = {
    ...sample,
    trees: [
      ...sample.trees,
      treeAt(20, 0, { variety: 'Golden', rootstock: 'M9' }),
      treeAt(25, 0, { variety: 'Golden', rootstock: 'M9', plantingYear: 2027 }),
      treeAt(30, 0, { variety: 'Golden', rootstock: 'Franc' }),
      treeAt(35, 0, { variety: 'Golden' }),
    ],
  };

  it('conserve les porte-greffes', () => {
    expect(withoutIds(decodeOrchard(encodeOrchard(grafted)))).toEqual(withoutIds(grafted));
  });

  it('relit un ancien lien (version 3, avec des porte-greffes)', () => {
    const link =
      'B-Ngh0oyiAUcXlkA1AYq7hQOd5YAk_iH-T2beZDTFZ9Nkp1nXjIwNZfa6CfZsUGSGZOvJSso3yYzMl_qvaFzonUG0232VfzPuR_ycJi8rXrvxMBopPGVkYnJrIWRgdnTRYphB6MSYyvbZyEWoITTBdZjIgysbEYaUgwtjEpODE2MDKzsRhpMQB4Dq5EGAA';
    expect(withoutIds(decodeOrchard(link))).toEqual(withoutIds(grafted));
  });

  const withDisabled: Orchard = {
    ...grafted,
    trees: [...grafted.trees, treeAt(40, 0, { status: 'removable', locked: true, disabled: true })],
  };

  it('conserve les arbres désactivés', () => {
    expect(withoutIds(decodeOrchard(encodeOrchard(withDisabled)))).toEqual(withoutIds(withDisabled));
  });

  it('relit un ancien lien (version 4, avec un arbre désactivé)', () => {
    const link =
      'CeNgh0oyiAUcXlkA1AYq7hQOd5YAk_iH-T2beZDTFZ9Nkp1nXjIwNZfa6CfZsUGSGZOvJSso3yYzMl_qvaFzonUG0232VfzPuR_ycJq8rXrvxMBopPGVkYnJrIWRgdnTRYphB6MSYyvbZyEWoITTBdZjIgysbEYaUgwtjEpODE2MDKzsRhpMQB4Dq5FGKyOIAVQIAA';
    expect(withoutIds(decodeOrchard(link))).toEqual(withoutIds(withDisabled));
  });

  it.each(['A', 'zzzz', '%%%', encodeOrchard(sample).slice(0, -12)])(
    'refuse un lien abîmé (%s)',
    (text) => {
      expect(() => decodeOrchard(text)).toThrow();
    },
  );
});

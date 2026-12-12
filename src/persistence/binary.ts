/** Lecture et écriture binaires compactes, et conversion en texte utilisable dans une URL. */

/**
 * Écrit des entiers à taille variable (« varint ») : 7 bits utiles par octet,
 * donc un seul octet pour les valeurs inférieures à 128.
 */
export class ByteWriter {
  private readonly bytes: number[] = [];

  /** Entier positif ou nul. Arithmétique sans opérateurs binaires, limités à 32 bits en JS. */
  unsigned(value: number): void {
    let rest = value;
    while (rest >= 128) {
      this.bytes.push((rest % 128) + 128);
      rest = Math.floor(rest / 128);
    }
    this.bytes.push(rest);
  }

  /** Entier signé, replié (« zigzag ») pour que les petites valeurs négatives restent courtes. */
  signed(value: number): void {
    this.unsigned(value >= 0 ? value * 2 : -value * 2 - 1);
  }

  text(value: string): void {
    const encoded = new TextEncoder().encode(value);
    this.unsigned(encoded.length);
    for (const byte of encoded) this.bytes.push(byte);
  }

  toBytes(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

/** Relit ce que `ByteWriter` a écrit. Lève une erreur si les données sont tronquées. */
export class ByteReader {
  private offset = 0;

  constructor(private readonly bytes: Uint8Array) {}

  get isAtEnd(): boolean {
    return this.offset >= this.bytes.length;
  }

  unsigned(): number {
    let value = 0;
    let factor = 1;
    for (;;) {
      const byte = this.bytes[this.offset++];
      if (byte === undefined) throw new Error('Données tronquées');
      value += (byte % 128) * factor;
      if (byte < 128) return value;
      factor *= 128;
      if (factor > Number.MAX_SAFE_INTEGER) throw new Error('Entier trop grand');
    }
  }

  signed(): number {
    const value = this.unsigned();
    return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
  }

  text(): string {
    const length = this.unsigned();
    const end = this.offset + length;
    if (end > this.bytes.length) throw new Error('Données tronquées');
    const value = new TextDecoder('utf-8', { fatal: true }).decode(
      this.bytes.subarray(this.offset, end),
    );
    this.offset = end;
    return value;
  }
}

/** Base64 « URL-safe » sans remplissage : uniquement A-Z, a-z, 0-9, « - » et « _ ». */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

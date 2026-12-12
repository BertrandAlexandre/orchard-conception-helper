/**
 * Sauvegarde du catalogue dans des cookies.
 *
 * Un cookie est limité à environ 4 Ko : le JSON est compressé puis réparti sur
 * plusieurs cookies `orchard-catalog-0`, `orchard-catalog-1`... Le premier
 * commence par le nombre de morceaux, pour détecter une sauvegarde incomplète.
 */
import { deflateSync, inflateSync } from 'fflate';
import { validateCatalog } from '../domain/catalog';
import type { Catalog } from '../domain/types';
import { fromBase64Url, toBase64Url } from './binary';

const COOKIE_PREFIX = 'orchard-catalog-';
const CHUNK_LENGTH = 3800;

/**
 * Les cookies accompagnent chaque requête et les serveurs refusent en général
 * les en-têtes de plus de 8 à 16 Ko. On s'arrête donc avant : 2 morceaux
 * compressés représentent déjà plusieurs centaines de variétés.
 */
const MAX_CHUNKS = 2;

/** Durée maximale acceptée par les navigateurs : 400 jours. */
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Enregistre le catalogue. Renvoie `false` s'il est trop volumineux ou si les cookies sont bloqués. */
export function saveCatalogCookie(catalog: Catalog): boolean {
  const value = encodeCatalog(catalog);
  const chunkCount = Math.ceil(value.length / CHUNK_LENGTH);
  if (chunkCount > MAX_CHUNKS) return false;

  clearCatalogCookie();
  for (let i = 0; i < chunkCount; i++) {
    const chunk = value.slice(i * CHUNK_LENGTH, (i + 1) * CHUNK_LENGTH);
    writeCookie(i, i === 0 ? `${chunkCount}.${chunk}` : chunk, MAX_AGE_SECONDS);
  }
  return readCookieValue() === value;
}

/** Relit le catalogue, ou `null` s'il n'a jamais été enregistré ou s'il est illisible. */
export function loadCatalogCookie(): Catalog | null {
  const value = readCookieValue();
  if (value === null) return null;
  try {
    return decodeCatalog(value);
  } catch {
    return null;
  }
}

export function clearCatalogCookie(): void {
  for (let i = 0; i < MAX_CHUNKS; i++) writeCookie(i, '', 0);
}

export function encodeCatalog(catalog: Catalog): string {
  const json = new TextEncoder().encode(JSON.stringify(catalog));
  return toBase64Url(deflateSync(json, { level: 9 }));
}

export function decodeCatalog(value: string): Catalog {
  const json = new TextDecoder().decode(inflateSync(fromBase64Url(value)));
  return validateCatalog(JSON.parse(json));
}

function writeCookie(index: number, value: string, maxAge: number): void {
  document.cookie = `${COOKIE_PREFIX}${index}=${value}; Max-Age=${maxAge}; SameSite=Lax`;
}

function readCookieValue(): string | null {
  const cookies = new Map(
    document.cookie.split('; ').map((cookie) => {
      const separator = cookie.indexOf('=');
      return [cookie.slice(0, separator), cookie.slice(separator + 1)] as const;
    }),
  );
  const [count, firstChunk] = cookies.get(`${COOKIE_PREFIX}0`)?.split('.') ?? [];
  if (!count || firstChunk === undefined) return null;

  let value = firstChunk;
  for (let i = 1; i < Number(count); i++) {
    const chunk = cookies.get(`${COOKIE_PREFIX}${i}`);
    if (chunk === undefined) return null;
    value += chunk;
  }
  return value;
}

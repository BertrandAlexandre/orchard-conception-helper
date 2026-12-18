/**
 * Catalogue de l'utilisateur, enregistré dans un cookie à chaque modification
 * si l'utilisateur a accepté les cookies.
 */
import { createDefaultCatalog } from '../data/defaultCatalog';
import { addMissingCategories } from '../domain/catalog';
import type { Catalog } from '../domain/types';
import { LANGUAGE } from '../i18n';
import {
  clearCatalogCookie,
  loadCatalogCookie,
  saveCatalogCookie,
} from '../persistence/catalogCookie';
import { hasConsent } from '../persistence/consent';
import { Observable } from './observable';

const DEFAULT_CATALOG = createDefaultCatalog(LANGUAGE);

export class CatalogStore extends Observable<Catalog> {
  /** @param onSaveError appelé si le catalogue n'a pas pu être enregistré. */
  constructor(private readonly onSaveError: () => void) {
    super(DEFAULT_CATALOG);
    this.restore();
  }

  /** Reprend le catalogue enregistré, par exemple quand l'utilisateur vient d'accepter les cookies. */
  restore(): void {
    if (!hasConsent()) return;
    const saved = loadCatalogCookie();
    if (!saved) return;
    this.set(addMissingCategories(saved, DEFAULT_CATALOG));
    // Réenregistrer repousse la date d'expiration du cookie à chaque visite.
    saveCatalogCookie(this.value);
  }

  /** Remplace le catalogue (modification ou import) et l'enregistre. */
  save(catalog: Catalog): void {
    this.set(catalog);
    if (hasConsent() && !saveCatalogCookie(catalog)) this.onSaveError();
  }

  /** Revient au catalogue par défaut et supprime le cookie. */
  reset(): void {
    clearCatalogCookie();
    this.set(DEFAULT_CATALOG);
  }
}

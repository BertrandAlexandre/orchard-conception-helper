/** Catalogue de l'utilisateur, enregistré dans un cookie à chaque modification. */
import { createDefaultCatalog } from '../data/defaultCatalog';
import { addMissingCategories } from '../domain/catalog';
import type { Catalog } from '../domain/types';
import { LANGUAGE } from '../i18n';
import {
  clearCatalogCookie,
  loadCatalogCookie,
  saveCatalogCookie,
} from '../persistence/catalogCookie';
import { Observable } from './observable';

const DEFAULT_CATALOG = createDefaultCatalog(LANGUAGE);

export class CatalogStore extends Observable<Catalog> {
  /** @param onSaveError appelé si le catalogue n'a pas pu être enregistré. */
  constructor(private readonly onSaveError: () => void) {
    const saved = loadCatalogCookie();
    super(saved ? addMissingCategories(saved, DEFAULT_CATALOG) : DEFAULT_CATALOG);
    // Réenregistrer repousse la date d'expiration du cookie à chaque visite.
    if (saved) saveCatalogCookie(this.value);
  }

  /** Remplace le catalogue (modification ou import) et l'enregistre. */
  save(catalog: Catalog): void {
    this.set(catalog);
    if (!saveCatalogCookie(catalog)) this.onSaveError();
  }

  /** Revient au catalogue par défaut et supprime le cookie. */
  reset(): void {
    clearCatalogCookie();
    this.set(DEFAULT_CATALOG);
  }
}

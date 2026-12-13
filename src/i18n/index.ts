/**
 * Traductions de l'interface.
 *
 * Chaque langue a son fichier (`fr.json`, `en.json`), avec exactement les mêmes
 * clés : la compilation échoue s'il en manque une. Un texte peut contenir des
 * repères, par exemple « Parcelle {label} ajoutée. ».
 */
import en from './en.json';
import fr from './fr.json';

type Messages = typeof fr;
export type Language = 'en' | 'fr';

const MESSAGES: Record<Language, Messages> = { en, fr };

/** Toutes les clés, sous la forme « section.nom ». */
export type MessageKey = Leaves<Messages>;
type Leaves<T> = {
  [Key in keyof T & string]: T[Key] extends string ? Key : `${Key}.${Leaves<T[Key]>}`;
}[keyof T & string];

/** Textes au singulier et au pluriel, dans deux clés « .one » et « .other ». */
type PluralKey = MessageKey extends infer Key
  ? Key extends `${infer Base}.one`
    ? Base
    : never
  : never;

type Parameters = Readonly<Record<string, string | number>>;

/** Français pour les locales francophones (fr, fr-BE, fr-CA…), anglais pour toutes les autres. */
export function detectLanguage(locale: string): Language {
  return /^fr\b/i.test(locale) ? 'fr' : 'en';
}

/** Langue de l'interface, fixée à l'ouverture de la page. */
export const LANGUAGE = detectLanguage(navigator.language);

const pluralRules = new Intl.PluralRules(LANGUAGE);

/** Texte dans la langue de l'utilisateur. */
export function t(key: MessageKey, parameters: Parameters = {}): string {
  return translate(LANGUAGE, key, parameters);
}

/** Texte au singulier ou au pluriel selon `count`, disponible avec le repère {count}. */
export function tCount(key: PluralKey, count: number): string {
  const form = pluralRules.select(count) === 'one' ? 'one' : 'other';
  return t(`${key}.${form}` as MessageKey, { count });
}

export function translate(language: Language, key: MessageKey, parameters: Parameters = {}): string {
  let node: unknown = MESSAGES[language];
  for (const part of key.split('.')) node = (node as Record<string, unknown>)[part];
  // Une fonction de remplacement évite d'interpréter les « $ » contenus dans les noms.
  return String(node).replace(/\{(\w+)\}/g, (marker, name: string) =>
    String(parameters[name] ?? marker),
  );
}

/** Traduit la page elle-même, pour les lecteurs d'écran et les moteurs de recherche. */
export function translatePage(): void {
  document.documentElement.lang = LANGUAGE;
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
}

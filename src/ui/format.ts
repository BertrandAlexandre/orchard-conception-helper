/** Mise en forme des nombres, dans la langue de l'interface. */
import { LANGUAGE } from '../i18n';

/** Longueur en mètres, par exemple « 2,5 m ». */
export function formatMeters(value: number): string {
  return `${value.toLocaleString(LANGUAGE, { maximumFractionDigits: 1 })} m`;
}

/** Surface en m², ou en hectares à partir d'un hectare. */
export function formatArea(squareMeters: number): string {
  return squareMeters >= 10_000
    ? `${(squareMeters / 10_000).toLocaleString(LANGUAGE, { maximumFractionDigits: 2 })} ha`
    : `${Math.round(squareMeters).toLocaleString(LANGUAGE)} m²`;
}

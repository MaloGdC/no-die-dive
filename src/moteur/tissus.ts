import { FRACTION_N2_AIR, PRESSION_SURFACE, VAPEUR_EAU, pressionAmbiante } from './constantes.ts';

/** Un compartiment ZHL-16C pour l'azote : période (min) et coefficients a (bar) et b. */
export interface Compartiment {
  readonly periode: number;
  readonly a: number;
  readonly b: number;
}

/** Les 16 compartiments ZHL-16C, avec la variante « 1b » (5 min) pour le premier. */
export const COMPARTIMENTS: readonly Compartiment[] = [
  { periode: 5, a: 1.1696, b: 0.5578 },
  { periode: 8, a: 1.0, b: 0.6514 },
  { periode: 12.5, a: 0.8618, b: 0.7222 },
  { periode: 18.5, a: 0.7562, b: 0.7825 },
  { periode: 27, a: 0.62, b: 0.8126 },
  { periode: 38.3, a: 0.5043, b: 0.8434 },
  { periode: 54.3, a: 0.441, b: 0.8693 },
  { periode: 77, a: 0.4, b: 0.891 },
  { periode: 109, a: 0.375, b: 0.9092 },
  { periode: 146, a: 0.35, b: 0.9222 },
  { periode: 187, a: 0.3295, b: 0.9319 },
  { periode: 239, a: 0.3065, b: 0.9403 },
  { periode: 305, a: 0.2835, b: 0.9477 },
  { periode: 390, a: 0.261, b: 0.9544 },
  { periode: 498, a: 0.248, b: 0.9602 },
  { periode: 635, a: 0.2327, b: 0.9653 },
];

/** Tension d'azote de chaque compartiment (bar), dans l'ordre de COMPARTIMENTS. */
export type Tensions = readonly number[];

function azoteInspire(pression: number): number {
  return (pression - VAPEUR_EAU) * FRACTION_N2_AIR;
}

/** Tissus à l'équilibre avec l'air en surface : aucune plongée récente. */
export function tissusEnSurface(): Tensions {
  return COMPARTIMENTS.map(() => azoteInspire(PRESSION_SURFACE));
}

/**
 * Équation de Schreiner : tensions après `duree` minutes, la profondeur passant
 * linéairement de `debut` à `fin` (mètres). Exacte, y compris à profondeur constante.
 */
export function exposer(tensions: Tensions, debut: number, fin: number, duree: number): Tensions {
  if (duree <= 0) return tensions;
  const inspire = azoteInspire(pressionAmbiante(debut));
  const pente = (azoteInspire(pressionAmbiante(fin)) - inspire) / duree;
  return COMPARTIMENTS.map(({ periode }, i) => {
    const k = Math.LN2 / periode;
    return inspire + pente * (duree - 1 / k) - (inspire - tensions[i]! - pente / k) * Math.exp(-k * duree);
  });
}

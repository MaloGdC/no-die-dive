import { pressionAmbiante } from './constantes.ts';
import type { Segment } from './decompression.ts';

/**
 * Facteur de compressibilité de l'air à 300 K : [pression (bar), Z].
 * Source : Vasserman, Kazavchinskii et Rabinovich, « Thermophysical Properties of Air and Air
 * Components » (1966), table reprise par https://en.wikipedia.org/wiki/Compressibility_factor
 */
const TABLE_Z: readonly (readonly [pression: number, z: number])[] = [
  [1, 0.9999],
  [5, 0.9987],
  [10, 0.9974],
  [20, 0.995],
  [40, 0.9917],
  [60, 0.9901],
  [80, 0.9903],
  [100, 0.993],
  [150, 1.0074],
  [200, 1.0326],
  [250, 1.0669],
  [300, 1.1089],
  [400, 1.2073],
  [500, 1.3163],
];

/** Interpolation linéaire dans la table ; constante au-delà de ses bornes. */
export function compressibilite(pression: number): number {
  let [p0, z0] = TABLE_Z[0]!;
  if (pression <= p0) return z0;
  for (const [p1, z1] of TABLE_Z) {
    if (pression <= p1) return z0 + ((z1 - z0) * (pression - p0)) / (p1 - p0);
    [p0, z0] = [p1, z1];
  }
  return z0;
}

/** Quantité d'air dans un bloc, en bar·L : le volume qu'il occuperait à 1 bar. */
export function contenu(pression: number, volume: number): number {
  return (volume * pression) / compressibilite(pression);
}

/** Pression d'un bloc qui contient `quantite` bar·L. Un bloc vide est à 0. */
export function pressionBloc(quantite: number, volume: number): number {
  if (quantite <= 0) return 0;
  let bas = 0;
  let haut = (2 * quantite) / volume;
  for (let i = 0; i < 60; i++) {
    const milieu = (bas + haut) / 2;
    if (contenu(milieu, volume) < quantite) bas = milieu;
    else haut = milieu;
  }
  return haut;
}

/** Air respiré (bar·L) : consommation en surface × pression ambiante moyenne × durée. */
export function airRespire(
  { profondeurDebut, profondeurFin, debut, fin }: Segment,
  consommation: number,
): number {
  return consommation * pressionAmbiante((profondeurDebut + profondeurFin) / 2) * (fin - debut);
}

export function airTotal(segments: readonly Segment[], consommation: number): number {
  return segments.reduce((somme, segment) => somme + airRespire(segment, consommation), 0);
}

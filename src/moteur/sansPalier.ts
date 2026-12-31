import { limiteSansPalier } from './decompression.ts';
import { type ReglagesRemontee, sortie } from './planificateur.ts';
import { BORNES } from './saisie.ts';

/** Les 14 profondeurs du mode PLAN du Raffaello, pour comparer les deux (m). */
export const PROFONDEURS_TABLEAU: readonly number[] = Array.from({ length: 14 }, (_, i) => 9 + 3 * i);

/** Minutes entières depuis l'immersion. */
export interface TempsSansPalier {
  /** Plus longue durée totale de plongée, remontée et palier de sécurité compris, comme dans la saisie. */
  readonly duree: number;
  /** Dernière minute où quitter le fond. Subsurface compte ainsi, et sans doute les ordinateurs. */
  readonly depart: number;
}

/**
 * Temps max sans palier obligatoire, arrondis vers le bas. Le départ est plafonné à 400 min. Les deux
 * valent 0 si la plus courte plongée qui atteint le fond impose déjà un palier. Rend `undefined` si
 * une valeur manque ou sort des bornes. 9 m est admis, alors qu'un plan commence à 10 m : ce temps
 * informe, il ne planifie rien.
 */
export function tempsSansPalier(
  profondeur: number | undefined,
  { gfBas, gfHaut, vitesseRemontee }: Readonly<Partial<Record<keyof ReglagesRemontee, number | undefined>>>,
): TempsSansPalier | undefined {
  const dans = (valeur: number | undefined, min: number, max: number): valeur is number =>
    valeur !== undefined && valeur >= min && valeur <= max;
  if (
    !dans(profondeur, PROFONDEURS_TABLEAU[0]!, BORNES.profondeur.max) ||
    !dans(gfBas, BORNES.gfBas.min, BORNES.gfBas.max) ||
    !dans(gfHaut, BORNES.gfHaut.min, BORNES.gfHaut.max) ||
    !dans(vitesseRemontee, BORNES.vitesseRemontee.min, BORNES.vitesseRemontee.max) ||
    gfBas > gfHaut
  ) {
    return undefined;
  }
  const depart = limiteSansPalier({ profondeur, vitesseRemontee, gradients: { bas: gfBas / 100, haut: gfHaut / 100 } });
  if (depart === 0) return { duree: 0, depart };
  // Dès que la durée permet de partir une minute plus tard, le plan compte un palier obligatoire.
  const premiereAvecPalier = Math.ceil(sortie({ gfBas, gfHaut, vitesseRemontee }, profondeur, depart + 1) - 1e-9);
  return { duree: premiereAvecPalier - 1, depart };
}

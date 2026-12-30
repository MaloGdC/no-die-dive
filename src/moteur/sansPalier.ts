import { limiteSansPalier } from './decompression.ts';
import { BORNES, type Saisie } from './saisie.ts';

/** Les 14 profondeurs du mode PLAN du Raffaello, pour comparer les deux (m). */
export const PROFONDEURS_TABLEAU: readonly number[] = Array.from({ length: 14 }, (_, i) => 9 + 3 * i);

export type ReglagesSansPalier = Pick<Saisie, 'gfBas' | 'gfHaut' | 'vitesseRemontee'>;

/**
 * Temps au fond maximal sans palier obligatoire, en minutes entières arrondies vers le bas, à partir
 * de l'arrivée au fond. Plafonné à 400 min, et 0 si une seule minute au fond impose déjà un palier.
 * Rend `undefined` si une valeur manque ou sort des bornes. 9 m est admis, alors qu'un plan commence
 * à 10 m : ce temps informe, il ne planifie rien.
 */
export function tempsSansPalier(
  profondeur: number | undefined,
  { gfBas, gfHaut, vitesseRemontee }: Readonly<Partial<Record<keyof ReglagesSansPalier, number | undefined>>>,
): number | undefined {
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
  return limiteSansPalier({ profondeur, vitesseRemontee, gradients: { bas: gfBas / 100, haut: gfHaut / 100 } });
}

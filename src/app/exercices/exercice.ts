import type { Choix } from '../cours/qcm.ts';
import type { Plan } from '../../moteur/index.ts';

interface Commun {
  readonly enonce: string;
  /** Ce qu'il faut lire avant de répondre, une ligne par point. */
  readonly donnees?: readonly string[];
  /** Le calcul, une étape par ligne. */
  readonly correction: readonly string[];
  /** Plan inventé à lire pour répondre. */
  readonly plan?: Plan;
}

export interface ExerciceNombre extends Commun {
  readonly type: 'nombre';
  readonly unite: string;
  /** Résultat sans arrondi. */
  readonly exact: number;
  /** Côté prudent de l'arrondi : ce dont on dispose vers le bas, ce qu'il faut vers le haut. */
  readonly sens: 'bas' | 'haut';
  /** Arrondi demandé : à l'unité ou au dixième. */
  readonly pas: 1 | 0.1;
}

export interface ExerciceChoix extends Commun {
  readonly type: 'choix';
  /** Une seule bonne réponse. */
  readonly choix: readonly Choix[];
}

export type Exercice = ExerciceNombre | ExerciceChoix;
export type Verdict = 'juste' | 'imprudent' | 'faux';

export function auHasard<T>(valeurs: readonly T[]): T {
  return valeurs[Math.floor(Math.random() * valeurs.length)]!;
}

/** Évite qu'un bruit de calcul (84,00000000000001) ajoute ou retire une unité. */
const BRUIT = 1e-9;

export function arrondi({ exact, sens, pas }: Pick<ExerciceNombre, 'exact' | 'sens' | 'pas'>): number {
  const parPas = pas === 1 ? 1 : 10;
  return sens === 'bas' ? Math.floor(exact * parPas + BRUIT) / parPas : Math.ceil(exact * parPas - BRUIT) / parPas;
}

/** Accepte la valeur exacte, l'arrondi prudent, et tout ce qui est entre les deux. */
export function corriger(exercice: ExerciceNombre, valeur: number): Verdict {
  const { exact, sens, pas } = exercice;
  const prudent = arrondi(exercice);
  const marge = pas / 20;
  // Écart à la valeur exacte, compté positif du côté dangereux.
  const danger = sens === 'bas' ? valeur - exact : exact - valeur;
  if (danger <= marge && danger >= -Math.abs(exact - prudent) - BRUIT) return 'juste';
  return danger > 0 && danger < pas ? 'imprudent' : 'faux';
}

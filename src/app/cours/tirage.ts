import { QUESTIONS_PAR_SERIE, type Series, melanger } from './qcm.ts';

/** Ce qui est déjà sorti, pour varier les séries suivantes. */
export interface Passage {
  /** Déjà sorties depuis que tout le stock est passé. */
  readonly vues: readonly string[];
  /** Les dernières sorties, de la plus ancienne à la plus récente. */
  readonly recentes: readonly string[];
}

export const RATEES_PAR_SERIE = 3;

/**
 * Tout le stock passe avant qu'une espèce réussie revienne. Quelques ratées se glissent quand même
 * dans chaque série, et ce qui vient de sortir ne revient que si le stock est trop petit.
 */
export function tirerVarie<T extends { readonly id: string }>(
  stock: readonly T[],
  series: Series,
  { vues, recentes }: Passage,
): T[] {
  const priorite = ({ id }: T) => (recentes.includes(id) ? 2 : vues.includes(id) ? 1 : 0);
  const ordre = melanger(stock).sort((a, b) => priorite(a) - priorite(b));
  const ratees = melanger(ordre.filter((e) => series[e.id] === 0 && priorite(e) < 2)).slice(0, RATEES_PAR_SERIE);
  const autres = ordre.filter((e) => !ratees.includes(e));
  return melanger([...ratees, ...autres].slice(0, QUESTIONS_PAR_SERIE));
}

/** À appeler à chaque réponse : une série abandonnée ne compte que ce qui a été joué. */
export function avancer({ vues, recentes }: Passage, id: string, stock: readonly { readonly id: string }[]): Passage {
  const toutes = new Set([...vues, id]);
  return {
    vues: stock.every((e) => toutes.has(e.id)) ? [] : [...toutes],
    recentes: [...recentes.filter((autre) => autre !== id), id].slice(-QUESTIONS_PAR_SERIE),
  };
}

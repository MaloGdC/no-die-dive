import { planifier } from './planificateur.ts';
import type { Saisie } from './saisie.ts';

export interface ProfilDeReference {
  readonly saisie: Saisie;
  /** Paliers attendus : [profondeur, durée]. */
  readonly paliers: readonly (readonly [profondeur: number, duree: number])[];
  /** DTR attendue, en secondes, avant arrondi. */
  readonly dtr: number;
  /** Pression attendue en surface, en bars entiers. */
  readonly pressionSurface: number;
}

function reference(
  [profondeur, tempsFond, gfBas, gfHaut, volumeBloc]: [number, number, number, number, number],
  paliers: ProfilDeReference['paliers'],
  dtr: number,
  pressionSurface: number,
): ProfilDeReference {
  return {
    saisie: {
      plongeeRecente: false,
      enMer: true,
      profondeur,
      tempsFond,
      volumeBloc,
      pressionDepart: 230,
      limitePersonnelle: 60,
      consommation: 20,
      reserve: 50,
      gfBas,
      gfHaut,
      vitesseRemontee: 10,
      facteurPartage: 3,
    },
    paliers,
    dtr,
    pressionSurface,
  };
}

/** Résultats du moteur validé contre Subsurface (voir docs/verification.md). */
export const PROFILS_DE_REFERENCE: readonly ProfilDeReference[] = [
  reference([12, 60, 80, 80, 24], [[5, 3]], 272, 100),
  reference([20, 40, 80, 80, 15], [[3, 4]], 372, 44),
  reference([20, 50, 80, 80, 24], [[3, 11]], 792, 76),
  reference([25, 30, 40, 80, 15], [[6, 2], [3, 4]], 534, 58),
  reference([30, 20, 80, 80, 15], [[3, 4]], 432, 95),
  reference([35, 20, 30, 85, 15], [[12, 1], [9, 1], [6, 2], [3, 4]], 738, 68),
  reference([40, 15, 80, 80, 15], [[6, 1], [3, 6]], 684, 92),
  reference([45, 10, 20, 70, 18], [[15, 1], [9, 2], [6, 1], [3, 3]], 750, 130),
  reference([50, 10, 85, 85, 18], [[6, 1], [3, 4]], 624, 130),
  reference([60, 10, 80, 80, 24], [[9, 1], [6, 3], [3, 8]], 1116, 131),
];

/**
 * Recalcule les profils de référence sur l'appareil. Rend la liste des écarts : si elle n'est pas
 * vide, l'appli ne doit afficher aucun plan.
 */
export function autotest(profils: readonly ProfilDeReference[] = PROFILS_DE_REFERENCE): string[] {
  return profils.flatMap(({ saisie, paliers, dtr, pressionSurface }) => {
    const nom = `${saisie.profondeur} m, ${saisie.tempsFond} min, GF ${saisie.gfBas}/${saisie.gfHaut}`;
    const plan = planifier(saisie);
    if (plan.statut === 'refus') return [`${nom} : plan refusé`];
    const obtenus = plan.paliers.map(({ profondeur, duree }) => [profondeur, duree]);
    const conforme =
      JSON.stringify(obtenus) === JSON.stringify(paliers) &&
      Math.round((plan.etapes.at(-1)!.fin - saisie.tempsFond) * 60) === dtr &&
      plan.gaz.pressionSurface === pressionSurface;
    return conforme ? [] : [`${nom} : résultat différent de la référence`];
  });
}

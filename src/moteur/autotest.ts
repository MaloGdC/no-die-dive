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
  reference([12, 60, 80, 80, 24], [[5, 3]], 272, 99),
  reference([20, 40, 80, 80, 15], [[3, 4]], 372, 40),
  reference([20, 50, 80, 80, 24], [[3, 12]], 852, 72),
  reference([25, 30, 40, 80, 15], [[6, 2], [3, 6]], 654, 49),
  reference([30, 20, 80, 80, 15], [[3, 6]], 552, 83),
  reference([35, 20, 30, 85, 15], [[12, 1], [9, 2], [6, 3], [3, 5]], 918, 52),
  reference([40, 15, 80, 80, 15], [[6, 3], [3, 7]], 864, 72),
  reference([45, 10, 20, 70, 18], [[18, 1], [12, 2], [9, 1], [6, 3], [3, 6]], 1122, 104),
  reference([50, 10, 85, 85, 18], [[6, 3], [3, 6]], 864, 106),
  reference([60, 8, 80, 80, 30], [[9, 2], [6, 4], [3, 9]], 1296, 141),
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
      Math.round((plan.etapes.at(-1)!.fin - plan.etapes[1]!.fin) * 60) === dtr &&
      plan.gaz.pressionSurface === pressionSurface;
    return conforme ? [] : [`${nom} : résultat différent de la référence`];
  });
}

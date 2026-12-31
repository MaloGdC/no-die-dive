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
  [profondeur, duree, gfBas, gfHaut, volumeBloc]: [number, number, number, number, number],
  paliers: ProfilDeReference['paliers'],
  dtr: number,
  pressionSurface: number,
): ProfilDeReference {
  return {
    saisie: {
      plongeeRecente: false,
      enMer: true,
      profondeur,
      duree,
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
  reference([12, 60, 80, 80, 24], [[5, 3]], 272, 110),
  reference([20, 60, 80, 80, 15], [[3, 3]], 312, 54),
  reference([20, 60, 80, 80, 24], [[3, 9]], 672, 83),
  reference([25, 42, 40, 80, 30], [[6, 2], [3, 5]], 594, 136),
  reference([30, 30, 80, 80, 15], [[3, 5]], 492, 88),
  reference([35, 37, 30, 85, 30], [[12, 1], [9, 2], [6, 2], [3, 5]], 858, 139),
  reference([40, 32, 80, 80, 30], [[6, 3], [3, 7]], 864, 146),
  reference([45, 32, 20, 70, 30], [[18, 1], [12, 1], [9, 2], [6, 3], [3, 5]], 1062, 153),
  reference([50, 28, 85, 85, 30], [[6, 2], [3, 6]], 804, 156),
  reference([60, 33, 80, 80, 30], [[9, 2], [6, 4], [3, 9]], 1296, 141),
];

/**
 * Recalcule les profils de référence sur l'appareil. Rend la liste des écarts : si elle n'est pas
 * vide, l'appli ne doit afficher aucun plan.
 */
export function autotest(profils: readonly ProfilDeReference[] = PROFILS_DE_REFERENCE): string[] {
  return profils.flatMap(({ saisie, paliers, dtr, pressionSurface }) => {
    const nom = `${saisie.profondeur} m, ${saisie.duree} min, GF ${saisie.gfBas}/${saisie.gfHaut}`;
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

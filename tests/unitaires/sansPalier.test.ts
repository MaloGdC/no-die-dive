import { describe, expect, it } from 'vitest';
import { PROFONDEURS_TABLEAU, planifier, tempsSansPalier } from '../../src/moteur/index.ts';
import { SAISIE } from '../saisieType.ts';

const REGLAGES = { gfBas: 80, gfHaut: 80, vitesseRemontee: 10 };

describe('tempsSansPalier', () => {
  it('couvre les 14 profondeurs du Raffaello, toujours plus court en descendant', () => {
    expect(PROFONDEURS_TABLEAU).toEqual([9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48]);
    const temps = PROFONDEURS_TABLEAU.map((p) => tempsSansPalier(p, REGLAGES)!);
    expect(temps).toEqual([...temps].sort((a, b) => b - a));
  });

  it('dit la même chose qu’un plan : aucun palier obligatoire à ce temps, un palier 1 min après', () => {
    for (const profondeur of [15.5, 18, 21, 30, 40]) {
      const temps = tempsSansPalier(profondeur, REGLAGES)!;
      const premierPalier = (tempsFond: number) => {
        const plan = planifier({ ...SAISIE, ...REGLAGES, profondeur, tempsFond, volumeBloc: 30, pressionDepart: 300 });
        if (plan.statut === 'refus') throw new Error('Un plan était attendu');
        return plan.paliers[0]!.type;
      };
      expect(premierPalier(temps), `${profondeur} m, ${temps} min`).toBe('securite');
      expect(premierPalier(temps + 1), `${profondeur} m, ${temps + 1} min`).toBe('obligatoire');
    }
  });

  it('peut valoir 0 au fond de la plage', () => {
    expect(tempsSansPalier(60, { ...REGLAGES, gfBas: 70, gfHaut: 70 })).toBe(0);
  });

  it('ne rend rien si une valeur manque ou sort des bornes', () => {
    for (const p of [undefined, Number.NaN, 8.9, 60.1]) expect(tempsSansPalier(p, REGLAGES)).toBeUndefined();
    for (const faux of [
      { gfBas: undefined },
      { gfBas: 19 },
      { gfHaut: undefined },
      { gfHaut: 86 },
      { gfBas: 85 },
      { vitesseRemontee: undefined },
      { vitesseRemontee: 13 },
    ]) {
      expect(tempsSansPalier(20, { ...REGLAGES, ...faux })).toBeUndefined();
    }
  });
});

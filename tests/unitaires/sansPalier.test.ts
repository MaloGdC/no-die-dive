import { describe, expect, it } from 'vitest';
import { PROFONDEURS_TABLEAU, tempsSansPalier } from '../../src/moteur/index.ts';
import { planOuEchec } from '../saisieType.ts';

const REGLAGES = { gfBas: 80, gfHaut: 80, vitesseRemontee: 10 };

describe('tempsSansPalier', () => {
  it('couvre les 14 profondeurs du Raffaello, toujours plus court en descendant', () => {
    expect(PROFONDEURS_TABLEAU).toEqual([9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48]);
    const temps = PROFONDEURS_TABLEAU.map((p) => tempsSansPalier(p, REGLAGES)!);
    for (const nom of ['duree', 'depart'] as const) {
      const colonne = temps.map((t) => t[nom]);
      expect(colonne).toEqual([...colonne].sort((a, b) => b - a));
    }
  });

  it('dit la même chose qu’un plan : aucun palier obligatoire à cette durée, un palier 1 min après', () => {
    for (const profondeur of [18, 20.5, 21, 27, 30, 40, 48, 60]) {
      const { duree, depart } = tempsSansPalier(profondeur, REGLAGES)!;
      const plan = (demandee: number) =>
        planOuEchec({ ...REGLAGES, profondeur, duree: demandee, volumeBloc: 30, pressionDepart: 300 });
      const juste = plan(duree);
      expect(juste.paliers[0]!.type, `${profondeur} m, ${duree} min`).toBe('securite');
      // Parfois une minute plus tôt : sortir à 45 min 08 s ne tient pas dans 45 min.
      expect(depart - Math.round(juste.etapes[1]!.fin), `${profondeur} m`).toBeOneOf([0, 1]);
      const trop = plan(duree + 1);
      expect(trop.paliers[0]!.type, `${profondeur} m, ${duree + 1} min`).toBe('obligatoire');
      expect(trop.etapes[1]!.fin).toBeCloseTo(depart + 1, 9);
    }
  });

  it('peut valoir 0 au fond de la plage', () => {
    expect(tempsSansPalier(60, { ...REGLAGES, gfBas: 70, gfHaut: 70 })).toEqual({ duree: 0, depart: 0 });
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

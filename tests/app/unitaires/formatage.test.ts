import { describe, expect, it } from 'vitest';
import {
  dateLisible,
  detailPalier,
  finDuFond,
  horaires,
  lireNombre,
  nomEtape,
  nombre,
  resumePaliers,
} from '../../../src/app/formatage.ts';
import type { Etape } from '../../../src/moteur/index.ts';
import { planOuEchec } from '../../saisieType.ts';

const etape = (type: Etape['type'], fin: number, profondeurFin = 0): Etape => ({
  type,
  fin,
  profondeurFin,
  profondeurDebut: 0,
  debut: 0,
  pressionFin: 100,
});

describe('nombres', () => {
  it('lit une virgule ou un point', () => {
    expect(['20', ' 18,5 ', '18.5'].map(lireNombre)).toEqual([20, 18.5, 18.5]);
  });

  it('ne devine jamais un texte ambigu', () => {
    for (const texte of ['', ' ', '-20', '2e1', '1 000', '20m', '1,2,3', '20,', ',5', '0x14', 'Infinity']) {
      expect(lireNombre(texte), texte).toBeUndefined();
    }
  });

  it('écrit un nombre sans l’arrondir, à part le bruit de calcul', () => {
    expect([20, 18.25, 20.2 + 3, 1000].map(nombre)).toEqual(['20', '18,25', '23,2', '1000']);
  });

  it('relit ce qu’il écrit', () => {
    for (const n of [10, 18.25, 59.9]) expect(lireNombre(nombre(n))).toBe(n);
  });
});

describe('horaires', () => {
  it('arrondit du côté prudent : fond quitté plus tôt, palier quitté plus tard', () => {
    expect(horaires([etape('descente', 1.0001), etape('fond', 20.009), etape('palier', 25.001)])).toEqual([
      { debut: '0:00', fin: '1:01' },
      { debut: '1:01', fin: '20:00' },
      { debut: '20:00', fin: '25:01' },
    ]);
  });

  it('n’ajoute pas une seconde pour un bruit de calcul', () => {
    expect(horaires([etape('fond', 20 - 1e-12), etape('palier', 23 + 1e-12)]).map((h) => h.fin)).toEqual([
      '20:00',
      '23:00',
    ]);
  });

  it('garde la durée exacte de chaque palier', () => {
    const { etapes, paliers } = planOuEchec({ profondeur: 47, duree: 35, volumeBloc: 30, limitePersonnelle: 60 });
    const secondes = (h: string) => Number(h.split(':')[0]) * 60 + Number(h.split(':')[1]);
    const temps = horaires(etapes);
    const durees = etapes.flatMap(({ type }, i) =>
      type === 'palier' ? [(secondes(temps[i]!.fin) - secondes(temps[i]!.debut)) / 60] : [],
    );
    expect(durees.length).toBeGreaterThan(1);
    expect(durees).toEqual(paliers.map((p) => p.duree));
  });
});

describe('finDuFond', () => {
  it('compte depuis l’immersion, comme la fin de l’étape', () => {
    // 6 min 26 s de remontée depuis 20 m, palier de sécurité compris : 21 min est le dernier départ possible.
    expect(finDuFond(planOuEchec({ profondeur: 20, duree: 27 }).etapes)).toBe('21 min');
  });

  it('arrondit plutôt trop tôt, sans perdre une minute pour un bruit de calcul', () => {
    expect(finDuFond([etape('descente', 1.65), etape('fond', 21.65)])).toBe('21 min');
    expect(finDuFond([etape('descente', 2), etape('fond', 22 - 1e-12)])).toBe('22 min');
  });
});

describe('étapes et paliers', () => {
  it('nomme chaque étape', () => {
    expect(
      [
        etape('descente', 1, 20),
        etape('fond', 1, 20),
        etape('remontee', 1, 6),
        etape('palier', 1, 6),
        etape('remontee', 1, 0),
      ].map(nomEtape),
    ).toEqual(['Descente à 20 m', 'Fond à 20 m', 'Remontée à 6 m', 'Palier à 6 m', 'Remontée en surface']);
  });

  it('dit si un palier est de sécurité ou complété', () => {
    const palier = { type: 'obligatoire', profondeur: 3, duree: 3, complement: 0 } as const;
    const securite = { ...palier, type: 'securite', profondeur: 5 } as const;
    expect(detailPalier(palier)).toBe('3 min');
    expect(detailPalier({ ...palier, complement: 2 })).toBe('3 min, dont 2 min ajoutées par prudence');
    expect(detailPalier(securite)).toBe('3 min, palier de sécurité');
    expect(resumePaliers([palier, securite])).toBe('3 min à 3 m, 3 min à 5 m (sécurité)');
  });

  it('écrit la date en français', () => {
    expect(dateLisible('2026-12-22T10:00:00.000Z')).toMatch(/22 déc\. 2026/);
  });
});

import { describe, expect, it } from 'vitest';
import type { Segment } from '../../src/moteur/decompression.ts';
import { airRespire, airTotal, compressibilite, contenu, pressionBloc } from '../../src/moteur/gaz.ts';

const segment = (profondeurDebut: number, profondeurFin: number, duree: number): Segment => ({
  type: 'fond',
  profondeurDebut,
  profondeurFin,
  debut: 0,
  fin: duree,
});

describe('compressibilité', () => {
  it('suit la table, avec interpolation', () => {
    expect(compressibilite(200)).toBeCloseTo(1.0326, 10);
    expect(compressibilite(225)).toBeCloseTo((1.0326 + 1.0669) / 2, 10);
  });

  it('reste constante hors de la table', () => {
    expect(compressibilite(0)).toBe(0.9999);
    expect(compressibilite(900)).toBe(1.3163);
  });

  it('retire environ 10 % d’air à 300 bar, sans saut autour de 200 bar', () => {
    expect(contenu(300, 12)).toBeCloseTo(3600 / 1.1089, 6);
    expect(contenu(200.001, 12) - contenu(200, 12)).toBeLessThan(0.02);
  });
});

describe('bloc', () => {
  it('retrouve la pression à partir du contenu', () => {
    for (let pression = 0; pression <= 300; pression += 7) {
      expect(pressionBloc(contenu(pression, 15), 15)).toBeCloseTo(pression, 6);
    }
  });

  it('ne descend jamais sous 0', () => {
    expect(pressionBloc(-50, 12)).toBe(0);
  });
});

describe('consommation', () => {
  it('multiplie par la pression ambiante : 20 L/min à 20 m pendant 10 min', () => {
    expect(airRespire(segment(20, 20, 10), 20)).toBeCloseTo(20 * (1.01325 + 20 * 0.1010085) * 10, 8);
  });

  it('prend la pression moyenne pendant un déplacement', () => {
    expect(airRespire(segment(40, 0, 4), 20)).toBeCloseTo(airRespire(segment(20, 20, 4), 20), 8);
  });

  it('additionne les étapes', () => {
    const etapes = [segment(0, 20, 1), segment(20, 20, 9)];
    expect(airTotal(etapes, 20)).toBeCloseTo(airRespire(etapes[0]!, 20) + airRespire(etapes[1]!, 20), 8);
  });
});

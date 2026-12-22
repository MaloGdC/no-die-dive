import { describe, expect, it } from 'vitest';
import { BAR_PAR_METRE, PRESSION_SURFACE, pressionAmbiante } from '../../src/moteur/constantes.ts';
import { COMPARTIMENTS, exposer, tissusEnSurface } from '../../src/moteur/tissus.ts';
import decotengu from '../references/decotengu.json' with { type: 'json' };

const inspire = (profondeur: number) => (pressionAmbiante(profondeur) - 0.0627) * 0.791;

describe('compartiments', () => {
  it('sont 16, du plus rapide au plus lent, de plus en plus stricts', () => {
    expect(COMPARTIMENTS).toHaveLength(16);
    for (let i = 1; i < 16; i++) {
      expect(COMPARTIMENTS[i]!.periode).toBeGreaterThan(COMPARTIMENTS[i - 1]!.periode);
      expect(COMPARTIMENTS[i]!.a).toBeLessThan(COMPARTIMENTS[i - 1]!.a);
      expect(COMPARTIMENTS[i]!.b).toBeGreaterThan(COMPARTIMENTS[i - 1]!.b);
    }
  });
});

describe('exposer', () => {
  it('ne change rien en surface pour un plongeur désaturé', () => {
    for (const tension of exposer(tissusEnSurface(), 0, 0, 600)) {
      expect(tension).toBeCloseTo((PRESSION_SURFACE - 0.0627) * 0.791, 10);
    }
  });

  it('comble la moitié de l’écart en une période, à profondeur constante', () => {
    const depart = tissusEnSurface();
    COMPARTIMENTS.forEach(({ periode }, i) => {
      const apres = exposer(depart, 30, 30, periode)[i]!;
      expect(apres).toBeCloseTo((depart[i]! + inspire(30)) / 2, 10);
    });
  });

  it('retrouve une intégration numérique pas à pas pendant une descente et une remontée', () => {
    for (const [debut, fin, duree] of [[0, 40, 2], [40, 3, 3.7]] as const) {
      const pas = 100_000;
      const dt = duree / pas;
      const depart = tissusEnSurface().map((t) => t + 0.5);
      const exact = exposer(depart, debut, fin, duree);
      for (const i of [0, 5, 15]) {
        const k = Math.LN2 / COMPARTIMENTS[i]!.periode;
        let tension = depart[i]!;
        for (let n = 0; n < pas; n++) {
          const profondeur = debut + ((fin - debut) * (n + 0.5)) / pas;
          tension += k * (inspire(profondeur) - tension) * dt;
        }
        expect(exact[i]!).toBeCloseTo(tension, 5);
      }
    }
  });

  it('ne fait rien sur une durée nulle', () => {
    const depart = tissusEnSurface();
    expect(exposer(depart, 0, 40, 0)).toBe(depart);
  });

  it('donne les mêmes tensions en fin de fond que decotengu', () => {
    expect(decotengu.tensions.length).toBeGreaterThan(100);
    for (const [profondeur, tempsFond, attendues] of decotengu.tensions as [number, number, number[]][]) {
      const enBas = exposer(tissusEnSurface(), 0, profondeur, profondeur / 20);
      const fin = exposer(enBas, profondeur, profondeur, tempsFond - profondeur / 20);
      fin.forEach((tension, i) => expect(Math.abs(tension - attendues[i]!)).toBeLessThan(2e-6));
    }
  });
});

it('compte environ 1 bar tous les 10 m', () => {
  expect(pressionAmbiante(0)).toBe(PRESSION_SURFACE);
  expect(pressionAmbiante(10) - PRESSION_SURFACE).toBeCloseTo(10 * BAR_PAR_METRE, 12);
  expect(pressionAmbiante(40)).toBeCloseTo(5.05, 2);
});

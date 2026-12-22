import { describe, expect, it } from 'vitest';
import { paliersObligatoires } from '../../src/moteur/decompression.ts';
import reference from '../references/decotengu.json' with { type: 'json' };

type Ligne = [number, number, number, number, number, [number, number][]];
const profils = reference.profils as unknown as Ligne[];

const minutes = (paliers: readonly (readonly [number, number])[]) =>
  paliers.reduce((somme, [, duree]) => somme + duree, 0);

const calculer = ([profondeur, tempsFond, gfBas, gfHaut]: Ligne) =>
  paliersObligatoires({
    profondeur,
    tempsFond,
    gradients: { bas: gfBas / 100, haut: gfHaut / 100 },
    vitesseRemontee: 6,
  });

// decotengu décide de quitter un palier sans compter l'azote éliminé pendant la remontée qui
// suit. Il demande donc jusqu'à 1 min de plus par palier.
describe('comparaison avec decotengu', () => {
  it('avec GF bas = GF haut : mêmes paliers à 1 min près', () => {
    const memesGf = profils.filter(([, , bas, haut]) => bas === haut);
    expect(memesGf.length).toBeGreaterThan(400);
    for (const ligne of memesGf) {
      const obtenus = new Map(calculer(ligne));
      const attendus = new Map(ligne[5]);
      for (const profondeur of new Set([...obtenus.keys(), ...attendus.keys()])) {
        const ecart = (obtenus.get(profondeur) ?? 0) - (attendus.get(profondeur) ?? 0);
        expect(Math.abs(ecart), JSON.stringify(ligne)).toBeLessThanOrEqual(1);
      }
      expect(Math.abs(minutes([...obtenus]) - minutes([...attendus]))).toBeLessThanOrEqual(2);
    }
  });

  // Ici, decotengu fait varier le GF en ligne droite (Baker), et le moteur la tension maximale.
  it('avec GF bas < GF haut : durée totale des paliers à 3 min près', () => {
    const autres = profils.filter(([, , bas, haut]) => bas < haut);
    expect(autres.length).toBeGreaterThan(200);
    for (const ligne of autres) {
      expect(Math.abs(minutes(calculer(ligne)) - minutes(ligne[5])), JSON.stringify(ligne)).toBeLessThanOrEqual(3);
    }
  });
});

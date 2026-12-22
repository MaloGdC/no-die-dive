import { describe, expect, it } from 'vitest';
import { calculerRemontee, paliersObligatoires, tissusApres } from '../../src/moteur/decompression.ts';
import { exposer, tissusEnSurface } from '../../src/moteur/tissus.ts';

const DTR_MAX = 60;
/**
 * Un palier de 3 min à 3 m dure 8 s de moins, remontée comprise, qu'un palier de sécurité de
 * 3 min à 5 m : on passe plus de trajet à 10 m/min. Aucun autre recul n'est admis.
 */
const TOLERANCE = 8 / 60 + 1e-6;

const profil = (profondeur: number, tempsFond: number, gfBas: number, gfHaut: number) => ({
  profondeur,
  tempsFond,
  gradients: { bas: gfBas / 100, haut: gfHaut / 100 },
  vitesseRemontee: 10,
});
const dtr = (...args: Parameters<typeof profil>) => calculerRemontee(profil(...args)).dtr;

const PROFONDEURS = Array.from({ length: 54 }, (_, i) => 10 + i);
const TEMPS = Array.from({ length: 21 }, (_, i) => 5 + 3 * i);

describe.each([
  [80, 80],
  [40, 80],
  [20, 70],
])('GF %i/%i', (gfBas, gfHaut) => {
  it('plus profond ou plus long ne donne jamais une DTR plus courte', () => {
    let precedentes: number[] = [];
    for (const profondeur of PROFONDEURS) {
      const ligne: number[] = [];
      for (const temps of TEMPS) {
        const valeur = dtr(profondeur, temps, gfBas, gfHaut);
        const cas = `${profondeur} m, ${temps} min`;
        expect(valeur, cas).toBeGreaterThanOrEqual((ligne.at(-1) ?? 0) - TOLERANCE);
        expect(valeur, cas).toBeGreaterThanOrEqual((precedentes[ligne.length] ?? 0) - TOLERANCE);
        ligne.push(valeur);
        if (valeur > DTR_MAX) break;
      }
      precedentes = ligne;
    }
  });
});

it('un GF haut plus bas ne donne jamais une DTR plus courte', () => {
  for (const gfBas of [20, 40, 70]) {
    for (let profondeur = 10; profondeur <= 60; profondeur += 5) {
      for (const temps of [5, 10, 20, 30, 45, 60]) {
        let precedente = 0;
        for (let gfHaut = 85; gfHaut >= 70; gfHaut -= 3) {
          const valeur = dtr(profondeur, temps, gfBas, gfHaut);
          expect(valeur, `${profondeur} m, ${temps} min, GF ${gfBas}/${gfHaut}`).toBeGreaterThanOrEqual(
            precedente - TOLERANCE,
          );
          precedente = valeur;
          if (valeur > DTR_MAX) break;
        }
      }
    }
  }
});

it('après 12 h en surface, mêmes paliers que sans plongée, même après 6 jours à deux plongées', () => {
  const plongees: [number, number][] = [];
  for (let profondeur = 12; profondeur <= 60; profondeur += 3) {
    for (let temps = 5; temps <= 60; temps += 5) {
      if (dtr(profondeur, temps, 80, 80) <= DTR_MAX) plongees.push([profondeur, temps]);
    }
  }
  const paliers = (tissus = tissusEnSurface()) =>
    plongees.map(([p, t]) => paliersObligatoires(profil(p, t, 80, 80), { tissus }));
  const sansAntecedent = paliers();

  // Le matin puis l'après-midi, 4 h plus tard ; 14 h de nuit ; 12 h après la toute dernière.
  const intervalles = Array.from({ length: 12 }, (_, i) => (i === 11 ? 12 : i % 2 === 0 ? 4 : 14));
  for (const [profondeur, temps] of plongees) {
    let tissus = tissusEnSurface();
    for (const heures of intervalles) {
      const { segments } = calculerRemontee(profil(profondeur, temps, 80, 80), { tissus });
      tissus = exposer(tissusApres(segments, tissus), 0, 0, heures * 60);
    }
    expect(paliers(tissus), `après 12 plongées à ${profondeur} m, ${temps} min`).toEqual(sansAntecedent);
  }
});

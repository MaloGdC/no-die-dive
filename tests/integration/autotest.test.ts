import { expect, it } from 'vitest';
import { PROFILS_DE_REFERENCE, autotest } from '../../src/moteur/autotest.ts';

it('passe sur une dizaine de profils', () => {
  expect(PROFILS_DE_REFERENCE.length).toBeGreaterThanOrEqual(10);
  expect(autotest()).toEqual([]);
});

it('signale le moindre écart de palier, de DTR ou de gaz', () => {
  const [profil] = PROFILS_DE_REFERENCE;
  const [profondeur, duree] = profil!.paliers[0]!;
  const faux = [
    { ...profil!, paliers: [[profondeur, duree + 1]] as const },
    { ...profil!, dtr: profil!.dtr + 1 },
    { ...profil!, pressionSurface: profil!.pressionSurface + 0.1 },
  ];
  expect(autotest(faux)).toHaveLength(3);
});

it('signale un profil refusé', () => {
  const [profil] = PROFILS_DE_REFERENCE;
  expect(autotest([{ ...profil!, saisie: { ...profil!.saisie, profondeur: 70 } }])).toEqual([
    '70 m, 60 min, GF 80/80 : plan refusé',
  ]);
});

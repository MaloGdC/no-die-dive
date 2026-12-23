import { describe, expect, it } from 'vitest';
import {
  type ChampsCarnet,
  champsDepuisPlongee,
  consommation,
  dateDuJour,
  dateValide,
  jourLisible,
  plongeeVide,
  titrePlongee,
  verifier,
} from '../../../src/app/carnet/plongee.ts';
import { plongeeInventee } from '../plongeeInventee.ts';

const CHAMPS = champsDepuisPlongee(plongeeInventee());
const erreurs = (modifs: Partial<ChampsCarnet>) => verifier({ ...CHAMPS, ...modifs }).erreurs;

describe('vérification de la saisie', () => {
  it('retrouve exactement la plongée d’où viennent les champs', () => {
    const { format: _f, id: _i, modifieLe: _m, ...valeurs } = plongeeInventee();
    expect(verifier(CHAMPS)).toEqual({ valeurs });
  });

  it('laisse vide une mesure qui n’a pas été notée', () => {
    const { pressionFin: _absente, ...reste } = plongeeInventee();
    expect(champsDepuisPlongee(reste)).toEqual({ ...CHAMPS, pressionFin: '' });
  });

  it('n’exige que la date, la profondeur max et la durée', () => {
    expect(verifier({ ...plongeeVide(), profondeurMax: '18,5', duree: '40' })).toEqual({
      valeurs: { date: dateDuJour(), heure: '', lieu: '', binome: '', paliers: '', notes: '', profondeurMax: 18.5, duree: 40 },
    });
    expect(Object.keys(verifier({ ...plongeeVide(), date: '' }).erreurs!)).toEqual(['date', 'profondeurMax', 'duree']);
  });

  it.each<[Partial<ChampsCarnet>, object]>([
    [{ date: '2026-02-31' }, { date: 'Indique la date.' }],
    [{ date: '9999-01-01' }, { date: 'Cette date est dans le futur.' }],
    [{ profondeurMax: '205' }, { profondeurMax: 'De 1 à 150 m' }],
    [{ duree: '0' }, { duree: 'De 1 à 300 min' }],
    [{ duree: '45 min' }, { duree: 'De 1 à 300 min' }],
    [{ volumeBloc: 'x' }, { volumeBloc: 'De 1 à 50 L' }],
    [{ profondeurMoyenne: '20,6' }, { profondeurMoyenne: 'Plus grande que la profondeur max' }],
    [{ pressionFin: '200' }, { pressionFin: 'Doit être plus basse que la pression de début' }],
  ])('refuse %o', (modifs, attendu) => expect(erreurs(modifs)).toEqual(attendu));

  it('accepte une moyenne égale au maximum, et un bloc vide', () => {
    expect(erreurs({ profondeurMoyenne: '20,5', pressionFin: '0' })).toBeUndefined();
  });

  it('enlève les espaces autour des textes', () => {
    expect(verifier({ ...CHAMPS, lieu: '  Baie  ' })).toMatchObject({ valeurs: { lieu: 'Baie' } });
  });
});

describe('dates', () => {
  it('prend le jour du téléphone', () => {
    expect(dateDuJour(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(dateDuJour(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('reconnaît une vraie date', () => {
    expect(dateValide('2028-02-29')).toBe(true);
    for (const date of ['', '2026-2-3', '2026-13-01', '2026-02-29', '14/07/2026']) expect(dateValide(date)).toBe(false);
  });

  it('écrit la date sans décaler le jour, avec l’heure si elle est connue', () => {
    expect(jourLisible(plongeeInventee())).toBe('14 juillet 2026, 09 h 30');
    expect(jourLisible(plongeeInventee({ heure: '' }))).toBe('14 juillet 2026');
  });
});

it('prend le lieu comme titre, sinon la plongée', () => {
  expect(titrePlongee(plongeeInventee())).toBe('Rocher imaginaire');
  expect(titrePlongee(plongeeInventee({ lieu: '' }))).toBe('20,5 m, 45 min');
});

describe('consommation', () => {
  it('suit la formule des cours, arrondie au dixième supérieur', () => {
    // 15 × 150 / (45 × 2,2) = 22,727…
    expect(consommation([plongeeInventee()])).toEqual({ valeur: 22.8, plongees: 1 });
    // 12 × 150 / (45 × 2) = 20 tout juste : rien à arrondir.
    const juste = plongeeInventee({ volumeBloc: 12, profondeurMoyenne: 10 });
    expect(consommation([juste])).toEqual({ valeur: 20, plongees: 1 });
  });

  it('pèse chaque plongée selon sa durée', () => {
    const courte = plongeeInventee({ volumeBloc: 10, pressionDebut: 200, pressionFin: 140, duree: 10, profondeurMoyenne: 10 });
    const longue = plongeeInventee({ volumeBloc: 10, pressionDebut: 200, pressionFin: 80, duree: 40, profondeurMoyenne: 10 });
    // 30 et 15 L/min séparément ; ensemble, 1800 / 100.
    expect(consommation([courte, longue])).toEqual({ valeur: 18, plongees: 2 });
  });

  it('ignore les plongées incomplètes ou incohérentes', () => {
    const incompletes = (['profondeurMoyenne', 'volumeBloc', 'pressionDebut', 'pressionFin'] as const).map((nom) => {
      const { [nom]: _absent, ...reste } = plongeeInventee();
      return reste;
    });
    const incoherentes = [plongeeInventee({ duree: 0 }), plongeeInventee({ pressionDebut: 50 })];
    expect(consommation([...incompletes, ...incoherentes])).toBeUndefined();
    expect(consommation([...incompletes, plongeeInventee()])).toEqual({ valeur: 22.8, plongees: 1 });
  });
});

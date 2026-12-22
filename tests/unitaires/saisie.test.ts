import { describe, expect, it } from 'vitest';
import { VITESSE_DESCENTE } from '../../src/moteur/constantes.ts';
import { BORNES, type Saisie, VALEURS_PAR_DEFAUT, verifierSaisie } from '../../src/moteur/saisie.ts';
import { SAISIE } from '../saisieType.ts';

const champs = Object.keys(BORNES) as (keyof typeof BORNES)[];
const motifs = (modifs: Partial<Record<keyof Saisie, unknown>>) => verifierSaisie({ ...SAISIE, ...modifs });

it('accepte une saisie valide', () => {
  expect(motifs({})).toEqual([]);
});

it('a les valeurs par défaut du cahier des charges', () => {
  expect(VALEURS_PAR_DEFAUT).toEqual({
    consommation: 20,
    reserve: 50,
    gfBas: 80,
    gfHaut: 80,
    vitesseRemontee: 10,
    facteurPartage: 3,
  });
});

it('laisse toujours le temps de descendre', () => {
  expect(BORNES.profondeur.max / VITESSE_DESCENTE).toBeLessThanOrEqual(BORNES.tempsFond.min);
});

describe.each(champs)('%s', (champ) => {
  const { min, max } = BORNES[champ];
  // Le contexte évite de déclencher les contrôles de cohérence entre champs.
  const contexte = champ === 'gfHaut' ? { gfBas: 20 } : champ === 'gfBas' ? { gfHaut: 85 } : {};

  it('accepte ses bornes et refuse juste au-delà', () => {
    expect(motifs({ ...contexte, [champ]: min })).toEqual([]);
    expect(motifs({ ...contexte, [champ]: max })).toEqual([]);
    for (const valeur of [min - 0.001, max + 0.001]) {
      expect(motifs({ ...contexte, [champ]: valeur })).toMatchObject([{ code: 'saisie', champ }]);
    }
  });

  it.each([undefined, null, '', '20', Number.NaN, Number.POSITIVE_INFINITY])('refuse %o', (valeur) => {
    expect(motifs({ [champ]: valeur })).toMatchObject([{ code: 'saisie', champ }]);
  });
});

describe('questions préalables', () => {
  it.each([true, undefined, 'non'])('refuse plongeeRecente = %o', (plongeeRecente) => {
    expect(motifs({ plongeeRecente })).toMatchObject([{ code: 'plongee-recente', champ: 'plongeeRecente' }]);
  });

  it.each([false, undefined, 'oui'])('refuse enMer = %o', (enMer) => {
    expect(motifs({ enMer })).toMatchObject([{ code: 'hors-mer', champ: 'enMer' }]);
  });
});

describe('cohérence', () => {
  it('refuse un GF bas au-dessus du GF haut', () => {
    expect(motifs({ gfBas: 81, gfHaut: 80 })).toMatchObject([{ code: 'saisie', champ: 'gfBas' }]);
  });

  it('refuse une réserve égale à la pression de départ', () => {
    expect(motifs({ reserve: 100, pressionDepart: 100 })).toMatchObject([{ champ: 'reserve' }]);
    expect(motifs({ reserve: 100, pressionDepart: 101 })).toEqual([]);
  });

  it('signale tous les champs en cause à la fois', () => {
    expect(verifierSaisie({})).toHaveLength(champs.length + 2);
  });
});

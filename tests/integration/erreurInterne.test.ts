import { expect, it, vi } from 'vitest';
import { planifier } from '../../src/moteur/index.ts';
import { SAISIE } from '../saisieType.ts';

vi.mock('../../src/moteur/decompression.ts', () => ({
  calculerRemontee: () => {
    throw new Error('Remontée incohérente avec le modèle');
  },
}));

it('une erreur interne remonte telle quelle et ne donne jamais de plan', () => {
  expect(() => planifier(SAISIE)).toThrow('Remontée incohérente');
});

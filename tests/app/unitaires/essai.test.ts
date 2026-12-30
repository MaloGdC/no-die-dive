// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { enEssai, stockageEssai } from '../../../src/app/essai.ts';

beforeEach(() => window.localStorage.clear());

it('reconnaît l’adresse d’essai, et elle seule', () => {
  expect(enEssai('/no-die-dive/essai/')).toBe(true);
  expect(enEssai('/no-die-dive/essai/index.html')).toBe(true);
  expect(enEssai('/no-die-dive/')).toBe(false);
  expect(enEssai('/no-die-dive/essais/')).toBe(false);
});

it('ne lit, n’écrit et n’efface que les données de l’essai', () => {
  const vrai = window.localStorage;
  vrai.setItem('plan', 'vrai');
  const essai = () => stockageEssai(vrai);
  expect(Object.keys(essai())).toEqual([]);
  expect(essai().getItem('plan')).toBeNull();
  essai().setItem('plan', 'essai');
  expect(Object.keys(essai())).toEqual(['plan']);
  expect(essai().getItem('plan')).toBe('essai');
  expect(vrai.getItem('plan')).toBe('vrai');
  essai().removeItem('plan');
  expect(essai().getItem('plan')).toBeNull();
  expect(vrai.getItem('plan')).toBe('vrai');
});

// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PROFONDEURS_TABLEAU, tempsSansPalier } from '../../../src/moteur/index.ts';
import { type Utilisateur, allerASaisie, ouvrir, preparer } from '../outils.tsx';

preparer();

const REGLAGES = { gfBas: 80, gfHaut: 80, vitesseRemontee: 10 };
const aide = () => document.getElementById('profondeur-aide')!.textContent;

async function ecrire(utilisateur: Utilisateur, nom: string, valeur: string) {
  const champ = screen.getByLabelText(nom);
  await utilisateur.clear(champ);
  if (valeur) await utilisateur.type(champ, valeur);
}

it('donne le temps max dès la profondeur saisie, et rien si elle n’est pas valable', async () => {
  const utilisateur = ouvrir();
  await allerASaisie(utilisateur);
  expect(aide()).toBe('');
  const sous = async (profondeur: string) => {
    await ecrire(utilisateur, 'Profondeur max', profondeur);
    return aide();
  };
  expect(await sous('30')).toBe(`Sans palier obligatoire : ${tempsSansPalier(30, REGLAGES)} min au fond au plus.`);
  expect(await sous('20,5')).toContain(` ${tempsSansPalier(20.5, REGLAGES)} min`);
  expect(await sous('12')).toMatch(/ au plus\. Un plan s’arrête à 60 min\.$/);
  expect(await sous('48')).toMatch(/ au plus\. Un plan compte au moins 5 min\.$/);
  for (const invalide of ['9', '61', 'abc', '']) expect(await sous(invalide)).toBe('');
});

it('suit les réglages, dans la ligne comme dans le tableau', async () => {
  const utilisateur = ouvrir();
  await allerASaisie(utilisateur);
  await ecrire(utilisateur, 'Profondeur max', '18');
  await utilisateur.click(screen.getByRole('heading', { name: 'Temps max sans palier' }));
  const lignes = () =>
    within(screen.getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((ligne) => ligne.textContent);
  const attendues = (reglages: typeof REGLAGES) =>
    PROFONDEURS_TABLEAU.map((p) => `${p} m${tempsSansPalier(p, reglages)} min`);
  expect(lignes()).toEqual(attendues(REGLAGES));

  await utilisateur.click(screen.getByRole('heading', { name: 'Réglages' }));
  await ecrire(utilisateur, 'GF bas', '70');
  await ecrire(utilisateur, 'GF haut', '70');
  const prudents = { ...REGLAGES, gfBas: 70, gfHaut: 70 };
  expect(attendues(prudents)).not.toEqual(attendues(REGLAGES));
  expect(lignes()).toEqual(attendues(prudents));
  expect(aide()).toContain(` ${tempsSansPalier(18, prudents)} min`);

  await ecrire(utilisateur, 'Profondeur max', '60');
  expect(aide()).toBe('Palier obligatoire dès la première minute au fond.');

  await ecrire(utilisateur, 'GF haut', '');
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.getByText(/Corrige d’abord les GF/)).toBeDefined();
  expect(aide()).toBe('');
});

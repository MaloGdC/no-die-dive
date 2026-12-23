// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { Exercices } from '../../../src/app/ecrans/Exercices.tsx';
import type { Exercice } from '../../../src/app/exercices/exercice.ts';
import { planOuEchec } from '../../saisieType.ts';
import { bouton, ouvrir, preparer, titre } from '../outils.tsx';

preparer();
const page = () => document.body.textContent!.replaceAll('\u00a0', ' ');
const NOMBRE: Exercice = {
  type: 'nombre',
  enonce: 'Quelle autonomie ?',
  donnees: ['Une donnée'],
  correction: ['Le calcul'],
  exact: 28.4,
  unite: 'min',
  sens: 'bas',
  pas: 1,
};

function montrer(...generateurs: (() => Exercice)[]) {
  render(<Exercices titre="Essai" aide="Aide" generateurs={generateurs} />);
  return userEvent.setup();
}

it('corrige un nombre, distingue l’arrondi imprudent, et compte les réponses justes', async () => {
  const utilisateur = montrer(() => NOMBRE);
  expect(page()).toContain('Une donnée');
  expect(page()).toContain('0 juste sur 0');
  for (const [reponse, verdict, score] of [
    ['28', 'Juste', '1 juste sur 1'],
    ['29', 'Presque : arrondis du côté prudent', '1 juste sur 2'],
    ['12,5', 'Faux', '1 juste sur 3'],
    ['28,4', 'Juste', '2 justes sur 4'],
  ] as const) {
    expect(bouton('Valider')).toHaveProperty('disabled', true);
    await utilisateur.type(screen.getByRole('textbox'), 'x');
    expect(bouton('Valider')).toHaveProperty('disabled', true);
    await utilisateur.clear(screen.getByRole('textbox'));
    await utilisateur.type(screen.getByRole('textbox'), `${reponse}{Enter}`);
    expect(screen.getByRole('status').textContent).toBe(`${verdict}Le calcul`);
    expect(page()).toContain(score);
    await utilisateur.click(bouton('Question suivante'));
    expect(document.activeElement?.textContent).toBe('Quelle autonomie ?');
    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
  }
});

it('ne garde qu’une réponse quand une seule est possible', async () => {
  const choix = [
    { texte: 'Oui', juste: true },
    { texte: 'Non', juste: false },
  ];
  const plan = planOuEchec();
  const utilisateur = montrer(() => ({ type: 'choix', enonce: 'Alors ?', plan, choix, correction: ['Parce que'] }));
  expect(screen.getByRole('table')).toBeTruthy();
  await utilisateur.click(screen.getByLabelText('Non'));
  await utilisateur.click(screen.getByLabelText('Oui'));
  expect(screen.getByLabelText('Non')).toHaveProperty('checked', false);
  await utilisateur.click(bouton('Valider'));
  expect(screen.getByRole('status').textContent).toMatch(/^Juste/);
  await utilisateur.click(bouton('Question suivante'));
  await utilisateur.click(screen.getByLabelText('Non'));
  await utilisateur.click(bouton('Valider'));
  expect(screen.getByRole('status').textContent).toMatch(/^Faux/);
});

it('pose chaque sorte une fois avant d’en reprendre une, au dixième si demandé', async () => {
  const sorte = (enonce: string) => () => ({ ...NOMBRE, enonce, pas: 0.1 }) as Exercice;
  const utilisateur = montrer(sorte('A'), sorte('B'), sorte('C'));
  expect(page()).toContain('au dixième');
  const vues: string[] = [];
  for (let i = 0; i < 6; i++) {
    vues.push(screen.getByRole('heading', { level: 2 }).textContent!);
    await utilisateur.type(screen.getByRole('textbox'), '1{Enter}');
    await utilisateur.click(bouton('Question suivante'));
  }
  expect(vues.slice(0, 3).sort()).toEqual(['A', 'B', 'C']);
  expect(vues.slice(3).sort()).toEqual(['A', 'B', 'C']);
});

it.each([
  ['Calculs de gaz', '#/reviser/gaz'],
  ['Lire un plan', '#/reviser/plan'],
])('%s : s’ouvre depuis « Réviser » et y revient', async (nom, adresse) => {
  window.location.hash = '#/reviser';
  const utilisateur = ouvrir();
  await utilisateur.click(screen.getByRole('link', { name: new RegExp(nom) }));
  await waitFor(() => expect(window.location.hash).toBe(adresse));
  await titre(nom);
  await utilisateur.click(bouton('Terminer'));
  await titre('Réviser');
});

it('repart à zéro en passant d’une sorte d’exercices à l’autre', async () => {
  window.location.hash = '#/reviser/gaz';
  const utilisateur = ouvrir();
  await utilisateur.type(screen.getByRole('textbox'), '1{Enter}');
  await act(async () => void (window.location.hash = '#/reviser/plan'));
  await titre('Lire un plan');
  expect(page()).toContain('sur 0');
  expect(bouton('Valider')).toHaveProperty('disabled', true);
});

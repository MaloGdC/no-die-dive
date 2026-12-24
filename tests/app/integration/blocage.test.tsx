// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { autotest } from '../../../src/moteur/autotest.ts';
import { depotReel, ouvrir, planEnregistre, preparer, titre } from '../outils.tsx';

vi.mock('../../../src/moteur/autotest.ts', () => ({ autotest: vi.fn() }));
preparer();

it.each([
  ['un écart', () => ['20 m : résultat différent']],
  [
    'une erreur',
    () => {
      throw new Error('moteur');
    },
  ],
])('après %s au contrôle d’ouverture, aucun plan n’est calculé ni affiché', async (_, reponse) => {
  vi.mocked(autotest).mockImplementation(reponse);
  depotReel().enregistrer(planEnregistre());
  for (const adresse of ['', '#/saisie', '#/plans', '#/plans/abc']) {
    window.location.hash = adresse;
    ouvrir();
    await titre('Calcul bloqué');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/Donator/)).toBeNull();
    document.body.innerHTML = '';
  }
  // Les cours ne dépendent pas du moteur.
  window.location.hash = '#/reviser';
  ouvrir();
  await titre('Réviser');
  // Mais pas d'exercice à partir d'un plan que le moteur aurait pu fausser.
  for (const adresse of ['#/jeux', '#/jeux/plan']) {
    document.body.innerHTML = '';
    window.location.hash = adresse;
    ouvrir();
    await titre('Jeux');
    expect(screen.queryByRole('link', { name: /Lire un plan/ })).toBeNull();
  }
  expect(depotReel().lister().plans).toHaveLength(1);
});

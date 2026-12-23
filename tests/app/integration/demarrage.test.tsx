// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GardeErreur } from '../../../src/app/GardeErreur.tsx';
import { preparer, titre } from '../outils.tsx';

preparer();
afterEach(() => vi.unstubAllEnvs());

it.each([false, true])('démarre dans la page (production : %s)', async (production) => {
  vi.resetModules();
  vi.stubEnv('PROD', production);
  document.body.innerHTML = '<div id="racine"></div>';
  await act(() => import('../../../src/app/main.tsx'));
  await titre('Avant de commencer');
  // Les plans passent bien par le stockage du navigateur.
  expect(screen.queryByText(/refuse l’accès/)).toBeNull();
  // jsdom n'a pas de cache : la partie « Réviser » s'ouvre quand même.
  await act(async () => void (window.location.hash = '#/reviser'));
  await titre('Réviser');
});

it('après une erreur d’affichage, ne laisse rien du plan à l’écran', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  document.body.innerHTML = '';
  function Casse(): never {
    throw new Error('affichage');
  }
  render(
    <GardeErreur>
      <p>Palier à 3 m</p>
      <Casse />
    </GardeErreur>,
  );
  expect(screen.getByRole('heading').textContent).toBe('Erreur interne');
  expect(screen.queryByText('Palier à 3 m')).toBeNull();
});

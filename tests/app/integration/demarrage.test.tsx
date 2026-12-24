// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GardeErreur } from '../../../src/app/GardeErreur.tsx';
import { ouvrir, preparer, titre } from '../outils.tsx';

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

it('propose la nouvelle version, et ne recharge qu’à la demande', async () => {
  const recharger = vi.fn();
  const utilisateur = ouvrir(undefined, undefined, undefined, undefined, recharger);
  const mettreAJour = await screen.findByRole('button', { name: 'Mettre à jour' });
  expect(recharger).not.toHaveBeenCalled();
  await utilisateur.click(mettreAJour);
  expect(recharger).toHaveBeenCalledOnce();
});

it('se recharge seule quand une nouvelle version prend le relais', async () => {
  vi.resetModules();
  vi.stubEnv('PROD', true);
  const serviceWorker = Object.assign(new EventTarget(), { controller: {}, register: async () => ({ active: {} }) });
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { serviceWorker }));
  // jsdom ne sait pas recharger une page : il signale une erreur à la place.
  const { virtualConsole } = (globalThis as unknown as { jsdom: { virtualConsole: NodeJS.EventEmitter } }).jsdom;
  const erreurs: string[] = [];
  virtualConsole.on('jsdomError', (e: Error) => erreurs.push(e.message));
  document.body.innerHTML = '<div id="racine"></div>';
  await act(() => import('../../../src/app/main.tsx'));
  expect(erreurs).toEqual([]);
  serviceWorker.dispatchEvent(new Event('controllerchange'));
  expect(erreurs).toEqual([expect.stringContaining('navigation')]);
});

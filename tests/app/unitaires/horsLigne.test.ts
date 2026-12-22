import { expect, it, vi } from 'vitest';
import { preparerHorsLigne } from '../../../src/app/horsLigne.ts';

class FauxWorker extends EventTarget {
  state = 'installing';
  passer(etat: string) {
    this.state = etat;
    this.dispatchEvent(new Event('statechange'));
  }
}

const conteneur = (register: () => Promise<unknown>) =>
  ({ register: vi.fn(register) }) as unknown as ServiceWorkerContainer;

it('dit que l’appli est prête quand une version est déjà en place', async () => {
  const c = conteneur(async () => ({ active: {} }));
  expect(await preparerHorsLigne(c)).toBe('pret');
  expect(c.register).toHaveBeenCalledWith('./sw.js');
});

it.each(['installing', 'waiting'])('attend la fin de l’installation (%s)', async (etape) => {
  const worker = new FauxWorker();
  const attente = preparerHorsLigne(conteneur(async () => ({ [etape]: worker })));
  let fini = false;
  void attente.then(() => (fini = true));
  await Promise.resolve();
  worker.passer('installed');
  await new Promise((r) => setTimeout(r));
  expect(fini).toBe(false);
  worker.passer('activated');
  expect(await attente).toBe('pret');
});

it('ne dit jamais « prête » si l’installation échoue', async () => {
  const worker = new FauxWorker();
  const attente = preparerHorsLigne(conteneur(async () => ({ installing: worker })));
  await new Promise((r) => setTimeout(r));
  worker.passer('redundant');
  expect(await attente).toBe('indisponible');
  expect(await preparerHorsLigne(conteneur(() => Promise.reject(new Error('réseau'))))).toBe('indisponible');
  expect(await preparerHorsLigne(undefined)).toBe('indisponible');
});

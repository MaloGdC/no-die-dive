// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { attendreVersion, preparerHorsLigne } from '../../../src/app/horsLigne.ts';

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

describe('nouvelle version', () => {
  const NOTRE = { scriptURL: new URL('./sw.js', window.location.href).href };

  function fauxConteneur(controller: unknown, update = vi.fn(async () => {})) {
    const c = Object.assign(new EventTarget(), { controller, getRegistration: async () => ({ update }) });
    return { conteneur: c as unknown as ServiceWorkerContainer, relais: () => c.dispatchEvent(new Event('controllerchange')), update };
  }
  const attendre = () => new Promise((r) => setTimeout(r));

  it('recharge tout de suite si rien n’a été touché', () => {
    const { conteneur: c, relais } = fauxConteneur(NOTRE);
    const recharger = vi.fn();
    void attendreVersion(c, recharger);
    relais();
    expect(recharger).toHaveBeenCalledOnce();
  });

  it('propose, sans recharger, dès que la personne a commencé', async () => {
    const { conteneur: c, relais } = fauxConteneur(NOTRE);
    const recharger = vi.fn();
    const attente = attendreVersion(c, recharger);
    window.dispatchEvent(new Event('pointerdown'));
    relais();
    await attente;
    expect(recharger).not.toHaveBeenCalled();
  });

  it('ne recharge pas à la première installation, mais bien à la suivante', () => {
    const { conteneur: c, relais } = fauxConteneur(null);
    const recharger = vi.fn();
    void attendreVersion(c, recharger);
    relais();
    expect(recharger).not.toHaveBeenCalled();
    relais();
    expect(recharger).toHaveBeenCalledOnce();
  });

  it('à l’adresse d’essai, ne prend pas la vraie appli pour une ancienne version', () => {
    window.history.replaceState(null, '', '/no-die-dive/essai/#/plans');
    const { conteneur: c, relais } = fauxConteneur({ scriptURL: new URL('/no-die-dive/sw.js', window.location.href).href });
    const recharger = vi.fn();
    void attendreVersion(c, recharger);
    relais();
    expect(recharger).not.toHaveBeenCalled();
    relais();
    expect(recharger).toHaveBeenCalledOnce();
    window.history.replaceState(null, '', '/');
  });

  it('cherche une nouvelle version à chaque retour dans l’appli, sans planter hors réseau', async () => {
    const update = vi.fn(async () => {
      throw new TypeError('hors ligne');
    });
    const etat = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    void attendreVersion(fauxConteneur(NOTRE, update).conteneur, vi.fn());
    void attendreVersion(undefined, vi.fn());
    document.dispatchEvent(new Event('visibilitychange'));
    await attendre();
    expect(update).not.toHaveBeenCalled();
    etat.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await attendre();
    expect(update).toHaveBeenCalledOnce();
    etat.mockRestore();
  });

  it('ne cherche rien tant que rien n’est installé', async () => {
    const { conteneur: c } = fauxConteneur(null);
    Object.assign(c, { getRegistration: async () => undefined });
    void attendreVersion(c, vi.fn());
    document.dispatchEvent(new Event('visibilitychange'));
    await attendre();
  });
});

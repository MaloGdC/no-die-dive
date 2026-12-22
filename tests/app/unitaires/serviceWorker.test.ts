import { afterEach, expect, it, vi } from 'vitest';
import { type EvenementSw, type Portee, installer } from '../../../src/horsligne/sw.ts';

const PORTEE = 'https://exemple.test/no-die-dive/';

/** Un navigateur réduit à ses caches et au réseau. */
function environnement(reseau: (url: string) => Response) {
  const contenus = new Map<string, Map<string, Response>>();
  const ecouteurs = new Map<string, (e: EvenementSw) => void>();
  const caches = {
    keys: async () => [...contenus.keys()],
    delete: async (nom: string) => contenus.delete(nom),
    open: async (nom: string) => {
      const contenu = contenus.get(nom) ?? new Map<string, Response>();
      contenus.set(nom, contenu);
      return {
        addAll: async (requetes: Request[]) => {
          const reponses = requetes.map((r) => [r.url, reseau(r.url)] as const);
          if (reponses.some(([, r]) => !r.ok)) throw new TypeError('Fichier manquant');
          for (const [url, reponse] of reponses) contenu.set(url, reponse);
        },
        match: async (url: string) => contenu.get(url),
      };
    },
  };
  const portee = {
    registration: { scope: PORTEE },
    clients: { claim: vi.fn(async () => {}) },
    caches: caches as unknown as CacheStorage,
    fetch: vi.fn(async (r: Request) => reseau(r.url)),
    addEventListener: (type: string, ecouteur: (e: EvenementSw) => void) => void ecouteurs.set(type, ecouteur),
  } satisfies Portee;

  async function declencher(type: string, request?: Partial<Request>) {
    let attente: Promise<unknown> | undefined;
    ecouteurs.get(type)!({
      request: request as Request,
      waitUntil: (p) => void (attente = p),
      respondWith: (p) => void (attente = p),
    });
    return attente;
  }
  return { portee, contenus, declencher };
}

const FICHIERS = ['./', './assets/index.js'];
const texte = async (reponse: unknown) => (reponse as Response).text();

afterEach(() => vi.unstubAllGlobals());

it('sert toute l’appli depuis l’appareil, sans réseau', async () => {
  const { portee, declencher } = environnement((url) => new Response(`contenu de ${url}`));
  installer(portee, 'v1', FICHIERS);
  await declencher('install');
  await declencher('activate');
  expect(portee.clients.claim).toHaveBeenCalled();

  const page = await declencher('fetch', { method: 'GET', mode: 'navigate', url: `${PORTEE}?source=accueil` });
  expect(await texte(page)).toBe(`contenu de ${PORTEE}`);
  const script = await declencher('fetch', { method: 'GET', mode: 'cors', url: `${PORTEE}assets/index.js` });
  expect(await texte(script)).toBe(`contenu de ${PORTEE}assets/index.js`);
  expect(portee.fetch).not.toHaveBeenCalled();
});

it('demande au réseau un fichier absent, et ne touche pas au reste', async () => {
  const { portee, declencher } = environnement((url) => new Response(url));
  installer(portee, 'v1', FICHIERS);
  await declencher('install');
  await declencher('fetch', { method: 'GET', mode: 'cors', url: `${PORTEE}autre.txt` });
  expect(portee.fetch).toHaveBeenCalledTimes(1);
  expect(await declencher('fetch', { method: 'POST', url: PORTEE })).toBeUndefined();
  expect(await declencher('fetch', { method: 'GET', url: 'https://ailleurs.test/' })).toBeUndefined();
});

it('échoue en entier s’il manque un fichier', async () => {
  const { portee, contenus, declencher } = environnement((url) =>
    url.endsWith('.js') ? new Response('', { status: 404 }) : new Response('ok'),
  );
  installer(portee, 'v2', FICHIERS);
  await expect(declencher('install')).rejects.toThrow('Fichier manquant');
  expect(contenus.get('no-die-dive-v2')!.size).toBe(0);
});

it('efface les anciennes versions au moment de prendre le relais, pas avant', async () => {
  const { portee, contenus, declencher } = environnement(() => new Response('ok'));
  contenus.set('no-die-dive-v1', new Map());
  contenus.set('un-autre-site', new Map());
  installer(portee, 'v2', FICHIERS);
  await declencher('install');
  expect([...contenus.keys()]).toContain('no-die-dive-v1');
  await declencher('activate');
  expect([...contenus.keys()].sort()).toEqual(['no-die-dive-v2', 'un-autre-site']);
});

it('se branche sur l’environnement du navigateur', async () => {
  const { portee, contenus, declencher } = environnement(() => new Response('ok'));
  vi.stubGlobal('self', portee);
  await import('../../../src/horsligne/entree.ts');
  await declencher('install');
  expect(contenus.size).toBe(1);
});

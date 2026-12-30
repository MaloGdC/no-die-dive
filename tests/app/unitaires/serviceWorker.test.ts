import { afterEach, expect, it, vi } from 'vitest';
import { type EvenementSw, type FichierSw, type Portee, installer } from '../../../src/horsligne/sw.ts';

const PORTEE = 'https://exemple.test/no-die-dive/';

/** Un navigateur réduit à ses caches et au réseau. */
function environnement(reseau: (url: string) => Response, scope = PORTEE) {
  const contenus = new Map<string, Map<string, Response>>();
  const ecouteurs = new Map<string, (e: EvenementSw) => void>();
  const caches = {
    keys: async () => [...contenus.keys()],
    delete: async (nom: string) => contenus.delete(nom),
    match: async (url: string) => [...contenus.values()].map((c) => c.get(url)).find(Boolean),
    open: async (nom: string) => {
      const contenu = contenus.get(nom) ?? new Map<string, Response>();
      contenus.set(nom, contenu);
      return {
        addAll: async (requetes: Request[]) => {
          const reponses = requetes.map((r) => [r.url, reseau(r.url)] as const);
          if (reponses.some(([, r]) => !r.ok)) throw new TypeError('Fichier manquant');
          for (const [url, reponse] of reponses) contenu.set(url, reponse);
        },
        put: async (url: string, reponse: Response) => void contenu.set(url, reponse),
        match: async (url: string) => contenu.get(url),
      };
    },
  };
  const portee = {
    registration: { scope },
    clients: { claim: vi.fn(async () => {}) },
    caches: caches as unknown as CacheStorage,
    skipWaiting: vi.fn(async () => {}),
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

const FICHIERS: FichierSw[] = [
  ['./', 'sha256-a'],
  ['./assets/index.js', 'sha256-b'],
];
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
  expect(portee.skipWaiting).not.toHaveBeenCalled();
});

it('prend le relais une fois complète, et ne garde que la version précédente', async () => {
  const { portee, contenus, declencher } = environnement(() => new Response('ok'));
  contenus.set('no-die-dive-v0', new Map());
  contenus.set('no-die-dive-v1', new Map([[`${PORTEE}assets/image.webp`, new Response('ancienne image')]]));
  contenus.set('un-autre-site', new Map());
  installer(portee, 'v2', FICHIERS);
  await declencher('install');
  expect(portee.skipWaiting).toHaveBeenCalledOnce();
  expect([...contenus.keys()]).toContain('no-die-dive-v0');
  await declencher('activate');
  expect([...contenus.keys()].sort()).toEqual(['no-die-dive-v1', 'no-die-dive-v2', 'un-autre-site']);
  // Une page de l'ancienne version, encore ouverte, trouve toujours ses images.
  const image = await declencher('fetch', { method: 'GET', mode: 'no-cors', url: `${PORTEE}assets/image.webp` });
  expect(await texte(image)).toBe('ancienne image');
});

it('ne retélécharge pas un fichier d’« assets » déjà présent, mais toujours le reste', async () => {
  const reseau = vi.fn((url: string) => new Response(`réseau ${url}`));
  const { portee, contenus, declencher } = environnement(reseau);
  const ancien = FICHIERS.map(([chemin]) => [new URL(chemin, PORTEE).href, new Response('ancien')] as const);
  contenus.set('no-die-dive-v1', new Map(ancien));
  installer(portee, 'v2', FICHIERS);
  await declencher('install');
  expect(reseau.mock.calls).toEqual([[PORTEE]]);
  expect(contenus.get('no-die-dive-v2')!.size).toBe(2);
  expect(await texte(contenus.get('no-die-dive-v2')!.get(`${PORTEE}assets/index.js`))).toBe('ancien');
});

it('laisse passer la version d’essai, sans afficher la vraie appli à sa place', async () => {
  const { portee, declencher } = environnement((url) => new Response(url));
  installer(portee, 'v1', FICHIERS);
  await declencher('install');
  for (const fin of ['essai', 'essai/', 'essai?a=1', 'essai/#/plans', 'essai/assets/index.js']) {
    expect(await declencher('fetch', { method: 'GET', mode: 'navigate', url: PORTEE + fin })).toBeUndefined();
  }
  expect(await declencher('fetch', { method: 'GET', mode: 'cors', url: `${PORTEE}essais.txt` })).toBeDefined();
});

it('dans la version d’essai, sert l’essai et n’efface aucune version de la vraie appli', async () => {
  const { portee, contenus, declencher } = environnement((url) => new Response(url), `${PORTEE}essai/`);
  const vraies = ['no-die-dive-v0', 'no-die-dive-v1', 'no-die-dive-v2'];
  for (const nom of [...vraies, 'essai-no-die-dive-e0', 'essai-no-die-dive-e1']) contenus.set(nom, new Map());
  installer(portee, 'e2', FICHIERS);
  await declencher('install');
  await declencher('activate');
  expect([...contenus.keys()]).toEqual([...vraies, 'essai-no-die-dive-e1', 'essai-no-die-dive-e2']);
  const page = await declencher('fetch', { method: 'GET', mode: 'navigate', url: `${PORTEE}essai/` });
  expect(await texte(page)).toBe(`${PORTEE}essai/`);
});

it('dans la vraie appli, n’efface aucune version de l’essai', async () => {
  const { portee, contenus, declencher } = environnement(() => new Response('ok'));
  for (const nom of ['essai-no-die-dive-e0', 'essai-no-die-dive-e1']) contenus.set(nom, new Map());
  installer(portee, 'v1', FICHIERS);
  await declencher('install');
  await declencher('activate');
  expect([...contenus.keys()]).toEqual(['essai-no-die-dive-e0', 'essai-no-die-dive-e1', 'no-die-dive-v1']);
});

it('se branche sur l’environnement du navigateur', async () => {
  const { portee, contenus, declencher } = environnement(() => new Response('ok'));
  vi.stubGlobal('self', portee);
  await import('../../../src/horsligne/entree.ts');
  await declencher('install');
  expect(contenus.size).toBe(1);
});

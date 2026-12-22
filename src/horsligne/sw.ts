/**
 * Service worker : garde toute l'appli sur l'appareil. Les fichiers d'une version vont ensemble,
 * dans leur propre cache. Une nouvelle version attend la fermeture de l'appli pour prendre le
 * relais : deux versions ne se mélangent jamais.
 */

/** Ce que le service worker utilise de son environnement. */
export interface Portee {
  readonly registration: { readonly scope: string };
  readonly clients: { claim(): Promise<void> };
  readonly caches: CacheStorage;
  fetch(requete: Request): Promise<Response>;
  addEventListener(type: string, ecouteur: (evenement: EvenementSw) => void): void;
}

export interface EvenementSw {
  readonly request: Request;
  waitUntil(promesse: Promise<unknown>): void;
  respondWith(reponse: Promise<Response>): void;
}

const PREFIXE = 'no-die-dive-';

export function installer(portee: Portee, version: string, fichiers: readonly string[]): void {
  const nomCache = PREFIXE + version;
  const adresse = (chemin: string) => new URL(chemin, portee.registration.scope).href;

  portee.addEventListener('install', (evenement) => {
    evenement.waitUntil(
      (async () => {
        const cache = await portee.caches.open(nomCache);
        // Tout ou rien : s'il manque un fichier, l'installation échoue et l'ancienne version reste.
        await cache.addAll(fichiers.map((chemin) => new Request(adresse(chemin), { cache: 'reload' })));
      })(),
    );
  });

  portee.addEventListener('activate', (evenement) => {
    evenement.waitUntil(
      (async () => {
        const anciens = (await portee.caches.keys()).filter((nom) => nom.startsWith(PREFIXE) && nom !== nomCache);
        await Promise.all(anciens.map((nom) => portee.caches.delete(nom)));
        await portee.clients.claim();
      })(),
    );
  });

  portee.addEventListener('fetch', (evenement) => {
    const { request } = evenement;
    if (request.method !== 'GET' || !request.url.startsWith(portee.registration.scope)) return;
    evenement.respondWith(
      (async () => {
        const cache = await portee.caches.open(nomCache);
        const cle = request.mode === 'navigate' ? adresse('./') : request.url;
        return (await cache.match(cle)) ?? portee.fetch(request);
      })(),
    );
  });
}

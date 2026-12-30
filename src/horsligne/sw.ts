/**
 * Service worker : garde toute l'appli sur l'appareil. Les fichiers d'une version vont ensemble,
 * dans leur propre cache. Une nouvelle version prend le relais dès qu'elle est complète : l'iPhone
 * garde l'appli ouverte en arrière-plan, et attendre sa fermeture peut durer des jours. La page
 * ouverte garde son code jusqu'à son rechargement (voir src/app/horsLigne.ts).
 */

/** Ce que le service worker utilise de son environnement. */
export interface Portee {
  readonly registration: { readonly scope: string };
  readonly clients: { claim(): Promise<void> };
  readonly caches: CacheStorage;
  skipWaiting(): Promise<void>;
  fetch(requete: Request): Promise<Response>;
  addEventListener(type: string, ecouteur: (evenement: EvenementSw) => void): void;
}

export interface EvenementSw {
  readonly request: Request;
  waitUntil(promesse: Promise<unknown>): void;
  respondWith(reponse: Promise<Response>): void;
}

/**
 * Le sous-dossier de la version d'essai, qui a son propre service worker. Rien n'est importé de l'appli
 * (src/app/essai.ts) : sw.js doit tenir en un seul fichier.
 */
const ESSAI = /^essai(?:[/?#]|$)/;

/** Un fichier de l'appli et son empreinte, au format « sha256-… ». */
export type FichierSw = readonly [chemin: string, empreinte: string];

export function installer(portee: Portee, version: string, fichiers: readonly FichierSw[]): void {
  const { scope } = portee.registration;
  // Chaque appli ne range et n'efface que ses propres versions.
  const prefixe = scope.endsWith('/essai/') ? 'essai-no-die-dive-' : 'no-die-dive-';
  const nomCache = prefixe + version;
  const adresse = (chemin: string) => new URL(chemin, scope).href;

  portee.addEventListener('install', (evenement) => {
    evenement.waitUntil(
      (async () => {
        const cache = await portee.caches.open(nomCache);
        // Tout ou rien : s'il manque un fichier, l'installation échoue et l'ancienne version reste.
        // L'empreinte écarte aussi un fichier d'une autre version, si l'hébergeur en sert encore un ancien.
        // Le nom d'un fichier d'« assets » change avec son contenu : une copie déjà là est la bonne.
        const absents: Request[] = [];
        for (const [chemin, integrity] of fichiers) {
          const url = adresse(chemin);
          const copie = chemin.startsWith('./assets/') ? await portee.caches.match(url) : undefined;
          if (copie) await cache.put(url, copie);
          else absents.push(new Request(url, { cache: 'reload', integrity }));
        }
        await cache.addAll(absents);
        await portee.skipWaiting();
      })(),
    );
  });

  portee.addEventListener('activate', (evenement) => {
    evenement.waitUntil(
      (async () => {
        const anciens = (await portee.caches.keys()).filter((nom) => nom.startsWith(prefixe) && nom !== nomCache);
        // La dernière reste : une page encore ouverte peut lui demander une image.
        await Promise.all(anciens.slice(0, -1).map((nom) => portee.caches.delete(nom)));
        await portee.clients.claim();
      })(),
    );
  });

  portee.addEventListener('fetch', (evenement) => {
    const { request } = evenement;
    if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
    // Sinon, ouvrir l'essai afficherait la vraie appli.
    if (ESSAI.test(request.url.slice(scope.length))) return;
    evenement.respondWith(
      (async () => {
        const cache = await portee.caches.open(nomCache);
        const cle = request.mode === 'navigate' ? adresse('./') : request.url;
        return (await cache.match(cle)) ?? (await portee.caches.match(cle)) ?? portee.fetch(request);
      })(),
    );
  });
}

import { createHash } from 'node:crypto';
import { vi } from 'vitest';
import { ACCES, CLE } from '../coursInventes.ts';

/** Les caches du navigateur, en mémoire. Les adresses sont complétées comme dans une page. */
export function fauxCaches(): () => CacheStorage {
  const caches = new Map<string, Map<string, Response>>();
  const url = (cle: string | Request) => new URL(typeof cle === 'string' ? cle : cle.url, window.location.href).href;
  const faux = {
    delete: async (nom: string) => caches.delete(nom),
    open: async (nom: string) => {
      const contenu = caches.get(nom) ?? new Map<string, Response>();
      caches.set(nom, contenu);
      return {
        match: async (cle: string) => contenu.get(url(cle))?.clone(),
        put: async (cle: string, reponse: Response) => void contenu.set(url(cle), reponse),
        delete: async (cle: Request) => contenu.delete(url(cle)),
        keys: async () => [...contenu.keys()].map((u) => ({ url: u })),
      };
    },
  };
  return () => faux as unknown as CacheStorage;
}

const empreinte = (contenu: string) => createHash('sha1').update(contenu).digest('hex');

/** GitHub réduit aux deux adresses utilisées. `fichiers` peut changer entre deux appels. */
export function fauxGithub(fichiers: Record<string, string>) {
  const appels: string[] = [];
  const fetch = vi.fn(async (adresse: string, options: RequestInit): Promise<Response> => {
    const chemin = adresse.replace(`https://api.github.com/repos/${ACCES.repo}/git/`, '');
    appels.push(chemin);
    if ((options.headers as Record<string, string>).Authorization !== `Bearer ${CLE}`) return new Response('', { status: 401 });
    if (chemin === 'trees/HEAD?recursive=1') {
      const tree = Object.entries(fichiers).map(([path, contenu]) => ({
        path,
        sha: empreinte(contenu),
        size: contenu.length,
      }));
      return Response.json({ tree: [{ path: 'cours', sha: empreinte('dossier') }, ...tree], truncated: false });
    }
    const contenu = Object.values(fichiers).find((c) => `blobs/${empreinte(c)}` === chemin);
    return contenu === undefined ? new Response('', { status: 404 }) : new Response(contenu);
  });
  vi.stubGlobal('fetch', fetch);
  return { fetch, appels };
}

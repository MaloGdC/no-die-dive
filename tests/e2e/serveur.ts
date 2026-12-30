import { readFile } from 'node:fs/promises';
import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../../dist', import.meta.url));
/** Un sous-dossier, comme sur GitHub Pages. */
const BASE = '/no-die-dive/';
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/** Sert l'appli construite. `couper` arrête vraiment le serveur : plus fidèle qu'un mode avion simulé. */
export async function servir(dossier = DIST): Promise<{ adresse: string; couper: () => Promise<void> }> {
  const serveur: Server = createServer(async (requete, reponse) => {
    const { pathname } = new URL(requete.url!, 'http://localhost');
    const relatif = pathname.startsWith(BASE) ? normalize(pathname.slice(BASE.length).replace(/(^|\/)$/, '$1index.html')) : '..';
    try {
      if (relatif.startsWith('..')) throw new Error('Hors du site');
      const contenu = await readFile(join(dossier, relatif));
      reponse.writeHead(200, { 'Content-Type': TYPES[extname(relatif)] ?? 'application/octet-stream' }).end(contenu);
    } catch {
      reponse.writeHead(404).end();
    }
  });
  await new Promise<void>((pret) => serveur.listen(0, 'localhost', pret));
  const { port } = serveur.address() as AddressInfo;
  return {
    adresse: `http://localhost:${port}${BASE}`,
    couper: () =>
      new Promise((fini) => {
        serveur.close(() => fini());
        serveur.closeAllConnections();
      }),
  };
}

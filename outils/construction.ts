import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** Aucun script ajouté, et aucun autre site joignable. */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function politiqueDeSecurite(): Plugin {
  return {
    name: 'politique-de-securite',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
  };
}

/** Donne au service worker les fichiers construits avec leur empreinte, et une version tirée de leur contenu. */
export function listeHorsLigne(dossier: string): Plugin {
  return {
    name: 'liste-hors-ligne',
    apply: 'build',
    closeBundle() {
      const sw = join(dossier, 'sw.js');
      const fichiers = readdirSync(dossier, { recursive: true, withFileTypes: true })
        .filter((entree) => entree.isFile())
        .map((entree) => join(entree.parentPath, entree.name))
        .filter((chemin) => chemin !== sw)
        .sort();
      const code = readFileSync(sw, 'utf8');
      const empreinte = createHash('sha256').update(code);
      for (const chemin of fichiers) empreinte.update(chemin.slice(dossier.length)).update(readFileSync(chemin));

      const liste = JSON.stringify(
        fichiers.map((fichier) => {
          const chemin = `./${fichier.slice(dossier.length + 1).replaceAll('\\', '/')}`;
          const sha = createHash('sha256').update(readFileSync(fichier)).digest('base64');
          // L'adresse « ./ » et non « index.html » : certains hébergeurs redirigent la seconde.
          return [chemin === './index.html' ? './' : chemin, `sha256-${sha}`];
        }),
      );
      const complet = code
        .replace('__VERSION__', () => empreinte.digest('hex').slice(0, 16))
        .replace('["__FICHIERS__"]', () => liste);
      if (complet.includes('__')) throw new Error('sw.js : version ou liste de fichiers non remplacée');
      writeFileSync(sw, complet);
    },
  };
}

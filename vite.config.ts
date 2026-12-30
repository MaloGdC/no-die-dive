import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { listeHorsLigne, nommerEssai, politiqueDeSecurite } from './outils/construction.ts';
import { coursIntegres } from './outils/cours.ts';

const chemin = (relatif: string) => fileURLToPath(new URL(relatif, import.meta.url));

/**
 * VITE_ESSAI : donné seulement pour la version d'essai, qui a son nom, ses icônes et son dossier. La
 * mise en ligne la copie ensuite dans « essai/ », à côté de la vraie appli.
 */
const essai = process.env.VITE_ESSAI !== undefined;
const dossier = chemin(essai ? './dist-essai' : './dist');

export default defineConfig({
  // Relatif : l'appli marche aussi dans un sous-dossier, comme sur GitHub Pages.
  base: './',
  plugins: [
    react(),
    politiqueDeSecurite(),
    // COURS : le dossier des vrais cours, donné seulement à la mise en ligne. Sinon, l'exemple inventé.
    coursIntegres(process.env.COURS || chemin('./exemples/cours')),
    // Avant la liste, qui prend l'empreinte des fichiers.
    ...(essai ? [nommerEssai(dossier, chemin('./outils/icones/essai'))] : []),
    listeHorsLigne(dossier),
  ],
  build: {
    outDir: dossier,
    rollupOptions: {
      input: { index: chemin('./index.html'), sw: chemin('./src/horsligne/entree.ts') },
      output: {
        entryFileNames: ({ name }) => (name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
        // Sans le nom d'origine : la mise en ligne écrit la liste des fichiers dans un journal public.
        assetFileNames: 'assets/[hash][extname]',
      },
    },
  },
});

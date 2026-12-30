import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { listeHorsLigne, nommerEssai, politiqueDeSecurite } from './outils/construction.ts';
import { coursIntegres } from './outils/cours.ts';

const chemin = (relatif: string) => fileURLToPath(new URL(relatif, import.meta.url));

export default defineConfig({
  // Relatif : l'appli marche aussi dans un sous-dossier, comme sur GitHub Pages.
  base: './',
  plugins: [
    react(),
    politiqueDeSecurite(),
    // COURS : le dossier des vrais cours, donné seulement à la mise en ligne. Sinon, l'exemple inventé.
    coursIntegres(process.env.COURS || chemin('./exemples/cours')),
    // VITE_ESSAI : donné seulement pour la version d'essai. Avant la liste, qui prend l'empreinte des fichiers.
    ...(process.env.VITE_ESSAI === undefined ? [] : [nommerEssai(chemin('./dist'), chemin('./outils/icones/essai'))]),
    listeHorsLigne(chemin('./dist')),
  ],
  build: {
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

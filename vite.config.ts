import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { listeHorsLigne, politiqueDeSecurite } from './outils/construction.ts';

const chemin = (relatif: string) => fileURLToPath(new URL(relatif, import.meta.url));

export default defineConfig({
  // Relatif : l'appli marche aussi dans un sous-dossier, comme sur GitHub Pages.
  base: './',
  plugins: [react(), politiqueDeSecurite(), listeHorsLigne(chemin('./dist'))],
  build: {
    rollupOptions: {
      input: { index: chemin('./index.html'), sw: chemin('./src/horsligne/entree.ts') },
      output: { entryFileNames: ({ name }) => (name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});

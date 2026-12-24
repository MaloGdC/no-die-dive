/// <reference types="vite/client" />

/** Rempli à la construction par outils/cours.ts. */
declare module 'virtual:cours' {
  const sources: readonly import('./cours/bibliotheque.ts').SourceCours[];
  export default sources;
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Ce que montre la version d'essai, « PR 12 » par exemple. Donné à la construction, vide sinon. */
  readonly VITE_ESSAI: string;
}

/** Rempli à la construction par outils/cours.ts. */
declare module 'virtual:cours' {
  const sources: readonly import('./cours/bibliotheque.ts').SourceCours[];
  export default sources;
}

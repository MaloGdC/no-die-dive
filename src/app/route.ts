import { useSyncExternalStore } from 'react';

export type Route =
  | { readonly ecran: 'avant' | 'saisie' | 'plan' | 'plans' }
  | { readonly ecran: 'enregistre'; readonly id: string }
  | { readonly ecran: 'carnet'; readonly id: string | undefined; readonly modifier: boolean }
  | { readonly ecran: 'reviser' | 'jeux'; readonly chemin: readonly string[] };

export function lireRoute(hash: string): Route {
  const [ecran, id, ...suite] = hash.replace(/^#\/?/, '').split('/');
  if (ecran === 'plans') return id ? { ecran: 'enregistre', id } : { ecran: 'plans' };
  if (ecran === 'carnet') return { ecran, id, modifier: suite[0] === 'modifier' };
  if (ecran === 'reviser' || ecran === 'jeux') return { ecran, chemin: id ? [id, ...suite] : [] };
  if (ecran === 'saisie' || ecran === 'plan') return { ecran };
  return { ecran: 'avant' };
}

export function aller(chemin: string): void {
  window.location.hash = `#/${chemin}`;
}

function ecouter(prevenir: () => void): () => void {
  window.addEventListener('hashchange', prevenir);
  return () => window.removeEventListener('hashchange', prevenir);
}

export function useHash(): string {
  return useSyncExternalStore(ecouter, () => window.location.hash);
}

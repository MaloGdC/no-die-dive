import { useState } from 'react';
import type { Cours } from '../cours/bibliotheque.ts';
import { aller } from '../route.ts';

/**
 * Le PDF d'origine, page par page. Ce sont des images : dans une appli de l'écran d'accueil, l'iPhone
 * n'affiche que la première page d'un PDF.
 */
export function Support({ cours }: { readonly cours: Cours }) {
  const [agrandi, setAgrandi] = useState(false);
  const total = cours.support.length;
  return (
    <>
      <h1 tabIndex={-1}>{cours.titre}</h1>
      <button type="button" aria-pressed={agrandi} onClick={() => setAgrandi(!agrandi)}>
        Agrandir les pages
      </button>
      <div className={agrandi ? 'support agrandi' : 'support'} role="region" aria-label="PDF du cours" tabIndex={0}>
        {cours.support.map((adresse, i) => (
          <img key={adresse} src={adresse} alt={`Page ${i + 1} sur ${total}`} loading="lazy" />
        ))}
      </div>
      <button type="button" onClick={() => aller(`reviser/cours/${cours.cle}`)}>
        Retour à la fiche
      </button>
    </>
  );
}

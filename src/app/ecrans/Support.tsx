import { useState } from 'react';

/**
 * Le PDF d'un cours, page par page. Ce sont des images : dans une appli de l'écran d'accueil, l'iPhone
 * n'affiche que la première page d'un PDF.
 */
export function Support({ pages }: { readonly pages: readonly string[] }) {
  const [agrandi, setAgrandi] = useState(false);
  return (
    <>
      <button type="button" aria-pressed={agrandi} onClick={() => setAgrandi(!agrandi)}>
        Agrandir les pages
      </button>
      <div className={agrandi ? 'support agrandi' : 'support'} role="region" aria-label="PDF du cours" tabIndex={0}>
        {pages.map((adresse, i) => (
          <img key={adresse} src={adresse} alt={`Page ${i + 1} sur ${pages.length}`} loading="lazy" />
        ))}
      </div>
    </>
  );
}

import type { Bibliotheque } from '../cours/bibliotheque.ts';
import { parMatiere } from '../cours/matieres.ts';
import { Support } from './Support.tsx';
import { VueCours } from './VueCours.tsx';

interface Props {
  readonly bibliotheque: Bibliotheque;
  /** Ce qui suit « #/reviser/ » dans l'adresse. */
  readonly chemin: readonly string[];
}

export function Reviser({ bibliotheque, chemin }: Props) {
  const { cours, illisibles } = bibliotheque;
  const ouvert = cours.find(({ cle }) => cle === chemin.slice(1).join('/'));
  if (ouvert && chemin[0] === 'cours') return <VueCours key={ouvert.cle} cours={ouvert} />;
  if (ouvert && chemin[0] === 'support' && ouvert.support.length > 0) return <Support key={ouvert.cle} cours={ouvert} />;

  return (
    <>
      <h1 tabIndex={-1}>Réviser</h1>
      {illisibles.length > 0 && (
        <p className="refus">Cours mal formés, impossibles à afficher : {illisibles.join(', ')}.</p>
      )}
      {parMatiere(cours).map(({ nom, cours: liste }) => (
        <section key={nom} className="matiere" aria-label={nom}>
          <h2>{nom}</h2>
          {liste.length === 0 && <p>Pas encore de cours.</p>}
          <ul className="plans">
            {liste.map(({ cle, titre, support }) => (
              <li key={cle} className="carte">
                <a href={`#/reviser/cours/${cle}`}>
                  <strong>{titre}</strong>
                  <span>{support.length > 0 ? 'Fiche et PDF' : 'Fiche'}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

import type { Bibliotheque, Cours } from '../cours/bibliotheque.ts';
import { EXERCICES_GAZ } from '../exercices/gaz.ts';
import { EXERCICES_PLAN } from '../exercices/plan.ts';
import { Exercices } from './Exercices.tsx';
import { Qcm } from './Qcm.tsx';
import { VueCours } from './VueCours.tsx';

const MATIERES: Record<string, string> = { bio: 'Bio', n3: 'Niveau 3' };
const nomMatiere = (m: string) => MATIERES[m] ?? m.charAt(0).toUpperCase() + m.slice(1).replaceAll('-', ' ');

interface Props {
  readonly bibliotheque: Bibliotheque;
  /** Faux si le moteur ne s'est pas contrôlé : aucun de ses plans ne doit alors servir d'exemple. */
  readonly moteurFiable: boolean;
  /** Ce qui suit « #/reviser/ » dans l'adresse. */
  readonly chemin: readonly string[];
}

export function Reviser({ bibliotheque, moteurFiable, chemin }: Props) {
  if (chemin[0] === 'gaz') {
    return (
      <Exercices
        key={chemin[0]}
        titre="Calculs de gaz"
        aide="Compte 1 bar tous les 10 m, comme en cours. L’appli planifie avec une formule plus précise : ses résultats diffèrent un peu."
        generateurs={EXERCICES_GAZ}
      />
    );
  }
  if (chemin[0] === 'plan' && moteurFiable) {
    return (
      <Exercices
        key={chemin[0]}
        titre="Lire un plan"
        aide="Plans inventés pour l’exercice, jamais pour plonger."
        generateurs={EXERCICES_PLAN}
      />
    );
  }

  const { cours, illisibles } = bibliotheque;
  const ouvert = cours.find(({ cle }) => cle === chemin.slice(1).join('/'));
  if (ouvert && chemin[0] === 'cours') return <VueCours key={ouvert.cle} cours={ouvert} />;
  if (ouvert && chemin[0] === 'qcm' && ouvert.questions.length > 0) {
    return <Qcm key={ouvert.cle} cours={ouvert} bibliotheque={bibliotheque} />;
  }

  return (
    <>
      <h1 tabIndex={-1}>Réviser</h1>
      <section className="matiere" aria-label="Exercices">
        <h2>Exercices</h2>
        <ul className="plans">
          <li className="carte">
            <a href="#/reviser/gaz">
              <strong>Calculs de gaz</strong>
              <span>Consommation, autonomie, pression</span>
            </a>
          </li>
          {moteurFiable && (
            <li className="carte">
              <a href="#/reviser/plan">
                <strong>Lire un plan</strong>
                <span>Paliers, DTR, imprévus</span>
              </a>
            </li>
          )}
        </ul>
      </section>
      {illisibles.length > 0 && (
        <p className="refus">Cours mal formés, impossibles à afficher : {illisibles.join(', ')}.</p>
      )}
      {[...new Set(cours.map(({ matiere }) => matiere))].map((matiere) => (
        <section key={matiere} className="matiere" aria-label={nomMatiere(matiere)}>
          <h2>{nomMatiere(matiere)}</h2>
          <ul className="plans">
            {cours
              .filter((c) => c.matiere === matiere)
              .map((c) => (
                <LigneCours key={c.cle} cours={c} bibliotheque={bibliotheque} />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function LigneCours({ cours, bibliotheque }: { readonly cours: Cours; readonly bibliotheque: Bibliotheque }) {
  const { cle, titre, questions, qcmIllisible } = cours;
  const series = bibliotheque.lireSeries(cle);
  const ratees = questions.filter(({ id }) => series[id] === 0).length;
  return (
    <li className="carte">
      <a href={`#/reviser/cours/${cle}`}>
        <strong>{titre}</strong>
        {questions.length > 0 && <span>QCM : {questions.length} questions</span>}
        {ratees > 0 && <span className="manque">À revoir : {ratees}</span>}
        {qcmIllisible && <span className="manque">QCM mal formé, impossible à afficher</span>}
      </a>
    </li>
  );
}

import type { Bibliotheque, Cours } from '../cours/bibliotheque.ts';
import { parMatiere } from '../cours/matieres.ts';
import { EXERCICES_GAZ } from '../exercices/gaz.ts';
import { EXERCICES_PLAN } from '../exercices/plan.ts';
import { Exercices } from './Exercices.tsx';
import { Qcm } from './Qcm.tsx';
import { QuiSuisJe, portraits } from './QuiSuisJe.tsx';

interface Props {
  readonly bibliotheque: Bibliotheque;
  /** Faux si le moteur ne s'est pas contrôlé : aucun de ses plans ne doit alors servir d'exemple. */
  readonly moteurFiable: boolean;
  /** Ce qui suit « #/jeux/ » dans l'adresse. */
  readonly chemin: readonly string[];
}

export function Jeux({ bibliotheque, moteurFiable, chemin }: Props) {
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

  const especes = portraits(bibliotheque);
  const especesIllisibles = bibliotheque.cours.filter((c) => c.especesIllisibles);
  if (chemin[0] === 'especes' && especes.length > 0) return <QuiSuisJe especes={especes} bibliotheque={bibliotheque} />;

  const avecQcm = bibliotheque.cours.filter(({ questions, qcmIllisible }) => questions.length > 0 || qcmIllisible);
  const ouvert = avecQcm.find(({ cle, qcmIllisible }) => !qcmIllisible && cle === chemin.slice(1).join('/'));
  if (ouvert && chemin[0] === 'qcm') return <Qcm key={ouvert.cle} cours={ouvert} bibliotheque={bibliotheque} />;

  return (
    <>
      <h1 tabIndex={-1}>Jeux</h1>
      {especesIllisibles.length > 0 && (
        <p className="refus">
          « Qui suis-je ? » : espèces mal formées, impossibles à afficher :{' '}
          {especesIllisibles.map(({ titre }) => titre).join(', ')}.
        </p>
      )}
      {especes.length > 0 && (
        <section className="matiere" aria-label="Reconnaître les espèces">
          <h2>Reconnaître les espèces</h2>
          <ul className="plans">
            <li className="carte">
              <a href="#/jeux/especes">
                <strong>Qui suis-je ?</strong>
                <span>{especes.length} espèces à nommer d’après photo</span>
              </a>
            </li>
          </ul>
        </section>
      )}
      {parMatiere(avecQcm)
        .filter(({ cours }) => cours.length > 0)
        .map(({ nom, cours }) => (
          <section key={nom} className="matiere" aria-label={`QCM : ${nom}`}>
            <h2>QCM : {nom}</h2>
            <ul className="plans">
              {cours.map((c) => (
                <LigneQcm key={c.cle} cours={c} bibliotheque={bibliotheque} />
              ))}
            </ul>
          </section>
        ))}
      <section className="matiere" aria-label="Exercices de plongée">
        <h2>Exercices de plongée</h2>
        <ul className="plans">
          <li className="carte">
            <a href="#/jeux/gaz">
              <strong>Calculs de gaz</strong>
              <span>Consommation, autonomie, pression</span>
            </a>
          </li>
          {moteurFiable && (
            <li className="carte">
              <a href="#/jeux/plan">
                <strong>Lire un plan</strong>
                <span>Paliers, DTR, ordinateur</span>
              </a>
            </li>
          )}
        </ul>
      </section>
    </>
  );
}

function LigneQcm({ cours, bibliotheque }: { readonly cours: Cours; readonly bibliotheque: Bibliotheque }) {
  const { cle, titre, questions, qcmIllisible } = cours;
  if (qcmIllisible) {
    return (
      <li className="carte">
        <strong>{titre}</strong>
        <p className="manque">QCM mal formé, impossible à afficher</p>
      </li>
    );
  }
  const series = bibliotheque.lireSeries(cle);
  const ratees = questions.filter(({ id }) => series[id] === 0).length;
  return (
    <li className="carte">
      <a href={`#/jeux/qcm/${cle}`}>
        <strong>{titre}</strong>
        <span>{questions.length} questions</span>
        {ratees > 0 && <span className="manque">À revoir : {ratees}</span>}
      </a>
    </li>
  );
}

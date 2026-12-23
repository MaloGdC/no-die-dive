import { useEffect, useRef, useState } from 'react';
import type { Bibliotheque, Cours } from '../cours/bibliotheque.ts';
import { type Question, estJuste, tirer } from '../cours/qcm.ts';
import { aller } from '../route.ts';
import { ImageCours } from './VueCours.tsx';

interface Props {
  readonly cours: Cours;
  readonly bibliotheque: Bibliotheque;
}

export function Qcm({ cours, bibliotheque }: Props) {
  // Tirées une fois : une mise à jour des cours pendant le QCM ne change pas les questions.
  const [questions, setQuestions] = useState(() => tirer(cours.questions, bibliotheque.lireSeries(cours.cle)));
  const [rang, setRang] = useState(0);
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  const [corrige, setCorrige] = useState(false);
  const [ratees, setRatees] = useState<readonly Question[]>([]);
  const titre = useRef<HTMLHeadingElement>(null);
  const premiere = useRef(true);

  // À chaque question, un lecteur d'écran repart du haut. L'ouverture est déjà gérée par l'appli.
  useEffect(() => {
    if (!premiere.current) {
      window.scrollTo(0, 0);
      titre.current!.focus({ preventScroll: true });
    }
    premiere.current = false;
  }, [rang]);

  const retour = (
    <button type="button" onClick={() => aller(`reviser/cours/${cours.cle}`)}>
      Revoir le cours
    </button>
  );

  const question = questions[rang];
  if (!question) {
    return (
      <>
        <h1 tabIndex={-1} ref={titre}>
          {questions.length - ratees.length} sur {questions.length}
        </h1>
        {ratees.length === 0 ? (
          <p>Tout est juste.</p>
        ) : (
          <section className="carte cours">
            <h2>À revoir</h2>
            <ul>
              {ratees.map(({ id, question: enonce, explication }) => (
                <li key={id}>
                  <strong>{enonce}</strong> {explication}
                </li>
              ))}
            </ul>
          </section>
        )}
        <button
          type="button"
          className="principal"
          onClick={() => {
            setQuestions(tirer(cours.questions, bibliotheque.lireSeries(cours.cle)));
            setRatees([]);
            setRang(0);
          }}
        >
          Recommencer
        </button>
        {retour}
      </>
    );
  }

  const juste = estJuste(question, coches);

  function valider(q: Question) {
    bibliotheque.noter(cours.cle, q.id, juste);
    if (!juste) setRatees([...ratees, q]);
    setCorrige(true);
  }

  function avis(texte: string, bon: boolean) {
    if (!corrige) return '';
    if (bon) return coches.has(texte) ? 'Bonne réponse, cochée' : 'Bonne réponse, oubliée';
    return coches.has(texte) ? 'Mauvaise réponse' : '';
  }

  return (
    <>
      <h1 tabIndex={-1} ref={titre}>
        Question {rang + 1} sur {questions.length}
      </h1>
      <fieldset key={question.id} className="carte qcm" disabled={corrige}>
        <legend>{question.question}</legend>
        {question.image && (
          <ImageCours
            cours={cours.cle}
            nom={question.image}
            description={question.descriptionImage!}
            bibliotheque={bibliotheque}
          />
        )}
        <p className="aide">Une ou plusieurs bonnes réponses.</p>
        <div className="choix reponses">
          {question.choix.map(({ texte, juste: bon }) => (
            <label key={texte} className={corrige && bon ? 'bonne' : ''}>
              <input
                type="checkbox"
                checked={coches.has(texte)}
                onChange={() => {
                  const suite = new Set(coches);
                  if (!suite.delete(texte)) suite.add(texte);
                  setCoches(suite);
                }}
              />
              <span>
                {texte}
                {avis(texte, bon) && <small>{avis(texte, bon)}</small>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div role="status">
        {corrige && (
          <div className="statut">
            <p>{juste ? 'Juste' : 'Faux'}</p>
            <p>{question.explication}</p>
          </div>
        )}
      </div>
      {corrige ? (
        <button
          type="button"
          className="principal"
          onClick={() => {
            setCoches(new Set());
            setCorrige(false);
            setRang(rang + 1);
          }}
        >
          {rang + 1 < questions.length ? 'Question suivante' : 'Voir le résultat'}
        </button>
      ) : (
        <button type="button" className="principal" disabled={coches.size === 0} onClick={() => valider(question)}>
          Valider
        </button>
      )}
      {retour}
    </>
  );
}

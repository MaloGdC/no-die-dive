import { useEffect, useRef, useState } from 'react';
import { melanger } from '../cours/qcm.ts';
import { type Exercice, type Verdict, corriger } from '../exercices/exercice.ts';
import { lireNombre } from '../formatage.ts';
import { aller } from '../route.ts';
import { Etapes } from './Plan.tsx';
import { Reponses } from './Reponses.tsx';

const VERDICTS: Record<Verdict, string> = {
  juste: 'Juste',
  imprudent: 'Presque : arrondis du côté prudent',
  faux: 'Faux',
};

interface Props {
  readonly titre: string;
  readonly aide: string;
  readonly generateurs: readonly (() => Exercice)[];
}

/** Des exercices sans fin : chaque sorte passe une fois avant qu'une autre revienne. */
export function Exercices({ titre, aide, generateurs }: Props) {
  const attente = useRef<(() => Exercice)[]>([]);
  function suivant(): Exercice {
    if (attente.current.length === 0) attente.current = melanger(generateurs);
    return attente.current.pop()!();
  }

  const [exercice, setExercice] = useState(suivant);
  const [rang, setRang] = useState(1);
  const [justes, setJustes] = useState(0);
  const [saisie, setSaisie] = useState('');
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  const [verdict, setVerdict] = useState<Verdict>();
  const enonce = useRef<HTMLHeadingElement>(null);

  // Après la première, chaque question reprend en haut, et un lecteur d'écran la lit.
  useEffect(() => {
    if (rang === 1) return;
    window.scrollTo(0, 0);
    enonce.current!.focus({ preventScroll: true });
  }, [rang]);

  const valeur = lireNombre(saisie);
  const repondu = exercice.type === 'nombre' ? valeur !== undefined : coches.size > 0;

  function valider() {
    let resultat: Verdict;
    if (exercice.type === 'nombre') resultat = corriger(exercice, valeur!);
    else resultat = exercice.choix.some(({ texte, juste }) => juste && coches.has(texte)) ? 'juste' : 'faux';
    if (resultat === 'juste') setJustes(justes + 1);
    setVerdict(resultat);
  }

  function continuer() {
    setExercice(suivant());
    setRang(rang + 1);
    setSaisie('');
    setCoches(new Set());
    setVerdict(undefined);
  }

  return (
    <>
      <h1 tabIndex={-1}>{titre}</h1>
      <p className="aide">{aide}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (verdict) continuer();
          else valider();
        }}
      >
        <section className="carte exercice">
          <h2 tabIndex={-1} ref={enonce}>
            {exercice.enonce}
          </h2>
          {exercice.donnees && (
            <ul>
              {exercice.donnees.map((ligne) => (
                <li key={ligne}>{ligne}</li>
              ))}
            </ul>
          )}
          {exercice.plan && <Etapes plan={exercice.plan} />}
          <fieldset disabled={verdict !== undefined} aria-label="Ta réponse">
            {exercice.type === 'nombre' ? (
              <div className="champ">
                <label htmlFor="reponse">Ta réponse</label>
                <input
                  id="reponse"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={saisie}
                  onChange={(e) => setSaisie(e.target.value)}
                />
                <span className="unite">{exercice.unite}</span>
                <p className="aide">
                  Arrondis du côté prudent, {exercice.pas === 1 ? 'à l’unité' : 'au dixième'}.
                </p>
              </div>
            ) : (
              <Reponses unique choix={exercice.choix} coches={coches} corrige={verdict !== undefined} cocher={setCoches} />
            )}
          </fieldset>
        </section>
        <div role="status">
          {verdict && (
            <div className="statut">
              <p>{VERDICTS[verdict]}</p>
              {exercice.correction.map((ligne) => (
                <p key={ligne}>{ligne}</p>
              ))}
            </div>
          )}
        </div>
        <button type="submit" className="principal" disabled={!repondu}>
          {verdict ? 'Question suivante' : 'Valider'}
        </button>
      </form>
      <p className="note">
        {justes} {justes > 1 ? 'justes' : 'juste'} sur {verdict ? rang : rang - 1}
      </p>
      <button type="button" onClick={() => aller('reviser')}>
        Terminer
      </button>
    </>
  );
}

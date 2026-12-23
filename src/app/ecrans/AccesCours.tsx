import { useState } from 'react';
import { type Acces, cleValide, repoValide } from '../cours/github.ts';
import { aller } from '../route.ts';

const REPO_PROPOSE = 'MaloGdC/no-die-dive-cours';

interface Props {
  readonly acces: Acces | undefined;
  /** Rend un message en cas d'échec, sinon un texte vide. */
  readonly connecter: (acces: Acces) => Promise<string>;
  /** Rend faux en cas d'échec. */
  readonly effacer: () => Promise<boolean>;
}

export function AccesCours({ acces, connecter, effacer }: Props) {
  const [repo, setRepo] = useState(acces?.repo ?? REPO_PROPOSE);
  const [cle, setCle] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [confirmation, setConfirmation] = useState(false);

  async function envoyer() {
    const saisie = { repo: repo.trim(), cle: cle.trim() };
    if (!repoValide(saisie.repo)) return setErreur('Écris le répo sous la forme « propriétaire/nom ».');
    if (!cleValide(saisie.cle)) {
      return setErreur('La clé doit commencer par « github_pat_ ». Les autres clés GitHub ouvrent trop de répos.');
    }
    setErreur('');
    setEnCours(true);
    setErreur(await connecter(saisie));
    setEnCours(false);
  }

  return (
    <>
      <h1 tabIndex={-1}>Clé des cours</h1>
      <p>
        {acces
          ? 'Une clé est enregistrée sur ce téléphone. Pour la remplacer, colle la nouvelle.'
          : 'Colle la clé GitHub en lecture seule, limitée au répo des cours. Elle reste sur ce téléphone.'}
      </p>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void envoyer();
        }}
      >
        <div className="carte acces">
          <label htmlFor="repo">Répo des cours</label>
          <input
            id="repo"
            type="text"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
          <label htmlFor="cle">Clé GitHub</label>
          <input
            id="cle"
            type="password"
            value={cle}
            onChange={(e) => setCle(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div role="alert">{erreur && <p className="refus">{erreur}</p>}</div>
        <button type="submit" className="principal" disabled={enCours}>
          {enCours ? 'Téléchargement…' : 'Télécharger les cours'}
        </button>
      </form>
      {acces && !confirmation && (
        <button type="button" onClick={() => setConfirmation(true)}>
          Effacer la clé et les cours
        </button>
      )}
      {acces && confirmation && (
        <div className="actions">
          <p className="refus">
            La clé, les cours et tes résultats de QCM seront effacés de ce téléphone. Le répo ne change pas.
          </p>
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (await effacer()) aller('reviser');
              else setErreur('Tout n’a pas pu être effacé. Supprime aussi la clé sur GitHub.');
            }}
          >
            Oui, effacer
          </button>
          <button type="button" onClick={() => setConfirmation(false)}>
            Annuler
          </button>
        </div>
      )}
      <button type="button" onClick={() => aller('reviser')}>
        Retour
      </button>
    </>
  );
}

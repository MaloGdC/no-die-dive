import { type Refus, planifier } from '../../moteur/index.ts';
import type { Reponses } from '../champs.ts';

interface QuestionProps {
  readonly nom: keyof Reponses;
  readonly titre: string;
  readonly aide: string;
  readonly reponses: Reponses;
  readonly repondre: (reponses: Reponses) => void;
  readonly refus: string | undefined;
}

function Question({ nom, titre, aide, reponses, repondre, refus }: QuestionProps) {
  return (
    <fieldset className="carte">
      <legend>{titre}</legend>
      <p className="aide">{aide}</p>
      <div className="choix">
        {[true, false].map((valeur) => (
          <label key={String(valeur)}>
            <input
              type="radio"
              name={nom}
              checked={reponses[nom] === valeur}
              onChange={() => repondre({ ...reponses, [nom]: valeur })}
            />
            <span>{valeur ? 'Oui' : 'Non'}</span>
          </label>
        ))}
      </div>
      <div role="alert">{refus && <p className="refus">{refus}</p>}</div>
    </fieldset>
  );
}

/** Vrai dans Safari sur iPhone, tant que l'appli n'est pas ajoutée à l'écran d'accueil. */
function installable(): boolean {
  return (navigator as Navigator & { standalone?: boolean }).standalone === false;
}

interface Props {
  readonly reponses: Reponses;
  readonly repondre: (reponses: Reponses) => void;
  readonly continuer: () => void;
}

export function Avant({ reponses, repondre, continuer }: Props) {
  // Le moteur seul décide de ce qui est refusé. Une question sans réponse n'affiche rien.
  // Il refuse toujours ici, puisque la plongée n'est pas encore saisie.
  const { motifs } = planifier({ ...reponses }) as Refus;
  const refus = (nom: keyof Reponses) => motifs.find(({ champ }) => champ === nom)?.message;
  const bloque = refus('plongeeRecente') !== undefined || refus('enMer') !== undefined;
  const affiche = (nom: keyof Reponses) => (reponses[nom] === undefined ? undefined : refus(nom));

  return (
    <>
      <h1 tabIndex={-1}>Avant de commencer</h1>
      <p className="statut">Démonstration : ce message n’est pas dans la vraie appli.</p>
      <Question
        nom="plongeeRecente"
        titre="Une autre plongée dans les 12 h avant celle-ci ?"
        aide="Compte aussi une plongée prévue mais pas encore faite."
        reponses={reponses}
        repondre={repondre}
        refus={affiche('plongeeRecente')}
      />
      <Question
        nom="enMer"
        titre="Le site est-il en mer ?"
        aide="Pas de lac, de carrière ni d’altitude."
        reponses={reponses}
        repondre={repondre}
        refus={affiche('enMer')}
      />
      <button type="button" className="principal" disabled={bloque} onClick={continuer}>
        Continuer
      </button>
      {installable() && (
        <p className="note">
          Pour l’utiliser sans réseau, ajoute l’appli à ton iPhone : dans Safari, touche Partager, puis « Sur l’écran
          d’accueil ».
        </p>
      )}
    </>
  );
}

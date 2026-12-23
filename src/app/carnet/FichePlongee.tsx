import { useState } from 'react';
import { nombre } from '../formatage.ts';
import { aller } from '../route.ts';
import { NOMBRES, type Plongee, consommation, jourLisible, resumePlongee, titrePlongee } from './plongee.ts';

interface Props {
  readonly plongee: Plongee;
  /** Rend faux si la suppression a échoué. */
  readonly supprimer: () => boolean;
}

export function FichePlongee({ plongee, supprimer }: Props) {
  const [confirmation, setConfirmation] = useState(false);
  const [echec, setEchec] = useState(false);
  const conso = consommation([plongee]);

  const mesure = (nom: 'profondeurMoyenne' | 'volumeBloc' | 'pressionDebut' | 'pressionFin') => {
    const valeur = plongee[nom];
    return [NOMBRES[nom].nom, valeur === undefined ? '' : `${nombre(valeur)} ${NOMBRES[nom].unite}`] as const;
  };
  const lignes = [
    ['Binôme', plongee.binome],
    mesure('profondeurMoyenne'),
    ['Paliers faits', plongee.paliers],
    mesure('volumeBloc'),
    mesure('pressionDebut'),
    mesure('pressionFin'),
  ].filter(([, valeur]) => valeur !== '');

  return (
    <>
      <h1 tabIndex={-1}>{titrePlongee(plongee)}</h1>
      <p className="aide">{jourLisible(plongee)}</p>
      <div className="carte">
        <p className="consigne">
          <strong>{resumePlongee(plongee)}</strong>
        </p>
        {conso ? (
          <p>
            Consommation en surface : <strong>{nombre(conso.valeur)} L/min</strong>
          </p>
        ) : (
          <p className="aide">
            Pour calculer ta consommation, note la profondeur moyenne, le volume du bloc et les deux pressions.
          </p>
        )}
        <dl className="lignes">
          {lignes.map(([nom, valeur]) => (
            <div key={nom}>
              <dt>{nom}</dt>
              <dd>{valeur}</dd>
            </div>
          ))}
        </dl>
      </div>
      {plongee.notes && (
        <div className="carte">
          <h2>Remarques</h2>
          <p className="remarques">{plongee.notes}</p>
        </div>
      )}
      <div className="actions">
        <div role="alert">{echec && <p className="refus">La plongée n’a pas pu être supprimée.</p>}</div>
        <button type="button" className="principal" onClick={() => aller(`carnet/${plongee.id}/modifier`)}>
          Modifier
        </button>
        {confirmation ? (
          <div className="confirmation">
            <p>Supprimer cette plongée définitivement ?</p>
            <button type="button" className="danger" onClick={() => setEchec(!supprimer())}>
              Oui, supprimer
            </button>
            <button type="button" onClick={() => setConfirmation(false)}>
              Annuler
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmation(true)}>
            Supprimer
          </button>
        )}
      </div>
    </>
  );
}

import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  type ChampsCarnet,
  type Erreurs,
  NOMBRES,
  type NomChampCarnet,
  type NomNombre,
  type Plongee,
  dateDuJour,
  verifier,
} from './plongee.ts';

interface Props {
  readonly titre: string;
  readonly champs: ChampsCarnet;
  readonly changer: (champs: ChampsCarnet) => void;
  /** Rend faux si l'écriture a échoué. */
  readonly enregistrer: (valeurs: Omit<Plongee, 'format' | 'id' | 'modifieLe'>) => boolean;
  readonly annuler: () => void;
}

export function FormulairePlongee({ titre, champs, changer, enregistrer, annuler }: Props) {
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [echec, setEchec] = useState(false);
  const [essais, setEssais] = useState(0);
  const formulaire = useRef<HTMLFormElement>(null);
  const nombreErreurs = Object.keys(erreurs).length;

  // Seulement après un essai : pendant la frappe, le curseur ne doit pas changer de champ.
  useEffect(() => {
    formulaire.current!.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [essais]);

  function valider(evenement: FormEvent) {
    evenement.preventDefault();
    const resultat = verifier(champs);
    setErreurs(resultat.erreurs ?? {});
    setEssais(essais + 1);
    setEchec(!resultat.erreurs && !enregistrer(resultat.valeurs));
  }

  const attributs = (nom: NomChampCarnet) => ({
    id: nom,
    value: champs[nom],
    autoComplete: 'off',
    onChange: (e: { target: { value: string } }) => {
      changer({ ...champs, [nom]: e.target.value });
      const { [nom]: _corrigee, ...restantes } = erreurs;
      setErreurs(restantes);
    },
  });

  const champNombre = (nom: NomNombre) => (
    <div className="champ" key={nom}>
      <label htmlFor={nom}>{NOMBRES[nom].nom}</label>
      <input
        {...attributs(nom)}
        type="text"
        inputMode="decimal"
        aria-invalid={erreurs[nom] !== undefined}
        aria-describedby={`${nom}-unite ${nom}-aide`}
      />
      <span className="unite" id={`${nom}-unite`}>
        {NOMBRES[nom].unite}
      </span>
      <p id={`${nom}-aide`} className="refus">
        {erreurs[nom]}
      </p>
    </div>
  );

  return (
    <>
      <h1 tabIndex={-1}>{titre}</h1>
      <form ref={formulaire} onSubmit={valider} noValidate>
        <div className="carte grille">
          <div className="champ">
            <label htmlFor="date">Date</label>
            <input
              {...attributs('date')}
              type="date"
              max={dateDuJour()}
              aria-invalid={erreurs.date !== undefined}
              aria-describedby="date-aide"
            />
            <p id="date-aide" className="refus">
              {erreurs.date}
            </p>
          </div>
          <div className="champ">
            <label htmlFor="heure">Heure</label>
            <input {...attributs('heure')} type="time" />
          </div>
          <div className="champ large">
            <label htmlFor="lieu">Lieu</label>
            <input {...attributs('lieu')} type="text" />
          </div>
          <div className="champ large">
            <label htmlFor="binome">Binôme ou palanquée</label>
            <input {...attributs('binome')} type="text" />
          </div>
          {champNombre('profondeurMax')}
          {champNombre('duree')}
          <div className="champ large">
            <label htmlFor="paliers">Paliers faits</label>
            <input {...attributs('paliers')} type="text" placeholder="3 min à 5 m" />
          </div>
        </div>
        <div className="carte">
          <h2>Consommation</h2>
          <p className="aide">Remplis les quatre champs pour la calculer.</p>
          <div className="grille">
            {(['profondeurMoyenne', 'volumeBloc', 'pressionDebut', 'pressionFin'] as const).map(champNombre)}
          </div>
        </div>
        <div className="carte champ">
          <label htmlFor="notes">Remarques</label>
          <textarea {...attributs('notes')} rows={4} />
        </div>
        <div role="alert">
          {nombreErreurs > 0 && (
            <p className="refus">
              {nombreErreurs === 1 ? 'Un champ est à corriger.' : `${nombreErreurs} champs sont à corriger.`}
            </p>
          )}
          {echec && <p className="refus">La plongée n’est pas enregistrée : le téléphone a refusé de l’écrire.</p>}
        </div>
        <button type="submit" className="principal">
          Enregistrer
        </button>
        <button type="button" onClick={annuler}>
          Annuler
        </button>
      </form>
    </>
  );
}

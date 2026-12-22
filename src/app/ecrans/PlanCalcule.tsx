import { useState } from 'react';
import type { Plan, Saisie } from '../../moteur/index.ts';
import { nombre } from '../formatage.ts';
import { VuePlan } from './Plan.tsx';

interface Props {
  readonly saisie: Saisie;
  readonly plan: Plan;
  readonly modifier: () => void;
  /** Rend faux si l'écriture a échoué. */
  readonly enregistrer: (nom: string) => boolean;
}

export function PlanCalcule({ saisie, plan, modifier, enregistrer }: Props) {
  const titre = `${nombre(saisie.profondeur)} m, ${nombre(saisie.tempsFond)} min`;
  const [nom, setNom] = useState('');
  const [echec, setEchec] = useState(false);
  return (
    <>
      <h1 tabIndex={-1}>{titre}</h1>
      <VuePlan saisie={saisie} plan={plan} />
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          setEchec(!enregistrer(nom.trim() || titre));
        }}
      >
        <label htmlFor="nom">Nom du plan</label>
        <input id="nom" type="text" maxLength={60} placeholder={titre} value={nom} onChange={(e) => setNom(e.target.value)} />
        <div role="alert">
          {echec && (
            <p className="refus">
              Le plan n’est pas enregistré : le téléphone a refusé l’écriture. Fais une capture d’écran.
            </p>
          )}
        </div>
        <button type="submit" className="principal">
          Enregistrer
        </button>
        <button type="button" onClick={modifier}>
          Modifier la saisie
        </button>
      </form>
    </>
  );
}

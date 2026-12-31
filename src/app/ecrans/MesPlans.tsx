import { useState } from 'react';
import { VERSION } from '../../moteur/index.ts';
import type { Contenu, PlanEnregistre } from '../depot.ts';
import { exporter } from '../export.ts';
import { dateLisible, nombre } from '../formatage.ts';
import { VuePlan } from './Plan.tsx';

const ancien = ({ plan }: PlanEnregistre) => plan.reglages.version !== VERSION;

export function MesPlans({ contenu: { plans, illisibles, accessible } }: { readonly contenu: Contenu }) {
  return (
    <>
      <h1 tabIndex={-1}>Mes plans</h1>
      {!accessible && (
        <p className="refus">Le navigateur refuse l’accès aux plans enregistrés. Autorise les cookies pour ce site.</p>
      )}
      {illisibles > 0 && <p className="refus">Plans abîmés, impossibles à afficher : {illisibles}.</p>}
      {accessible && plans.length === 0 && <p>Aucun plan enregistré. Calcule un plan, puis touche « Enregistrer ».</p>}
      <ul className="plans">
        {plans.map((enregistre) => {
          const { id, nom, creeLe, saisie, plan } = enregistre;
          const plongee = `${nombre(saisie.profondeur)} m, ${plan.dureeTotale} min`;
          return (
            <li key={id} className="carte">
              <a href={`#/plans/${id}`}>
                <strong>{nom}</strong>
                {nom !== plongee && <span>{plongee}</span>}
                <span>{dateLisible(creeLe)}</span>
                {plan.statut === 'non-realisable' && <span className="manque">Non réalisable</span>}
                {ancien(enregistre) && <span className="manque">Fait avec une ancienne version</span>}
              </a>
            </li>
          );
        })}
      </ul>
      {plans.length > 0 && (
        <p className="note">Les plans sont seulement sur ce téléphone. Exporte ceux que tu veux garder à coup sûr.</p>
      )}
    </>
  );
}

interface DetailProps {
  readonly enregistre: PlanEnregistre;
  readonly dupliquer: () => void;
  /** Rend faux si la suppression a échoué. */
  readonly supprimer: () => boolean;
}

export function PlanOuvert({ enregistre, dupliquer, supprimer }: DetailProps) {
  const [confirmation, setConfirmation] = useState(false);
  const [erreur, setErreur] = useState('');
  const { nom, creeLe, saisie, plan } = enregistre;
  return (
    <>
      <h1 tabIndex={-1}>{nom}</h1>
      <p className="aide">Calculé le {dateLisible(creeLe)}</p>
      {ancien(enregistre) && (
        <p className="refus">
          Plan fait avec la version {plan.reglages.version}, l’appli est en version {VERSION}. Duplique-le pour le
          recalculer. La durée compte maintenant toute la plongée, de l’immersion à la sortie de l’eau, et c’est un maximum.
        </p>
      )}
      <VuePlan saisie={saisie} plan={plan} />
      <div className="actions">
        <div role="alert">{erreur && <p className="refus">{erreur}</p>}</div>
        <button type="button" className="principal" onClick={dupliquer}>
          Dupliquer
        </button>
        <button
          type="button"
          onClick={async () => {
            setErreur((await exporter(enregistre)) ? '' : 'L’export a échoué. Réessaie ou fais une capture d’écran.');
          }}
        >
          Exporter
        </button>
        {confirmation ? (
          <div className="confirmation">
            <p>Supprimer ce plan définitivement ?</p>
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (!supprimer()) setErreur('Le plan n’a pas pu être supprimé.');
              }}
            >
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

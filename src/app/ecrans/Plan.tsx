import type { Plan, Saisie } from '../../moteur/index.ts';
import { detailPalier, finDuFond, horaires, nomEtape, nombre, resumePaliers, titreSecours } from '../formatage.ts';
import { Profil } from './Profil.tsx';

function Etapes({ plan }: { readonly plan: Plan }) {
  const temps = horaires(plan.etapes);
  let palier = 0;
  return (
    <table className="etapes">
      <caption>Étapes, en minutes:secondes depuis l’immersion</caption>
      <thead>
        <tr>
          <th scope="col">Étape</th>
          <th scope="col">Début</th>
          <th scope="col">Fin</th>
          <th scope="col">Bloc</th>
        </tr>
      </thead>
      <tbody>
        {plan.etapes.map((etape, i) => (
          <tr key={etape.debut} className={etape.type}>
            <th scope="row">
              {nomEtape(etape)}
              {etape.type === 'palier' && <strong>{detailPalier(plan.paliers[palier++]!)}</strong>}
            </th>
            <td>{temps[i]!.debut}</td>
            <td>{temps[i]!.fin}</td>
            <td>{etape.pressionFin} bar</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Ligne({ nom, valeur }: { readonly nom: string; readonly valeur: string }) {
  return (
    <div>
      <dt>{nom}</dt>
      {/* Un nombre et son unité restent sur la même ligne. */}
      <dd>{valeur.replace(/(\d) (?=[a-z])/gi, '$1\u00a0')}</dd>
    </div>
  );
}

/** Le plan complet, sur une page, sans rien à déplier : il doit tenir en captures d'écran. */
export function VuePlan({ saisie, plan }: { readonly saisie: Saisie; readonly plan: Plan }) {
  const { gaz, reglages } = plan;
  return (
    <>
      {plan.statut === 'realisable' ? (
        <p className="statut">Réalisable avec le gaz prévu</p>
      ) : (
        <div className="statut manque">
          <p>Non réalisable : il manque {gaz.barsManquants} bar au départ</p>
          <p>Si ton bloc ne peut pas les prendre, change de bloc, ou plonge moins profond ou moins longtemps.</p>
        </div>
      )}
      <Profil saisie={saisie} plan={plan} />
      <dl className="chiffres">
        <Ligne nom="Quitter le fond, depuis l’immersion" valeur={finDuFond(plan.etapes)} />
        <Ligne nom="ou dès" valeur={`${gaz.pressionQuitterFond} bar`} />
        <Ligne nom="Remontée (DTR)" valeur={`${plan.dtr} min`} />
        <Ligne nom="Plongée" valeur={`${plan.dureeTotale} min`} />
      </dl>
      <Etapes plan={plan} />
      <p className="mention">{plan.mention}</p>

      {plan.alertes.length > 0 && (
        <section className="alertes">
          <h2>Alertes</h2>
          <ul>
            {plan.alertes.map(({ message }) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Gaz</h2>
        <dl className="lignes">
          <Ligne nom="Bloc au départ" valeur={`${nombre(saisie.volumeBloc)} L à ${nombre(saisie.pressionDepart)} bar`} />
          <Ligne nom="En quittant le fond" valeur={`${gaz.pressionFinFond} bar`} />
          <Ligne nom="Pour remonter à deux sur ce bloc" valeur={`${gaz.minimumPartage} bar`} />
          <Ligne
            nom="En surface"
            valeur={`${gaz.pressionSurface} bar, pour ${nombre(saisie.reserve)} bar de réserve`}
          />
          <Ligne nom="Palier en plus possible, réserve intacte" valeur={`${gaz.minutesPalierEnPlus} min`} />
        </dl>
      </section>

      <section>
        <h2>Plans de secours</h2>
        <p className="aide">Avec 50 % de consommation en plus.</p>
        <ul className="secours">
          {plan.secours.map((secours) => (
            <li key={secours.nom}>
              <h3>{titreSecours(secours)}</h3>
              {secours.depassementAccidentel && <p className="manque">Dépassement accidentel</p>}
              <p>{resumePaliers(secours.paliers)}</p>
              <p>
                DTR {secours.dtr} min, sortie à {secours.pressionSurface} bar.{' '}
                {secours.gazSuffisant ? 'Gaz suffisant.' : <strong className="manque">Gaz insuffisant.</strong>}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Calculé avec</h2>
        <dl className="lignes">
          <Ligne nom="Conditions" valeur="Air, en mer, aucune plongée dans les 12 h avant" />
          <Ligne
            nom="Algorithme"
            valeur={`${reglages.algorithme}, GF ${nombre(reglages.gfBas)}/${nombre(reglages.gfHaut)}`}
          />
          <Ligne nom="Descente" valeur={`${nombre(reglages.vitesseDescente)} m/min`} />
          <Ligne
            nom="Remontée"
            valeur={`${nombre(reglages.vitesseRemontee)} m/min, puis ${nombre(reglages.vitesseEntrePaliers)} m/min dès le premier palier`}
          />
          <Ligne
            nom="Consommation"
            valeur={`${nombre(saisie.consommation)} L/min, ${nombre(saisie.consommation * saisie.facteurPartage)} L/min à deux`}
          />
          <Ligne nom="Limite personnelle" valeur={`${nombre(saisie.limitePersonnelle)} m`} />
          <Ligne nom="Version de l’appli" valeur={reglages.version} />
        </dl>
      </section>
    </>
  );
}

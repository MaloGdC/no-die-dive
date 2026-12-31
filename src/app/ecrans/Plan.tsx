import type { Alerte, Plan, Saisie } from '../../moteur/index.ts';
import { detailPalier, finDuFond, horaires, nomEtape, nombre, resumePaliers, titreSecours } from '../formatage.ts';
import { Repli } from '../Repli.tsx';
import { Profil } from './Profil.tsx';

/** Un nombre et son unité restent sur la même ligne. */
function insecable(texte: string): string {
  return texte.replace(/(\d) (?=[a-z])/gi, '$1\u00a0');
}

export function Etapes({ plan }: { readonly plan: Plan }) {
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
              {insecable(nomEtape(etape))}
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
      <dd>{insecable(valeur)}</dd>
    </div>
  );
}

/** L'essentiel sous l'eau : à quelle profondeur s'arrêter, combien de temps, et quand. */
function Paliers({ plan }: { readonly plan: Plan }) {
  const temps = horaires(plan.etapes);
  const arrets = plan.etapes.flatMap(({ type }, i) => (type === 'palier' ? [temps[i]!] : []));
  return (
    <ul className="paliers" aria-label="Paliers">
      {plan.paliers.map((palier, i) => (
        <li key={palier.profondeur}>
          <strong>{nombre(palier.profondeur)} m</strong>
          <span>{detailPalier(palier)}</span>
          <small>
            de {arrets[i]!.debut} à {arrets[i]!.fin}
          </small>
        </li>
      ))}
    </ul>
  );
}

/** Toutes les alertes, sans rien à déplier. Celles qui répètent la même phrase sont réunies. */
function Alertes({ alertes, secours }: { readonly alertes: readonly Alerte[]; readonly secours: Plan['secours'] }) {
  if (alertes.length === 0) return null;
  const gaz = alertes.filter(({ code }) => code === 'secours-gaz');
  const messages = alertes.filter((alerte) => !gaz.includes(alerte)).map(({ message }) => message);
  if (gaz.length === secours.length) messages.push('Pas assez de gaz pour tous les plans de secours.');
  else messages.push(...gaz.map(({ message }) => message));
  return (
    <section className="carte alertes">
      <h2>Alertes</h2>
      <ul>
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </section>
  );
}

/** L'essentiel d'abord. Ce qui se déplie garde toujours son résumé visible. */
export function VuePlan({ saisie, plan }: { readonly saisie: Saisie; readonly plan: Plan }) {
  const { gaz, reglages, secours } = plan;
  const sansGaz = secours.filter(({ gazSuffisant }) => !gazSuffisant).length;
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
      <section className="carte essentiel">
        <h2>Quitter le fond, depuis l’immersion</h2>
        <p className="consigne">
          <strong>{finDuFond(plan.etapes)}</strong> ou <strong>{gaz.pressionQuitterFond} bar</strong>
          <small>au premier des deux</small>
        </p>
        <h2>Paliers</h2>
        <Paliers plan={plan} />
        <p className="durees">
          Remontée (DTR) <strong>{plan.dtr} min</strong>, retour en surface à <strong>{plan.dureeTotale} min</strong>
        </p>
      </section>

      <Alertes alertes={plan.alertes} secours={secours} />
      <p className="mention">{plan.mention}</p>

      <Repli
        titre="Plans de secours"
        resume={sansGaz === 0 ? 'Gaz suffisant pour tous' : `Gaz insuffisant pour ${sansGaz} sur ${secours.length}`}
        alerte={sansGaz > 0}
      >
        <p className="aide">Avec 50 % de consommation en plus.</p>
        <ul className="secours">
          {secours.map((variante) => (
            <li key={variante.nom}>
              <h3>{insecable(titreSecours(variante))}</h3>
              {variante.depassementAccidentel && <p className="manque">Dépassement accidentel</p>}
              <p>{insecable(resumePaliers(variante.paliers))}</p>
              <p>
                DTR {variante.dtr} min, sortie à {variante.pressionSurface} bar.{' '}
                {variante.gazSuffisant ? 'Gaz suffisant.' : <strong className="manque">Gaz insuffisant.</strong>}
              </p>
            </li>
          ))}
        </ul>
      </Repli>

      <Repli titre="Gaz" resume={`${gaz.pressionSurface} bar en surface, ${gaz.minutesPalierEnPlus} min de palier en plus`}>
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
      </Repli>

      <Repli titre="Étapes" resume="Horaires et pression du bloc">
        <Etapes plan={plan} />
      </Repli>

      <Repli
        titre="Calculé avec"
        resume={
          `${reglages.algorithme}, GF ${nombre(reglages.gfBas)}/${nombre(reglages.gfHaut)}, ` +
          `${nombre(reglages.vitesseRemontee)} m/min, version ${reglages.version}`
        }
      >
        <dl className="lignes">
          <Ligne nom="Conditions" valeur="Air, en mer, aucune plongée dans les 12 h avant" />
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
        </dl>
      </Repli>
    </>
  );
}

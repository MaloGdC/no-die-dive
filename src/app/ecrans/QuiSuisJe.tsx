import { useEffect, useRef, useState } from 'react';
import type { Bibliotheque } from '../cours/bibliotheque.ts';
import { type Espece, type Verdict, juger } from '../cours/especes.ts';
import { tirerSerie } from '../cours/qcm.ts';
import { aller } from '../route.ts';

/** Une espèce, avec l'adresse de ses photos et un id unique parmi tous les cours. */
export interface Portrait extends Espece {
  readonly adresses: readonly string[];
}

const CLE_SERIES = 'qui-suis-je';

export const portraits = ({ cours }: Bibliotheque): Portrait[] =>
  cours.flatMap(({ cle, especes, images }) =>
    especes.map((e) => ({ ...e, id: `${cle}/${e.id}`, adresses: e.photos.map((nom) => images[nom]!) })),
  );

interface Props {
  readonly especes: readonly Portrait[];
  readonly bibliotheque: Bibliotheque;
}

export function QuiSuisJe({ especes, bibliotheque }: Props) {
  const tirage = () => tirerSerie(especes, bibliotheque.lireSeries(CLE_SERIES));
  const [serie, setSerie] = useState(tirage);
  const [rang, setRang] = useState(0);
  const [saisie, setSaisie] = useState('');
  const [verdict, setVerdict] = useState<Verdict>();
  const [ratees, setRatees] = useState<readonly Portrait[]>([]);
  const titre = useRef<HTMLHeadingElement>(null);
  const premiere = useRef(true);

  // À chaque espèce, un lecteur d'écran repart du haut. L'ouverture est déjà gérée par l'appli.
  useEffect(() => {
    if (!premiere.current) {
      window.scrollTo(0, 0);
      titre.current!.focus({ preventScroll: true });
    }
    premiere.current = false;
  }, [rang]);

  const retour = (
    <button type="button" onClick={() => aller('jeux')}>
      Tous les jeux
    </button>
  );

  const espece = serie[rang];
  if (!espece) {
    return (
      <>
        <h1 tabIndex={-1} ref={titre}>
          {serie.length - ratees.length} sur {serie.length}
        </h1>
        {ratees.length === 0 ? (
          <p>Tout est juste.</p>
        ) : (
          <section className="carte cours">
            <h2>À revoir</h2>
            <ul>
              {ratees.map(({ id, nom, explication }) => (
                <li key={id}>
                  <strong>{nom}</strong> {explication}
                </li>
              ))}
            </ul>
          </section>
        )}
        <button
          type="button"
          className="principal"
          onClick={() => {
            setSerie(tirage());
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

  const corrige = verdict === 'juste' || verdict === 'faux';

  function repondre(e: Portrait, resultat: Verdict) {
    setVerdict(resultat);
    if (resultat === 'vague') return;
    bibliotheque.noter(CLE_SERIES, e.id, resultat === 'juste');
    if (resultat === 'faux') setRatees([...ratees, e]);
  }

  function continuer() {
    setSaisie('');
    setVerdict(undefined);
    setRang(rang + 1);
  }

  return (
    <>
      <h1 tabIndex={-1} ref={titre}>
        Qui suis-je ? {rang + 1} sur {serie.length}
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (corrige) continuer();
          else repondre(espece, juger(saisie, espece, especes));
        }}
      >
        <section key={espece.id} className="carte exercice" aria-label="Photos et réponse">
          <div className="photos">
            {espece.adresses.map((adresse, i) => (
              <img key={adresse} src={adresse} alt={`Photo ${i + 1} sur ${espece.adresses.length}, espèce à trouver`} />
            ))}
          </div>
          <fieldset disabled={corrige} aria-label="Ta réponse">
            <div className="champ large">
              <label htmlFor="espece">Nom de l’espèce</label>
              <input
                id="espece"
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={saisie}
                onChange={(e) => {
                  setSaisie(e.target.value);
                  setVerdict(undefined);
                }}
              />
            </div>
          </fieldset>
        </section>
        <div role="status">
          {verdict === 'vague' && (
            <div className="statut">
              <p>Trop vague</p>
              <p>Précise l’espèce, puis valide à nouveau.</p>
            </div>
          )}
          {corrige && (
            <div className="statut">
              <p>
                {verdict === 'juste' ? 'Juste' : 'Faux'} : {espece.nom}
              </p>
              {espece.explication && <p>{espece.explication}</p>}
            </div>
          )}
        </div>
        <button type="submit" className="principal" disabled={!corrige && saisie.trim() === ''}>
          {!corrige ? 'Valider' : rang + 1 < serie.length ? 'Espèce suivante' : 'Voir le résultat'}
        </button>
        {!corrige && (
          <button type="button" onClick={() => repondre(espece, 'faux')}>
            Je ne sais pas
          </button>
        )}
      </form>
      {retour}
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { Bibliotheque } from '../cours/bibliotheque.ts';
import { type Espece, type Verdict, juger } from '../cours/especes.ts';
import { avancer, tirerVarie } from '../cours/tirage.ts';
import { aller } from '../route.ts';

/** Une espèce, avec l'adresse de ses photos et un id unique parmi tous les cours. */
export interface Portrait extends Espece {
  readonly adresses: readonly string[];
}

const JEU = 'qui-suis-je';

export const portraits = ({ cours }: Bibliotheque): Portrait[] =>
  cours.flatMap(({ cle, especes, images }) =>
    especes.map((e) => ({ ...e, id: `${cle}/${e.id}`, adresses: e.photos.map((nom) => images[nom]!) })),
  );

const Liste = ({ points }: { readonly points: readonly string[] }) => (
  <ul>
    {points.map((point) => (
      <li key={point}>{point}</li>
    ))}
  </ul>
);

/** Pour le récapitulatif. `saisie` est vide après « Je ne sais pas ». */
interface Reponse {
  readonly espece: Portrait;
  readonly juste: boolean;
  readonly saisie: string;
}

interface Props {
  readonly especes: readonly Portrait[];
  readonly bibliotheque: Bibliotheque;
}

export function QuiSuisJe({ especes, bibliotheque }: Props) {
  const tirage = () => tirerVarie(especes, bibliotheque.lireSeries(JEU), bibliotheque.lirePassage(JEU));
  const [serie, setSerie] = useState(tirage);
  const [rang, setRang] = useState(0);
  const [saisie, setSaisie] = useState('');
  const [verdict, setVerdict] = useState<Verdict>();
  const [ficheOuverte, setFicheOuverte] = useState(false);
  const [reponses, setReponses] = useState<readonly Reponse[]>([]);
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
          {reponses.filter(({ juste }) => juste).length} sur {serie.length}
        </h1>
        <section className="carte cours">
          <h2>Tes réponses</h2>
          <ol className="reponses">
            {reponses.map(({ espece: { id, nom, explication }, juste, saisie: donnee }) => (
              <li key={id} className={juste ? 'juste' : 'faux'}>
                <strong>
                  {juste ? 'Juste' : 'Faux'} : {nom}
                </strong>
                {!juste && <p>{donnee ? `Ta réponse : ${donnee}` : 'Tu ne savais pas.'}</p>}
                {!juste && explication && <p>{explication}</p>}
              </li>
            ))}
          </ol>
        </section>
        <button
          type="button"
          className="principal"
          onClick={() => {
            setSerie(tirage());
            setReponses([]);
            setRang(0);
          }}
        >
          Recommencer
        </button>
        {retour}
      </>
    );
  }

  // Après une erreur, la fiche dit tout : inutile de répéter sa phrase courte.
  const fiche = verdict === 'faux' ? espece.fiche : undefined;
  const corrige = verdict === 'juste' || verdict === 'faux';

  function repondre(e: Portrait, resultat: Verdict, donnee: string) {
    setVerdict(resultat);
    if (resultat === 'vague') return;
    // Lu avant de noter : sans passage gardé, il se déduit des réponses précédentes.
    bibliotheque.garderPassage(JEU, avancer(bibliotheque.lirePassage(JEU), e.id, especes));
    bibliotheque.noter(JEU, e.id, resultat === 'juste');
    setReponses([...reponses, { espece: e, juste: resultat === 'juste', saisie: donnee }]);
  }

  function continuer() {
    setSaisie('');
    setVerdict(undefined);
    setFicheOuverte(false);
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
          else repondre(espece, juger(saisie, espece, especes), saisie.trim());
        }}
      >
        <section key={espece.id} className="carte exercice" aria-label="Photos et réponse">
          <div className="photos">
            {espece.adresses.map((adresse, i) => (
              <img key={adresse} src={adresse} alt={`Photo ${i + 1} sur ${espece.adresses.length}, espèce à trouver`} />
            ))}
          </div>
          {espece.credits?.map(({ photo, auteur, licence, source }) => {
            const texte = `Photo ${espece.photos.indexOf(photo) + 1} : ${auteur}, ${licence}`;
            return (
              <p key={photo} className="credit">
                {corrige ? (
                  <a href={source} target="_blank" rel="noreferrer">
                    {texte}
                  </a>
                ) : (
                  texte
                )}
              </p>
            );
          })}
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
              {espece.explication && !fiche && <p>{espece.explication}</p>}
            </div>
          )}
        </div>
        <button type="submit" className="principal" disabled={!corrige && saisie.trim() === ''}>
          {!corrige ? 'Valider' : rang + 1 < serie.length ? 'Espèce suivante' : 'Voir le résultat'}
        </button>
        {fiche && (
          <>
            <button
              type="button"
              className="brique"
              aria-label="Comment la reconnaître ?"
              aria-expanded={ficheOuverte}
              onClick={() => setFicheOuverte(!ficheOuverte)}
            >
              ?
            </button>
            {ficheOuverte && (
              <section className="carte cours" aria-label={`Fiche : ${espece.nom}`}>
                <h2>Comment la reconnaître</h2>
                <Liste points={fiche.reconnaitre} />
                <h2>Ses particularités</h2>
                <Liste points={fiche.particularites} />
              </section>
            )}
          </>
        )}
        {!corrige && (
          <button type="button" onClick={() => repondre(espece, 'faux', '')}>
            Je ne sais pas
          </button>
        )}
      </form>
      {retour}
    </>
  );
}

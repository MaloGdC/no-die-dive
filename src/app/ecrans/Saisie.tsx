import { type FormEvent, useEffect, useRef, useState } from 'react';
import { BORNES, type MotifRefus } from '../../moteur/index.ts';
import { CHAMPS_PLONGEE, type Champs, type NomChamp, RETENUS_PAR_DEFAUT } from '../champs.ts';
import { nombre } from '../formatage.ts';
import { TempsSansPalier, resumeSansPalier } from './TempsSansPalier.tsx';

const AIDES: Partial<Record<NomChamp, string>> = {
  duree: 'De l’immersion à la sortie de l’eau. L’appli cherche la plongée la plus longue qui y tient, avec ton gaz.',
  limitePersonnelle: 'Selon ton niveau et ton entraînement. L’appli t’alerte au-delà.',
  consommation: '20 L/min est une moyenne. Remplace-la par la tienne dès que tu l’as mesurée.',
  gfBas: 'Plus il est bas, plus les paliers commencent profond.',
  gfHaut: 'Plus il est bas, plus les paliers sont longs.',
  facteurPartage: 'Pour deux plongeurs sur ton bloc, stress compris.',
};

const REGLAGES = ['consommation', 'reserve', 'gfBas', 'gfHaut', 'vitesseRemontee', 'facteurPartage'] as const;

interface Props {
  readonly champs: Champs;
  readonly changer: (champs: Champs) => void;
  /** Rend les motifs de refus, ou une liste vide si le plan est prêt. */
  readonly calculer: () => readonly MotifRefus[];
}

export function Saisie({ champs, changer, calculer }: Props) {
  const [motifs, setMotifs] = useState<readonly MotifRefus[]>([]);
  const [ouvert, setOuvert] = useState(false);
  // Demandée la première fois, puis rangée avec les réglages : elle change rarement.
  const [limiteConnue] = useState(champs.limitePersonnelle !== '');
  const [essais, setEssais] = useState(0);
  const formulaire = useRef<HTMLFormElement>(null);

  const reglages: readonly NomChamp[] = limiteConnue ? ['limitePersonnelle', ...REGLAGES] : REGLAGES;

  // Seulement après un essai : pendant la frappe, le curseur ne doit pas changer de champ.
  useEffect(() => {
    formulaire.current!.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [essais]);

  function modifier(nom: NomChamp, valeur: string) {
    changer({ ...champs, [nom]: valeur });
    // Tout refus dépend de plusieurs champs : il ne vaut plus rien dès que l'un d'eux change.
    setMotifs((anciens) => anciens.filter(({ code, champ }) => code === 'saisie' && champ !== nom));
  }

  function valider(evenement: FormEvent) {
    evenement.preventDefault();
    const refus = calculer();
    if (refus.some(({ champ }) => reglages.some((nom) => nom === champ))) setOuvert(true);
    setMotifs(refus);
    setEssais(essais + 1);
  }

  function champ(nom: NomChamp) {
    const { nom: libelle, min, max, unite } = BORNES[nom];
    const motif = motifs.find((m) => m.champ === nom);
    const aide = nom === 'profondeur' ? resumeSansPalier(champs) : AIDES[nom];
    return (
      <div className="champ" key={nom}>
        <label htmlFor={nom}>{libelle}</label>
        <input
          id={nom}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={champs[nom]}
          aria-invalid={motif !== undefined}
          aria-describedby={`${nom}-unite ${nom}-aide`}
          onChange={(e) => modifier(nom, e.target.value)}
        />
        <span className="unite" id={`${nom}-unite`}>
          {/* « × ta consommation » ne tient pas dans le champ, et son aide l'explique. */}
          {unite.split(' ')[0]}
        </span>
        <p id={`${nom}-aide`} className={motif ? 'refus' : 'aide'}>
          {/* Le champ est déjà nommé juste au-dessus : seules ses bornes comptent. */}
          {motif?.message.startsWith(libelle) ? `De ${nombre(min)} à ${nombre(max)} ${unite}` : (motif?.message ?? aide)}
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 tabIndex={-1}>La plongée</h1>
      <form ref={formulaire} onSubmit={valider} noValidate>
        <div className="carte grille">
          {CHAMPS_PLONGEE.map(champ)}
          {!limiteConnue && champ('limitePersonnelle')}
        </div>
        <details className="carte" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
          <summary>
            <h2>Réglages</h2>
            <span className="aide">
              {limiteConnue && `Limite ${champs.limitePersonnelle} m, `}
              {champs.consommation} L/min, réserve {champs.reserve} bar, GF {champs.gfBas}/{champs.gfHaut},{' '}
              {champs.vitesseRemontee} m/min
            </span>
          </summary>
          <div className="grille">{reglages.map(champ)}</div>
          <button
            type="button"
            onClick={() => {
              changer({ ...champs, ...RETENUS_PAR_DEFAUT, limitePersonnelle: champs.limitePersonnelle });
              setMotifs([]);
            }}
          >
            Remettre les valeurs par défaut
          </button>
        </details>
        <TempsSansPalier champs={champs} />
        <div role="alert">
          {motifs.length > 0 && (
            <p className="refus">
              {motifs.length === 1 ? motifs[0]!.message : `Pas de plan : ${motifs.length} champs à corriger.`}
            </p>
          )}
        </div>
        <button type="submit" className="principal">
          Calculer le plan
        </button>
      </form>
    </>
  );
}

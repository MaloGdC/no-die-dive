import { type FormEvent, useEffect, useRef, useState } from 'react';
import { BORNES, type MotifRefus } from '../../moteur/index.ts';
import { CHAMPS_PLONGEE, type Champs, type NomChamp, RETENUS_PAR_DEFAUT } from '../champs.ts';
import { nombre } from '../formatage.ts';

const AIDES: Partial<Record<NomChamp, string>> = {
  tempsFond: 'À partir de l’arrivée au fond. La descente s’y ajoute.',
  limitePersonnelle: 'Selon ton niveau et ton entraînement. L’appli t’alerte au-delà.',
  consommation: '20 L/min est une moyenne. Remplace-la par la tienne dès que tu l’as mesurée.',
  gfBas: 'Plus il est bas, plus les paliers commencent profond.',
  gfHaut: 'Plus il est bas, plus les paliers sont longs.',
  facteurPartage: 'Pour deux plongeurs sur ton bloc, stress compris.',
};

const REGLAGES = ['reserve', 'gfBas', 'gfHaut', 'vitesseRemontee', 'facteurPartage'] as const;

interface Props {
  readonly champs: Champs;
  readonly changer: (champs: Champs) => void;
  /** Rend les motifs de refus, ou une liste vide si le plan est prêt. */
  readonly calculer: () => readonly MotifRefus[];
}

export function Saisie({ champs, changer, calculer }: Props) {
  const [motifs, setMotifs] = useState<readonly MotifRefus[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const formulaire = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formulaire.current!.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [motifs]);

  function modifier(nom: NomChamp, valeur: string) {
    changer({ ...champs, [nom]: valeur });
    // Tout refus dépend de plusieurs champs : il ne vaut plus rien dès que l'un d'eux change.
    setMotifs((anciens) => anciens.filter(({ code, champ }) => code === 'saisie' && champ !== nom));
  }

  function valider(evenement: FormEvent) {
    evenement.preventDefault();
    const refus = calculer();
    if (refus.some(({ champ }) => REGLAGES.some((nom) => nom === champ))) setOuvert(true);
    setMotifs(refus);
  }

  function champ(nom: NomChamp) {
    const { nom: libelle, min, max, unite } = BORNES[nom];
    const motif = motifs.find((m) => m.champ === nom);
    const aide = AIDES[nom];
    return (
      <div className="champ" key={nom}>
        <label htmlFor={nom}>{libelle}</label>
        <span className="bornes" id={`${nom}-bornes`}>
          {min} à {max} {unite}
        </span>
        <input
          id={nom}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={champs[nom]}
          aria-invalid={motif !== undefined}
          aria-describedby={`${nom}-bornes ${nom}-aide`}
          onChange={(e) => modifier(nom, e.target.value)}
        />
        <p id={`${nom}-aide`} className={motif ? 'refus' : 'aide'}>
          {motif?.message ?? aide}
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 tabIndex={-1}>La plongée</h1>
      <form ref={formulaire} onSubmit={valider} noValidate>
        <div className="grille">{CHAMPS_PLONGEE.map(champ)}</div>
        <h2>Toi</h2>
        <div className="grille">
          {champ('limitePersonnelle')}
          {champ('consommation')}
        </div>
        <details open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
          <summary>
            <span>Réglages</span>
            <small>
              GF {champs.gfBas}/{champs.gfHaut}, réserve {champs.reserve} bar, {champs.vitesseRemontee} m/min
            </small>
          </summary>
          <div className="grille">{REGLAGES.map(champ)}</div>
          <button
            type="button"
            onClick={() => {
              changer({ ...champs, ...RETENUS_PAR_DEFAUT, limitePersonnelle: champs.limitePersonnelle });
              setMotifs([]);
            }}
          >
            Remettre les valeurs par défaut ({nombre(80)}/{nombre(80)}, 50 bar, 10 m/min, 20 L/min)
          </button>
        </details>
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

import { useEffect, useState } from 'react';
import type { Bibliotheque, Contenu, Cours } from '../cours/bibliotheque.ts';
import { EXEMPLE } from '../cours/exemple.ts';
import type { Echec, MotifEchec } from '../cours/github.ts';
import { EXERCICES_GAZ } from '../exercices/gaz.ts';
import { EXERCICES_PLAN } from '../exercices/plan.ts';
import { dateLisible } from '../formatage.ts';
import { aller } from '../route.ts';
import { AccesCours } from './AccesCours.tsx';
import { Exercices } from './Exercices.tsx';
import { Qcm } from './Qcm.tsx';
import { VueCours } from './VueCours.tsx';

export const ECHECS: Record<MotifEchec, string> = {
  reseau: 'Pas de réseau, ou GitHub ne répond pas.',
  cle: 'GitHub refuse la clé. Elle a peut-être expiré ou été supprimée : colles-en une nouvelle.',
  repo: 'Répo introuvable avec cette clé. Vérifie son nom, et que la clé peut lire son contenu (« Contents »).',
  limite: 'Trop de demandes à GitHub. Réessaie dans une heure.',
  github: 'GitHub a répondu par une erreur. Réessaie plus tard.',
  vide: 'Ce répo ne contient aucun cours.',
  stockage: 'Le téléphone n’a pas pu garder les cours. Libère de la place ou autorise les cookies pour ce site.',
  annule: 'Téléchargement annulé.',
};

const MATIERES: Record<string, string> = { bio: 'Bio', n3: 'Niveau 3' };
const nomMatiere = (m: string) => MATIERES[m] ?? m.charAt(0).toUpperCase() + m.slice(1).replaceAll('-', ' ');

interface Props {
  readonly bibliotheque: Bibliotheque;
  /** Faux si le moteur ne s'est pas contrôlé : aucun de ses plans ne doit alors servir d'exemple. */
  readonly moteurFiable: boolean;
  /** Ce qui suit « #/reviser/ » dans l'adresse. */
  readonly chemin: readonly string[];
}

export function Reviser({ bibliotheque, moteurFiable, chemin }: Props) {
  const [acces, setAcces] = useState(() => bibliotheque.lireAcces());
  const [contenu, setContenu] = useState<Contenu>();
  const [pret, setPret] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState<MotifEchec>();

  async function relire() {
    setContenu(await bibliotheque.charger());
    setPret(true);
  }

  async function mettreAJour(cible: NonNullable<typeof acces>) {
    setEnCours(true);
    setEchec(undefined);
    try {
      await bibliotheque.mettreAJour(cible);
      setAcces(cible);
      await relire();
      return undefined;
    } catch (erreur) {
      const { motif } = erreur as Echec;
      // Annulé par la personne, qui vient de tout effacer : rien à signaler.
      if (motif !== 'annule') setEchec(motif);
      return motif;
    } finally {
      setEnCours(false);
    }
  }

  // Les cours gardés s'affichent tout de suite ; les nouveautés arrivent ensuite, s'il y a du réseau.
  useEffect(() => {
    void relire().then(() => acces && mettreAJour(acces));
  }, []);

  if (chemin[0] === 'cle') {
    return (
      <AccesCours
        acces={acces}
        connecter={async (nouvel) => {
          const motif = await mettreAJour(nouvel);
          if (motif) {
            // Le message s'affiche ici, à côté de la clé en cause.
            setEchec(undefined);
            return ECHECS[motif];
          }
          // Demande à Safari de ne pas effacer les cours. Il peut refuser : ils se retéléchargent.
          void navigator.storage?.persist?.();
          aller('reviser');
          return '';
        }}
        effacer={async () => {
          const efface = await bibliotheque.effacer();
          setAcces(bibliotheque.lireAcces());
          await relire();
          setEchec(undefined);
          return efface;
        }}
      />
    );
  }

  if (chemin[0] === 'gaz') {
    return (
      <Exercices
        key={chemin[0]}
        titre="Calculs de gaz"
        aide="Compte 1 bar tous les 10 m, comme en cours. L’appli planifie avec une formule plus précise : ses résultats diffèrent un peu."
        generateurs={EXERCICES_GAZ}
      />
    );
  }
  if (chemin[0] === 'plan' && moteurFiable) {
    return (
      <Exercices
        key={chemin[0]}
        titre="Lire un plan"
        aide="Plans inventés pour l’exercice, jamais pour plonger."
        generateurs={EXERCICES_PLAN}
      />
    );
  }

  const cours = acces ? (contenu?.cours ?? []) : [EXEMPLE];
  const ouvert = cours.find(({ cle }) => cle === chemin.slice(1).join('/'));
  if (ouvert && chemin[0] === 'cours') return <VueCours key={ouvert.cle} cours={ouvert} bibliotheque={bibliotheque} />;
  if (ouvert && chemin[0] === 'qcm' && ouvert.questions.length > 0) {
    return <Qcm key={ouvert.cle} cours={ouvert} bibliotheque={bibliotheque} />;
  }

  return (
    <>
      <h1 tabIndex={-1}>Réviser</h1>
      <section className="matiere" aria-label="Exercices">
        <h2>Exercices</h2>
        <ul className="plans">
          <li className="carte">
            <a href="#/reviser/gaz">
              <strong>Calculs de gaz</strong>
              <span>Consommation, autonomie, pression</span>
            </a>
          </li>
          {moteurFiable && (
            <li className="carte">
              <a href="#/reviser/plan">
                <strong>Lire un plan</strong>
                <span>Paliers, DTR, imprévus</span>
              </a>
            </li>
          )}
        </ul>
      </section>
      {!acces && <p>Tes cours viendront de ton répo privé. En attendant, voici un exemple inventé.</p>}
      <div role="status">{(enCours || !pret) && <p>Recherche des cours…</p>}</div>
      <div role="alert">
        {echec && (
          <p className={echec === 'reseau' && contenu ? 'aide' : 'refus'}>
            {ECHECS[echec]}
            {contenu && ' Tu gardes les cours déjà téléchargés.'}
          </p>
        )}
      </div>
      {acces && contenu && contenu.illisibles.length > 0 && (
        <p className="refus">Cours mal formés, impossibles à afficher : {contenu.illisibles.join(', ')}.</p>
      )}
      {[...new Set(cours.map(({ matiere }) => matiere))].map((matiere) => (
        <section key={matiere} className="matiere" aria-label={nomMatiere(matiere)}>
          <h2>{nomMatiere(matiere)}</h2>
          <ul className="plans">
            {cours
              .filter((c) => c.matiere === matiere)
              .map((c) => (
                <LigneCours key={c.cle} cours={c} bibliotheque={bibliotheque} />
              ))}
          </ul>
        </section>
      ))}
      {acces && !enCours && (
        <button type="button" onClick={() => void mettreAJour(acces)}>
          Chercher les nouveautés
        </button>
      )}
      <button type="button" onClick={() => aller('reviser/cle')}>
        {acces ? 'Gérer la clé' : 'Ajouter ma clé'}
      </button>
      {acces && contenu && <p className="note">Cours mis à jour le {dateLisible(contenu.majLe)}.</p>}
    </>
  );
}

function LigneCours({ cours, bibliotheque }: { readonly cours: Cours; readonly bibliotheque: Bibliotheque }) {
  const { cle, titre, questions, qcmIllisible } = cours;
  const series = bibliotheque.lireSeries(cle);
  const ratees = questions.filter(({ id }) => series[id] === 0).length;
  return (
    <li className="carte">
      <a href={`#/reviser/cours/${cle}`}>
        <strong>{titre}</strong>
        {questions.length > 0 && <span>QCM : {questions.length} questions</span>}
        {ratees > 0 && <span className="manque">À revoir : {ratees}</span>}
        {qcmIllisible && <span className="manque">QCM mal formé, impossible à afficher</span>}
      </a>
    </li>
  );
}

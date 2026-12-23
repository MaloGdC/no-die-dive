import { useRef, useState } from 'react';
import { nouvelId } from '../depot.ts';
import { envoyer } from '../export.ts';
import { nombre } from '../formatage.ts';
import { aller } from '../route.ts';
import { FichePlongee } from './FichePlongee.tsx';
import { FormulairePlongee } from './FormulairePlongee.tsx';
import { type BilanImport, type ContenuCarnet, type DepotCarnet, sauvegarde } from './depotCarnet.ts';
import {
  type ChampsCarnet,
  champsDepuisPlongee,
  consommation,
  dateDuJour,
  jourLisible,
  plongeeVide,
  resumePlongee,
  titrePlongee,
} from './plongee.ts';

/** Une saisie en cours, gardée quand on passe à un autre écran. */
export interface Brouillon {
  /** « nouvelle », ou l'identifiant de la plongée modifiée. */
  readonly cle: string;
  readonly champs: ChampsCarnet;
}

interface Props {
  readonly depot: DepotCarnet;
  readonly id: string | undefined;
  readonly modifier: boolean;
  readonly brouillon: Brouillon | undefined;
  readonly setBrouillon: (brouillon: Brouillon | undefined) => void;
}

export function Carnet({ depot, id, modifier, brouillon, setBrouillon }: Props) {
  const [contenu, setContenu] = useState(() => depot.lister());
  const plongee = contenu.plongees.find((p) => p.id === id);

  if (id === 'nouvelle' || (plongee && modifier)) {
    const cle = plongee?.id ?? 'nouvelle';
    const retour = plongee ? `carnet/${plongee.id}` : 'carnet';
    const champs =
      brouillon?.cle === cle ? brouillon.champs : plongee ? champsDepuisPlongee(plongee) : plongeeVide();
    return (
      <FormulairePlongee
        key={cle}
        titre={plongee ? 'Modifier la plongée' : 'Nouvelle plongée'}
        champs={champs}
        changer={(nouveaux) => setBrouillon({ cle, champs: nouveaux })}
        enregistrer={(valeurs) => {
          const nouvelle = { format: 1, id: plongee?.id ?? nouvelId(), modifieLe: new Date().toISOString() } as const;
          if (!depot.enregistrer({ ...nouvelle, ...valeurs })) return false;
          // Demande à Safari de ne pas effacer le carnet. Il peut refuser : d'où la sauvegarde.
          void navigator.storage?.persist?.();
          setBrouillon(undefined);
          setContenu(depot.lister());
          aller(`carnet/${nouvelle.id}`);
          return true;
        }}
        annuler={() => {
          setBrouillon(undefined);
          aller(retour);
        }}
      />
    );
  }

  if (plongee) {
    return (
      <FichePlongee
        key={plongee.id}
        plongee={plongee}
        supprimer={() => {
          if (!depot.supprimer(plongee.id)) return false;
          setContenu(depot.lister());
          aller('carnet');
          return true;
        }}
      />
    );
  }

  return (
    <Liste
      contenu={contenu}
      importer={(texte) => {
        const bilan = depot.importer(texte);
        setContenu(depot.lister());
        return bilan;
      }}
    />
  );
}

function phraseBilan({ ajoutees, remplacees, inchangees }: BilanImport): string {
  return `Import terminé. Ajoutées : ${ajoutees}. Mises à jour : ${remplacees}. Déjà là : ${inchangees}.`;
}

interface ListeProps {
  readonly contenu: ContenuCarnet;
  readonly importer: (texte: string) => BilanImport | undefined;
}

function Liste({ contenu: { plongees, illisibles, accessible }, importer }: ListeProps) {
  const fichier = useRef<HTMLInputElement>(null);
  const [bilan, setBilan] = useState<BilanImport>();
  const [erreur, setErreur] = useState('');
  const moyenne = consommation(plongees);

  async function lire(choisi: File) {
    setBilan(undefined);
    setErreur('');
    // Un fichier devenu inaccessible se lit comme un fichier vide.
    const resultat = importer(await choisi.text().catch(() => ''));
    if (resultat) setBilan(resultat);
    else setErreur('Ce fichier n’est pas une sauvegarde du carnet. Rien n’a changé.');
  }

  return (
    <>
      <h1 tabIndex={-1}>Carnet</h1>
      {!accessible && (
        <p className="refus">Le navigateur refuse l’accès au carnet. Autorise les cookies pour ce site.</p>
      )}
      {illisibles > 0 && <p className="refus">Plongées abîmées, impossibles à afficher : {illisibles}.</p>}
      {accessible && plongees.length === 0 && <p>Aucune plongée notée pour l’instant.</p>}
      {moyenne && (
        <p>
          Consommation moyenne : <strong>{nombre(moyenne.valeur)} L/min</strong>, sur {moyenne.plongees}{' '}
          {moyenne.plongees > 1 ? 'plongées' : 'plongée'}.
        </p>
      )}
      <button type="button" className="principal" onClick={() => aller('carnet/nouvelle')}>
        Noter une plongée
      </button>
      <ul className="plans carnet">
        {plongees.map((plongee) => (
          <li key={plongee.id} className="carte">
            <a href={`#/carnet/${plongee.id}`}>
              <strong>{titrePlongee(plongee)}</strong>
              {plongee.lieu && <span>{resumePlongee(plongee)}</span>}
              <span>{jourLisible(plongee)}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="actions">
        <p className="note">
          Le carnet est seulement sur ce téléphone. Sauvegarde-le de temps en temps dans un fichier. L’import ajoute les
          plongées du fichier sans effacer les tiennes.
        </p>
        <div role="alert">
          {erreur && <p className="refus">{erreur}</p>}
          {bilan && <p className="statut">{phraseBilan(bilan)}</p>}
          {bilan && bilan.illisibles > 0 && (
            <p className="refus">Plongées illisibles dans le fichier, ignorées : {bilan.illisibles}.</p>
          )}
          {bilan && bilan.echecs > 0 && (
            <p className="refus">Plongées que le téléphone a refusé d’écrire : {bilan.echecs}.</p>
          )}
        </div>
        {plongees.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              const reussi = await envoyer(sauvegarde(plongees, dateDuJour()));
              setErreur(reussi ? '' : 'La sauvegarde a échoué. Réessaie.');
            }}
          >
            Sauvegarder le carnet
          </button>
        )}
        <button type="button" onClick={() => fichier.current!.click()}>
          Importer une sauvegarde
        </button>
        <input
          ref={fichier}
          hidden
          type="file"
          accept=".json,application/json"
          aria-label="Fichier de sauvegarde"
          onChange={(e) => {
            const choisi = e.target.files![0];
            if (choisi) void lire(choisi);
            // Permet de choisir deux fois de suite le même fichier.
            e.target.value = '';
          }}
        />
      </div>
    </>
  );
}

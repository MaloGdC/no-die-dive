import { useEffect, useRef, useState } from 'react';
import { type Plan, type Saisie as SaisieMoteur, autotest, planifier } from '../moteur/index.ts';
import {
  type Reponses,
  champsDepuisSaisie,
  extraireRetenus,
  nouvellePlongee,
  versSaisie,
} from './champs.ts';
import type { Bibliotheque } from './cours/bibliotheque.ts';
import { type Brouillon, Carnet } from './carnet/Carnet.tsx';
import type { DepotCarnet } from './carnet/depotCarnet.ts';
import { type Depot, nouvelId } from './depot.ts';
import { FondMarin, Surface } from './Ocean.tsx';
import { Avant } from './ecrans/Avant.tsx';
import { Jeux } from './ecrans/Jeux.tsx';
import { MesPlans, PlanOuvert } from './ecrans/MesPlans.tsx';
import { PlanCalcule } from './ecrans/PlanCalcule.tsx';
import { Reviser } from './ecrans/Reviser.tsx';
import { Saisie } from './ecrans/Saisie.tsx';
import type { EtatHorsLigne } from './horsLigne.ts';
import { aller, lireRoute, useHash } from './route.ts';
import { AVERTISSEMENT } from './textes.ts';

const HORS_LIGNE: Record<EtatHorsLigne, string> = {
  'en-cours': 'Téléchargement pour l’usage sans réseau…',
  pret: 'Prête à marcher sans réseau.',
  indisponible: 'Ne marchera pas sans réseau sur cet appareil.',
};

/** Une erreur du moteur compte comme un écart : dans le doute, tout est bloqué. */
function moteurFiable(): boolean {
  try {
    return autotest().length === 0;
  } catch {
    return false;
  }
}

interface Props {
  readonly depot: Depot;
  readonly bibliotheque: Bibliotheque;
  readonly depotCarnet: DepotCarnet;
  readonly horsLigne: Promise<EtatHorsLigne>;
  /** Aboutit quand une nouvelle version est prête et que la page doit être rechargée. */
  readonly nouvelleVersion: Promise<void>;
  readonly recharger: () => void;
  /** Dans la version d'essai seulement : ce qu'elle montre. */
  readonly essai?: string | undefined;
}

export function App({ depot, depotCarnet, bibliotheque, horsLigne, nouvelleVersion, recharger, essai }: Props) {
  const [fiable] = useState(moteurFiable);
  const [reseau, setReseau] = useState<EtatHorsLigne>('en-cours');
  const [perimee, setPerimee] = useState(false);
  const [reponses, setReponses] = useState<Reponses>({});
  const [pret, setPret] = useState(false);
  const [champs, setChamps] = useState(() => nouvellePlongee(depot.lireRetenus()));
  const [resultat, setResultat] = useState<{ saisie: SaisieMoteur; plan: Plan }>();
  const [contenu, setContenu] = useState(() => depot.lister());
  const [brouillon, setBrouillon] = useState<Brouillon>();
  const hash = useHash();
  const page = useRef<HTMLElement>(null);

  useEffect(() => void horsLigne.then(setReseau), [horsLigne]);
  useEffect(() => void nouvelleVersion.then(() => setPerimee(true)), [nouvelleVersion]);

  // Chaque écran s'ouvre en haut, et un lecteur d'écran annonce son titre.
  useEffect(() => {
    window.scrollTo(0, 0);
    page.current!.querySelector('h1')!.focus({ preventScroll: true });
  }, [hash]);

  function recommencer(chemin: string) {
    setReponses({});
    setPret(false);
    aller(chemin);
  }

  function calculer() {
    const saisie = versSaisie(champs, reponses);
    const plan = planifier(saisie);
    if (plan.statut === 'refus') return plan.motifs;
    depot.ecrireRetenus(extraireRetenus(champs));
    setResultat({ saisie: saisie as unknown as SaisieMoteur, plan });
    aller('plan');
    return [];
  }

  function ecran() {
    const route = lireRoute(hash);
    // Avant le contrôle du moteur : le carnet ne s'en sert pas, et doit toujours rester lisible.
    if (route.ecran === 'carnet') {
      return <Carnet depot={depotCarnet} id={route.id} modifier={route.modifier} brouillon={brouillon} setBrouillon={setBrouillon} />;
    }
    // De même pour les cours et les jeux.
    if (route.ecran === 'reviser') return <Reviser bibliotheque={bibliotheque} chemin={route.chemin} />;
    if (route.ecran === 'jeux') return <Jeux bibliotheque={bibliotheque} moteurFiable={fiable} chemin={route.chemin} />;
    if (!fiable) {
      return (
        <>
          <h1 tabIndex={-1}>Calcul bloqué</h1>
          <p className="refus">
            L’appli s’est contrôlée à l’ouverture et n’a pas retrouvé ses plans de référence. Elle n’affiche donc aucun
            plan. Tes plans enregistrés ne sont pas effacés.
          </p>
          <p>Ferme l’appli et rouvre-la. Si le message revient, ne l’utilise pas.</p>
        </>
      );
    }

    if (route.ecran === 'plans') return <MesPlans contenu={contenu} />;
    if (route.ecran === 'enregistre') {
      const enregistre = contenu.plans.find(({ id }) => id === route.id);
      if (!enregistre) return <MesPlans contenu={contenu} />;
      return (
        <PlanOuvert
          key={enregistre.id}
          enregistre={enregistre}
          dupliquer={() => {
            setChamps(champsDepuisSaisie(enregistre.saisie));
            recommencer('');
          }}
          supprimer={() => {
            if (!depot.supprimer(enregistre.id)) return false;
            setContenu(depot.lister());
            aller('plans');
            return true;
          }}
        />
      );
    }
    if (route.ecran === 'plan' && resultat) {
      return (
        <PlanCalcule
          {...resultat}
          modifier={() => aller('saisie')}
          enregistrer={(nom) => {
            const id = nouvelId();
            if (!depot.enregistrer({ format: 1, id, nom, creeLe: new Date().toISOString(), ...resultat })) return false;
            // Demande à Safari de ne pas effacer les plans. Il peut refuser : d'où l'export.
            void navigator.storage?.persist?.();
            setContenu(depot.lister());
            setChamps(nouvellePlongee(extraireRetenus(champs)));
            setResultat(undefined);
            recommencer(`plans/${id}`);
            return true;
          }}
        />
      );
    }
    if (route.ecran === 'saisie' && pret) {
      return <Saisie champs={champs} changer={setChamps} calculer={calculer} />;
    }
    return (
      <Avant
        reponses={reponses}
        repondre={setReponses}
        continuer={() => {
          setPret(true);
          aller('saisie');
        }}
      />
    );
  }

  const route = lireRoute(hash);
  const onglet = route.ecran === 'enregistre' ? 'plans' : route.ecran;
  return (
    <>
      <header className="avertissement">
        {AVERTISSEMENT}
        {essai !== undefined && <span className="essai">{essai ? `Version d’essai (${essai})` : 'Version d’essai'}, données à part</span>}
      </header>
      <Surface />
      <main ref={page}>
        <div aria-live="polite" className="nouvelle-version">
          {perimee && (
            <div className="carte">
              <p>Une nouvelle version est prête. Ce que tu n’as pas enregistré sera perdu.</p>
              <button type="button" onClick={recharger}>
                Mettre à jour
              </button>
            </div>
          )}
        </div>
        {ecran()}
        {/* Une fois l'appli prête, le premier écran suffit pour le dire. */}
        {(reseau !== 'pret' || route.ecran === 'avant') && <p className="reseau">{HORS_LIGNE[reseau]}</p>}
      </main>
      <FondMarin />
      <nav aria-label="Écrans">
        <a
          href="#/"
          aria-current={['plans', 'carnet', 'reviser', 'jeux'].includes(onglet) ? undefined : 'page'}
          onClick={(e) => {
            e.preventDefault();
            // Un nouveau plan repose toujours les deux questions.
            recommencer('');
          }}
        >
          Nouveau plan
        </a>
        <a href="#/plans" aria-current={onglet === 'plans' ? 'page' : undefined}>
          Mes plans
        </a>
        <a href="#/carnet" aria-current={onglet === 'carnet' ? 'page' : undefined}>
          Carnet
        </a>
        <a href="#/reviser" aria-current={onglet === 'reviser' ? 'page' : undefined}>
          Réviser
        </a>
        <a href="#/jeux" aria-current={onglet === 'jeux' ? 'page' : undefined}>
          Jeux
        </a>
      </nav>
    </>
  );
}

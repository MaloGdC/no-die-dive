import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import sources from 'virtual:cours';
import { App } from './App.tsx';
import { GardeErreur } from './GardeErreur.tsx';
import { creerBibliotheque, oublierCle } from './cours/bibliotheque.ts';
import { creerDepotCarnet } from './carnet/depotCarnet.ts';
import { creerDepot } from './depot.ts';
import { attendreVersion, preparerHorsLigne } from './horsLigne.ts';
import './style.css';

const stockage = () => window.localStorage;
const depot = creerDepot(stockage);
const depotCarnet = creerDepotCarnet(stockage);
const bibliotheque = creerBibliotheque(stockage, sources);
void oublierCle(stockage, () => window.caches);
// En développement, un service worker servirait d'anciens fichiers.
const conteneur = import.meta.env.PROD ? navigator.serviceWorker : undefined;
const recharger = () => window.location.reload();
const nouvelleVersion = attendreVersion(conteneur, recharger);
const horsLigne = preparerHorsLigne(conteneur);

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <GardeErreur>
      <App
        depot={depot}
        depotCarnet={depotCarnet}
        bibliotheque={bibliotheque}
        horsLigne={horsLigne}
        nouvelleVersion={nouvelleVersion}
        recharger={recharger}
      />
    </GardeErreur>
  </StrictMode>,
);

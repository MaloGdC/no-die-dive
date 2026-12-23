import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { GardeErreur } from './GardeErreur.tsx';
import { creerDepotCarnet } from './carnet/depotCarnet.ts';
import { creerDepot } from './depot.ts';
import { preparerHorsLigne } from './horsLigne.ts';
import './style.css';

const stockage = () => window.localStorage;
const depot = creerDepot(stockage);
const depotCarnet = creerDepotCarnet(stockage);
// En développement, un service worker servirait d'anciens fichiers.
const horsLigne = preparerHorsLigne(import.meta.env.PROD ? navigator.serviceWorker : undefined);

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <GardeErreur>
      <App depot={depot} depotCarnet={depotCarnet} horsLigne={horsLigne} />
    </GardeErreur>
  </StrictMode>,
);

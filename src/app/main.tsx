import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import sources from 'virtual:cours';
import { App } from './App.tsx';
import { GardeErreur } from './GardeErreur.tsx';
import { creerBibliotheque, oublierCle } from './cours/bibliotheque.ts';
import { creerDepotCarnet } from './carnet/depotCarnet.ts';
import { creerDepot } from './depot.ts';
import { preparerHorsLigne } from './horsLigne.ts';
import './style.css';

const stockage = () => window.localStorage;
const depot = creerDepot(stockage);
const depotCarnet = creerDepotCarnet(stockage);
const bibliotheque = creerBibliotheque(stockage, sources);
void oublierCle(stockage, () => window.caches);
// En développement, un service worker servirait d'anciens fichiers.
const horsLigne = preparerHorsLigne(import.meta.env.PROD ? navigator.serviceWorker : undefined);

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <GardeErreur>
      <App depot={depot} depotCarnet={depotCarnet} bibliotheque={bibliotheque} horsLigne={horsLigne} />
    </GardeErreur>
  </StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { GardeErreur } from './GardeErreur.tsx';
import { creerBibliotheque } from './cours/bibliotheque.ts';
import { creerDepot } from './depot.ts';
import { preparerHorsLigne } from './horsLigne.ts';
import './style.css';

const depot = creerDepot(() => window.localStorage);
const bibliotheque = creerBibliotheque(() => window.localStorage, () => window.caches);
// En développement, un service worker servirait d'anciens fichiers.
const horsLigne = preparerHorsLigne(import.meta.env.PROD ? navigator.serviceWorker : undefined);

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <GardeErreur>
      <App depot={depot} bibliotheque={bibliotheque} horsLigne={horsLigne} />
    </GardeErreur>
  </StrictMode>,
);

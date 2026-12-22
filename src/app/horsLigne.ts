export type EtatHorsLigne = 'en-cours' | 'pret' | 'indisponible';

/** Installe le service worker et attend que tous les fichiers soient sur l'appareil. */
export async function preparerHorsLigne(conteneur: ServiceWorkerContainer | undefined): Promise<EtatHorsLigne> {
  // Absent hors HTTPS et dans certains modes de navigation privée.
  if (!conteneur) return 'indisponible';
  try {
    const inscription = await conteneur.register('./sw.js');
    if (inscription.active) return 'pret';
    const enCours = (inscription.installing ?? inscription.waiting)!;
    return await new Promise((resoudre) => {
      enCours.addEventListener('statechange', () => {
        if (enCours.state === 'activated') resoudre('pret');
        if (enCours.state === 'redundant') resoudre('indisponible');
      });
    });
  } catch {
    return 'indisponible';
  }
}

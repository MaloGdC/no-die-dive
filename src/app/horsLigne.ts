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

/**
 * Appelle `prevenir` quand une nouvelle version vient de prendre le relais : il reste à recharger la
 * page. En cherche une à chaque retour dans l'appli, car l'iPhone la rouvre sans la recharger.
 */
export function surveillerVersion(conteneur: ServiceWorkerContainer | undefined, prevenir: () => void): void {
  if (!conteneur) return;
  // À la toute première installation, la page est déjà à jour. À l'adresse d'essai, c'est d'abord le
  // service worker de la vraie appli qui contrôle la page : il ne compte pas.
  let dejaInstallee = conteneur.controller?.scriptURL === new URL('./sw.js', window.location.href).href;
  conteneur.addEventListener('controllerchange', () => {
    if (dejaInstallee) prevenir();
    dejaInstallee = true;
  });
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      await (await conteneur.getRegistration())?.update();
    } catch {
      // Sans réseau : la version en place reste.
    }
  });
}

/**
 * Recharge aussitôt si la personne n'a encore rien touché : elle n'a rien à perdre. Sinon, la
 * promesse aboutit, et l'appli propose de recharger.
 */
export function attendreVersion(conteneur: ServiceWorkerContainer | undefined, recharger: () => void): Promise<void> {
  let touchee = false;
  for (const geste of ['pointerdown', 'keydown']) {
    window.addEventListener(geste, () => void (touchee = true), { capture: true, once: true });
  }
  return new Promise((proposer) => surveillerVersion(conteneur, () => (touchee ? proposer() : recharger())));
}

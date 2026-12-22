import { Component, type ReactNode } from 'react';
import { AVERTISSEMENT } from './textes.ts';

/** Après une erreur, rien de ce qui était affiché ne reste à l'écran. */
export class GardeErreur extends Component<{ readonly children: ReactNode }, { readonly erreur: boolean }> {
  override state = { erreur: false };

  static getDerivedStateFromError() {
    return { erreur: true };
  }

  override render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <>
        <header className="avertissement">{AVERTISSEMENT}</header>
        <main>
          <h1>Erreur interne</h1>
          <p className="refus">Aucun plan n’est affiché, car son calcul ou son affichage a échoué.</p>
          <a href="./">Rouvrir l’appli</a>
        </main>
      </>
    );
  }
}

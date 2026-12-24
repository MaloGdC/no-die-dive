import { describe, expect, it } from 'vitest';
import { type Espece, juger, lireEspeces, simplifier } from '../../../src/app/cours/especes.ts';
import { ESPECES } from '../../coursInventes.ts';

const images = { 'a.webp': 'a', 'b.webp': 'b' };
const lire = (contenu: unknown) => lireEspeces(JSON.stringify(contenu), images);

describe('lecture', () => {
  const e = ESPECES.especes[0]!;
  const credit = e.credits![0]!;

  it('lit des espèces bien formées', () => {
    expect(lire(ESPECES)).toEqual(ESPECES.especes);
  });

  it.each([
    ['format', { ...ESPECES, format: 2 }],
    ['sans liste', { format: 1 }],
    ['liste vide', { format: 1, especes: [] }],
    ['espèce nulle', { format: 1, especes: [null] }],
    ['id en double', { format: 1, especes: [e, e] }],
    ['nom vide', { format: 1, especes: [{ ...e, nom: ' ' }] }],
    ['noms acceptés absents', { format: 1, especes: [{ ...e, acceptes: undefined }] }],
    ['nom trop vague qui n’est pas un texte', { format: 1, especes: [{ ...e, tropVagues: [1] }] }],
    ['photos absentes', { format: 1, especes: [{ ...e, photos: undefined }] }],
    ['aucune photo', { format: 1, especes: [{ ...e, photos: [] }] }],
    ['photo introuvable', { format: 1, especes: [{ ...e, photos: ['constructor'] }] }],
    ['crédits qui ne sont pas une liste', { format: 1, especes: [{ ...e, credits: {} }] }],
    ['crédit nul', { format: 1, especes: [{ ...e, credits: [null] }] }],
    ['crédit sans auteur', { format: 1, especes: [{ ...e, credits: [{ ...credit, auteur: '' }] }] }],
    ['crédit d’une autre photo', { format: 1, especes: [{ ...e, credits: [{ ...credit, photo: 'z.webp' }] }] }],
    ['source non sûre', { format: 1, especes: [{ ...e, credits: [{ ...credit, source: 'javascript:alert(1)' }] }] }],
    ['fiche nulle', { format: 1, especes: [{ ...e, fiche: null }] }],
    ['fiche sans particularités', { format: 1, especes: [{ ...e, fiche: { reconnaitre: ['Rouge'] } }] }],
    ['fiche avec une liste vide', { format: 1, especes: [{ ...e, fiche: { reconnaitre: [], particularites: ['x'] } }] }],
    ['explication vide', { format: 1, especes: [{ ...e, explication: '' }] }],
  ])('refuse tout si une espèce est mal formée : %s', (_, contenu) => {
    expect(lire(contenu)).toBeUndefined();
  });

  it('refuse un JSON illisible', () => {
    expect(lireEspeces('{', images)).toBeUndefined();
  });
});

describe('réponse', () => {
  it.each([
    ['  L’Œil-de-BŒUF ', 'oeildeboeuf'],
    ['Les poissons-zigs', 'zig'],
    ['poison zig', 'zig'],
    ['Poisson', 'poisson'],
    ['le', 'le'],
    ['x', 'x'],
    ['!?', ''],
  ])('simplifie %j', (brut, attendu) => {
    expect(simplifier(brut)).toBe(attendu);
  });

  const espece = (nom: string, acceptes: string[] = [], tropVagues: string[] = []): Espece => ({
    id: nom,
    nom,
    acceptes,
    tropVagues,
    photos: ['a.webp'],
  });
  const rouge = espece('Glouglou rouge', ['glouglou'], ['bestiole']);
  const bleu = espece('Glouglou bleu', ['glouglou'], ['bestiole']);
  const zig = espece('Zig');
  const zag = espece('Zago', [], ['zigo']);
  const mirlon = espece('Mirlon');
  const mirlan = espece('Mirlan');
  const toutes = [rouge, bleu, zig, zag, mirlon, mirlan];

  it.each([
    ['nom complet', 'glouglou rouge', rouge, 'juste'],
    ['nom court partagé', 'Glouglou', bleu, 'juste'],
    ['nom court partagé, avec une faute', 'gluglou', bleu, 'juste'],
    ['deux fautes dans un nom long', 'glougou rougge', rouge, 'juste'],
    ['nom trop vague', 'une bestiole', rouge, 'vague'],
    ['nom trop vague, avec une faute', 'bestiol', rouge, 'vague'],
    ['autre espèce', 'glouglou bleu', rouge, 'faux'],
    ['aucune faute permise dans un nom court', 'zeg', zig, 'faux'],
    ['nom vague pour une autre espèce seulement', 'bestiole', zig, 'faux'],
    ['nom exact d’une espèce qui ressemble', 'mirlan', mirlon, 'faux'],
    ['une faute dans un nom moyen', 'mirllon', mirlon, 'juste'],
    ['rien de lisible', '?', zig, 'faux'],
  ] as const)('%s', (_, saisie, cible, attendu) => {
    expect(juger(saisie, cible, toutes)).toBe(attendu);
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exporter, texteDuPlan } from '../../../src/app/export.ts';
import { AVERTISSEMENT } from '../../../src/app/textes.ts';
import { planEnregistre } from '../outils.tsx';

describe('texte exporté', () => {
  it('contient tout le plan', () => {
    const enregistre = planEnregistre({}, { profondeur: 42, duree: 30, limitePersonnelle: 40 });
    const { plan } = enregistre;
    const texte = texteDuPlan(enregistre);
    expect(plan.statut).toBe('non-realisable');
    const attendus = [
      AVERTISSEMENT,
      'Épave du Donator',
      plan.mention,
      `NON RÉALISABLE : il manque ${plan.gaz.barsManquants} bar`,
      '42 m, 30 min au total',
      `Quitter le fond à ${Math.round(plan.etapes[1]!.fin)} min de plongée ou à ${plan.gaz.pressionQuitterFond} bar`,
      `Remontée (DTR) ${plan.dtr} min, retour en surface à ${plan.dureeTotale} min`,
      `Pour remonter à deux sur ce bloc : ${plan.gaz.minimumPartage} bar`,
      `réserve intacte : ${plan.gaz.minutesPalierEnPlus} min`,
      ...plan.paliers.map((p) => `- Palier à ${p.profondeur} m, ${p.duree} min`),
      ...plan.etapes.map((e) => `bloc à ${e.pressionFin} bar`),
      ...plan.alertes.map((a) => `- ${a.message}`),
      ...plan.secours.map((s) => `DTR ${s.dtr} min. Sortie à ${s.pressionSurface} bar, gaz INSUFFISANT`),
      'Bühlmann ZHL-16C, GF 80/80',
      `version ${plan.reglages.version}`,
    ];
    for (const attendu of attendus) expect(texte).toContain(attendu);
    expect(texte).not.toContain('undefined');
  });

  it('écrit un plan réalisable sans alerte', () => {
    const texte = texteDuPlan(planEnregistre({}, { volumeBloc: 30 }));
    expect(texte).toContain('Réalisable avec le gaz prévu.');
    expect(texte).toContain('ALERTES\nAucune');
    expect(texte).toContain('gaz suffisant');
  });

  it('marque un dépassement accidentel', () => {
    expect(texteDuPlan(planEnregistre({}, { profondeur: 60, duree: 15 }))).toContain('Dépassement accidentel. ');
  });
});

describe('envoi du fichier', () => {
  const partage = (share: () => Promise<void>, canShare = () => true) =>
    vi.stubGlobal('navigator', { canShare: vi.fn(canShare), share: vi.fn(share) });

  beforeEach(() => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => 'blob:plan');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('passe par la feuille de partage quand elle existe', async () => {
    partage(() => Promise.resolve());
    expect(await exporter(planEnregistre())).toBe(true);
    const { files } = vi.mocked(navigator.share).mock.calls[0]![0]!;
    expect(files![0]!.name).toBe('plan-epave-du-donator.txt');
    expect(files![0]!.type).toBe('text/plain');
  });

  it('ne prend pas une annulation pour un échec', async () => {
    partage(() => Promise.reject(new DOMException('', 'AbortError')));
    expect(await exporter(planEnregistre())).toBe(true);
    partage(() => Promise.reject(new DOMException('', 'NotAllowedError')));
    expect(await exporter(planEnregistre())).toBe(false);
  });

  it('télécharge le fichier sinon', async () => {
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await exporter(planEnregistre())).toBe(true);
    partage(() => Promise.resolve(), () => false);
    expect(await exporter(planEnregistre())).toBe(true);
    expect(clic).toHaveBeenCalledTimes(2);
    expect((clic.mock.contexts[0] as HTMLAnchorElement).download).toBe('plan-epave-du-donator.txt');
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:plan');
  });
});

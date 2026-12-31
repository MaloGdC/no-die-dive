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
    const attendus = [
      AVERTISSEMENT,
      'Épave du Donator',
      plan.mention,
      `Plongée de ${plan.dureeTotale} min, limitée par ton gaz.`,
      `42 m, ${plan.dureeTotale} min au total`,
      `Quitter le fond à ${Math.round(plan.etapes[1]!.fin)} min de plongée ou à ${plan.gaz.pressionQuitterFond} bar`,
      `Remontée (DTR) ${plan.dtr} min, retour en surface à ${plan.dureeTotale} min`,
      `Pour remonter à deux sur ce bloc : ${plan.gaz.minimumPartage} bar`,
      `réserve intacte : ${plan.gaz.minutesPalierEnPlus} min`,
      ...plan.paliers.map((p) => `- Palier à ${p.profondeur} m, ${p.duree} min`),
      ...plan.etapes.map((e) => `bloc à ${e.pressionFin} bar`),
      ...plan.alertes.map((a) => `- ${a.message}`),
      'Bühlmann ZHL-16C, GF 80/80',
      `version ${plan.reglages.version}`,
    ];
    for (const attendu of attendus) expect(texte).toContain(attendu);
    expect(texte).not.toContain('undefined');
  });

  it('garde le statut des plans d’avant la version 0.3.0', () => {
    const actuel = planEnregistre();
    const { limite: _, ...plan } = actuel.plan;
    expect(texteDuPlan({ ...actuel, plan })).toContain('Réalisable avec le gaz prévu.');
    const gaz = { ...plan.gaz, barsManquants: 387, pressionQuitterFond: 587 };
    const texte = texteDuPlan({ ...actuel, plan: { ...plan, gaz, statut: 'non-realisable' } });
    expect(texte).toContain('NON RÉALISABLE : il manque 387 bar au départ.');
    expect(texte).not.toContain('587');
  });

  it('écrit un plan réalisable sans alerte', () => {
    const texte = texteDuPlan(planEnregistre({}, { volumeBloc: 30 }));
    expect(texte).toContain('Plongée de 27 min, limitée par ta durée max de 27 min.');
    expect(texte).toContain('ALERTES\nAucune');
    expect(texte).not.toMatch(/secours/i);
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

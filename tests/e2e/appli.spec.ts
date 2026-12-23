import AxeBuilder from '@axe-core/playwright';
import { type Page, test as base, expect } from '@playwright/test';
import { planifier } from '../../src/moteur/index.ts';
import { SAISIE } from '../saisieType.ts';
import { servir } from './serveur.ts';

const test = base.extend<{ site: Awaited<ReturnType<typeof servir>> }>({
  site: async ({}, utiliser) => {
    const site = await servir();
    await utiliser(site);
    await site.couper();
  },
});

const PLAN = planifier({ ...SAISIE, profondeur: 42.5, tempsFond: 15, volumeBloc: 24, pressionDepart: 230 });

async function saisir(page: Page) {
  await page.getByRole('group', { name: /12 h/ }).getByText('Non', { exact: true }).click();
  await page.getByRole('group', { name: /en mer/ }).getByText('Oui', { exact: true }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Profondeur max').fill('42,5');
  await page.getByLabel('Temps au fond').fill('15');
  await page.getByLabel('Volume du bloc').fill('24');
  await page.getByLabel('Pression de départ').fill('230');
  await page.getByLabel('Limite de profondeur personnelle').fill('40');
}

async function calculer(page: Page) {
  await saisir(page);
  await page.getByRole('button', { name: 'Calculer le plan' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('42,5 m, 15 min');
  if (PLAN.statut === 'refus') throw new Error('Un plan était attendu');
  const paliers = page.locator('tr.palier th');
  await expect(paliers).toHaveText(PLAN.paliers.map((p) => `Palier à ${p.profondeur} m${p.duree} min`));
}

test('marche sans réseau : réouverture, calcul et plans enregistrés', async ({ page, context, site }) => {
  await page.goto(site.adresse);
  await expect(page.getByText('Prête à marcher sans réseau.')).toBeVisible();
  await site.couper();
  await page.close();

  const rouverte = await context.newPage();
  await rouverte.goto(site.adresse);
  await calculer(rouverte);
  await rouverte.getByLabel('Nom du plan').fill('Sans réseau');
  await rouverte.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(rouverte.getByRole('heading', { level: 1 })).toHaveText('Sans réseau');
  await rouverte.reload();
  await expect(rouverte.getByRole('heading', { level: 1 })).toHaveText('Sans réseau');
});

test('n’envoie rien ailleurs et ne déclenche aucune erreur', async ({ page, site }) => {
  const problemes: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(site.adresse)) problemes.push(r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problemes.push(m.text());
  });
  page.on('pageerror', (e) => problemes.push(e.message));
  await page.goto(site.adresse);
  await calculer(page);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('button', { name: 'Dupliquer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Avant de commencer');
  expect(problemes).toEqual([]);
});

test('peut s’ajouter à l’écran d’accueil', async ({ page, request, site }) => {
  await page.goto(site.adresse);
  const lien = (rel: string) => page.locator(`link[rel="${rel}"]`).evaluate((l: HTMLLinkElement) => l.href);
  expect((await request.get(await lien('apple-touch-icon'))).ok()).toBe(true);
  const manifeste = await lien('manifest');
  const { display, icons } = await (await request.get(manifeste)).json();
  expect(display).toBe('standalone');
  for (const { src } of icons) expect((await request.get(new URL(src, manifeste).href)).ok()).toBe(true);
});

for (const theme of ['light', 'dark'] as const) {
  test(`reste lisible et tient dans l’écran (${theme})`, async ({ page, site }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 320, height: 568 });
    const controler = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await expect(page.getByText('Ne pas utiliser pour plonger')).toBeInViewport();
    };
    await page.goto(site.adresse);
    await controler();
    await saisir(page);
    await page.getByLabel('Temps au fond').fill('90');
    await page.getByRole('button', { name: 'Calculer le plan' }).click();
    await expect(page.getByText('Temps au fond : entre une valeur').first()).toBeVisible();
    await controler();
    await page.getByLabel('Temps au fond').fill('15');
    await page.getByRole('button', { name: 'Calculer le plan' }).click();
    await expect(page.getByRole('table')).toBeVisible();
    // Un chiffre trop long recouvrirait son voisin sans élargir la page.
    const debordent = await page
      .locator('.chiffres dd')
      .evaluateAll((valeurs) => valeurs.filter((v) => v.scrollWidth > v.clientWidth).map((v) => v.textContent));
    expect(debordent).toEqual([]);
    await controler();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('link', { name: 'Mes plans' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mes plans');
    await controler();
  });
}

import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { type Page, test as base, expect } from '@playwright/test';
import { servir } from './serveur.ts';

const test = base.extend<{ site: Awaited<ReturnType<typeof servir>> }>({
  site: async ({}, utiliser) => {
    const site = await servir();
    await utiliser(site);
    await site.couper();
  },
});

async function saisir(page: Page) {
  await page.getByRole('link', { name: 'Carnet' }).click();
  await page.getByRole('button', { name: 'Noter une plongée' }).click();
  await page.getByLabel('Date').fill('2026-07-14');
  await page.getByLabel('Heure').fill('09:30');
  await page.getByLabel('Lieu').fill('Rocher imaginaire');
  await page.getByLabel('Profondeur max').fill('20,5');
  await page.getByLabel('Durée totale').fill('45');
  await page.getByLabel('Prof. moyenne').fill('12');
  await page.getByLabel('Volume du bloc').fill('15');
  await page.getByLabel('Pression de début').fill('200');
  await page.getByLabel('Pression de fin').fill('50');
  await page.getByLabel('Remarques').fill('Deux mérous.\nEau à 19 °C.');
}

test('note une plongée sans réseau, puis la rend depuis une sauvegarde', async ({ page, context, site }) => {
  await page.goto(site.adresse);
  await expect(page.getByText('Prête à marcher sans réseau.')).toBeVisible();
  await site.couper();
  await page.close();

  const rouverte = await context.newPage();
  // Sans feuille de partage, la sauvegarde passe par un téléchargement, que ce test sait lire.
  await rouverte.addInitScript(() => Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined }));
  await rouverte.goto(site.adresse);
  await saisir(rouverte);
  await rouverte.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(rouverte.getByRole('heading', { level: 1 })).toHaveText('Rocher imaginaire');
  await expect(rouverte.getByText('22,8 L/min')).toBeVisible();

  await rouverte.getByRole('link', { name: 'Carnet' }).click();
  const telechargement = rouverte.waitForEvent('download');
  await rouverte.getByRole('button', { name: 'Sauvegarder le carnet' }).click();
  const fichier = await telechargement;
  const buffer = await readFile(await fichier.path());

  await rouverte.evaluate(() => localStorage.clear());
  await rouverte.reload();
  await expect(rouverte.getByText('Aucune plongée notée')).toBeVisible();
  await rouverte
    .getByLabel('Fichier de sauvegarde')
    .setInputFiles({ name: fichier.suggestedFilename(), mimeType: 'application/json', buffer });
  await expect(rouverte.getByText('Ajoutées : 1.')).toBeVisible();
  await expect(rouverte.getByRole('link', { name: /Rocher imaginaire/ })).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`le carnet reste lisible et tient dans l’écran (${theme})`, async ({ page, site }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 320, height: 568 });
    const controler = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      // Aucun champ ne sort de sa colonne : Safari élargit parfois les champs de date.
      const depassements = await page.locator('.champ > input').evaluateAll((champs) =>
        champs.filter((c) => c.getBoundingClientRect().right > c.parentElement!.getBoundingClientRect().right + 0.5),
      );
      expect(depassements).toHaveLength(0);
    };
    await page.goto(site.adresse);
    await saisir(page);
    await controler();
    await page.getByLabel('Durée totale').fill('');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('De 1 à 300 min')).toBeVisible();
    await controler();
    await page.getByLabel('Durée totale').fill('45');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rocher imaginaire');
    await controler();
    await page.getByRole('link', { name: 'Carnet' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Carnet');
    await controler();
  });
}

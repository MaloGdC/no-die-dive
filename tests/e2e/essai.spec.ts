import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';
import { servir } from './serveur.ts';

async function noter(page: Page, profondeur: string) {
  await page.getByRole('link', { name: 'Carnet' }).click();
  await page.getByRole('button', { name: 'Noter une plongée' }).click();
  await page.getByLabel('Profondeur max').fill(profondeur);
  await page.getByLabel('Durée totale').fill('40');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  // Une fois notée, la plongée s'ouvre : on revient à la liste.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${profondeur} m, 40 min`);
  await page.getByRole('link', { name: 'Carnet' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Carnet');
}

test('la version d’essai et la vraie appli ne se mélangent pas, même sans réseau', async ({ page, context }) => {
  // Les deux applis comme sur le vrai site : même domaine, l'essai dans un sous-dossier.
  const dossier = await mkdtemp(join(tmpdir(), 'no-die-dive-'));
  await cp('dist', dossier, { recursive: true });
  await cp('dist-essai', join(dossier, 'essai'), { recursive: true });
  const site = await servir(dossier);
  const pret = 'Prête à marcher sans réseau.';
  const bandeau = 'Version d’essai (PR 0), données à part';

  await page.goto(site.adresse);
  await expect(page.getByText(pret)).toBeVisible();
  await expect(page.getByText(bandeau)).toHaveCount(0);
  await noter(page, '21');
  await expect(page.getByRole('link', { name: '21 m, 40 min' })).toBeVisible();

  // La vraie appli est installée : elle ne doit pas s'afficher à la place de l'essai.
  await page.setViewportSize({ width: 320, height: 568 });
  let chargements = 0;
  page.on('load', () => void chargements++);
  await page.goto(`${site.adresse}essai/`);
  await expect(page).toHaveTitle('Essai No-die-dive');
  await expect(page.getByText(bandeau)).toBeInViewport();
  await expect(page.getByText(pret)).toBeVisible();
  // Le service worker de l'essai remplace celui de la vraie appli : ce n'est pas une nouvelle version.
  await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/essai/sw.js'));
  await page.waitForTimeout(300);
  expect(chargements).toBe(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('link', { name: 'Carnet' }).click();
  await expect(page.getByText('Aucune plongée notée')).toBeVisible();
  await expect(page.getByRole('link', { name: '21 m, 40 min' })).toHaveCount(0);
  await noter(page, '33');
  await expect(page.getByRole('link', { name: '33 m, 40 min' })).toBeVisible();

  await site.couper();
  await page.close();
  const rouverte = await context.newPage();
  await rouverte.goto(`${site.adresse}essai/#/carnet`);
  await expect(rouverte.getByRole('link', { name: '33 m, 40 min' })).toBeVisible();
  await expect(rouverte.getByRole('link', { name: '21 m, 40 min' })).toHaveCount(0);
  await rouverte.goto(`${site.adresse}#/carnet`);
  await expect(rouverte.getByRole('link', { name: '21 m, 40 min' })).toBeVisible();
  await expect(rouverte.getByRole('link', { name: '33 m, 40 min' })).toHaveCount(0);
  await rouverte.goto('about:blank');
  await rm(dossier, { recursive: true });
});

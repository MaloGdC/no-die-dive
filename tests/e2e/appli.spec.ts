import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { type Page, test as base, expect } from '@playwright/test';
import { planifier } from '../../src/moteur/index.ts';
import { SAISIE } from '../saisieType.ts';
import { ACCES, COURS_INVENTE, QCM } from '../coursInventes.ts';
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
  const paliers = page.getByRole('list', { name: 'Paliers' }).getByRole('listitem');
  await expect(paliers).toContainText(PLAN.paliers.map((p) => `${p.profondeur} m${p.duree} min`));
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

/** GitHub, imité dans le navigateur : la politique de sécurité et les règles CORS s'appliquent pour de vrai. */
async function imiterGithub(page: Page) {
  await page.route('https://api.github.com/**', async (route) => {
    const requete = route.request();
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization' };
    if (requete.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (requete.headers().authorization !== `Bearer ${ACCES.cle}`) return route.fulfill({ status: 401, headers });
    const chemin = requete.url().split('/git/')[1]!;
    if (chemin.startsWith('trees/')) {
      const tree = Object.keys(COURS_INVENTE).map((path, i) => ({ path, sha: `sha${i}`, size: 10 }));
      return route.fulfill({ headers, json: { tree, truncated: false } });
    }
    const [nom, contenu] = Object.entries(COURS_INVENTE)[Number(chemin.replace('blobs/sha', ''))]!;
    // Une vraie image, pour contrôler qu'elle s'affiche.
    return route.fulfill({ headers, ...(nom.endsWith('.jpg') ? { path: 'public/icone-192.png' } : { body: contenu }) });
  });
}

async function connecter(page: Page) {
  await page.getByRole('link', { name: 'Réviser' }).click();
  await page.getByRole('button', { name: 'Ajouter ma clé' }).click();
  await page.getByLabel('Répo des cours').fill(ACCES.repo);
  await page.getByLabel('Clé GitHub').fill(ACCES.cle);
  await page.getByRole('button', { name: 'Télécharger les cours' }).click();
  await expect(page.getByRole('button', { name: 'Téléchargement…' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveText('');
  await expect(page.getByRole('link', { name: /Le zorglub/ })).toBeVisible();
}

test('télécharge les cours privés, puis les relit sans réseau', async ({ page, context, site, browserName }) => {
  // Dans WebKit, Playwright n'intercepte rien dès qu'un service worker est actif : la demande part au
  // vrai GitHub, qui refuse la fausse clé. Le test suivant couvre ce navigateur, sans service worker.
  test.skip(browserName === 'webkit', 'GitHub ne peut pas y être imité');
  const problemes: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problemes.push(m.text());
  });
  await imiterGithub(page);
  await page.goto(site.adresse);
  await expect(page.getByText('Prête à marcher sans réseau.')).toBeVisible();
  await connecter(page);
  expect(problemes).toEqual([]);
  await site.couper();
  await page.close();

  const rouverte = await context.newPage();
  await rouverte.route('https://api.github.com/**', (route) => route.abort());
  await rouverte.goto(`${site.adresse}#/reviser`);
  await expect(rouverte.getByRole('alert')).toContainText('Tu gardes les cours');
  await rouverte.getByRole('link', { name: /Le zorglub/ }).click();
  const image = rouverte.getByRole('img', { name: 'Un zorglub de profil' });
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await rouverte.getByRole('button', { name: 'Faire le QCM' }).click();
  await rouverte.getByText(QCM.questions[0]!.choix[0]!.texte, { exact: true }).click();
  await rouverte.getByRole('button', { name: 'Valider' }).click();
  await expect(rouverte.getByRole('status')).toContainText('Juste');
});

test('garde les cours privés après fermeture du navigateur', async ({ playwright, browserName, launchOptions, site }) => {
  // Un vrai profil sur disque, comme sur le téléphone : le stockage d'un onglet privé s'efface.
  const profil = await mkdtemp(join(tmpdir(), 'no-die-dive-'));
  const ouvrir = () =>
    playwright[browserName].launchPersistentContext(profil, { ...launchOptions, serviceWorkers: 'block' });
  const premier = await ouvrir();
  const page = await premier.newPage();
  await imiterGithub(page);
  await page.goto(site.adresse);
  await connecter(page);
  await premier.close();

  const second = await ouvrir();
  const rouverte = await second.newPage();
  await rouverte.route('https://api.github.com/**', (route) => route.abort());
  await rouverte.goto(`${site.adresse}#/reviser`);
  await expect(rouverte.getByRole('alert')).toContainText('Tu gardes les cours');
  await expect(rouverte.getByRole('link', { name: /Le zorglub/ })).toBeVisible();
  await second.close();
  await rm(profil, { recursive: true });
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
    // Toujours les mêmes exercices d'une fois à l'autre : un échec doit pouvoir se rejouer.
    await page.addInitScript(() => {
      let graine = 1;
      Math.random = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    });
    await page.goto(site.adresse);
    await controler();
    await saisir(page);
    await page.getByLabel('Temps au fond').fill('90');
    await page.getByRole('button', { name: 'Calculer le plan' }).click();
    await expect(page.getByText('De 5 à 60 min', { exact: true })).toBeVisible();
    await controler();
    await page.getByLabel('Temps au fond').fill('15');
    await page.getByRole('button', { name: 'Calculer le plan' }).click();
    await expect(page.getByRole('list', { name: 'Paliers' })).toBeVisible();
    await controler();
    for (const repli of await page.locator('summary').all()) await repli.click();
    await expect(page.getByRole('table')).toBeVisible();
    await controler();
    // Le libellé de palier le plus long.
    await page.goto(`${site.adresse}#/saisie`);
    await page.getByLabel('Profondeur max').fill('25');
    await page.getByLabel('Temps au fond').fill('20');
    await page.getByRole('button', { name: 'Calculer le plan' }).click();
    await page.getByRole('heading', { name: 'Étapes' }).click();
    await expect(page.getByRole('table')).toContainText('ajoutées par prudence');
    await controler();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('link', { name: 'Mes plans' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mes plans');
    await controler();
    await page.getByRole('link', { name: 'Réviser' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Réviser');
    await controler();
    await page.getByRole('button', { name: 'Ajouter ma clé' }).click();
    await controler();
    await page.goto(`${site.adresse}#/reviser/cours/exemple/zorglub`);
    await expect(page.getByRole('table')).toBeVisible();
    await controler();
    await page.getByRole('button', { name: 'Faire le QCM' }).click();
    await controler();
    await page.locator('.reponses label').first().click();
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect(page.getByText(/^(Juste|Faux)$/)).toBeVisible();
    await controler();
    for (const exercices of ['gaz', 'plan']) {
      await page.goto(`${site.adresse}#/reviser/${exercices}`);
      for (let i = 0; i < 7; i++) {
        await controler();
        const reponse = page.getByLabel('Ta réponse', { exact: true }).getByRole('textbox');
        if (await reponse.count()) await reponse.fill('12');
        else await page.locator('.reponses label').first().click();
        await page.getByRole('button', { name: 'Valider' }).click();
        if (i === 0) await controler();
        await page.getByRole('button', { name: 'Question suivante' }).click();
      }
    }
  });
}

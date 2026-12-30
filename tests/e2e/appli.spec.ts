import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('relit les cours sans réseau, images comprises', async ({ page, context, site }) => {
  await page.goto(site.adresse);
  await expect(page.getByText('Prête à marcher sans réseau.')).toBeVisible();
  await site.couper();
  await page.close();

  const rouverte = await context.newPage();
  await rouverte.goto(`${site.adresse}#/reviser`);
  await rouverte.getByRole('link', { name: /Le zorglub/ }).click();
  const image = rouverte.getByRole('img', { name: /zorglub/ });
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await rouverte.getByRole('button', { name: 'Tous les cours' }).click();
  await rouverte.getByRole('link', { name: 'Un cours en PDF' }).click();
  const pdf = rouverte.getByRole('img', { name: 'Page 1 sur 2' });
  await expect.poll(() => pdf.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await rouverte.getByRole('button', { name: 'Tous les cours' }).click();
  await rouverte.getByRole('link', { name: /Le zorglub/ }).click();
  await rouverte.getByRole('button', { name: 'Faire le QCM' }).click();
  await rouverte.locator('.reponses label').first().click();
  await rouverte.getByRole('button', { name: 'Valider' }).click();
  await expect(rouverte.getByText(/^(Juste|Faux)$/)).toBeVisible();
  await rouverte.goto(`${site.adresse}#/jeux/especes`);
  const photo = rouverte.getByRole('img', { name: /^Photo 1/ });
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('passe à la nouvelle version sans fermer l’appli', async ({ page }) => {
  const dossier = await mkdtemp(join(tmpdir(), 'no-die-dive-'));
  await cp('dist', dossier, { recursive: true });
  const site = await servir(dossier);
  /** Publie une version dont seul le titre de l'onglet change. */
  async function publier(titre: string) {
    const lire = (nom: string) => readFile(join(dossier, nom), 'utf8');
    const empreinte = (texte: string) => createHash('sha256').update(texte).digest('base64');
    const [page, sw] = [await lire('index.html'), await lire('sw.js')];
    const nouvelle = page.replace(/<title>.*<\/title>/, `<title>${titre}</title>`);
    const version = createHash('sha256').update(titre).digest('hex').slice(0, 16);
    await writeFile(join(dossier, 'index.html'), nouvelle);
    await writeFile(join(dossier, 'sw.js'), sw.replace(empreinte(page), empreinte(nouvelle)).replace(/\b[0-9a-f]{16}\b/, version));
  }
  const revenir = () => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));

  await page.goto(site.adresse);
  await expect(page.getByText('Prête à marcher sans réseau.')).toBeVisible();
  await publier('Version 2');
  await revenir();
  await expect(page).toHaveTitle('Version 2');

  // Une fois l'appli utilisée, rien ne se recharge sans accord.
  await page.getByRole('link', { name: 'Carnet' }).click();
  await publier('Version 3');
  await revenir();
  const bouton = page.getByRole('button', { name: 'Mettre à jour' });
  await expect(bouton).toBeVisible();
  await expect(page).toHaveTitle('Version 2');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await bouton.click();
  await expect(page).toHaveTitle('Version 3');

  // Un hébergeur qui sert encore une ancienne page ne casse rien : la version en place reste.
  const page3 = await readFile(join(dossier, 'index.html'), 'utf8');
  await publier('Version 4');
  await writeFile(join(dossier, 'index.html'), page3);
  await page.evaluate(async () => {
    const inscription = (await navigator.serviceWorker.getRegistration())!;
    const fini = new Promise<void>((r) =>
      inscription.addEventListener('updatefound', () => {
        const worker = inscription.installing!;
        worker.addEventListener('statechange', () => worker.state === 'redundant' && r());
      }),
    );
    await inscription.update().catch(() => {});
    await fini;
  });
  await page.reload();
  await expect(page).toHaveTitle('Version 3');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await site.couper();
  await rm(dossier, { recursive: true });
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

/** Accessibilité, largeur d'un petit iPhone et avertissement toujours visible. */
async function preparerControle(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: theme });
  await page.setViewportSize({ width: 320, height: 568 });
  // Toujours les mêmes exercices d'une fois à l'autre : un échec doit pouvoir se rejouer.
  await page.addInitScript(() => {
    let graine = 1;
    Math.random = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  });
  return async () => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await expect(page.getByText('Ne pas utiliser pour plonger')).toBeInViewport();
  };
}

// Un test par groupe d'écrans : chacun doit tenir dans le délai, même sur une machine lente.
for (const theme of ['light', 'dark'] as const) {
  test(`les plans restent lisibles et tiennent dans l’écran (${theme})`, async ({ page, site }) => {
    const controler = await preparerControle(page, theme);
    await page.goto(site.adresse);
    await controler();
    await saisir(page);
    await page.getByRole('heading', { name: 'Temps max sans palier' }).click();
    await expect(page.getByRole('row')).toHaveCount(15);
    await controler();
    await page.getByRole('heading', { name: 'Temps max sans palier' }).click();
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
  });

  test(`les cours et le QCM restent lisibles et tiennent dans l’écran (${theme})`, async ({ page, site }) => {
    const controler = await preparerControle(page, theme);
    await page.goto(site.adresse);
    await page.getByRole('link', { name: 'Réviser' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Réviser');
    await controler();
    await page.getByRole('link', { name: 'Jeux' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jeux');
    await controler();
    await page.goto(`${site.adresse}#/reviser/cours/exemple/zorglub-pdf`);
    await expect(page.getByRole('img', { name: 'Page 1 sur 2' })).toBeVisible();
    await controler();
    await page.getByRole('button', { name: 'Agrandir les pages' }).click();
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
  });

  test(`« Qui suis-je ? » reste lisible et tient dans l’écran (${theme})`, async ({ page, site }) => {
    const controler = await preparerControle(page, theme);
    await page.goto(`${site.adresse}#/jeux/especes`);
    for (let i = 0; i < 2; i++) {
      await expect(page.getByRole('img', { name: /^Photo 1/ })).toBeVisible();
      await controler();
      await page.getByLabel('Nom de l’espèce').fill('animal');
      await page.getByRole('button', { name: 'Valider' }).click();
      await expect(page.getByText('Trop vague')).toBeVisible();
      await controler();
      await page.getByRole('button', { name: 'Je ne sais pas' }).click();
      await controler();
      const brique = page.getByRole('button', { name: 'Comment la reconnaître ?' });
      if (await brique.count()) {
        await brique.click();
        await expect(page.getByRole('region', { name: /^Fiche/ })).toBeVisible();
        await controler();
      }
      await page.getByRole('button', { name: /^(Espèce suivante|Voir le résultat)$/ }).click();
    }
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('0 sur 2');
    await controler();
  });

  for (const exercices of ['gaz', 'plan']) {
    test(`l’exercice « ${exercices} » reste lisible et tient dans l’écran (${theme})`, async ({ page, site }) => {
      const controler = await preparerControle(page, theme);
      await page.goto(`${site.adresse}#/jeux/${exercices}`);
      for (let i = 0; i < 7; i++) {
        await controler();
        const reponse = page.getByLabel('Ta réponse', { exact: true }).getByRole('textbox');
        if (await reponse.count()) await reponse.fill('12');
        else await page.locator('.reponses label').first().click();
        await page.getByRole('button', { name: 'Valider' }).click();
        if (i === 0) await controler();
        await page.getByRole('button', { name: 'Question suivante' }).click();
      }
    });
  }
}

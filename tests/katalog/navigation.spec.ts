import { test, expect } from '@playwright/test';
import { resultItems, search, searchInput } from './instant-search';

// Ticket #5799
test('Mehr laden', async ({ page }) => {
  // Vorbereitung
  await page.goto('katalog');
  await search(page, 'Gottfried Benn an Ilse Benn');
  await expect(resultItems(page)).toHaveCount(25);
  await expect(page.locator('.ctg-more-info')).toContainText(/^25 von [\d.]+ Treffern angezeigt$/);

  // „Mehr laden“ hängt die nächsten Treffer an (statt Blättern)
  await page.getByRole('button', { name: 'Mehr laden' }).click();
  await expect(resultItems(page)).toHaveCount(50);
  await expect(page.locator('.ctg-more-info')).toContainText(/^50 von [\d.]+ Treffern angezeigt$/);

  // Zurück aus der Detailansicht: alle geladenen Treffer sind wieder da
  await resultItems(page).nth(30).locator('a[href*="/opac/id/"]').first().click();
  await expect(page).toHaveURL(/\/opac\/id\//);
  await page.goBack();
  await expect(resultItems(page)).toHaveCount(50);
});

test('Navigation Trefferliste', async ({ page }) => {
  // Vorbereitung
  await page.goto('katalog');
  await search(page, 'Gottfried Benn an Ilse Benn');

  // Wechsel von Trefferliste in Detailansicht und wieder zurück
  await page.locator('#tx_find a[href*="/find/opac/id/HS00592439"]:visible').first().click();
  await expect(page.locator('h1')).toContainText('Benn, Gottfried an Benn, Ilse [Briefe]');
  await page.getByRole('link', { name: 'Ergebnisliste' }).click();
  await expect(resultItems(page).first()).toBeVisible();
  await expect(searchInput(page)).toHaveValue('Gottfried Benn an Ilse Benn');

  // Zurück-Button des Browsers
  await page.goBack();
  await expect(page.locator('h1')).toContainText('Benn, Gottfried an Benn, Ilse [Briefe]');

  // Links innerhalb der Detailansicht von Titel- und Normdaten anklickbar
  await page.getByRole('link', { name: 'Benn, Gottfried (1886-1956) [Verfasser/in]' }).click();
  await expect(page.locator('h1')).toContainText('Benn, Gottfried (1886-1956)');
  await page.goBack();
});

test('Blättern Detailseiten', async ({ page }) => {
  // Vorbereitung
  await page.goto('katalog');
  await search(page, 'Gottfried Benn an Ilse Benn');
  await page.locator('#tx_find a[href*="/find/opac/id/HS00592439"]:visible').first().click();

  // Vor- und Zurückblättern auf Ebene Detailansicht (dieser Test ist nur in der Desktopansicht möglich)
  if (page.viewportSize().width > 768) {
    const ueberschrift = await page.locator('h1').innerText();
    const treffer = await page.locator('.ctg-info-text').innerText();
    const nummer = treffer?.split(" ")[1];
    await page.locator('a[title^="nächster Treffer:"]').click({ timeout: 10000 });
    await expect(page.locator('.ctg-info-text')).toContainText("Treffer " + (Number(nummer)+ 1));
    await page.locator('a[title^="voriger Treffer:"]').click({ timeout: 10000 });
    await expect(page.locator('h1')).toContainText(ueberschrift);
    await expect(page.locator('.ctg-info-text')).toContainText("Treffer " + nummer);
  }

  // Home-Button führt zur Startseite des Katalogs
  await page.locator('.icon.bel-haus').click({ timeout: 10000 });
  await expect(page).toHaveURL(new RegExp('/katalog/?$'));
  await expect(searchInput(page)).toHaveValue('');
  await expect(resultItems(page)).toHaveCount(0);
});

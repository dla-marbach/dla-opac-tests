import { test, expect } from '@playwright/test';

// Ticket #5806
test('Teaser', async ({ page, baseURL }) => {

  // Teaser (Inhaltselement Linkliste) auf der Seite der Trefferliste, falls vorhanden
  await page.goto('find');
  const regex = new RegExp(
    `^.+\\.dla-marbach\\.de/(find/?\\??|index\\.php\\?id=\\d+&)(tx_find_find[^&]+=[^&]+(&tx_find_find[^&]+=[^&]+)*)$|^.+\\.dla-marbach\\.de/find/opac/id/(PE|BI)\\d{8}(/)?$`
  );

  const teaserElements = page.locator('.ctg-text-teaser');
  const teaserCount = await teaserElements.count();

  for (let i = 0; i < teaserCount; i++) {
    const listItemElements = teaserElements.nth(i).locator('li');
    const liCount = await listItemElements.count();

    for (let j = 0; j < liCount; j++) {
      var link = await listItemElements.nth(j).locator('a').getAttribute('href');
      if (link) {
        await expect(link).toMatch(regex);
      }
    }
  }
});


// Ticket #8387
test('Einstieg in den Katalog', async ({ page }) => {

  // Die frühere Startseite leitet auf die Suche im ganzen Katalog weiter (Instant Search, alle Datensätze)
  await page.goto('katalog');
  await expect(page).toHaveURL(/\/find\/?$/);
  await expect(page.locator('.ctg-info-text')).toContainText('Treffer 1-25 von');
  // mehrere Elemente zählen als banner (u.a. header.nav-wrapper), daher auf Text filtern
  await expect(page.getByRole('banner').filter({ hasText: 'Katalog' }).first()).toBeVisible();
  await expect(page.locator('.ctg-catalog-title')).toContainText('– der Online-Katalog des Deutschen Literaturarchivs Marbach');
  // keine Vorauswahl über dem Suchschlitz und keine Expertensuche mehr: Einschränkungen über die Facetten
  await expect(page.locator('#gesamtbestand, .extended-search')).toHaveCount(0);

  // Wichtige Hinweise (Inhaltselement), falls vorhanden
  const importantInfo = page.locator('section.ctg-important-info');
  if (await importantInfo.count() > 0) {
    const color = await importantInfo.first().evaluate((el) => {
      return window.getComputedStyle(el).getPropertyValue('background-color');
    });
    expect(color).toContain('rgb(182, 31, 36)');
  }

  await expect(page.locator('div.ctg-footer')).toBeVisible();
  await expect(page.locator('div.ctg-footer')).toContainText('Kallías');
  await expect(page.locator('div.ctg-footer')).toContainText('Hinweise zu unseren Beständen');

  await expect(page.locator('div.ctg-footer-notice')).toBeVisible();
  await expect(page.locator('div.ctg-footer-notice')).toContainText('Kontakt');
  await expect(page.locator('div.ctg-footer-notice')).toContainText('Auskunftsdienst Bibliothek');
  const footerColor = await page.locator('div.ctg-footer-notice').evaluate((el) => {
    return window.getComputedStyle(el).getPropertyValue('background-color');
  });
  expect(footerColor).toContain('rgb(0, 0, 0)');

});

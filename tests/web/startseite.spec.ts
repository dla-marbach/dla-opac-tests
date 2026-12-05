import { test, expect } from '@playwright/test';

// Ticket #5806
test('Teaser', async ({ page, baseURL }) => {

  // Teaser (Inhaltselement Linkliste) auf der Startseite des Katalogs, falls vorhanden
  await page.goto('katalog');
  const regex = new RegExp(
    // absolute Links (Produktion) oder relative (Platzhalter der lokalen Entwicklungsumgebung, .devfiles/init.sql)
    `^(.+\\.dla-marbach\\.de)?/(find/?\\??|index\\.php\\?id=\\d+&)(tx_find_find[^&]+=[^&]+(&tx_find_find[^&]+=[^&]+)*)$|^(.+\\.dla-marbach\\.de)?/find/opac/id/(PE|BI)\\d{8}(/)?$`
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

  // Startseite des Katalogs: Suchschlitz, redaktionelle Inhalte und Facetten als Einstieg, noch keine Treffer
  await page.goto('katalog');
  await expect(page).toHaveURL(/\/katalog\/?$/);
  // mehrere Elemente zählen als banner (u.a. header.nav-wrapper), daher auf Text filtern
  await expect(page.getByRole('banner').filter({ hasText: 'Katalog' }).first()).toBeVisible();
  await expect(page.locator('.ctg-catalog-title')).toContainText('– der Online-Katalog des Deutschen Literaturarchivs Marbach');
  await expect(page.locator('section.content-index')).toBeVisible();
  await expect(page.locator('#Medientypen .ctg-tile').first()).toBeVisible();
  await expect(page.locator('ol.ctg-result-list .ctg-result-item')).toHaveCount(0);
  // keine Vorauswahl über dem Suchschlitz: Einschränkungen über die Facetten, erweiterte Suche unter dem Suchschlitz
  await expect(page.locator('#gesamtbestand')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Erweiterte Suche' })).toBeVisible();
  // Suchmaschinen sehen keine Links auf Facettenwerte (Facetten werden nachgeladen)
  const response = await page.request.get('katalog');
  const facetColumn = (await response.text()).match(/<aside[^>]*ctg-facet-colum[^>]*>([\s\S]*?)<\/aside>/);
  expect(facetColumn).not.toBeNull();
  expect(facetColumn![1]).not.toContain('tx_find_find');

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

  // Suchen wechselt ohne Neuladen auf die Trefferliste, die Trefferliste ohne Suche leitet auf die Startseite
  await page.locator('.token-input-input-token input').pressSequentially('Kafka', { delay: 50 });
  await expect(page).toHaveURL(/\/find\/?\?/);
  await expect(page.locator('ol.ctg-result-list .ctg-result-item').first()).toBeVisible();
  await page.goto('find');
  await expect(page).toHaveURL(/\/katalog\/?$/);

  // alte Links auf die Startseite mit Suchparametern führen auf die Trefferliste
  await page.goto('katalog/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka');
  await expect(page).toHaveURL(/\/find\/?\?.*Kafka/);
});

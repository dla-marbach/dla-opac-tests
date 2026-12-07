import { test, expect } from '@playwright/test';
import { filterChips, search, searchInput, tile, waitForResults } from './instant-search';

// Ticket #5804
test('Facetten Basis', async ({ page }) => {
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=schiller');

  // erste Facetten sind aufgeklappt: Medientyp (Kacheln), Digitale Medien, Form und Inhalt, Medium
  // Link heißt seit adaea4b (dla-opac-ng) „mehr zeigen“, vorher „alle zeigen“
  await expect(tile(page, 'Medientypen', 'Gedrucktes')).toBeVisible();
  await expect(page.locator('#Zugang').getByRole('link', { name: /^weltweit/ })).toBeVisible();
  await expect(page.locator('#FormUndInhalt').getByRole('listitem').filter({ hasText: /mehr zeigen|alle zeigen/ })).toBeVisible();
  await expect(page.locator('#Medium').getByRole('listitem').filter({ hasText: /mehr zeigen|alle zeigen/ })).toBeVisible();

  // alle Facetten vorhanden
  await expect(page.locator('#Personen')).toBeVisible();
  await expect(page.locator('#Zeit')).toBeVisible();
  await expect(page.locator('#Thema')).toBeVisible();
  await expect(page.locator('#NeuImKatalog')).toBeVisible();
  await expect(page.locator('#Sprache')).toBeVisible();
  await expect(page.locator('#Ort')).toBeVisible();
  await expect(page.locator('#Sammlung')).toBeVisible();
  await expect(page.locator('#Datenbestand')).toBeVisible();
  await expect(page.locator('#Bibliographie')).toBeVisible();

  // Mehrere Facettenwerte auswählen
  await tile(page, 'Medientypen', 'Bilder und Objekte').click();
  await waitForResults(page);
  await page.locator('#Ort').getByRole('heading', { name: 'Ort' }).locator('a').click();
  await page.locator('#Ort').getByRole('link', { name: 'Schillerplatz Stuttgart' }).click();
  await page.locator('#Ort').getByRole('link', { name: 'Darstellungsort' }).click();
  await waitForResults(page);
  // Textlink des Werts (der Ausschluss-Link daneben heißt „„Druckgrafik“ ausschließen“)
  await page.locator('#FormUndInhalt').getByRole('link', { name: /^Druckgrafik/ }).click();
  await waitForResults(page);

  // Korrekte Anzeige: aktive Filter als Chips in der Werkzeugzeile
  await expect(page.locator('#content-area')).toContainText('Säkularfeier');
  await expect(filterChips(page)).toContainText('alle Filter aufheben');
  await expect(filterChips(page)).toContainText('Schillerplatz Stuttgart in Funktion Darstellungsort');
  await expect(filterChips(page)).toContainText('Bilder und Objekte');

  // alles zurücksetzen, der Suchbegriff bleibt
  await filterChips(page).getByRole('link', { name: 'alle Filter aufheben' }).click();
  await waitForResults(page);
  await expect(filterChips(page)).toHaveCount(0);
  await expect(searchInput(page)).toHaveValue('schiller');
});

test('Facetten Ausschluss', async ({ page }) => {
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=schiller');

  // Wert einer Kachel ausschließen (Schaltfläche erscheint beim Überfahren der Kachel)
  await page.locator('#Medientypen .ctg-tile').filter({ has: page.locator('.ctg-tile-link[aria-label^="Gedrucktes ("]') }).hover();
  await page.locator('#Medientypen').getByRole('link', { name: '„Gedrucktes“ ausschließen' }).click();
  await waitForResults(page);
  const chip = filterChips(page).locator('.ctg-chip-excluded').filter({ hasText: 'Gedrucktes' });
  await expect(chip).toBeVisible();
  const textDecoration = await chip.locator('.ctg-chip-value').evaluate((el) => {
    return window.getComputedStyle(el).getPropertyValue('text-decoration');
  });
  expect(textDecoration).toContain('line-through');

  // Werte in einer Facettenliste ausschließen
  await page.locator('#FormUndInhalt').getByRole('listitem').first().locator('.facetExclude').click();
  await waitForResults(page);
  await expect(filterChips(page).locator('.ctg-chip-excluded')).toHaveCount(2);
});

test('Facette Zeit', async ({ page }) => {
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=schiller');

  // Zeit-Diagramm bei der Facette Zeit
  await page.locator('#Zeit').getByRole('heading', { name: 'Zeit' }).locator('a').click();
  await page.locator('#from-histogramm-Zeit').click();
  await page.locator('#from-histogramm-Zeit').fill('1800');
  await page.locator('#from-histogramm-Zeit').press('Tab');
  await page.locator('#till-histogramm-Zeit').fill('1801');
  // die Auswahl gilt sofort (Enter oder Verlassen der Jahresfelder), ohne Schaltfläche
  await page.locator('#till-histogramm-Zeit').press('Enter');
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('1800 bis 1801');
  await expect(page.locator('#myHistogram-Zeit')).toBeVisible();
});

test('Hierachische Facetten', async ({ page }) => {
  // mehrere Suchen und Unterwerte (Ajax) nacheinander
  test.slow();
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=schiller');

  // Hierarchische Facette bei Personen und Körperschaften, Ort und Sprache
  await page.locator('#Personen').getByRole('link', { name: 'Schiller, Friedrich von (1759-1805)' }).click();
  await page.locator('#Personen').getByRole('link', { name: 'Verfasser/Urheber' }).click();
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Verfasser/Urheber');
  // der Baum mit der Auswahl bleibt aufgeklappt, die Auswahl ist markiert (Unterwerte per Ajax, längere Wartezeit)
  await expect(page.locator('#Personen ul.rolerelation a.activeFacet').filter({ hasText: 'Verfasser/Urheber' })).toBeVisible({ timeout: 15000 });

  // andere hierarchische Facetten bleiben eingeklappt
  await expect(page.locator('#Sprache .facetList')).toBeHidden();
  await page.locator('#Sprache').getByRole('heading', { name: 'Sprache' }).locator('a').click();
  await page.locator('#Sprache').getByRole('link', { name: 'Deutsch' }).click();
  await expect(page.locator('#Sprache ul.rolerelation li').first()).toContainText('Alle', { timeout: 15000 });
  await page.locator('#Sprache').getByRole('link', { name: 'Original' }).click();
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Original');
  await expect(page.locator('#Sprache ul.rolerelation a.activeFacet').filter({ hasText: 'Original' })).toBeVisible({ timeout: 15000 });
});

test('Facette Sammlung', async ({ page }) => {
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=schiller');

  // Ausgewählte Facetten bleiben bei einer erneuten Suche erhalten
  await page.locator('#Sammlung').getByRole('heading', { name: 'Sammlung' }).locator('a').click();
  await page.locator('#Sammlung').getByRole('link', { name: /^COTTA:Cotta-Archiv / }).first().click();
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('COTTA:Cotta-Archiv');
  await search(page, 'Goethe');
  await expect(filterChips(page)).toContainText('COTTA:Cotta-Archiv');

  // Filter über das X am Chip entfernen, der Suchbegriff bleibt
  await filterChips(page).locator('.ctg-chip').filter({ hasText: 'COTTA:Cotta-Archiv' }).getByRole('link').click();
  await waitForResults(page);
  await expect(filterChips(page)).toHaveCount(0);
  await expect(searchInput(page)).toHaveValue('Goethe');
});

test('Unbekannte Facette in der URL', async ({ page }) => {
  // veraltete Links und Bots: unbekannte Facetten werden ignoriert (bisher HTTP 500)
  const response = await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=schiller&tx_find_find%5Bfacet%5D%5Bgibtsnicht%5D%5Bx%5D=1');
  expect(response?.status()).toBe(200);
  await expect(page.locator('ol.ctg-result-list .ctg-result-item').first()).toBeVisible();
});

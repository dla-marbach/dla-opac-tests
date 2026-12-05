import { test, expect } from '@playwright/test';
import { filterChips, search, searchInput, tile, waitForResults } from './instant-search';

// Ticket #5801
test('Bildschirmnutzung', async ({ page }) => {

  // Vorbereitung
  await page.goto('katalog');
  await search(page, 'Kafka Prozess');

  // Nach einer Suche bleibt der Suchschlitz im sichtbaren Bereich (Treffer werden ohne Neuladen der Seite angezeigt)
  await expect(searchInput(page)).toBeInViewport();

  // Ausnutzung der vollen Breite bei Trefferlisten in der Smartphone-Ansicht
  const screenWidth = page.viewportSize().width;
  if (screenWidth < 768) {
    var firstItem = page.locator('ol.ctg-result-list .ctg-result-item').first();
    const width = await firstItem.evaluate((el) => {
      return window.getComputedStyle(el).getPropertyValue('width');
    });
    expect(parseInt(width) + 1).toBe(screenWidth);
  }

});

test('Filter auf schmalen Bildschirmen', async ({ page }) => {
  // Facetten als Seitenleiste, geöffnet über „Filter“ in der Werkzeugzeile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka');
  const toggle = page.locator('.ctg-filter-toggle');
  await expect(toggle).toBeVisible();
  // Facetten werden nach den Treffern nachgeladen
  await expect(tile(page, 'Medientypen', 'Gedrucktes')).toBeAttached({ timeout: 20000 });
  await expect(page.locator('#Medientypen')).not.toBeInViewport();

  await toggle.click();
  await expect(page.locator('.ctg-drawer-head')).toContainText('Filter');
  await expect(tile(page, 'Medientypen', 'Gedrucktes')).toBeInViewport();

  // Filter wählen: die Seitenleiste bleibt offen, Zähler und Trefferzahl folgen
  await tile(page, 'Medientypen', 'Gedrucktes').click();
  await waitForResults(page);
  await expect(toggle).toContainText('(1)');
  await expect(page.locator('.ctg-drawer-show')).toContainText(/[\d.]+ Treffer anzeigen/);

  // „Treffer anzeigen“ schließt sie wieder
  await page.locator('.ctg-drawer-show').click();
  await expect(page.locator('.ctg-drawer-head')).toBeHidden();
  await expect(filterChips(page)).toContainText('Gedrucktes');

  // Escape schließt die Seitenleiste ebenfalls
  await toggle.click();
  await expect(page.locator('.ctg-drawer-head')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ctg-drawer-head')).toBeHidden();
  await expect(toggle).toBeFocused();
});

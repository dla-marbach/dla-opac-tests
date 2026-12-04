import { test, expect } from '@playwright/test';
import { search } from './instant-search';

// Ticket #5801
test('Bildschirmnutzung', async ({ page }) => {

  // Vorbereitung
  await page.goto('find');
  await search(page, 'Kafka Prozess');

  // Nach einer Suche bleibt der Suchschlitz im sichtbaren Bereich (Treffer werden ohne Neuladen der Seite angezeigt)
  await expect(page.locator('.token-input-input-token input')).toBeInViewport();

  // Ausnutzung der vollen Breite bei Trefferlisten in der Smartphone-Ansicht
  const screenWidth = page.viewportSize().width;
  if (screenWidth < 768) {
    var firstItem = page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item').first();
    const width = await firstItem.evaluate((el) => {
      return window.getComputedStyle(el).getPropertyValue('width');
    });
    expect(parseInt(width) + 1).toBe(screenWidth);
  }

});

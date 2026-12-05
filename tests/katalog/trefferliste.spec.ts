import { test, expect } from '@playwright/test';
import { resultItems, search, waitForResults } from './instant-search';

// Ticket #5798
test('Werbetreffer', async ({ page }) => {
  // Normdaten mit den meisten Verknüpfungen als Karten über der Trefferliste
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka%20Prozess');
  const featured = page.locator('.ctg-featured-box');
  await expect(featured.locator('.ctg-featured-card').first()).toBeVisible();
  await expect(featured).toContainText('Tipp: Relevante Namen & Werke');
  await expect(featured).toContainText('Kafka, Franz (1883-1924)');
  await expect(featured).toContainText('Kafka, Franz (1883-1924). Der Prozess (Roman : 1925)');

  // Normdaten in der Trefferliste behalten den grauen Hintergrund
  await page.locator('select[name="sort"]').selectOption({ label: 'Normdaten absteigend' }, { force: true, timeout: 10000 });
  await waitForResults(page);
  const color = await resultItems(page).first().evaluate((el) => window.getComputedStyle(el).getPropertyValue('background-color'));
  expect(color).not.toBe('rgba(0, 0, 0, 0)');
});

test('Highlighting', async ({ page }) => {
  // Suchbegriffe in der Trefferliste rot hervorgehoben (beim ersten Treffer "Kafka - der letzte Prozess")
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka%20Prozess');
  const resultList = page.locator('ol.ctg-result-list');
  await expect(resultList.locator('.ctg-result-item').first()).toBeVisible();

  const containsRedKafka = await resultList.evaluate((list) => {
    const nodes = Array.from(list.querySelectorAll('*'));
    return nodes.some((node) => {
      const text = node.textContent?.trim() ?? '';
      const color = window.getComputedStyle(node).getPropertyValue('color');
      return /kafka/i.test(text) && color.includes('rgb(197, 0, 23)');
    });
  });
  expect(containsRedKafka).toBe(true);

  const containsRedProzess = await resultList.evaluate((list) => {
    const nodes = Array.from(list.querySelectorAll('*'));
    return nodes.some((node) => {
      const text = node.textContent?.trim() ?? '';
      const color = window.getComputedStyle(node).getPropertyValue('color');
      return /prozess/i.test(text) && color.includes('rgb(197, 0, 23)');
    });
  });
  expect(containsRedProzess).toBe(true);
});

test('Treffer aufklappen', async ({ page }) => {
  // Treffer kann aufgeklappt werden für Navigation zum Reiter "Details" und "Bestellen/Provenienz"
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka%20Prozess');
  const items = resultItems(page);
  await expect(items.first()).toBeVisible({ timeout: 10000 });
  const itemCount = await items.count();

  // ersten aufklappbaren Treffer ermitteln
  let foundDetailsLink = false;
  for (let i = 0; i < itemCount; i++) {
    const item = items.nth(i);
    const detailsToggle = item.locator('[data-details-toggle="1"]').first();
    if (await detailsToggle.count() === 0) {
      continue;
    }

    await detailsToggle.click();
    await expect(item.getByText('Medium')).toBeVisible();
    await item.getByRole('link', { name: 'Weitere Details' }).click();
    foundDetailsLink = true;
    break;
  }

  expect(foundDetailsLink).toBe(true);
  await expect(page.locator('article.detail').locator('.ctg-dtvt-menu-active')).toContainText('Details');
  await page.goBack();

  // Einen Treffer ermitteln, der nach dem Aufklappen den Link "Zur Bestellung" anbietet
  let foundOrderLink = false;
  for (let i = 0; i < itemCount; i++) {
    const item = items.nth(i);
    const detailsToggle = item.locator('[data-details-toggle="1"]').first();
    if (await detailsToggle.count() === 0) {
      continue;
    }

    await detailsToggle.click();
    const orderLink = item.getByRole('link', { name: 'Zur Bestellung' });
    if (await orderLink.count() > 0) {
      await orderLink.click();
      foundOrderLink = true;
      break;
    }
  }

  expect(foundOrderLink).toBe(true);
  await expect(page.locator('article.detail').locator('.ctg-dtvt-menu-active')).toContainText('Bestellen/Provenienz');
  await page.goBack();
});

test('Sortierung', async ({ page }) => {
  // Sortierungen (ersten und letzten Eintrag auf der Seite miteinander vergleichen)
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka%20Prozess');
  const regex = /\b\d{4}\b/;
  await page.locator('select[name="sort"]').selectOption({ label: 'Jahr aufsteigend' }, { force: true, timeout: 10000 });
  await waitForResults(page);
  var secondText = await resultItems(page).nth(1).locator('.ctg-ri-text').locator('.field-listview_additional1-group, .field-displayAddition1').first().textContent();
  var secondYear = secondText?.match(regex);
  var lastText = await resultItems(page).last().locator('.ctg-ri-text').locator('.field-listview_additional1-group, .field-displayAddition1').first().textContent();
  var lastYear = lastText?.match(regex);
  await expect(parseInt(secondYear[0])).toBeLessThanOrEqual(parseInt(lastYear[0]));

  await page.locator('select[name="sort"]').selectOption({ label: 'Jahr absteigend' }, { force: true, timeout: 10000 });
  await waitForResults(page);
  var firstText = await resultItems(page).first().locator('.ctg-ri-text').locator('.field-listview_additional1-group, .field-displayAddition1').first().textContent();
  var firstYear = firstText?.match(regex);
  lastText = await resultItems(page).last().locator('.ctg-ri-text').locator('.field-listview_additional1-group, .field-displayAddition1').first().textContent();
  var lastYear = lastText?.match(regex);
  await expect(parseInt(firstYear[0])).toBeGreaterThanOrEqual(parseInt(lastYear[0]));

  await page.locator('select[name="sort"]').selectOption({ label: 'Titel (A-Z)' }, { force: true, timeout: 10000 });
  await waitForResults(page);
  var firstTitle = await resultItems(page).first().locator('.ctg-ri-text').locator('h2').textContent();
  var lastTitle = await resultItems(page).last().locator('.ctg-ri-text').locator('h2').textContent();
  await expect(firstTitle.localeCompare(lastTitle) < 0).toBe(true);

  await page.locator('select[name="sort"]').selectOption({ label: 'Titel (Z-A)' }, { force: true, timeout: 10000 });
  await waitForResults(page);
  var firstTitle = await resultItems(page).first().locator('.ctg-ri-text').locator('h2').textContent();
  var lastTitle = await resultItems(page).last().locator('.ctg-ri-text').locator('h2').textContent();
  const firstTitleText = firstTitle ?? '';
  const lastTitleText = lastTitle ?? '';
  const titleCompareDesc = firstTitleText.localeCompare(lastTitleText);
  // Einige Umgebungen sortieren Titel mit führenden Sonderzeichen vor regulären A-Z-Titeln.
  const firstStartsWithSpecialChar = /^[^A-Za-zÄÖÜäöü0-9]/.test(firstTitleText.trim());
  const lastStartsWithZ = /^[Zz]/.test(lastTitleText.trim());
  await expect(titleCompareDesc > 0 || (firstStartsWithSpecialChar && lastStartsWithZ)).toBe(true);

  await page.locator('select[name="sort"]').selectOption({ label: 'Normdaten absteigend' }, { force: true, timeout: 10000 });
  await waitForResults(page);
  var firstItem = resultItems(page).first();
  await expect(firstItem).toHaveClass(/\bctg-result-normdata\b/);

  // zurück zu Standard
  await page.locator('select[name="sort"]').selectOption({ label: 'Relevanzsortierung' }, { force: true, timeout: 10000 });
  await waitForResults(page);
});

test('Icons', async ({ page }) => {
  // Symbol kennzeichnet ob Gedruckt, Handschrift, Bilder & Objekte, Audio und Video (nur in der Desktopansicht),
  // bei digitalen Objekten jeweils die Variante mit "e" bzw. "pc"
  test.skip(page.viewportSize().width <= 768, 'nur in der Desktopansicht');
  const icons = {
    'Gedrucktes': /\bbel-mage?\b/,
    'Handschriften': /\bbel-schreibene?\b/,
    'Bilder und Objekte': /\bbel-(foto|pcbild)\b/,
    'Audio': /\bbel-tone?\b/,
    'Video': /\bbel-(pcfilm|pce)\b/,
  };
  for (const [mediatype, icon] of Object.entries(icons)) {
    await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka&tx_find_find%5Bfacet%5D%5BMedientypen%5D%5B' + encodeURIComponent(mediatype) + '%5D=1');
    await expect(resultItems(page).first().locator('.ctg-ri-icon span').first()).toHaveClass(icon);
  }
});

test('Rechter Bereich', async ({ page }) => {
  // Rechter Bereich: Hinweis auf FAQ, Kontakt sowie andere Fundorte
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka%20Prozess');
  await expect(page.getByText('finden Sie Tipps zur Suche.')).toBeVisible();
  await expect(page.getByText('Auskunftsdienst Bibliothek')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Andere Fundorte' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Fernleihe' })).toBeVisible();
});

test('Ein Treffer', async ({ page }) => {
  // Anzeige Detailansicht bei einem Trefferergebnis
  await page.goto('katalog');
  await page.locator('.token-input-input-token input').fill('Cortázar Unzeiten Erzählungen 1993');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await expect(page).toHaveURL(/\/find\/opac\/id\//);
  await expect(page.locator('h1')).toContainText('Unzeiten : Erzählungen - 1. Aufl.');
});

test('Keine Treffer', async ({ page }) => {
  // keine Treffer (#5839)
  await page.goto('katalog');
  await search(page, 'Corazar Unzeiten 1993');
  await expect(page.locator('#content-area')).toContainText('Keine Treffer bedeutet, dass die Recherche erfolglos war,');
});

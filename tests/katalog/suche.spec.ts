import { test, expect } from '@playwright/test';
import { search, searchInput, waitForResults } from './instant-search';

// Ticket #5796
test('Suchschlitz Autocomplete', async ({ page }) => {
  await page.goto('find');
  await page.locator('.token-input-input-token').locator('input').pressSequentially('dürr');
  await expect(page.locator('.token-input-dropdown')).toBeVisible();

  // Autocomplete hat zwei Bereiche: weiß (normales Autocomplete) und grau Normdaten (relevante Namen & Werke)
  await expect(page.locator('.autocomplete-list-li.token-input-dropdown-item').first()).not.toHaveClass('normdata-autocomplete');
  var color = await page.locator('.autocomplete-list-li.token-input-dropdown-item').first().evaluate((el) => {
    return window.getComputedStyle(el).getPropertyValue('background-color');
  });
  expect(color).toContain('rgb(250, 250, 250');
  await expect(page.locator('.autocomplete-list-li.normdata-autocomplete').first()).toBeVisible();
  color = await page.locator('.autocomplete-list-li.normdata-autocomplete').first().evaluate((el) => {
    return window.getComputedStyle(el).getPropertyValue('background-color');
  });
  expect(color).toContain('rgb(218, 218, 218)');

  await page.locator('.token-input-dropdown').getByRole('listitem').filter({ hasText: /^dürrenmatt$/ }).first().click({ timeout: 10000 });
  await expect(page.locator('.token-input-input-token').locator('input')).toHaveValue('dürrenmatt');

  // Weitere Begriffe über Autocomplete hinzufügen: neue Begriffe werden im Suchschlitz ergänzt, vorhandene Eingaben werden nicht überschrieben (siehe #2158)
  await page.locator('.token-input-input-token').click();
  await page.locator('.token-input-input-token').locator('input').pressSequentially(' be');
  await expect(page.locator('.token-input-dropdown')).toBeVisible();
  await page.locator('.token-input-dropdown').getByRole('listitem').filter({ hasText: /^dürrenmatt besuch$/ }).first().click({ timeout: 10000 });
  await page.locator('.token-input-input-token').click();
  await page.locator('.token-input-input-token').locator('input').pressSequentially(' fil');
  await expect(page.locator('.token-input-dropdown')).toBeVisible();
  await page.locator('.token-input-dropdown').getByText(/^film$/).first().click({ timeout: 10000 });
  await expect(page.locator('.token-input-input-token').locator('input')).toHaveValue('dürrenmatt besuch film');

  // mehrere Begriffe werden mit "und" kombiniert (müssen beide im Treffer vorkommen)
  await page.getByRole('button', { name: 'Jetzt suchen' }).click();
  await waitForResults(page);
  const searchResults = page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item');
  await expect(searchResults.first()).toBeVisible();
  await expect(searchResults.filter({ hasText: /Besuch/i }).first()).toContainText('Dürrenmatt');
  await expect(searchResults.filter({ hasText: /Film/i }).first()).toBeVisible();

  // Löschen der Sucheingaben über X (rechts im Suchschlitz), danach wieder alle Datensätze
  await page.locator('.ctg-search-autocomplete-button > a').click();
  await expect(page.locator('.token-input-input-token').locator('input')).toHaveValue('');
  await waitForResults(page);
  await expect(page.locator('.ctg-search-autocomplete-button > a')).toBeHidden();

  // mehrere Begriffe mit Anführungszeichen werden kombiniert, die in Anführungszeichen gesetzten müssen direkt nebeneinander stehen
  await search(page, '"Dürrenmatt Besuch"');
  await expect(page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item').first()).toContainText(/Dürrenmatt\s*[^a-zA-Z0-9]*\s*Besuch/i);
});

test('Suchschlitz Normdaten', async ({ page }) => {
  await page.goto('find');

  // Auswahl Normdaten über Autocomplete werden oberhalb des Suchschlitz angezeigt, im Suchschlitz können weitere Begriffe eingetragen werden
  await page.locator('.token-input-input-token').locator('input').pressSequentially('dürr');
  await expect(page.locator('.token-input-dropdown')).toBeVisible();
  await page.locator('.token-input-dropdown').getByRole('listitem').filter({ hasText: /^Dürrenmatt, Friedrich \(1921-1990\)$/ }).click({ timeout: 10000 });
  await expect(page.locator('.token-input-token')).toContainText('Dürrenmatt, Friedrich (1921-1990)');
  await page.locator('.token-input-input-token').locator('input').pressSequentially("Physiker");
  await expect(page.locator('.token-input-dropdown')).toBeVisible();
  await page.locator('.token-input-dropdown').getByRole('listitem').filter({ hasText: /Die Physiker \(Drama : 1962\)$/ }).click({ timeout: 10000 });
  await search(page, '1962');
  await expect(page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item').first()).toContainText('Physiker');
  await expect(page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item').first()).toContainText('Dürrenmatt');

  // Einschränkung auf einen Medientyp über die Facette; sie bleibt erhalten, wenn der Suchschlitz geleert wird
  await page.locator('#Medientypen').getByRole('link', { name: 'Gedrucktes' }).click();
  await waitForResults(page);
  await page.locator('.ctg-search-autocomplete-button > a').click();
  await expect(page.locator('.token-input-token')).toHaveCount(0);
  await waitForResults(page);
  await expect(page.locator('.active-facets')).toContainText('Gedrucktes');

  const elements = page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item');
  const elementsCount = await elements.count();

  for (let i = 0; i < elementsCount; i++) {
    const listItem = elements.nth(i);
    // Haupt-Icon prüfen; mehrteilige Titel haben ein zweites (graues) Icon, digitale die Variante bel-mage
    await expect(listItem.locator('.ctg-ri-icon').locator('span').first()).toHaveClass(/\bbel-mage?\b/);
  }

});


test('Suche während der Eingabe', async ({ page }) => {
  await page.goto('find');
  // ohne Suchbegriff alle Datensätze
  await expect(page.locator('.ctg-info-text')).toContainText('Treffer 1-25 von');
  await page.evaluate(() => { (window as any).instantSearchMarker = true; });

  // Treffer erscheinen schon beim Tippen, auch für Wortanfänge ("Hyperio" findet "Hyperion")
  await searchInput(page).pressSequentially('Hyperio', { delay: 50 });
  await expect(page).toHaveURL(/tx_find_find%5Bq%5D%5Bdefault%5D=Hyperio/);
  await waitForResults(page);
  await expect(page.locator('.ctg-result-list').nth(1).locator('.ctg-result-item').first()).toContainText(/Hyperion/i);

  // Facette auswählen, ohne die Seite neu zu laden
  await page.locator('#Medientypen').getByRole('link', { name: 'Gedrucktes' }).click();
  await expect(page.locator('.active-facets')).toContainText('Gedrucktes');
  await waitForResults(page);
  expect(await page.evaluate(() => (window as any).instantSearchMarker)).toBe(true);

  // Zurück-Button des Browsers stellt die vorige Trefferliste wieder her
  await page.goBack();
  await waitForResults(page);
  await expect(page).toHaveURL(/default%5D=Hyperio(&|$)/);
  await expect(page.getByRole('heading', { name: 'Aktive Facetten' })).toBeHidden();
  await expect(searchInput(page)).toHaveValue('Hyperio');
});

test('Suche nach ID', async ({ page }) => {
  await page.goto('find');
  // genau ein Treffer: Detailansicht
  await searchInput(page).fill('AK00393487');
  await page.getByRole('button', { name: 'Jetzt suchen' }).click();
  await expect(page).toHaveURL(/find\/opac\/id\/AK00393487/);
});

test('Suche ohne Feldsyntax', async ({ page }) => {
  // Doppelpunkt und unvollständige Operatoren führen nicht zu Fehlern
  for (const query of ['Titel: Untertitel', 'Kafka OR', '"Der Prozess']) {
    await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=' + encodeURIComponent(query));
    await expect(page.locator('.ctg-info-text')).toContainText('Treffer 1-25 von');
    await expect(page.locator('section.error')).toHaveCount(0);
  }
});

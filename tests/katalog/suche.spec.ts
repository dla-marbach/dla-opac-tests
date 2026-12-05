import { test, expect } from '@playwright/test';
import { filterChips, resultCount, resultItems, search, searchInput, suggestion, tile, waitForResults } from './instant-search';

// Ticket #5796
test('Suchschlitz Vorschläge', async ({ page }) => {
  await page.goto('katalog');

  // Beim Tippen erscheinen passende Namen und Werke als Chips unter dem Suchschlitz
  await searchInput(page).pressSequentially('dürr');
  await expect(suggestion(page, 'Dürrenmatt, Friedrich (1921-1990)')).toBeVisible();

  // auch zum letzten Wort, wenn der ganze Text keine Namen und Werke liefert
  await searchInput(page).pressSequentially(' kaf');
  await expect(suggestion(page, 'Kafka, Franz (1883-1924)')).toBeVisible();

  // per Tastatur: Pfeil runter springt auf den ersten Vorschlag, Enter übernimmt ihn in den Suchschlitz
  await searchInput(page).fill('');
  await searchInput(page).pressSequentially('kafka');
  await expect(suggestion(page, 'Kafka, Franz (1883-1924)')).toBeVisible();
  await searchInput(page).press('ArrowDown');
  await expect(page.locator('.ctg-hd-suggest-chip').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.token-input-token')).toHaveCount(1);
  await expect(searchInput(page)).toHaveValue('');
  await waitForResults(page);

  // Löschen der Sucheingaben über X (rechts im Suchschlitz): zurück zur Startseite des Katalogs
  await page.locator('.ctg-search-autocomplete-button > a').click();
  await expect(page.locator('.token-input-token')).toHaveCount(0);
  await expect(searchInput(page)).toHaveValue('');
  await expect(page).toHaveURL(/\/katalog\/?$/);
  await expect(page.locator('.ctg-search-autocomplete-button > a')).toBeHidden();

  // mehrere Begriffe werden mit "und" kombiniert (müssen beide im Treffer vorkommen)
  await search(page, 'dürrenmatt besuch film');
  await expect(resultItems(page).first()).toBeVisible();
  await expect(resultItems(page).filter({ hasText: /Besuch/i }).first()).toContainText('Dürrenmatt');
  await expect(resultItems(page).filter({ hasText: /Film/i }).first()).toBeVisible();

  // mehrere Begriffe mit Anführungszeichen werden kombiniert, die in Anführungszeichen gesetzten müssen direkt nebeneinander stehen
  await search(page, '"Dürrenmatt Besuch"');
  await expect(resultItems(page).first()).toContainText(/Dürrenmatt\s*[^a-zA-Z0-9]*\s*Besuch/i);
});

test('Suchschlitz Normdaten', async ({ page }) => {
  await page.goto('katalog');

  // ausgewählte Namen und Werke stehen als Chips im Suchschlitz, dahinter können weitere Begriffe eingetragen werden
  await searchInput(page).pressSequentially('dürr');
  await suggestion(page, 'Dürrenmatt, Friedrich (1921-1990)').click();
  await expect(page.locator('.token-input-token')).toContainText('Dürrenmatt, Friedrich (1921-1990)');
  await searchInput(page).pressSequentially('Physiker');
  // Werke: Titel mit Nachnamen
  await suggestion(page, 'Die Physiker (Drama : 1962)').click();
  await expect(page.locator('.token-input-token')).toHaveCount(2);
  await expect(page.locator('.token-input-token').nth(1)).toContainText('Die Physiker (Drama : 1962) · Dürrenmatt');
  await search(page, '1962');
  await expect(resultItems(page).first()).toContainText('Physiker');
  await expect(resultItems(page).first()).toContainText('Dürrenmatt');

  // Einschränkung auf einen Medientyp über die Facette; sie bleibt erhalten, wenn der Suchschlitz geleert wird
  await tile(page, 'Medientypen', 'Gedrucktes').click();
  await waitForResults(page);
  await page.locator('.ctg-search-autocomplete-button > a').click();
  await expect(page.locator('.token-input-token')).toHaveCount(0);
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Gedrucktes');

  const elements = resultItems(page);
  const elementsCount = await elements.count();

  for (let i = 0; i < elementsCount; i++) {
    const listItem = elements.nth(i);
    // Haupt-Icon prüfen; mehrteilige Titel haben ein zweites (graues) Icon, digitale die Variante bel-mage
    await expect(listItem.locator('.ctg-ri-icon').locator('span').first()).toHaveClass(/\bbel-mage?\b/);
  }

});


test('Suche während der Eingabe', async ({ page }) => {
  // Startseite des Katalogs: noch keine Treffer, Facetten als Einstieg
  await page.goto('katalog');
  await expect(tile(page, 'Medientypen', 'Gedrucktes')).toBeVisible();
  await expect(resultItems(page)).toHaveCount(0);
  await page.evaluate(() => { (window as any).instantSearchMarker = true; });

  // Treffer erscheinen schon beim Tippen, auch für Wortanfänge ("Hyperio" findet "Hyperion")
  await searchInput(page).pressSequentially('Hyperio', { delay: 50 });
  await expect(page).toHaveURL(/\/find\/?\?.*tx_find_find%5Bq%5D%5Bdefault%5D=Hyperio/);
  await waitForResults(page);
  await expect(resultItems(page).first()).toContainText(/Hyperion/i);
  await expect(resultCount(page)).toContainText('Treffer');

  // Facette auswählen, ohne die Seite neu zu laden
  await tile(page, 'Medientypen', 'Gedrucktes').click();
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Gedrucktes');
  expect(await page.evaluate(() => (window as any).instantSearchMarker)).toBe(true);

  // Zurück-Button des Browsers stellt die vorige Trefferliste wieder her
  await page.goBack();
  await waitForResults(page);
  await expect(page).toHaveURL(/default%5D=Hyperio(&|$)/);
  await expect(filterChips(page)).toHaveCount(0);
  await expect(searchInput(page)).toHaveValue('Hyperio');

  // und noch einmal zurück: Startseite, weiterhin ohne Neuladen
  await page.goBack();
  await expect(page).toHaveURL(/\/katalog\/?$/);
  await expect(searchInput(page)).toHaveValue('');
  await expect(resultItems(page).first()).toBeHidden();
  expect(await page.evaluate(() => (window as any).instantSearchMarker)).toBe(true);
});

test('Suche nach ID', async ({ page }) => {
  await page.goto('katalog');
  // genau ein Treffer: Detailansicht
  await searchInput(page).fill('AK00393487');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await expect(page).toHaveURL(/find\/opac\/id\/AK00393487/);
});

test('Suche ohne Feldsyntax', async ({ page }) => {
  // Doppelpunkt und unvollständige Operatoren führen nicht zu Fehlern
  for (const query of ['Titel: Untertitel', 'Kafka OR', '"Der Prozess']) {
    await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=' + encodeURIComponent(query));
    await expect(resultCount(page)).toContainText(/[\d.]+\s+Treffer/);
    await expect(page.locator('section.error')).toHaveCount(0);
  }
});

test('Erweiterte Suche', async ({ page }) => {
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=Kafka');

  // Felder der erweiterten Suche wirken sofort als Filter und erscheinen als Chips
  await page.getByRole('button', { name: 'Erweiterte Suche' }).click();
  const row = page.locator('.ctg-hd-extended-row').first();
  await row.locator('select').selectOption({ label: 'Titel' });
  await row.locator('input').pressSequentially('Prozess', { delay: 50 });
  await expect(page).toHaveURL(/tx_find_find%5Bq%5D%5Btitle%5D=Prozess/);
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Prozess');

  // Weitertippen im Suchschlitz behält das Feld
  // Cursor ans Ende (die Taste Ende tut das unter macOS nicht)
  await searchInput(page).evaluate((el: HTMLInputElement) => {
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  });
  await searchInput(page).pressSequentially(' Franz', { delay: 50 });
  await expect(page).toHaveURL(/default%5D=Kafka(\+|%20)Franz/);
  await waitForResults(page);
  await expect(page).toHaveURL(/tx_find_find%5Bq%5D%5Btitle%5D=Prozess/);

  // Chip entfernen leert das Feld
  await filterChips(page).locator('.ctg-chip').filter({ hasText: 'Prozess' }).getByRole('link').click();
  await waitForResults(page);
  await expect(row.locator('input')).toHaveValue('');
});

import { test, expect } from '@playwright/test';
import { featuredCard, filterChips, resultCount, resultItems, search, searchInput, tile, waitForResults } from './instant-search';

// Ticket #5796
test('Suchschlitz', async ({ page }) => {
  await page.goto('katalog');

  // Beim Tippen erscheint die Trefferliste ohne Neuladen der Seite
  await searchInput(page).pressSequentially('kafka');
  await expect(page).toHaveURL(/\/find\/?\?/);
  await waitForResults(page);
  await expect(resultItems(page).first()).toBeVisible();

  // Löschen der Sucheingaben über X (rechts im Suchschlitz): zurück zur Startseite des Katalogs
  await page.locator('.ctg-search-autocomplete-button > a').click();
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

test('Leere Suche', async ({ page }) => {
  // Lupe ohne Suchbegriff auf der Startseite: Trefferliste aller Datensätze (z.B. für den Download)
  await page.goto('katalog');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await expect(page).toHaveURL(/\/find\/?\?tx_find_find%5Bq%5D%5Bdefault%5D=$/);
  await waitForResults(page);
  await expect(resultItems(page).first()).toBeVisible();
  await expect(page.locator('.dataservice-search-download')).toBeVisible();

  // Zurück zur Startseite und wieder vor zu allen Datensätzen, ohne Neuladen
  await page.goBack();
  await expect(page).toHaveURL(/\/katalog\/?$/);
  await expect(resultItems(page).first()).toBeHidden();
  await page.goForward();
  await waitForResults(page);
  await expect(resultItems(page).first()).toBeVisible();

  // Leeren des Suchfelds (X) führt weiterhin zur Startseite. Die Suche beim Tippen startet verzögert: erst auf die
  // Trefferliste für kafka warten, sonst leert X das Feld vorher und die URL bleibt bei der Liste aller Datensätze
  await searchInput(page).pressSequentially('kafka');
  await expect(page).toHaveURL(/tx_find_find%5Bq%5D%5Bdefault%5D=kafka/);
  await waitForResults(page);
  await page.locator('.ctg-search-autocomplete-button > a').click();
  await expect(page).toHaveURL(/\/katalog\/?$/);

  // auf der Trefferliste ebenso: Absenden ohne Suchbegriff zeigt alle Datensätze
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=kafka');
  await searchInput(page).fill('');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await expect(page).toHaveURL(/\/find\/?\?tx_find_find%5Bq%5D%5Bdefault%5D=$/);
  await waitForResults(page);
  await expect(resultItems(page).first()).toBeVisible();
});

test('Pfeiltasten im Suchschlitz', async ({ page }) => {
  // Hoch und Runter scrollen die Seite, sobald der Cursor am Anfang bzw. Ende steht (im einzeiligen Feld sonst ohne
  // Wirkung); steht der Cursor dazwischen, bleibt das Verhalten des Textfelds (Cursor an den Anfang bzw. das Ende)
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=kafka');
  await waitForResults(page);
  const scrollY = () => page.evaluate(() => window.scrollY);
  const input = searchInput(page);
  const caret = (position: number) => input.evaluate((element: HTMLInputElement, at) => element.setSelectionRange(at, at), position);
  await input.focus();
  await caret(5);
  await input.press('ArrowDown');
  await input.press('ArrowDown');
  await expect.poll(scrollY).toBe(80);
  await expect(input).toBeFocused();

  await caret(2);
  await input.press('ArrowUp');
  expect(await scrollY()).toBe(80);
  await input.press('ArrowUp');
  await expect.poll(scrollY).toBe(40);
  await expect(input).toHaveValue('kafka');
});

test('Suchschlitz Normdaten', async ({ page }) => {
  // "Tipp: Relevante Namen & Werke": Namen und Werke in zwei Spalten, zunächst je zwei Karten
  await page.goto('katalog');
  await search(page, 'Dürrenmatt Physiker');
  // Spalten ohne sichtbare Überschrift, die Listen sind für Screenreader beschriftet
  const names = page.locator('.ctg-featured-column').filter({ has: page.getByRole('list', { name: 'Namen', exact: true }) });
  await expect(names.locator('.ctg-featured-card:visible')).toHaveCount(2);
  await names.getByRole('button', { name: 'mehr zeigen' }).click();
  await expect(names.locator('.ctg-featured-card:visible')).toHaveCount(6);

  // Filter auf genau einen Namen wie bei einer Facette: Filter-Chip, der Suchbegriff bleibt
  await featuredCard(page, 'Dürrenmatt, Friedrich (1921-1990)').getByRole('link', { name: /^Nach dieser Person filtern/ }).click();
  await waitForResults(page);
  await expect(searchInput(page)).toHaveValue('Dürrenmatt Physiker');
  await expect(filterChips(page)).toContainText('Person: Dürrenmatt, Friedrich (1921-1990)');
  await expect(page).toHaveURL(/Normdatum%5D%5BPE00000565%5D=1/);
  // Seitentitel: Suchbegriff und Filter
  await expect(page).toHaveTitle('Katalog: Dürrenmatt Physiker · Person: Dürrenmatt, Friedrich (1921-1990) - DLA Marbach');

  // weiteres Werk dazu (Titel mit Namen), Begriffe im Suchschlitz schränken weiter ein
  await featuredCard(page, 'Dürrenmatt, Friedrich (1921-1990). Die Physiker (Drama : 1962)').getByRole('link', { name: /^Nach diesem Werk filtern/ }).click();
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Werk: Dürrenmatt, Friedrich (1921-1990). Die Physiker (Drama : 1962)');
  await search(page, '1962');
  await expect(resultItems(page).first()).toContainText('Physiker');
  await expect(resultItems(page).first()).toContainText('Dürrenmatt');

  // Einschränkung auf einen Medientyp über die Facette; Filter bleiben erhalten, wenn der Suchschlitz geleert wird
  await tile(page, 'Medientypen', 'Gedrucktes').click();
  await waitForResults(page);
  await page.locator('.ctg-search-autocomplete-button > a').click();
  await waitForResults(page);
  await expect(searchInput(page)).toHaveValue('');
  await expect(filterChips(page)).toContainText('Gedrucktes');
  await expect(filterChips(page)).toContainText('Person: Dürrenmatt');

  const elements = resultItems(page);
  const elementsCount = await elements.count();

  for (let i = 0; i < elementsCount; i++) {
    const listItem = elements.nth(i);
    // Haupt-Icon prüfen; mehrteilige Titel haben ein zweites (graues) Icon, digitale die Variante bel-mage
    await expect(listItem.locator('.ctg-ri-icon').locator('span').first()).toHaveClass(/\bbel-mage?\b/);
  }

});

test('Alte Links mit Namen und Werken im Suchtext', async ({ page }) => {
  // früher standen ausgewählte Namen und Werke als searchEntity_id_mv:ID im Suchtext, jetzt als Filter
  await page.goto('find/?tx_find_find%5Bq%5D%5Bdefault%5D=searchEntity_id_mv%3APE00000565%20Physiker');
  await expect(page).toHaveURL(/Normdatum%5D%5BPE00000565%5D=1/);
  await waitForResults(page);
  await expect(searchInput(page)).toHaveValue('Physiker');
  await expect(filterChips(page)).toContainText('Person: Dürrenmatt, Friedrich (1921-1990)');

  // Filter über den Chip aufheben, der Suchtext bleibt
  await filterChips(page).locator('.ctg-chip a').click();
  await waitForResults(page);
  await expect(filterChips(page)).toHaveCount(0);
  await expect(page).not.toHaveURL(/Normdatum/);
  await expect(searchInput(page)).toHaveValue('Physiker');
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
  await expect(page).toHaveTitle('Katalog: Hyperio - DLA Marbach');

  // Facette auswählen, ohne die Seite neu zu laden; der Seitentitel nennt den Filter
  await tile(page, 'Medientypen', 'Gedrucktes').click();
  await waitForResults(page);
  await expect(filterChips(page)).toContainText('Gedrucktes');
  await expect(page).toHaveTitle('Katalog: Hyperio · Medientyp: Gedrucktes - DLA Marbach');
  expect(await page.evaluate(() => (window as any).instantSearchMarker)).toBe(true);

  // Zurück-Button des Browsers stellt die vorige Trefferliste wieder her
  await page.goBack();
  await waitForResults(page);
  await expect(page).toHaveURL(/default%5D=Hyperio(&|$)/);
  await expect(filterChips(page)).toHaveCount(0);
  await expect(searchInput(page)).toHaveValue('Hyperio');
  await expect(page).toHaveTitle('Katalog: Hyperio - DLA Marbach');

  // und noch einmal zurück: Startseite, weiterhin ohne Neuladen
  await page.goBack();
  await expect(page).toHaveURL(/\/katalog\/?$/);
  await expect(searchInput(page)).toHaveValue('');
  await expect(resultItems(page).first()).toBeHidden();
  await expect(page).toHaveTitle('Katalog - DLA Marbach');
  expect(await page.evaluate(() => (window as any).instantSearchMarker)).toBe(true);
});

test('Wortergänzung im Suchschlitz', async ({ page }) => {
  await page.goto('katalog');
  const ghost = page.locator('.ctg-ghost-rest');

  // grau ergänzter Rest des letzten Worts, Tab übernimmt ihn und sucht
  await searchInput(page).pressSequentially('Schachn', { delay: 50 });
  await expect(ghost).toBeVisible();
  await expect(ghost).toHaveText('ovelle');
  await searchInput(page).press('Tab');
  await expect(searchInput(page)).toHaveValue('Schachnovelle');
  await expect(searchInput(page)).toBeFocused();
  await expect(ghost).toBeHidden();
  await expect(page).toHaveURL(/default%5D=Schachnovelle/);

  // Escape blendet die Ergänzung aus, Tab wechselt dann wie gewohnt zum nächsten Element
  await searchInput(page).press('End');
  await searchInput(page).pressSequentially(' Zwe', { delay: 50 });
  await expect(ghost).toBeVisible();
  await searchInput(page).press('Escape');
  await expect(ghost).toBeHidden();
  await searchInput(page).press('Tab');
  await expect(searchInput(page)).not.toBeFocused();
  await expect(searchInput(page)).toHaveValue('Schachnovelle Zwe');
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

  // weiteres Feld: X entfernt nur diese Zeile
  await page.getByRole('button', { name: 'Feld hinzufügen' }).click();
  await expect(page.locator('.ctg-hd-extended-row')).toHaveCount(2);
  await page.locator('.ctg-hd-extended-row').nth(1).getByRole('button', { name: 'Feld entfernen' }).click();
  await expect(page.locator('.ctg-hd-extended-row')).toHaveCount(1);

  // X des einzigen Felds leert die erweiterte Suche und schließt sie
  await row.locator('select').selectOption({ label: 'Titel' });
  await row.locator('input').pressSequentially('Prozess', { delay: 50 });
  await expect(page).toHaveURL(/tx_find_find%5Bq%5D%5Btitle%5D=Prozess/);
  await waitForResults(page);
  await row.getByRole('button', { name: 'Erweiterte Suche leeren und schließen' }).click();
  await waitForResults(page);
  await expect(page.locator('.ctg-hd-extended')).toBeHidden();
  await expect(page).not.toHaveURL(/%5Btitle%5D=/);
  await expect(page.getByRole('button', { name: 'Erweiterte Suche' })).toBeFocused();
});

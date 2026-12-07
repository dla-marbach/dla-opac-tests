import { test, expect } from '@playwright/test';
import { filterChips, resultItems, search, searchInput, tile, waitForResults } from './instant-search';

/** Leiste der Detailansicht mit Suchkontext (Zurück zur Ergebnisliste, Position, Blättern, Suche und Filter) */
function detailContext(page) {
  return page.locator('.ctg-detail-context');
}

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

  // Wechsel von Trefferliste in Detailansicht und wieder zurück („Ergebnisliste“ geht im Verlauf zurück)
  await page.locator('#tx_find a[href*="/find/opac/id/HS00592439"]:visible').first().click();
  await expect(page.locator('h1')).toContainText('Benn, Gottfried an Benn, Ilse [Briefe]');
  await page.getByRole('link', { name: 'Ergebnisliste' }).click();
  await expect(resultItems(page).first()).toBeVisible();
  await expect(searchInput(page)).toHaveValue('Gottfried Benn an Ilse Benn');

  // Vor-Button des Browsers
  await page.goForward();
  await expect(page.locator('h1')).toContainText('Benn, Gottfried an Benn, Ilse [Briefe]');
  await expect(detailContext(page)).toContainText('Treffer');

  // Links innerhalb der Detailansicht von Titel- und Normdaten anklickbar
  await page.getByRole('link', { name: 'Benn, Gottfried (1886-1956) [Verfasser/in]' }).click();
  await expect(page.locator('h1')).toContainText('Benn, Gottfried (1886-1956)');
  await page.goBack();
});

test('Blättern Detailseiten', async ({ page }) => {
  // Detailseiten und Blättern per GET (bisher POST: „Formular erneut senden?“ bei Zurück/Vor)
  const posts: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.method() !== 'GET') {
      posts.push(request.url());
    }
  });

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

    // Zurück/Vor und Neuladen behalten die Position
    await page.goBack();
    await expect(page.locator('.ctg-info-text')).toContainText("Treffer " + (Number(nummer) + 1));
    await page.reload();
    await expect(page.locator('.ctg-info-text')).toContainText("Treffer " + (Number(nummer) + 1));
    await page.goForward();
    await expect(page.locator('h1')).toContainText(ueberschrift);
    await expect(page.locator('.ctg-info-text')).toContainText("Treffer " + nummer);
  }
  expect(posts).toEqual([]);

  // Home-Button führt zur Startseite des Katalogs
  await page.locator('.icon.bel-haus').click({ timeout: 10000 });
  await expect(page).toHaveURL(new RegExp('/katalog/?$'));
  await expect(searchInput(page)).toHaveValue('');
  await expect(resultItems(page)).toHaveCount(0);
});

test('Zurück zur Ergebnisliste nach Mehr laden', async ({ page }) => {
  await page.goto('katalog');
  await search(page, 'Gottfried Benn an Ilse Benn');
  await page.getByRole('button', { name: 'Mehr laden' }).click();
  await expect(resultItems(page)).toHaveCount(50);

  // Treffer 31 öffnen und zweimal weiterblättern
  const titel = await resultItems(page).nth(30).locator('h2').innerText();
  await resultItems(page).nth(30).locator('h2 a').click();
  await expect(detailContext(page)).toContainText('Treffer 31 von');
  await expect(detailContext(page)).toContainText('Suche: Gottfried Benn an Ilse Benn');
  await page.locator('a[title^="nächster Treffer:"]').click();
  await expect(detailContext(page)).toContainText('Treffer 32 von');
  await page.locator('a[title^="nächster Treffer:"]').click();
  await expect(detailContext(page)).toContainText('Treffer 33 von');

  // „Zurück zur Ergebnisliste“: alle 50 Treffer, Treffer 31 wieder im sichtbaren Bereich
  await detailContext(page).getByRole('link', { name: 'Ergebnisliste' }).click();
  await expect(page).not.toHaveURL(/\/opac\/id\//);
  await expect(resultItems(page)).toHaveCount(50);
  await expect(resultItems(page).nth(30).locator('h2')).toHaveText(titel);
  await expect(resultItems(page).nth(30)).toBeInViewport();
});

test('Suchkontext Detailseite', async ({ page }) => {
  await page.goto('katalog');
  await search(page, 'Kafka');
  await tile(page, 'Medientypen', 'Gedrucktes').click();
  await waitForResults(page);
  await resultItems(page).first().locator('h2 a').click();
  await expect(page).toHaveURL(/\/opac\/id\//);

  // Suchbegriff und Filter der Trefferliste
  await expect(detailContext(page)).toContainText('Treffer 1 von');
  await expect(detailContext(page).locator('.ctg-detail-query')).toContainText('Kafka');
  await expect(detailContext(page).locator('.ctg-detail-query')).toContainText('Gedrucktes');
  await expect(searchInput(page)).toHaveValue('Kafka');

  // Neue Suche von der Detailseite behält den Filter wie auf der Trefferliste
  await searchInput(page).fill('Kafka Prozess');
  await searchInput(page).press('Enter');
  await waitForResults(page);
  await expect(searchInput(page)).toHaveValue('Kafka Prozess');
  await expect(filterChips(page)).toContainText('Gedrucktes');

  // Direkt aufgerufene Detailseite: ohne Suchkontext
  const detail = await resultItems(page).first().locator('h2 a').getAttribute('href');
  await page.goto(detail!);
  await expect(page.locator('h1')).toBeVisible();
  await expect(detailContext(page)).toBeHidden();
  await expect(searchInput(page)).toHaveValue('');
});

test('Zurück zur Ergebnisliste nach Sprung zum digitalen Objekt', async ({ page }) => {
  await page.goto('katalog');
  await search(page, 'Kracauer Klebemappe');
  await page.locator('ol.ctg-result-list h2 a[href*="BF00043378"]').click();
  await expect(detailContext(page)).toContainText('Treffer');

  // Vorschaubild springt zum Anker #digitales-objekt (eigener History-Eintrag)
  await page.locator('.dla-teaser-jump').click();
  await expect(page).toHaveURL(/#digitales-objekt$/);

  await detailContext(page).getByRole('link', { name: 'Ergebnisliste' }).click();
  await expect(page).not.toHaveURL(/\/opac\/id\//);
  await expect(resultItems(page).first()).toBeVisible();
  await expect(searchInput(page)).toHaveValue('Kracauer Klebemappe');
});

test('Ältere Links mit Suchkontext', async ({ page }) => {
  // Position des Treffers in der Trefferliste ermitteln
  await page.goto('katalog');
  await search(page, 'Gottfried Benn an Ilse Benn');
  const hrefs = await resultItems(page).locator('h2 a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  const position = hrefs.findIndex((href) => href?.includes('HS00592439')) + 1;
  expect(position).toBeGreaterThan(0);

  // Detailseite mit der Suche in der Anfrage (wie früher per POST): Leiste direkt, Blättern behält die Suche
  await page.goto('find/opac/id/HS00592439/?tx_find_find%5BunderlyingQuery%5D%5Bq%5D%5Bdefault%5D=Gottfried%20Benn%20an%20Ilse%20Benn'
    + `&tx_find_find%5BunderlyingQuery%5D%5Bposition%5D=${position}`);
  await expect(detailContext(page)).toContainText(`Treffer ${position} von`);
  await page.locator('a[title^="nächster Treffer:"]').click();
  await expect(detailContext(page)).toContainText(`Treffer ${position + 1} von`);
  await expect(detailContext(page)).toContainText('Suche: Gottfried Benn an Ilse Benn');

  // ohne Trefferliste im Verlauf führt der Link zur Trefferliste
  await detailContext(page).getByRole('link', { name: 'Ergebnisliste' }).click();
  await expect(page).not.toHaveURL(/\/opac\/id\//);
  await expect(resultItems(page).first()).toBeVisible();
  await expect(searchInput(page)).toHaveValue('Gottfried Benn an Ilse Benn');
});

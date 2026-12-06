import { expect, Page } from '@playwright/test';

/**
 * Die Trefferliste tauscht Treffer und Facetten ohne Neuladen der Seite aus (Instant Search). Während des Nachladens
 * trägt #content-area das Attribut aria-busy; waitForLoadState('networkidle') wartet darauf nicht.
 */
export async function waitForResults(page: Page) {
  await expect(page.locator('#content-area[aria-busy]')).toHaveCount(0, { timeout: 20000 });
}

/** Suchschlitz */
export function searchInput(page: Page) {
  return page.locator('.searchForm .inputType-text');
}

/** Suchbegriff eingeben, absenden und auf die Trefferliste warten */
export async function search(page: Page, text: string) {
  await searchInput(page).fill(text);
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await waitForResults(page);
}

/** Treffer der Trefferliste (ohne die Karten „Tipp: Relevante Namen & Werke“ darüber) */
export function resultItems(page: Page) {
  return page.locator('ol.ctg-result-list .ctg-result-item');
}

/** Trefferzahl in der Werkzeugzeile über der Trefferliste („43.710 Treffer“) */
export function resultCount(page: Page) {
  return page.locator('.ctg-toolbar .ctg-info-text');
}

/** Aktive Filter als Chips in der Werkzeugzeile (mit „alle Filter aufheben“ ab zwei Filtern) */
export function filterChips(page: Page) {
  return page.locator('.ctg-filter-chips');
}

/** Kachel einer Facette mit Icons, z.B. tile(page, 'Medientypen', 'Gedrucktes') (Tooltip „Gedrucktes (1.234 Treffer)“) */
export function tile(page: Page, facet: string, label: string) {
  return page.locator(`#${facet} .ctg-tile-link[aria-label^="${label} ("]`);
}

/** Karte im Kasten „Tipp: Relevante Namen & Werke“ über der Trefferliste */
export function featuredCard(page: Page, text: string | RegExp) {
  return page.locator('.ctg-featured-card').filter({ has: page.locator('.ctg-featured-link', { hasText: text }) });
}

/** Sortierung wählen (Kasten in der Werkzeugzeile öffnet die Optionen als Links) */
export async function sortBy(page: Page, label: string) {
  await page.locator('.ctg-sort summary').click();
  await page.locator('.ctg-sort-menu').getByRole('link', { name: label, exact: true }).click();
}

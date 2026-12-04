import { expect, Page } from '@playwright/test';

/**
 * Die Trefferliste tauscht Treffer und Facetten ohne Neuladen der Seite aus (Instant Search). Während des Nachladens
 * trägt #content-area das Attribut aria-busy; waitForLoadState('networkidle') wartet darauf nicht.
 */
export async function waitForResults(page: Page) {
  await expect(page.locator('#content-area[aria-busy]')).toHaveCount(0, { timeout: 20000 });
}

/** Suchschlitz (Text ohne Auswahl aus der Autovervollständigung) */
export function searchInput(page: Page) {
  return page.locator('.token-input-input-token input');
}

/** Suchbegriff eingeben, absenden und auf die Trefferliste warten */
export async function search(page: Page, text: string) {
  await searchInput(page).fill(text);
  await page.getByRole('button', { name: 'Jetzt suchen' }).click();
  await waitForResults(page);
}

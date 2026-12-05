import { test, expect } from '@playwright/test';

test('Bestandsübersicht', async ({ page }) => {

  // Man gelangt zur Bestandsübersicht über einen Einstieg auf der Startseite des Katalogs
  await page.goto('katalog');
  // Teaser „Bestandsübersicht: Nachlässe und Sammlungen“ (verlinkt ist nur „Nachlässe und Sammlungen“)
  await page.getByRole('link', { name: /Bestandsübersicht|Nachlässe und Sammlungen/ }).first().click();
  await expect(page.getByRole('textbox', { name: 'Suche in der Bestandsübersicht' })).toBeVisible();
  
  // Eingabe Begriff Suchschlitz, bewirkt Aufklappen der ersten Hierarchie-Ebene,
  // von dort gelangt man auf die tieferen Hierarchie-Ebenen bis der Suchbegriff angezeigt wird
  await page.getByRole('textbox', { name: 'Suche in der Bestandsübersicht' }).pressSequentially('kafka');
  await page.waitForTimeout(1000);
  await page.locator('#PE00001005').locator('span.icon.bel-pfeil-u01').click();
  await page.locator('#BF00013240').locator('span.icon.bel-pfeil-u01').click();
  await expect(page.locator('#BF00013127')).toContainText('Sammlung, Handschriften [D:Kafka, Franz°Weltsch]');

  // mit dem Lupensymbol wird die Suche nach Treffern ausgelöst
  const page1Promise = page.waitForEvent('popup');
  await page.locator('#BF00013127').locator('span.icon.bel-lupe').click();
  const page1 = await page1Promise;
  await expect(page1.locator('ol.ctg-result-list')).toContainText('D:Kafka, Franz°Weltsch');

});

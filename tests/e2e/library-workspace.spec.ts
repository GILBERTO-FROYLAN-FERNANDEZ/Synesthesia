import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('Library filters real projects and reopens saved compositions', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByRole('button', { name: 'Use Sample' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-state')).toHaveText('Saved');
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Compositions', exact: true }).click();
  const compositions = page.getByRole('list', { name: 'Compositions' });
  await expect(compositions.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search projects' }).fill('does not exist');
  await expect(page.getByText('No projects found.', { exact: false })).toBeVisible();
  await page.getByRole('searchbox').fill('Sample');
  await expect(compositions.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Motion Clips', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Motion Clips' }).getByRole('listitem')).toHaveCount(
    1,
  );
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.screenshot({ path: 'test-results/library-projects.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: 'test-results/library-mobile.png', fullPage: true });
  await compositions.getByRole('button', { name: /^Open / }).click();
  await expect(page.getByTestId('save-state')).toHaveText('Saved');
});

test('built-in presets copy, export, import and apply with their original settings', async ({
  page,
}) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Presets', exact: true }).click();
  await page.getByRole('button', { name: 'Built-in', exact: true }).click();
  await expect(
    page.getByRole('region', { name: /My Presets and/ }).getByRole('listitem'),
  ).toHaveCount(7);
  await page.getByRole('button', { name: 'More actions for Still Water' }).click();
  await page.getByRole('menuitem', { name: 'Save a copy to My Presets' }).click();
  await expect(page.getByText('Saved a copy of “Still Water”.')).toBeVisible();
  await page.getByRole('searchbox').fill('Rain');
  await page.getByRole('button', { name: 'More actions for Rain Ripples' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Export preset' }).click();
  const download = await downloading;
  const buffer = readFileSync(await download.path());
  const exported = JSON.parse(buffer.toString()) as { settings: { visual: { mapping: string } } };
  expect(exported.settings.visual.mapping).toBe('ripples');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import preset file' }).click();
  await (
    await chooser
  ).setFiles({ name: 'rain.sppreset.json', mimeType: 'application/json', buffer });
  await expect(page.getByText('Imported “Rain Ripples”.')).toBeVisible();
  await page.screenshot({ path: 'test-results/library-presets.png', fullPage: true });
  await page.getByRole('button', { name: 'Use in Perform' }).click();
  await expect(page.getByLabel('Visual Material')).toHaveValue('water');
  await expect(page.getByLabel('Saved preset')).toHaveValue(/.+/);
  await expect(page.getByText(/Katie grid preset: visual and sensitivity/)).toBeVisible();
});

import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** A still canvas instead of a camera, so Live Motion opens without hardware. */
async function fakeCamera(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: () => {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 180;
        const context = canvas.getContext('2d')!;
        const stream = canvas.captureStream(30);
        requestAnimationFrame(() => context.fillRect(0, 0, 320, 180));
        return Promise.resolve(stream);
      },
    });
  });
}

async function cardAction(page: Page, region: string, name: string, action: string) {
  const section = page.getByRole('region', { name: region });
  await section.getByRole('button', { name: `More actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

test('the Preset Library: browse, copy, export, import and open in Live Motion', async ({
  page,
}) => {
  await fakeCamera(page);
  await page.goto('./#/');

  const library = page.getByRole('region', { name: 'Preset Library' });
  const myPresets = page.getByRole('region', { name: 'My Presets' });
  await expect(library.getByRole('listitem')).toHaveCount(7);
  const rain = library.getByRole('listitem').filter({ hasText: 'Rain Ripples' });
  await expect(rain.getByText('Glass · Strike · 4 × 4 zones')).toBeVisible();
  await expect(rain.locator('[data-mapping="ripples"]')).toBeVisible();

  // Save a copy to My Presets.
  await cardAction(page, 'Preset Library', 'Rain Ripples', 'Save to My Presets');
  await expect(library.getByRole('status')).toHaveText('Saved “Rain Ripples” to My Presets.');
  await expect(myPresets.getByRole('heading', { name: 'Rain Ripples' })).toBeVisible();

  // Export it as a file, in the personal preset format.
  const download = page.waitForEvent('download');
  await cardAction(page, 'My Presets', 'Rain Ripples', 'Export file');
  const file = await download;
  expect(file.suggestedFilename()).toBe('Rain-Ripples.sppreset.json');
  const exported = JSON.parse(await readFile(await file.path(), 'utf8')) as Record<string, unknown>;
  expect(exported).toMatchObject({ format: 'sp-motion-preset', version: 1, name: 'Rain Ripples' });

  // Import a preset file someone shared.
  const shared = { ...exported, name: 'Shared by Gilberto' };
  const chooser = page.waitForEvent('filechooser');
  await library.getByRole('button', { name: 'Import preset file' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'shared.sppreset.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(shared)),
  });
  await expect(library.getByRole('status')).toHaveText('Added “Shared by Gilberto” to My Presets.');
  await expect(myPresets.getByRole('heading', { name: 'Shared by Gilberto' })).toBeVisible();

  // Something that isn't a preset is refused.
  const chooser2 = page.waitForEvent('filechooser');
  await library.getByRole('button', { name: 'Import preset file' }).click();
  await (
    await chooser2
  ).setFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello":"world"}'),
  });
  await expect(library.getByRole('alert')).toHaveText("This file isn't a Synesthesia preset.");

  // Open a library preset: Live Motion starts with its settings.
  await library.getByRole('link', { name: /Honey Bells/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Honey Bells' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Strike', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('radio', { name: 'Bell', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // Live Motion's picker offers the library alongside personal presets.
  await page.goto('./#/studio/live');
  const picker = page.getByRole('region', { name: 'My Presets' }).getByLabel('Saved preset');
  await picker.selectOption({ label: 'Big Gestures' });
  await page
    .getByRole('region', { name: 'My Presets' })
    .getByRole('button', { name: 'Apply', exact: true })
    .click();
  await expect(page.getByRole('radio', { name: '2 × 2', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(picker.locator('optgroup')).toHaveCount(2);
});

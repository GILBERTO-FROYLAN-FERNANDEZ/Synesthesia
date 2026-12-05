import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--enable-unsafe-swiftshader',
    ],
  },
});

test('saves a current preset, reopens it in Perform, and includes it in backup', async ({
  page,
}) => {
  await page.goto('./#/perform');
  await page.getByLabel('Visual Material').selectOption('honey');
  await page.getByLabel('Sound Material').selectOption('pulse');
  await page.getByRole('button', { name: 'Save current settings' }).click();
  await page
    .getByRole('dialog', { name: 'Save preset' })
    .getByRole('textbox', { name: 'Preset name' })
    .fill('Golden pulse');
  await page
    .getByRole('dialog', { name: 'Save preset' })
    .getByRole('button', { name: 'Save preset' })
    .click();
  await expect(page.getByText('Saved “Golden pulse”.')).toBeVisible();

  await page.goto('./#/');
  await page.getByRole('button', { name: 'Presets', exact: true }).click();
  await page.getByRole('button', { name: 'My Presets', exact: true }).click();
  const presets = page.getByRole('region', { name: /My Presets/ });
  await expect(presets).toContainText('Golden pulse');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Library actions' }).click();
  await page.getByRole('menuitem', { name: 'Back up everything' }).click();
  const backup = await download;
  const files = unzipSync(new Uint8Array(readFileSync(await backup.path())));
  expect(Object.keys(files).filter((name) => name.startsWith('presets/'))).toHaveLength(1);

  await presets.getByRole('button', { name: 'More actions for Golden pulse' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Delete “Golden pulse”?' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(presets).not.toContainText('Golden pulse');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Library actions' }).click();
  await page.getByRole('menuitem', { name: 'Restore from backup' }).click();
  await (
    await chooser
  ).setFiles({
    name: backup.suggestedFilename(),
    mimeType: 'application/zip',
    buffer: readFileSync(await backup.path()),
  });
  await page
    .getByRole('dialog', { name: 'Restore from backup?' })
    .getByRole('button', { name: 'Restore' })
    .click();
  await expect(presets).toContainText('Golden pulse');

  await presets.getByRole('button', { name: 'Use in Perform' }).click();
  await expect(page.getByLabel('Visual Material')).toHaveValue('honey');
  await expect(page.getByLabel('Sound Material')).toHaveValue('pulse');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await expect(page.getByLabel('Saved preset')).toContainText('Golden pulse');
  await expect(page.getByText('Honey visual · Movement Notes')).toBeVisible();
  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  await page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Sound Materials' }).click();
  await expect(page.getByText('Honey visual · Pulse sound')).toBeVisible();
  const livePresets = page.getByRole('region', { name: 'My Presets' });
  const select = await livePresets.getByLabel('Saved preset').boundingBox();
  const apply = await livePresets.getByRole('button', { name: 'Apply' }).boundingBox();
  const panel = await livePresets.boundingBox();
  expect(select && apply && panel).toBeTruthy();
  expect(select!.x + select!.width).toBeLessThanOrEqual(panel!.x + panel!.width);
  expect(apply!.y).toBeGreaterThanOrEqual(select!.y + select!.height);
});

test('Studio saves and reapplies a visual response preset as one editable change', async ({
  page,
}) => {
  await page.goto('./#/studio');
  await page.getByRole('button', { name: 'Use Sample' }).click();
  await page.getByRole('button', { name: /^Ripple Make waves/ }).click();
  await page.getByRole('button', { name: 'Save current settings' }).click();
  await page
    .getByRole('dialog', { name: 'Save preset' })
    .getByRole('textbox', { name: 'Preset name' })
    .fill('Studio ripple');
  await page
    .getByRole('dialog', { name: 'Save preset' })
    .getByRole('button', { name: 'Save preset' })
    .click();
  await page.getByRole('button', { name: /^Push Move what's there/ }).click();
  await page.getByLabel('Saved preset').selectOption({ label: 'Studio ripple' });
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Ripple Make waves/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: /^Push Move what's there/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('reads Katie version-one grid presets without replacing their grid data', async ({ page }) => {
  await page.goto('./#/');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('synesthesia');
        request.onerror = () =>
          reject(request.error ?? new Error('Could not open preset database'));
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('settings', 'readwrite');
          tx.objectStore('settings').put(
            {
              id: 'katie-grid',
              preset: {
                format: 'sp-motion-preset',
                version: 1,
                name: 'Katie grid',
                settings: {
                  visual: {
                    materialId: 'water',
                    materialVersion: 1,
                    mapping: 'ripples',
                    properties: {},
                  },
                  soundGrid: {
                    size: 1,
                    mode: 'both',
                    voice: 'glass',
                    scale: 'pentatonic',
                    root: 60,
                    volume: 0.7,
                    response: 0.5,
                  },
                  sensitivity: 0.5,
                },
              },
            },
            'motion-preset:katie-grid',
          );
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error ?? new Error('Could not save Katie preset'));
        };
      }),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Presets', exact: true }).click();
  await page.getByRole('button', { name: 'My Presets', exact: true }).click();
  await expect(page.getByRole('region', { name: /My Presets/ })).toContainText('Katie grid');
  await page.getByRole('button', { name: 'Use in Perform' }).click();
  await expect(page.getByLabel('Saved preset')).toContainText('Katie grid');
  await expect(
    page.getByText('This preset includes Movement Notes settings. Perform can play them after you enable sound.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Movement Notes' })).toBeChecked();
});

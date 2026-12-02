import { expect, test } from '@playwright/test';

test('live tracking reflects camera position and velocity to match the mirrored preview', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const observed: { flowX: number; flowY: number; centroidX: number }[] = [];
    Object.assign(window, { observedLiveMotion: observed });
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener(
          'message',
          ({
            data,
          }: MessageEvent<{
            frame?: { features: { flowX: number; flowY: number; centroidX: number } };
          }>) => {
            if (data.frame?.features) {
              const { flowX, flowY, centroidX } = data.frame.features;
              if (Math.abs(flowX) > 0.01) observed.push({ flowX, flowY, centroidX });
            }
          },
        );
      }
    };
    // A textured patch moves right on the raw camera's left side. In the mirrored
    // preview it must appear on the right and travel left, without vertical motion.
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: () => {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 180;
        const context = canvas.getContext('2d')!;
        let start: number | undefined;
        function draw(time: number) {
          start ??= time;
          const x = 20 + ((((time - start) / 1000) * 25) % 70);
          context.fillStyle = '#111';
          context.fillRect(0, 0, 320, 180);
          for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 10; col++) {
              context.fillStyle = (col + row) % 2 ? '#eee' : '#777';
              context.fillRect(x + col * 5, 60 + row * 5, 5, 5);
            }
          }
          requestAnimationFrame(draw);
        }
        requestAnimationFrame(draw);
        return Promise.resolve(canvas.captureStream(30));
      },
    });
  });
  await page.goto('./#/studio/live');
  await page.waitForFunction(() => {
    const samples = (window as unknown as { observedLiveMotion: unknown[] }).observedLiveMotion;
    return samples.length >= 8;
  });
  const samples = await page.evaluate(() =>
    (
      window as unknown as {
        observedLiveMotion: { flowX: number; flowY: number; centroidX: number }[];
      }
    ).observedLiveMotion.slice(0, 8),
  );
  expect(samples.filter((frame) => frame.flowX < 0).length).toBeGreaterThanOrEqual(7);
  expect(samples.every((frame) => frame.centroidX > 0.5)).toBe(true);
  expect(
    samples.reduce((sum, frame) => sum + Math.abs(frame.flowY), 0) / samples.length,
  ).toBeLessThan(0.02);
  await expect(page.getByRole('status')).toContainText('Live');
});

test('personal motion presets restore Live controls after a reload', async ({ page }) => {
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
  await page.goto('./#/studio/live');

  const sensitivity = page.getByRole('slider', { name: 'Sensitivity' });
  const strike = page.getByRole('radio', { name: 'Strike', exact: true });
  const ripples = page.getByRole('radio', { name: 'Ripples', exact: true });
  await sensitivity.press('ArrowRight');
  const savedSensitivity = await sensitivity.getAttribute('aria-valuenow');
  expect(savedSensitivity).not.toBe('0.5');
  await strike.click();
  await ripples.click();

  const presets = page.getByRole('region', { name: 'My Presets' });
  const savePreset = presets.getByRole('button', { name: 'Save New Preset' });
  await expect(presets.getByLabel('Preset name')).toBeHidden();
  await savePreset.click();
  const saveDialog = page.getByRole('dialog', { name: 'Save Preset' });
  const name = saveDialog.getByLabel('Preset name');
  await expect(name).toBeFocused();
  await name.fill('Discard this name');
  await saveDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(saveDialog).toBeHidden();
  await expect(savePreset).toBeFocused();
  await savePreset.click();
  await expect(name).toHaveValue('');
  await name.fill('Ripple strikes');
  await name.press('Enter');
  await expect(saveDialog).toBeHidden();
  await expect(presets.getByRole('status')).toHaveText('Saved “Ripple strikes”.');

  await page.reload();
  await presets.getByLabel('Saved preset').selectOption({ label: 'Ripple strikes' });
  await expect(ripples).toHaveAttribute('aria-checked', 'false');
  await presets.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(ripples).toHaveAttribute('aria-checked', 'true');
  await expect(strike).toHaveAttribute('aria-checked', 'true');
  await expect(sensitivity).toHaveAttribute('aria-valuenow', savedSensitivity!);

  await expect(presets.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
  await expect(presets.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);

  await page.goto('./#/');
  const libraryPresets = page.getByRole('region', { name: 'My Presets' });
  const card = libraryPresets.getByRole('listitem').filter({ hasText: 'Ripple strikes' });
  await expect(card.getByRole('heading', { name: 'Ripple strikes' })).toBeVisible();
  await expect(card.getByText('Ripples', { exact: true })).toBeVisible();
  await expect(card.locator('[data-mapping="ripples"]')).toBeVisible();
  const fileChooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import file', exact: true }).click();
  await (await fileChooser).setFiles('public/samples/sample-wink.sig.json');
  await expect(page.getByRole('heading', { name: 'Signatures', exact: true })).toBeVisible();
  await page
    .getByRole('list', { name: 'Signatures' })
    .getByRole('button', { name: /^Start a composition from / })
    .click();
  const recordedControls = page.getByRole('complementary', { name: 'Composition controls' });
  await expect(recordedControls.getByRole('heading', { level: 2 })).toContainText([
    'Sound grid',
    'Mapping',
    'My Presets',
  ]);
  await expect(recordedControls.getByRole('switch', { name: 'Linked' })).toHaveCount(0);
  await expect(recordedControls.getByRole('textbox', { name: 'Notes' })).toHaveCount(0);
  const recordedPresets = recordedControls.getByRole('region', { name: 'My Presets' });
  await recordedPresets.getByLabel('Saved preset').selectOption({ label: 'Ripple strikes' });
  await recordedPresets.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(
    recordedControls.getByRole('radio', { name: 'Ripples', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(
    recordedControls.getByRole('radio', { name: 'Strike', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(recordedControls.getByRole('slider', { name: 'Sensitivity' })).toHaveAttribute(
    'aria-valuenow',
    savedSensitivity!,
  );
  await recordedControls.getByRole('switch', { name: 'Show the grid' }).check();
  await expect(page.getByRole('img', { name: /^Sound grid, / })).toBeVisible();
  await recordedPresets.getByRole('button', { name: 'Save New Preset' }).click();
  const recordedSave = page.getByRole('dialog', { name: 'Save Preset' });
  await recordedSave.getByLabel('Preset name').fill('Recorded ripples');
  await recordedSave.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(recordedPresets.getByRole('status')).toHaveText('Saved “Recorded ripples”.');
  await page.goto('./#/');
  await card.getByRole('link', { name: /Ripple strikes/ }).click();
  await expect(page.getByRole('heading', { name: 'Ripple strikes' })).toBeVisible();
  const source = page.getByLabel('Motion source');
  await expect(source).toHaveValue('');
  await expect(page.getByLabel('Webcam preview')).toBeVisible();
  await expect(ripples).toHaveAttribute('aria-checked', 'true');
  await expect(strike).toHaveAttribute('aria-checked', 'true');

  await expect(page.getByRole('button', { name: 'Import Recorded Motion' })).toHaveCount(0);
  await source.selectOption({ index: 1 });
  await expect(page.getByRole('status')).toHaveText('Recorded motion');
  await expect(page.getByLabel('Webcam preview')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect(ripples).toHaveAttribute('aria-checked', 'true');
  await expect(strike).toHaveAttribute('aria-checked', 'true');
  await expect(sensitivity).toHaveAttribute('aria-valuenow', savedSensitivity!);

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await source.selectOption('');
  await expect(page.getByLabel('Webcam preview')).toBeVisible();
  await source.selectOption({ index: 1 });
  await expect(page.getByRole('status')).toHaveText('Recorded motion');
  await page.getByRole('button', { name: 'Back to Library' }).click();
  await card.getByRole('button', { name: 'More actions for Ripple strikes' }).click();
  await card.getByRole('menuitem', { name: 'Rename' }).click();
  const rename = libraryPresets.getByRole('textbox', { name: 'New name for Ripple strikes' });
  await expect(rename).toBeFocused();
  await rename.fill('Gentle ripples');
  await rename.press('Enter');
  const renamedCard = libraryPresets.getByRole('listitem').filter({ hasText: 'Gentle ripples' });
  await expect(renamedCard.getByRole('heading', { name: 'Gentle ripples' })).toBeVisible();
  await page.reload();
  await renamedCard.getByRole('link', { name: /Gentle ripples/ }).click();
  await expect(page.getByRole('heading', { name: 'Gentle ripples' })).toBeVisible();
  await expect(ripples).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Back to Library' }).click();
  await renamedCard.getByRole('button', { name: 'More actions for Gentle ripples' }).click();
  await renamedCard.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(renamedCard).toHaveCount(0);
  await page.reload();
  await expect(libraryPresets.getByRole('heading', { name: 'Recorded ripples' })).toBeVisible();
  await expect(renamedCard).toHaveCount(0);
});

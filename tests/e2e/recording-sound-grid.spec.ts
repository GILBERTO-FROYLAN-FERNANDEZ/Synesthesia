import { expect, test } from '@playwright/test';

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
});

test('Sound Grid controls and motion recording work in redesigned Perform', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./#/perform');
  const cameraPanel = page.getByRole('region', { name: 'Camera Preview' });
  const startPanel = page.getByRole('region', { name: 'Ready to perform?' });
  const cameraCard = await cameraPanel.boundingBox();
  const startCard = await startPanel.boundingBox();
  expect(cameraCard && startCard).toBeTruthy();
  expect(Math.abs(cameraCard!.width - cameraCard!.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(startCard!.width - startCard!.height)).toBeLessThanOrEqual(2);
  expect(startCard!.x + startCard!.width).toBeLessThan(cameraCard!.x);
  expect(Math.abs(startCard!.y - cameraCard!.y)).toBeLessThanOrEqual(2);
  const cameraBox = await cameraPanel.locator('video').locator('..').boundingBox();
  expect(cameraBox?.width).toBeLessThanOrEqual(420);
  await expect(page.getByRole('region', { name: 'Sound Setup' }).getByRole('region', { name: 'My Presets' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Presets', exact: true }).getByRole('region', { name: 'My Presets' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const mobileStart = await startPanel.boundingBox();
  const mobileCamera = await cameraPanel.boundingBox();
  expect(mobileStart && mobileCamera).toBeTruthy();
  expect(mobileStart!.y + mobileStart!.height).toBeLessThan(mobileCamera!.y);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  const connectedCamera = await cameraPanel.boundingBox();
  expect(connectedCamera).toBeTruthy();
  expect(Math.abs(connectedCamera!.width - connectedCamera!.height)).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled({ timeout: 30_000 });

  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Movement Notes' })).toBeChecked();
  await expect(page.getByText('Sound enabled · move to play')).toBeVisible();
  await page.getByRole('radiogroup', { name: 'Grid size' }).getByRole('radio', { name: '4 × 4' }).click();
  await expect(page.locator('[data-zone]')).toHaveCount(16);
  await page.getByRole('switch', { name: 'Show note grid' }).uncheck();
  await expect(page.locator('[data-zone]')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Show note grid' }).check();
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole('button', { name: 'Record', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: /Record Motion/ }).click();
  await page.getByRole('button', { name: 'Start recording' }).click();
  await expect(page.getByText('Recording motion')).toBeVisible();
  await page.waitForTimeout(1_200);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.waitForTimeout(1_200);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Review your motion signature' })).toBeVisible();
  await page.getByRole('button', { name: 'Save & Open Studio' }).click();
  await expect(page).toHaveURL(/#\/studio\/new\//);
  expect(errors).toEqual([]);
});

test('Sound Grid remains available in a generated performance recording', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('./#/perform');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Movement Notes' })).toBeChecked();
  await expect(page.getByText('Sound enabled · move to play')).toBeVisible();
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.getByRole('button', { name: /Record Performance/ }).click();
  await page.getByRole('button', { name: 'Start recording' }).click();
  await page.waitForTimeout(1_200);
  await page.getByRole('button', { name: 'Review & Save' }).click();
  await expect(page.getByRole('button', { name: 'Download generated video' })).toBeVisible();
  await expect(page.getByText(/Movement Notes is a live instrument/)).toBeVisible();
});

test('visible head and limb landmarks drive Movement Notes without camera flow', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    function mockWorker(url: string | URL, options?: WorkerOptions): Worker {
      if (!String(url).includes('liveBodyTracking.worker')) return new NativeWorker(url, options);
      let step = 0;
      const worker = {
        onmessage: null as ((event: MessageEvent) => void) | null,
        onerror: null,
        postMessage() {
          step++;
          const features = {
            energy: 0, peak: 0, flowX: 0, flowY: 0, direction: 0,
            coherence: 0, divergence: 0, curl: 0, acceleration: 0, surge: 0,
            jerk: 0, continuity: 1, density: 0, centroidX: 0.5,
            centroidY: 0.5, spread: 0,
          };
          const points = [
            { x: step % 2 ? 0.15 : 0.3, y: 0.15, visibility: 1 },
            { x: step % 2 ? 0.7 : 0.85, y: 0.75, visibility: 1 },
          ];
          window.setTimeout(() => worker.onmessage?.(new MessageEvent('message', {
            data: { frame: { t: 0, cols: 16, rows: 9, field: new Float32Array(288), features, normalized: features, inTail: false }, points },
          })), 0);
        },
        terminate() {},
      };
      return worker as unknown as Worker;
    }
    Object.defineProperty(window, 'Worker', { configurable: true, value: mockWorker });
  });
  await page.goto('./#/perform');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Movement Notes' })).toBeChecked();
  await expect(page.locator('[data-zone][data-active]').first()).toBeVisible({ timeout: 15_000 });
});

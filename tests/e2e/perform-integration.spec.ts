import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { expect, test } from '@playwright/test';

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
});

test('live camera recording becomes an editable Library composition', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./#/perform');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await expect(page.getByRole('button', { name: /Start Performance/ })).toBeEnabled();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await expect(page.getByText(/(?:Body|Camera motion) tracking live/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /^Trail Leave a path/ }).click();
  await expect(page.getByRole('button', { name: /^Trail Leave a path/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Ripple Make waves/ }).click();
  await expect(page.getByRole('button', { name: /^Ripple Make waves/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  const viscosity = page.getByRole('group', { name: 'Water sound properties' })
    .getByRole('slider', { name: 'Viscosity' });
  await viscosity.press('ArrowRight');
  const savedViscosity = Number(await viscosity.getAttribute('aria-valuenow'));
  expect(savedViscosity).toBeGreaterThan(0.5);
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.getByRole('button', { name: /Record Performance/ }).click();
  await page.getByRole('checkbox', { name: /Record original camera separately/ }).check();
  await page.getByRole('button', { name: 'Start recording' }).click();
  await page.waitForTimeout(2_000);
  await page.getByRole('button', { name: 'Review & Save' }).click();

  await expect(page.getByText('Session Review', { exact: true })).toBeVisible();
  await expect(page.getByText(/real camera-derived frames/)).toBeVisible();
  const reviewVideos = page.locator('video');
  await expect(reviewVideos).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    await expect.poll(() => reviewVideos.nth(i).evaluate((video) => (video as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
    await reviewVideos.nth(i).evaluate((video) => (video as HTMLVideoElement).play());
    await expect.poll(() => reviewVideos.nth(i).evaluate((video) => (video as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  }
  await page.getByRole('button', { name: 'Save as Composition' }).click();
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible();
  const compositions = page.getByRole('list', { name: 'Compositions' });
  await expect(compositions.getByRole('listitem')).toHaveCount(1);
  await page.reload();
  await expect(compositions.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Library actions' }).click();
  const backupDownload = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Back up everything' }).click();
  const backup = await backupDownload;
  const backupFiles = unzipSync(new Uint8Array(readFileSync(await backup.path())));
  expect(Object.keys(backupFiles).filter((path) => path.startsWith('media/'))).toHaveLength(2);
  await compositions.getByRole('button', { name: /^Play recorded performance / }).click();
  await expect(page.getByRole('heading', { name: 'Generated performance' })).toBeVisible();
  await expect(page.locator('video')).toHaveCount(1);
  await page.getByRole('button', { name: 'Back to Library' }).click();
  await compositions.getByRole('button', { name: /^Open / }).click();
  await expect(page.getByTestId('save-state')).toHaveText('Saved');
  await expect(page.getByRole('button', { name: /^Ripple Make waves/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Push Move what's there/ }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-state')).toHaveText('Saved');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Push Move what's there/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: 'Sound' }).click();
  await expect(page.getByRole('slider', { name: 'Viscosity', exact: true }))
    .toHaveAttribute('aria-valuenow', String(savedViscosity));
  await expect(page.getByRole('button', { name: 'Original', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  await expect(page.locator('video')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('recorded videos load and play in Session Review', async ({ page }) => {
  await page.goto('./#/perform');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.getByRole('button', { name: /Record Performance/ }).click();
  await page.getByRole('checkbox', { name: /Record original camera separately/ }).check();
  await page.getByRole('button', { name: 'Start recording' }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: 'Review & Save' }).click();
  await expect(page.getByText('Session Review', { exact: true })).toBeVisible();
  const videos = page.locator('video');
  await expect(videos).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    await expect.poll(() => videos.nth(i).evaluate((video) => (video as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
    await videos.nth(i).evaluate((video) => (video as HTMLVideoElement).play());
    await expect.poll(() => videos.nth(i).evaluate((video) => (video as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  }
  await page.getByRole('button', { name: 'Save as Composition' }).click();
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible();
  const compositions = page.getByRole('list', { name: 'Compositions' });
  await expect(compositions.locator('li img')).toHaveCount(1);
  await expect(page.getByRole('list', { name: 'Motion Clips' }).locator('li img')).toHaveCount(1);
  await compositions.getByRole('button', { name: /^Play recorded performance / }).click();
  await expect.poll(() => page.locator('video').evaluate((video) => (video as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
});

test('Perform can center the live visual beside the camera preview', async ({ page }) => {
  await page.goto('./#/perform');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled({
    timeout: 30_000,
  });
  await page.getByRole('button', { name: 'Collapse panel' }).click();
  const expand = page.getByRole('button', { name: 'Expand panel' });
  await expect(expand).toBeVisible();
  const buttonBox = await expand.boundingBox();
  const liveBox = await page.getByText('Live', { exact: true }).last().boundingBox();
  expect(buttonBox!.x).toBeGreaterThan(liveBox!.x);
  await expand.click();
  await expect(page.getByRole('button', { name: 'Collapse panel' })).toBeVisible();
  await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  const fullscreenBounds = await page.evaluate(() => {
    const container = document.fullscreenElement!.getBoundingClientRect();
    const canvas = document.fullscreenElement!.querySelector('canvas')!.getBoundingClientRect();
    return { width: Math.abs(container.width - canvas.width), height: Math.abs(container.height - canvas.height) };
  });
  expect(fullscreenBounds.width).toBeLessThan(2);
  expect(fullscreenBounds.height).toBeLessThan(2);
  await page.evaluate(() => document.exitFullscreen());
  await page.getByRole('button', { name: 'Side by side' }).click();

  const cameraPane = page.getByText('Camera', { exact: true });
  const resultPane = page.getByText('Generated visual', { exact: true });
  await expect(cameraPane).toBeVisible();
  await expect(resultPane).toBeVisible();
  await expect
    .poll(() => page.locator('video').nth(1).evaluate((video) => (video as HTMLVideoElement).videoWidth))
    .toBeGreaterThan(0);
  await expect.poll(async () => {
    const pane = page.locator('[class*="stagePanes"]');
    return pane.evaluate((element) => {
      const camera = element.querySelector('video')!.parentElement!.getBoundingClientRect();
      const result = element.querySelector('canvas')!.parentElement!.getBoundingClientRect();
      return Math.abs(camera.width / camera.height - 1) + Math.abs(result.width / result.height - 16 / 9);
    });
  }).toBeLessThan(0.05);
  const geometry = await page.evaluate(() => {
    const host = document.querySelector('[class*="stagePanes"]')!;
    const camera = host.querySelector('video')!;
    const canvas = host.querySelector('canvas')!;
    const hostRect = host.getBoundingClientRect();
    const cameraRect = camera.parentElement!.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    return {
      host: { x: hostRect.x, width: hostRect.width },
      camera: { x: cameraRect.x, width: cameraRect.width },
      canvas: { x: canvasRect.x, width: canvasRect.width },
      centerDelta: Math.abs(
        canvasRect.x + canvasRect.width / 2 - (canvas.parentElement!.getBoundingClientRect().x + canvas.parentElement!.getBoundingClientRect().width / 2),
      ),
    };
  });
  expect(geometry.camera.x).toBeLessThan(geometry.canvas.x);
  expect(geometry.camera.width).toBeGreaterThan(0);
  expect(geometry.canvas.width).toBeGreaterThan(0);
  expect(geometry.centerDelta).toBeLessThan(3);
  await page.getByRole('button', { name: 'Visual only', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Visual only', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Side by side' }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByText('Camera', { exact: true })).toBeVisible();
  await expect(page.getByText('Generated visual', { exact: true })).toBeVisible();
});

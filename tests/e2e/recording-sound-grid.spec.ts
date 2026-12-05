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

test('Sound Grid controls and motion recording work in redesigned Perform', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./#/perform');
  await page.getByRole('button', { name: 'Enable Camera' }).click();
  await page.getByRole('button', { name: /Start Performance/ }).click();
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled({ timeout: 30_000 });

  await page.getByRole('radiogroup', { name: 'Material properties' }).getByRole('radio', { name: 'Sound' }).click();
  await page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Sound Grid' }).click();
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await expect(page.getByText('Sound enabled · move to play')).toBeVisible();
  await page.getByRole('radiogroup', { name: 'Grid size' }).getByRole('radio', { name: '4 × 4' }).click();
  await expect(page.locator('[data-zone]')).toHaveCount(16);
  await page.getByRole('switch', { name: 'Show sound grid' }).uncheck();
  await expect(page.locator('[data-zone]')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Show sound grid' }).check();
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
  await page.getByRole('radiogroup', { name: 'Sound source' }).getByRole('radio', { name: 'Sound Grid' }).click();
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await expect(page.getByText('Sound enabled · move to play')).toBeVisible();
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.getByRole('button', { name: /Record Performance/ }).click();
  await page.getByRole('button', { name: 'Start recording' }).click();
  await page.waitForTimeout(1_200);
  await page.getByRole('button', { name: 'Review & Save' }).click();
  await expect(page.getByRole('button', { name: 'Download generated video' })).toBeVisible();
  await expect(page.getByText(/Sound Grid is a live instrument/)).toBeVisible();
});

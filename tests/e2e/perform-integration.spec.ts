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
  await page.getByRole('button', { name: 'Back to Library' }).click();
  // Replace the recording with a known tone so the exported soundtrack can be verified.
  await page.evaluate(async () => {
    const context = new AudioContext();
    const destination = context.createMediaStreamDestination();
    const oscillator = context.createOscillator();
    oscillator.frequency.value = 440;
    oscillator.connect(destination);
    oscillator.start();
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const drawing = canvas.getContext('2d')!;
    const frames = setInterval(() => { drawing.fillStyle = '#246'; drawing.fillRect(0, 0, 64, 64); }, 80);
    const stream = new MediaStream([...canvas.captureStream(10).getVideoTracks(), ...destination.stream.getAudioTracks()]);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus' });
    const parts: Blob[] = [];
    recorder.ondataavailable = (event) => parts.push(event.data);
    const done = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
    recorder.start();
    await new Promise((resolve) => setTimeout(resolve, 1200));
    recorder.stop();
    await done;
    clearInterval(frames);
    oscillator.stop();
    stream.getTracks().forEach((track) => track.stop());
    await context.close();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('synesthesia');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Cannot open library'));
    });
    const transaction = db.transaction('mediaAssets', 'readwrite');
    const store = transaction.objectStore('mediaAssets');
    const assets = await new Promise<Array<{ kind: string; blob: Blob; mimeType: string }>>((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result as Array<{ kind: string; blob: Blob; mimeType: string }>);
      request.onerror = () => reject(request.error ?? new Error('Cannot read media'));
    });
    const asset = assets.find((item) => item.kind === 'generated-video')!;
    asset.blob = new Blob(parts, { type: recorder.mimeType });
    asset.mimeType = recorder.mimeType;
    store.put(asset);
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error ?? new Error('Cannot save media')); });
    db.close();
  });
  await page.getByRole('button', { name: /^Open .* in Studio$/ }).click();
  await expect(page.getByTestId('recorded-sound')).toHaveJSProperty('readyState', 4, { timeout: 30000 });
  await page.getByRole('tab', { name: 'Sound' }).click();
  await expect(page.getByRole('radio', { name: 'Recorded Movement Notes' })).toBeChecked();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => page.getByTestId('recorded-sound').evaluate((video) => (video as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTestId('recorded-sound')).toHaveJSProperty('paused', true);
  const soundClip = page.getByRole('slider', { name: 'Sound clip position' });
  await soundClip.focus();
  await soundClip.press('Alt+ArrowRight');
  await expect(soundClip).toHaveAttribute('aria-valuenow', '0.1');
  await page.getByRole('radio', { name: 'Sound Materials', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Sound Materials', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-state')).toHaveText('Saved');
  await page.reload();
  await page.getByRole('tab', { name: 'Sound' }).click();
  await expect(page.getByRole('radio', { name: 'Sound Materials', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'Recorded Movement Notes' }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Render MP4' });
  await expect(dialog.getByRole('radio', { name: '720p 1280 × 720' })).toBeEnabled({ timeout: 30000 });
  await dialog.getByRole('radio', { name: '720p 1280 × 720' }).check();
  await dialog.getByRole('radio', { name: 'Draft', exact: true }).check();
  const downloads = dialog.getByRole('radio', { name: 'Downloads' });
  if (await downloads.isVisible()) await downloads.check();
  const download = page.waitForEvent('download', { timeout: 90000 });
  await dialog.getByRole('button', { name: 'Render', exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.mp4$/);
  const encoded = readFileSync(await file.path()).toString('base64');
  const peak = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const context = new AudioContext();
    const audio = await context.decodeAudioData(bytes.buffer);
    const samples = audio.getChannelData(0);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    await context.close();
    return peak;
  }, encoded);
  expect(peak).toBeGreaterThan(0.05);
  await expect(page.getByRole('dialog', { name: 'Render finished' })).toBeVisible();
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

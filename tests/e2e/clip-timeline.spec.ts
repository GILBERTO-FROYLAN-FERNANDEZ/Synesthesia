import { expect, test, type Locator, type Page } from '@playwright/test';

async function drag(page: Page, target: Locator, delta: number) {
  const box = await target.boundingBox();
  if (!box) throw new Error('clip handle is not visible');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + delta, y, { steps: 8 });
  await page.mouse.up();
}

test('built-in presets have individual visual previews', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Presets', exact: true }).click();
  await page.getByRole('button', { name: 'Built-in', exact: true }).click();
  const previews = page
    .getByRole('region', { name: /My Presets and/ })
    .getByRole('img', { name: /visual preview/ });
  await expect(previews).toHaveCount(7);
  const art = await previews.evaluateAll((nodes) => nodes.map((node) => node.innerHTML));
  expect(new Set(art).size).toBe(7);
});

test('Studio clips trim, move, save, and reopen', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByRole('button', { name: 'Use Sample' }).click();
  const sound = page.getByRole('slider', { name: 'Sound clip position' });
  const visual = page.getByRole('slider', { name: 'Visual clip position' });
  const movement = page.getByRole('slider', { name: 'Movement clip position' });
  await expect(sound).toBeVisible();
  await drag(page, sound.locator('i').last(), -90);
  await drag(page, sound, 40);
  await drag(page, visual.locator('i').first(), 65);
  await expect(page.getByTestId('studio-canvas')).toBeHidden();
  await drag(page, movement.locator('i').first(), 45);
  await expect(sound).not.toHaveAttribute('aria-valuenow', '0');
  await expect(visual).not.toHaveAttribute('aria-valuenow', '0');
  await expect(movement).not.toHaveAttribute('aria-valuenow', '0');
  const positions = await Promise.all(
    [movement, visual, sound].map((clip) => clip.getAttribute('aria-valuetext')),
  );
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-state')).toHaveText('Saved');
  await page.reload();
  await expect(sound).toBeVisible();
  expect(
    await Promise.all([movement, visual, sound].map((clip) => clip.getAttribute('aria-valuetext'))),
  ).toEqual(positions);
});

test('Studio timeline playhead drags and keyboard seeks the same preview clock', async ({
  page,
}) => {
  await page.goto('./#/studio');
  await page.getByRole('button', { name: 'Use Sample' }).click();
  const playhead = page.getByRole('slider', { name: 'Timeline playhead' });
  const scrub = page.getByRole('slider', { name: 'Playhead', exact: true });
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  await expect(page.getByText('A–D: session snapshots · click + to store')).toBeVisible();
  await expect(playhead).toHaveAttribute('aria-valuenow', '0');
  await drag(page, playhead, 100);
  const moved = Number(await playhead.getAttribute('aria-valuenow'));
  expect(moved).toBeGreaterThan(0);
  await expect(scrub).toHaveAttribute('aria-valuenow', moved.toString());
  await playhead.focus();
  await page.keyboard.press('Home');
  await expect(playhead).toHaveAttribute('aria-valuenow', '0');
  await page.keyboard.press('ArrowRight');
  await expect(playhead).toHaveAttribute('aria-valuenow', '0.1');
  await expect(scrub).toHaveAttribute('aria-valuenow', '0.1');
});

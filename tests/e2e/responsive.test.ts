import { afterAll, beforeAll, it } from 'vitest';
import { confirmButton, fillDetails, launch, overflow, rollButton } from '../support/browser.ts';

let app: Awaited<ReturnType<typeof launch>>;
beforeAll(async () => {
  app = await launch();
  app.teable.addPerson('Venkatanarasimharajuvaripeta Subramaniam', 'Assistant');
});
afterAll(() => app.close());

// Concurrent tests must use the expect from their own context, or polling can attach to another test.
it.concurrent.for<[number, number]>([[320, 640], [390, 844], [768, 1024], [1280, 720], [1920, 1080]])('fits %i x %i on every page', async ([width, height], { expect }) => {
  const page = await app.open({ viewport: { width, height } });
  const check = async (where: string) => expect(await overflow(page), `${where} overflows at ${width}px`).toBeLessThanOrEqual(0);
  await check('gallery');
  await fillDetails(page);
  await rollButton(page).click();
  await confirmButton(page).waitFor();
  await check('squad');
  if (width >= 1024) {
    // The whole workflow stays on one screen.
    // Polled because the buttons slide into place after the reveal.
    await expect.poll(async () => { const box = (await confirmButton(page).boundingBox())!; return box.y + box.height; }, { timeout: 5000 }).toBeLessThanOrEqual(height - 8);
    const clipped = await page.locator('section[aria-label="Panel selection"]').evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(clipped).toBeLessThanOrEqual(1);
  } else {
    expect(await page.getByRole('group', { name: 'Selected panel' }).evaluate((el) => el.getBoundingClientRect().top < innerHeight)).toBe(true);
  }
  await confirmButton(page).click();
  await page.getByText("Asha Rao's interview is saved.").waitFor();
  await page.getByRole('link', { name: 'Team' }).click();
  await page.getByRole('heading', { name: 'Assistants' }).waitFor();
  await check('team');
  await page.getByRole('link', { name: 'Records', exact: true }).click();
  await page.locator('tbody tr').first().waitFor();
  await check('records');
  await page.context().close();
});

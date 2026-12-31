import { existsSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import { createApp } from '../../server/app.ts';
import { readConfig } from '../../server/config.ts';
import { MockTeable } from './mock-teable.ts';

/** Drives the built client in an installed Chrome (or E2E_BROWSER=msedge) against mock Teable. */
export async function launch() {
  if (!existsSync('client/dist/index.html')) throw new Error('Run "npm run build:client" before the browser tests.');
  const teable = await new MockTeable().start();
  teable.addDefaultRoster();
  const app = createApp(readConfig(teable.env()));
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const browser: Browser = await chromium.launch({ channel: process.env.E2E_BROWSER ?? 'chrome' });
  const problems: string[] = [];

  const open = async (options: BrowserContextOptions = {}): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    context.setDefaultTimeout(15_000);
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(url);
    await page.getByRole('button', { name: "View Ajith's profile" }).waitFor();
    return page;
  };
  const close = async () => {
    await browser.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await teable.stop();
  };
  return { teable, open, close, problems };
}

export async function fillDetails(page: Page) {
  await page.getByLabel('Candidate name').fill('Asha Rao');
  await page.getByText('In-person', { exact: true }).click();
  await page.getByLabel('Role', { exact: true }).fill('Designer');
  await page.getByLabel('Date (IST)').fill('2027-05-04T10:30');
}
export const rollButton = (page: Page) => page.getByRole('button', { name: 'Roll the dice' });
export const confirmButton = (page: Page) => page.getByRole('button', { name: /^Confirm interview|^Try confirming/ });
export const squadNames = (page: Page) => page.getByRole('group', { name: 'Selected panel' }).getByRole('button').allInnerTexts();
export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

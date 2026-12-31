import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch, rollButton } from '../support/browser.ts';
import { INTERVIEWERS, RECORDS } from '../support/mock-teable.ts';

let app: Awaited<ReturnType<typeof launch>>;
beforeAll(async () => void (app = await launch()));
afterAll(() => app.close());

it('adds an interviewer, survives a failed save, and deactivates without a page load', async () => {
  const page = await app.open();
  await page.evaluate(() => void Object.assign(window, { marker: true }));
  await page.getByRole('link', { name: 'Team' }).click();
  await page.getByRole('button', { name: 'Add interviewer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add interviewer' });
  await dialog.getByLabel('Full name').fill('ajith');
  await dialog.getByRole('button', { name: 'Add to roster' }).click();
  await dialog.getByText('Ajith is already on the roster.').waitFor();

  await dialog.getByLabel('Full name').fill('Nila K');
  await dialog.getByLabel('Designation').fill('HR Partner');
  await dialog.getByText('nila-k.png').waitFor(); // Tells the administrator what to name the image.

  app.teable.faults.push({ method: 'POST', match: /\/record$/, times: 1, status: 500 });
  await dialog.getByRole('button', { name: 'Add to roster' }).click();
  await dialog.getByText('Teable is having trouble').waitFor();
  await dialog.getByRole('button', { name: 'Add to roster' }).click();
  await page.getByText('Nila K joined the roster.').waitFor();

  const nila = app.teable.rows(INTERVIEWERS).filter((p) => p.name === 'Nila K');
  expect(nila).toHaveLength(1);
  expect(nila[0]).toMatchObject({ designation: 'HR Partner', interviewer_role: 'Assistant', is_active: true });
  await page.getByRole('button', { name: "View Nila K's profile" }).waitFor();

  await page.getByRole('button', { name: 'Deactivate Nila K' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('button', { name: 'Reactivate Nila K' }).waitFor();
  expect(await page.getByRole('button', { name: /^Deactivate (Priyanshu|Thahura|Ajith)$/ }).count()).toBe(0);
  expect(await page.evaluate(() => 'marker' in window)).toBe(true);
  expect(app.problems).toEqual([]);
});

it('disables the roll when the roster is too small', async () => {
  const removed = app.teable.remove(INTERVIEWERS, app.teable.raw(INTERVIEWERS).slice(0, 4)); // Leaves three captains, one assistant.
  const page = await app.open();
  await page.getByText('The draw needs at least one active captain').waitFor();
  expect(await rollButton(page).isDisabled()).toBe(true);
  app.teable.table.rows.push(...removed);
});

it('searches, filters, exports and closes records, and explains errors', async () => {
  const page = await app.open();
  await page.getByRole('link', { name: 'Records', exact: true }).click();
  await page.getByText('No interviews yet').waitFor();

  const base = { interview_mode: 'Online', status: 'Scheduled', captain_name: 'Ajith', assistant_1_name: 'Rakshitha', assistant_2_name: 'Bavadharani', created_at: '2026-01-01T00:00:00.000Z' };
  app.teable.add(RECORDS, { ...base, interview_id: 'aaaa1111-1', name: 'First Person', job_role: 'Analyst', scheduled_at: '2026-01-31T20:30:00.000Z' });
  app.teable.add(RECORDS, { ...base, interview_id: 'bbbb2222-2', name: 'Second Person', job_role: 'Designer', scheduled_at: '2026-01-31T10:30:00.000Z', interview_mode: 'In-person' });
  app.teable.faults.push({ method: 'GET', match: /\/record$/, kind: RECORDS, times: 1, status: 403 });
  await page.reload();
  await page.getByText('The records could not be loaded').waitFor();
  await page.getByRole('button', { name: 'Try again' }).click();

  const rows = page.locator('tbody tr');
  await rows.nth(1).waitFor();
  await page.getByLabel('Interview date').fill('2026-02-01'); // The first is on 1 Feb in IST, 31 Jan in UTC.
  await expect.poll(() => rows.allInnerTexts()).toEqual([expect.stringContaining('First Person')]);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export 1 to CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/^voltare-interviews-\d{4}-\d\d-\d\d\.csv$/);
  await page.getByLabel('Interview date').fill('');
  await page.getByRole('searchbox').fill('nobody');
  await page.getByText('No interviews match').waitFor();
  await page.getByRole('button', { name: 'Clear filters' }).click();

  await page.getByRole('button', { name: "Complete First Person's interview" }).click();
  await page.getByRole('button', { name: 'Mark completed' }).click();
  await page.getByText("First Person's interview is completed.").waitFor();
  expect(app.teable.rows(RECORDS).map((r) => r.status)).toEqual(['Completed', 'Scheduled']);
  expect(app.problems).toEqual([]);
});

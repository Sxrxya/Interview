import { afterAll, beforeAll, expect, it } from 'vitest';
import { confirmButton, fillDetails, launch, rollButton, squadNames } from '../support/browser.ts';
import { RECORDS } from '../support/mock-teable.ts';

let app: Awaited<ReturnType<typeof launch>>;
beforeAll(async () => void (app = await launch()));
afterAll(() => app.close());

it('requires every field, rolls, survives a failed save, and records the interview once', async () => {
  const page = await app.open();
  await rollButton(page).click();
  for (const message of ['Enter the candidate name.', 'Choose Online or In-person.', 'Enter the role.', 'Choose a date and time.']) {
    await page.getByText(message).waitFor();
  }
  expect(app.teable.requests.filter((r) => r.startsWith('POST'))).toHaveLength(0);

  await fillDetails(page);
  await rollButton(page).dblclick();
  await page.locator('canvas').waitFor();
  await confirmButton(page).waitFor();
  expect(app.teable.rows(RECORDS)).toHaveLength(0);

  // Shuffle again draws afresh and still saves nothing.
  await page.getByRole('button', { name: 'Shuffle again' }).click();
  await page.locator('canvas').waitFor();
  await confirmButton(page).waitFor();
  expect(app.teable.rows(RECORDS)).toHaveLength(0);

  const squad = await squadNames(page);
  expect(squad).toHaveLength(3);
  app.teable.faults.push({ method: 'POST', match: /\/record$/, times: 1, status: 500 });
  await confirmButton(page).click();
  await page.getByText(/^Not saved\./).waitFor();
  expect(await squadNames(page)).toEqual(squad);

  await confirmButton(page).dblclick();
  await page.getByText("Asha Rao's interview is saved.").waitFor();
  const rows = app.teable.rows(RECORDS);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ name: 'Asha Rao', interview_mode: 'In-person', job_role: 'Designer', scheduled_at: '2027-05-04T05:00:00.000Z', status: 'Scheduled' });
  expect([rows[0]!.captain_name, rows[0]!.assistant_1_name, rows[0]!.assistant_2_name]).toEqual(squad);
  expect(app.problems).toEqual([]);
});

it('clears the squad when details change, and keeps profile viewing separate from the draw', async () => {
  const page = await app.open({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: "View Thahura's profile" }).click();
  await page.getByRole('dialog').getByRole('heading', { name: 'Thahura' }).waitFor();
  await page.keyboard.press('Escape');

  await fillDetails(page);
  await rollButton(page).click();
  await confirmButton(page).waitFor();
  expect(await page.locator('canvas').count()).toBe(0); // Reduced motion skips the dice.

  const before = await squadNames(page);
  await page.getByRole('group', { name: 'Selected panel' }).getByRole('button').first().click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  expect(await squadNames(page)).toEqual(before);

  await page.getByLabel('Role', { exact: true }).fill('Analyst');
  await page.getByText('The details changed').waitFor();
  expect(await confirmButton(page).count()).toBe(0);
  expect(app.problems).toEqual([]);
});

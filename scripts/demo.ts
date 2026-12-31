import { existsSync } from 'node:fs';
import { createApp } from '../server/app.ts';
import { readConfig } from '../server/config.ts';
import { INTERVIEWERS, MockTeable, RECORDS } from '../tests/support/mock-teable.ts';

// Runs the built app against an in-memory imitation of Teable. Nothing is saved.
if (!existsSync('client/dist/index.html')) {
  console.error('Run "npm run build:client" first.');
  process.exit(1);
}
const teable = await new MockTeable().start();
teable.addDefaultRoster();
const people = teable.rows(INTERVIEWERS);
const day = 86_400_000;
const samples = [
  ['Sample Candidate One', 'Online', 'Backend Developer', -6, 'Completed'],
  ['Sample Candidate Two', 'In-person', 'Talent Partner', -2, 'Cancelled'],
  ['Sample Candidate Three', 'Online', 'Product Designer', 1, 'Scheduled'],
  ['Sample Candidate Four', 'In-person', 'Operations Lead', 3, 'Scheduled'],
] as const;
for (const [i, [name, interview_mode, job_role, offset, status]] of samples.entries()) {
  const [captain, first, second] = [people[i % 3]!, people[3 + (i % 4)]!, people[3 + ((i + 1) % 4)]!];
  teable.add(RECORDS, {
    name, interview_mode, job_role, status, interview_id: crypto.randomUUID(),
    scheduled_at: new Date(Math.round((Date.now() + offset * day) / 1_800_000) * 1_800_000).toISOString(),
    captain_name: captain.name, captain_id: captain.id,
    assistant_1_name: first.name, assistant_1_id: first.id,
    assistant_2_name: second.name, assistant_2_id: second.id,
    created_at: new Date(Date.now() - (8 - i) * day).toISOString(),
  });
}

const port = Number(process.env.PORT ?? 3001);
const config = readConfig({ ...teable.env(), PORT: String(port) });
createApp(config).listen(port, () => {
  console.log(`Demo on http://localhost:${port}`);
  console.log('Data is in memory only. Nothing reaches Teable, and it all resets when this stops.');
});

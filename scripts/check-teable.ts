import { loadEnvFile, readConfig } from '../server/config.ts';
import { TeableService } from '../server/services/teable.service.ts';

// Read-only: confirms credentials, columns, select options and pagination against live Teable.
loadEnvFile();
const config = readConfig();
const teable = new TeableService(config.teable, config.missingTeable);
try {
  await teable.verify();
  const [people, interviews] = await Promise.all([teable.listInterviewers(), teable.listInterviews()]);
  const active = people.filter((p) => p.isActive);
  console.log(`Connected. The table matches docs/teable-schema.md.`);
  console.log(`Interviewers: ${people.length} (${active.filter((p) => p.role === 'Captain').length} active captains, ${active.filter((p) => p.role === 'Assistant').length} active assistants)`);
  console.log(`Interview records: ${interviews.length}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

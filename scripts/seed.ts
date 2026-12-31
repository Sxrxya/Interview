import { pathToFileURL } from 'node:url';
import { loadEnvFile, readConfig } from '../server/config.ts';
import { TeableService } from '../server/services/teable.service.ts';
import { normalizeName, type InterviewerRole } from '../shared/contract.ts';

/** The original roster. Used only by this one-time script; the app always reads Teable. */
const MEMBERS: { name: string; role: InterviewerRole; isFixed: boolean }[] = [
  { name: 'Priyanshu', role: 'Captain', isFixed: true },
  { name: 'Thahura', role: 'Captain', isFixed: true },
  { name: 'Ajith', role: 'Captain', isFixed: true },
  { name: 'Rakshitha', role: 'Assistant', isFixed: false },
  { name: 'Sethukarthick', role: 'Assistant', isFixed: false },
  { name: 'Bavadharani', role: 'Assistant', isFixed: false },
  { name: 'Mohana priya', role: 'Assistant', isFixed: false },
];

/** Adds whoever is missing. Existing rows are never changed, so it is safe to run again. */
export async function seedRoster(teable: TeableService, { dryRun = false } = {}) {
  const existing = new Set((await teable.listInterviewers()).map((p) => normalizeName(p.name)));
  const missing = MEMBERS.filter((m) => !existing.has(normalizeName(m.name)));
  if (!dryRun) for (const member of missing) await teable.createInterviewer({ ...member, designation: '' });
  return { added: missing.map((m) => m.name), skipped: MEMBERS.length - missing.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadEnvFile();
  const config = readConfig();
  const dryRun = process.argv.includes('--dry-run');
  try {
    const { added, skipped } = await seedRoster(new TeableService(config.teable, config.missingTeable), { dryRun });
    console.log(`${dryRun ? 'Would add' : 'Added'}: ${added.join(', ') || 'nobody'}. Already present: ${skipped}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

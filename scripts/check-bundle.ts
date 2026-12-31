import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { loadEnvFile } from '../server/config.ts';

// Builds the client with recognisable secrets in the environment and fails if any reach the output.
loadEnvFile();
const NAMES = ['TEABLE_ACCESS_TOKEN', 'TEABLE_TABLE_ID'];
const real = NAMES.map((n) => process.env[n]).filter((v): v is string => Boolean(v));
for (const name of NAMES) process.env[name] = `canary-${name.toLowerCase()}`;

const outDir = await mkdtemp(path.join(tmpdir(), 'voltare-bundle-'));
try {
  await build({ root: 'client', logLevel: 'error', build: { outDir, emptyOutDir: true } });
  const files = (await readdir(outDir, { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && /\.(js|css|html|map|svg)$/.test(f.name));
  const needles = [...NAMES, ...NAMES.map((n) => process.env[n]!), ...real];
  const leaks: string[] = [];
  for (const file of files) {
    const content = await readFile(path.join(file.parentPath, file.name), 'utf8');
    // Report the file only. Never print the secret itself.
    if (needles.some((n) => content.includes(n))) leaks.push(file.name);
  }
  if (leaks.length) {
    console.error(`Private values found in: ${leaks.join(', ')}`);
    process.exitCode = 1;
  } else console.log(`Checked ${files.length} built files. No private values found.`);
} finally {
  await rm(outDir, { recursive: true, force: true });
}

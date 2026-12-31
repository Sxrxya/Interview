import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

// Saves the copied Teable token into server/.env (Windows). Never prints it.
const FILE = 'server/.env';
const token = (
  process.argv.includes('--stdin')
    ? readFileSync(0, 'utf8')
    : execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8' })
).trim();

if (!/^[\x21-\x7e]{20,}$/.test(token) || /^https?:/i.test(token)) {
  console.error('What you last copied does not look like a Teable token. Copy the token in Teable, then run this again straight away.');
  process.exit(1);
}
if (!existsSync(FILE)) copyFileSync('server/.env.example', FILE);
writeFileSync(FILE, readFileSync(FILE, 'utf8').replace(/^TEABLE_ACCESS_TOKEN=.*$/m, () => `TEABLE_ACCESS_TOKEN=${token}`));
console.log(`Saved to ${FILE} (${token.length} characters). Next: npm run check:teable`);

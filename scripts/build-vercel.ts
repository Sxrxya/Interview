import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

// Writes .vercel/output in Vercel's Build Output API format: the client as static files, the API as one function.
const OUT = '.vercel/output';
const FUNCTION = `${OUT}/functions/api.func`;

rmSync(OUT, { recursive: true, force: true });
await build({ root: 'client', logLevel: 'warn' });
mkdirSync(FUNCTION, { recursive: true });
cpSync('client/dist', `${OUT}/static`, { recursive: true });

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  ssr: { noExternal: true },
  build: { ssr: 'server/vercel.ts', outDir: FUNCTION, emptyOutDir: false, target: 'node22', rolldownOptions: { output: { entryFileNames: 'index.mjs' } } },
});
writeFileSync(`${FUNCTION}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }));

// The Express server sets these through helmet; static files on Vercel need them here.
const headers = {
  'Content-Security-Policy': "default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self' https: 'unsafe-inline'",
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
};
writeFileSync(`${OUT}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '/api(?:/.*)?', dest: '/api' },
    { src: '/.*', headers, continue: true },
    { src: '/build/.*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { handle: 'filesystem' },
    { src: '/.*', dest: '/index.html' },
  ],
}, null, 2));
console.log(`Built ${OUT}`);

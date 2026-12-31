# VOLTARE Roulette

Draws an interview panel at random (one captain, two assistants), reveals it, and saves confirmed interviews to Teable.

React, Vite, TypeScript, Tailwind, Motion and React Three Fiber on the front; a small Express server in front of Teable, which is the only place data is stored (miniatures are image files in the client).

## Try it without Teable

```
npm install
npm run build:client
npm run demo
```

Open http://localhost:3001. The demo keeps everything in memory and never contacts Teable.

## Set up

Needs Node 22.12 or later.

1. Create the table in [docs/teable-schema.md](docs/teable-schema.md).
2. Copy `server/.env.example` to `server/.env` and fill in the two empty Teable values. [docs/teable-schema.md](docs/teable-schema.md) says where to find them.
3. Copy `client/.env.example` to `client/.env.development.local`.
4. `npm run check:teable` confirms the connection and columns. It only reads.
5. `npm run seed` adds the original seven interviewers. Add `-- --dry-run` to preview. Existing names are skipped, so running it twice is safe.
6. `npm run dev`, then open http://localhost:5173.

## Deploy

```
npm ci --include=dev
npm run build
npm start
```

`--include=dev` matters because many hosts skip the build tools otherwise. One Node process serves both the site and the API on `PORT`. Set the variables from `server/.env.example` in the host's settings.

**There is no sign-in.** Anyone who can open the address can see candidate names and change the roster and records, so host it only where your team can reach it: the office network, a VPN, or a host with its own access control. Do not put it on a public address.

Do not set `VITE_API_BASE_URL` for this setup. If the site and API are hosted separately, set it at build time and add the site to `CLIENT_ORIGIN`.

### Vercel

`vercel.json` has the build settings, so leave them alone when importing the repository. `npm run build:vercel` writes the site as static files and the API as one function to `.vercel/output`.

1. Import the repository in Vercel and deploy. Without the Teable variables nothing private can be reached yet.
2. **Before adding the token**, open Settings → Deployment Protection, turn on Vercel Authentication and choose **All Deployments**. The default, Standard Protection, leaves the main address public.
3. Open the main address in a private window. It must ask for a Vercel login.
4. Add `TEABLE_ACCESS_TOKEN` and `TEABLE_TABLE_ID` under Settings → Environment Variables, then redeploy.
5. Check that `/api/health` shows `"teableConfigured":true`.

Do not set `PORT`, `CLIENT_ORIGIN` or `VITE_API_BASE_URL` there.

## Checks

| Command | Covers |
| - | - |
| `npm run typecheck` | Client, server, scripts and tests |
| `npm run test:unit` | Fairness of the draw, time zones, validation, filters and CSV, dice landing |
| `npm run test:api` | Every endpoint against an imitation of Teable, including failures |
| `npm run test:e2e` | The built app in Chrome, from 320 to 1920 px wide. Run `npm run build:client` first. `E2E_BROWSER=msedge` uses Edge |
| `npm run test:bundle` | No private values in the browser files |

These use a stand-in for Teable. Only `npm run check:teable` and real use exercise the live service.

## How it behaves

- **The draw** uses Node's `crypto.randomInt`. It looks only at who is active: no history, weighting or avoidance of repeats. The dice show the result; they do not decide it.
- **Nothing is saved until Confirm.** Each roll is signed by the server, so a panel cannot be hand-picked or edited in the browser. If saving fails, the same panel stays and can be retried without creating a duplicate.
- **Removing an interviewer** deactivates them. Past records are unaffected.
- **Permanent captains** (`is_fixed`) can change designation only. The flag is set in Teable or by the seed script.
- **Miniatures** are image files in `client/src/assets/miniatures/`, named after the interviewer (`mohana-priya.png`). Run `npm run build:client` after adding one. Until then a chess figure stands in.

## Restyling

- Colours and fonts: `client/src/styles/index.css`
- The alcove and character card: `client/src/components/CharacterCard/`
- Dice: `client/src/components/DiceAnimation/`. Replace it with anything that takes `draft` and calls `onSettled`.
- Reveal: `client/src/components/SquadReveal/`

None of these affect who is chosen.

## The previous version

`legacy/index.html` is the original single-file app. Its data lives in each person's browser and is not imported. To keep old interviews, open it at its original address and use Export CSV before replacing it.

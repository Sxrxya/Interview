# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

VOLTARE Roulette randomly allocates interview panels (one captain, two assistants). React client in `client/`, Express API in `server/`, code used by both in `shared/`. Teable is the only datastore; do not add another. Setup and deployment are in `README.md`, table definitions in `docs/teable-schema.md`. `legacy/` is the original single-file app, kept for reference.

## Commands

```
npm run dev              # API on 3001 and Vite on 5173
npm run demo             # built client + in-memory Teable, no credentials needed (run build:client first)
npm run build            # client/dist and dist/
npm run typecheck
npm test                 # unit + API
npm run test:e2e         # drives client/dist in installed Chrome, so run build:client first
npm run test:bundle      # fails if secrets reach the client build
npx vitest run --project api tests/api/interviews.test.ts -t "saves once"   # a single test
```

There is no linter. Independent checks can run in parallel.

## Architecture

**Draw and confirm.** `POST /interviews/shuffle` reads the live roster, calls `drawSquad` (`server/utils/randomizer.ts`) and returns a draft carrying a new UUID and an HMAC over the UUID, details and member IDs. Nothing is stored. `POST /interviews` verifies the HMAC, returns any existing record with that UUID, rechecks eligibility, then creates the record. If creation fails it looks the UUID up again, because a timeout may have saved. That order is what makes retries safe; keep it.

The draw must stay uniform and stateless: no history, weighting, balancing or repeat avoidance.

**Teable.** One table holds everything; `record_type` separates interviewers from interviews, and `name` is the interviewer or the candidate. Only `server/services/teable.service.ts` talks to it. It resolves column names to field IDs once per process and uses `fieldKeyType=id` everywhere, which also validates the schema. Reads retry; writes retry only on 429. Checkbox `false` comes back as a missing value.

**Client state.** `client/src/hooks/useRoulette.tsx` is the state machine (`idle → calling → rolling → revealed → saving`), mounted above the routes so a draft survives navigation. `locked` is a ref so double clicks are blocked before React re-renders. Any edit to the form or a relevant roster change discards the draft; a failed save must keep it.

**Dice.** Decoration only. The server's result is known before the dice are released, and `motion.ts` works backwards from the face that must land up. `DiceAnimation` must always call `onSettled`, including when WebGL is unavailable. Reduced motion skips it.

**Access.** There is deliberately no sign-in; the owner uses this internally and access is limited by where it is hosted. Writes need the `X-Requested-With: voltare` header and CORS allows only `CLIENT_ORIGIN`, which stops other websites from using a colleague's browser. The draft HMAC key is derived from the Teable token.

**Vercel.** `scripts/build-vercel.ts` writes `.vercel/output`: the client as static files and `server/vercel.ts` bundled as one function. Static files bypass Express there, so security headers are repeated in that script; change them together with helmet's.

## Conventions

- Relative imports use `.ts`/`.tsx` extensions; `tsc` rewrites them for `dist/`.
- Request schemas, shared types and error codes live in `shared/contract.ts`. Server errors shown to users are `AppError`s.
- Dates are UTC ISO strings everywhere except inputs and display; convert with `shared/time.ts`.
- `tests/support/mock-teable.ts` follows Teable's public docs. Passing tests do not prove live Teable works, so do not report the integration as verified without running against a real base.
- Miniatures are files in `client/src/assets/miniatures/`, matched to a person by slugged name at build time. They are deliberately not stored in Teable.
- Captains are burgundy and assistants slate throughout, driven by `data-role` on `.alcove`.

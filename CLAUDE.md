# Arca

Expo app (TypeScript, Expo Router). Read `AGENTS.md` for Expo rules, `docs/spec.md` for what the app is, `docs/plan.md` for what to build next.

## Commands

    npm start            # dev server, scan the QR code with Expo Go
    npm run typecheck
    npm run lint
    npm test

## Layout

- `src/app/`: screens only (Expo Router)
- `src/engine/`: coaching logic, pure TypeScript, no React, fully tested
- `src/storage/`: saving and loading sessions
- `src/components/`: shared UI

## Rules

- Build one milestone from `docs/plan.md` at a time. Ask before starting the next.
- Nothing is done until typecheck, lint and tests pass.
- Ask before adding a library. Use `npx expo install`, never `npm install`, for app packages.
- Never invent a weight. Prescriptions come only from `src/engine` using logged sets. If there is no history, show calibration.
- Program rules live in `src/engine`. Change them there, with a test, never in a screen.
- No code comments.
- Keep commits small, one change each.

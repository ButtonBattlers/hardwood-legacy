# Architecture

## Stack
TypeScript, Vite and Three.js, tested with Vitest.

## Why
- Runs in the browser, so it can deploy to GitHub Pages as a playable link.
- No engine install is needed. `make run` works anywhere Node 20 exists.
- The simulation core in `src/sim` has no DOM or Three.js dependency, so rules, ratings and franchise logic are unit-tested headless and run fast.
- Rendering reads simulation state each frame, so art can be swapped without touching game logic.

## Layout
- `src/sim`: court constants, ball physics, player movement, shot meter and model, rules, AI and the one-on-one game loop.
- `src/render`: Three.js scene and cameras (`view.ts`) and the DOM HUD (`hud.ts`).
- `src/input.ts`: keyboard and gamepad reading.
- `src/main.ts`: menu and the fixed 120 Hz game loop.
- `tests`: Vitest suites.

## Determinism
All randomness uses a seeded generator (`mulberry32`), so a seed reproduces a game. A test checks this.

## Commands
`make run`, `make test`, `make build`

# Architecture

## Stack
TypeScript + Vite + Three.js, tested with Vitest.

## Why
- Runs in the browser, so it deploys to GitHub Pages as a playable link.
- No engine install needed; `make run` works anywhere Node 20 exists.
- Pure-TypeScript simulation core (`src/sim`) is separate from rendering (`src/render`), so rules, ratings and franchise logic are unit-testable headless.

## Layout
- `src/sim`: rules, physics, AI, ratings
- `src/render`: Three.js scene and cameras
- `src/data`: procedural league generation
- `tests`: Vitest suites

## Commands
`make run`, `make test`, `make build`

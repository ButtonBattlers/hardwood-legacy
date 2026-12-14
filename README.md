# Hardwood Legacy

An original, offline, single-player basketball simulation. Everything in it is invented: a fictional league, procedurally generated players and fictional venues. It uses no real leagues, teams, players or brands.

## Status

Milestone 1 is playable: a 3D half court with ball physics, a timing-based shot meter, dribble moves, sprint and stamina, and a street one-on-one game against AI. See [ROADMAP.md](ROADMAP.md) for what is next.

## Run

Requires Node 20 or newer.

```
make run     # dev server at http://localhost:5173
make test    # unit tests
make build   # production build in dist/
```

## Controls

- WASD or arrows: move. Shift: sprint.
- Hold Space or K: shot meter. Release in the green zone.
- J: steal, or block while the opponent shoots.
- 1 to 5: crossover, hesitation, behind-the-back, spin, step-back.
- C: change camera. H: hide help. Enter: check ball.
- Gamepad: left stick, A shoot, X steal, RT sprint, LB, RB, B, Y and D-pad up for dribble moves.

## Rules of the M1 game

Street rules: shots inside the arc are worth 1, outside worth 2. Make it, take it. After a steal or a defensive rebound you must take the ball past the arc before shooting. There is a 14-second shot clock. First to the target score wins by two.

## License

MIT. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md).

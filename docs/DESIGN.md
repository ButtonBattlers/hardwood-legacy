# Design

Hardwood Legacy is an offline, single-player basketball sim set in a fictional league with procedurally generated players, teams, arenas and sponsors. No real leagues, teams, players or brands are used.

## Milestone 1 mechanics

- Court: half court in metres. Hoop at height 3.05 m, three-point radius 6.75 m.
- Movement: velocity-based with acceleration limits, so direction changes carry momentum. Sprint drains stamina and locks out when exhausted until stamina recovers to 25 percent.
- Dribble moves: crossover, hesitation, behind-the-back, spin and step-back. Each adds an impulse and a short separation window that weakens the defender's contest.
- Shot meter: the meter fills in 0.9 s. The perfect zone is centred at 0.8 with a half width of 0.04, and the good zone has a half width of 0.12.
- Shot quality: distance, shot type, rating, contest, fatigue, timing and hot or cold streak combine into a make probability. The result is then played out with real ball physics, so makes and misses look different on the rim.
- Defense: steal attempts within 1.3 m, with a miss leaving the defender off balance. Pressing the same button while an opponent shoots makes the defender jump, which raises the contest and can block the shot.
- AI: five difficulty levels change defender spacing, steal and block rates, release accuracy and ratings.

See ROADMAP.md for later milestones.

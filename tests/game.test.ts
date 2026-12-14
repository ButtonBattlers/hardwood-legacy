import { describe, it, expect } from 'vitest';
import { OneOnOneGame } from '../src/sim/game';
import { NO_INPUT } from '../src/sim/player';

const DT = 1 / 120;

describe('one-on-one game', () => {
  it('starts at check ball and goes live', () => {
    const g = new OneOnOneGame({ seed: 1 });
    expect(g.rules.phase).toBe('checkBall');
    expect(g.holder).toBe(0);
    g.checkBall();
    expect(g.rules.phase).toBe('live');
  });
  it('refuses to shoot before clearing the ball', () => {
    const g = new OneOnOneGame({ seed: 1 });
    g.checkBall();
    g.rules.mustClear = true;
    g.step(DT, [{ ...NO_INPUT, shoot: true }, NO_INPUT]);
    expect(g.meterPos(0)).toBeNull();
    expect(g.message).toMatch(/arc/);
  });
  it('releases a timed shot and records the attempt', () => {
    const g = new OneOnOneGame({ seed: 3 });
    g.checkBall();
    g.players[0].x = 0;
    g.players[0].z = 4;
    g.players[1].z = 12;
    for (let i = 0; i < 87; i++) g.step(DT, [{ ...NO_INPUT, shoot: true }, NO_INPUT]);
    g.step(DT, [NO_INPUT, NO_INPUT]);
    expect(g.lastShot).not.toBeNull();
    expect(g.lastShot?.grade).toBe('perfect');
    for (let i = 0; i < 120 * 8 && g.stats[0].fga === 0; i++) g.step(DT, [NO_INPUT, NO_INPUT]);
    expect(g.stats[0].fga).toBe(1);
  });
  it('plays AI versus AI without invalid state', () => {
    const g = new OneOnOneGame({ seed: 7, humans: [false, false], difficulty: 3 });
    g.checkBall();
    for (let i = 0; i < 120 * 90; i++) {
      g.step(DT);
      for (const p of g.players) {
        expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(7.2 + 1e-6);
      }
    }
    expect(g.stats[0].fga + g.stats[1].fga).toBeGreaterThan(0);
    expect(g.rules.score[0]).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(g.ball.x + g.ball.y + g.ball.z)).toBe(true);
  });
  it('is deterministic for a given seed', () => {
    const run = () => {
      const g = new OneOnOneGame({ seed: 11, humans: [false, false] });
      g.checkBall();
      for (let i = 0; i < 120 * 30; i++) g.step(DT);
      return [g.rules.score[0], g.rules.score[1], g.ball.x, g.players[0].x];
    };
    expect(run()).toEqual(run());
  });
});

import { describe, it, expect } from 'vitest';
import { OneOnOneRules } from '../src/sim/rules';

describe('one-on-one rules', () => {
  it('awards 1 inside and 2 outside, scorer keeps the ball', () => {
    const r = new OneOnOneRules({ targetScore: 11 }, 0);
    r.checkBall();
    expect(r.onMake(0, false)).toBe(1);
    expect(r.onMake(0, true)).toBe(2);
    expect(r.score[0]).toBe(3);
    expect(r.possession).toBe(0);
    expect(r.phase).toBe('dead');
    r.afterDead();
    expect(r.phase).toBe('checkBall');
  });
  it('passes the ball without make-it-take-it', () => {
    const r = new OneOnOneRules({ makeItTakeIt: false }, 0);
    r.checkBall();
    r.onMake(0, false);
    expect(r.possession).toBe(1);
  });
  it('requires winning by two and honors the cap', () => {
    const r = new OneOnOneRules({ targetScore: 3, winByTwo: true, maxScore: 9 }, 0);
    r.score = [2, 2];
    r.onMake(0, false);
    expect(r.phase).not.toBe('over');
    r.onMake(0, false);
    expect(r.phase).toBe('over');
    expect(r.winner).toBe(0);
    const c = new OneOnOneRules({ targetScore: 3, winByTwo: true, maxScore: 4 }, 0);
    c.score = [3, 3];
    c.onMake(1, false);
    expect(c.winner).toBe(1);
  });
  it('forces a clear after a steal or defensive rebound', () => {
    const r = new OneOnOneRules({}, 0);
    r.checkBall();
    r.onSteal(1);
    expect(r.possession).toBe(1);
    expect(r.canShoot(1)).toBe(false);
    r.updateClear(1, 3);
    expect(r.canShoot(1)).toBe(false);
    r.updateClear(1, 7);
    expect(r.canShoot(1)).toBe(true);
    r.onRebound(0);
    expect(r.mustClear).toBe(true);
    r.onRebound(0);
    expect(r.mustClear).toBe(false);
  });
  it('runs the shot clock and flips possession on a violation', () => {
    const r = new OneOnOneRules({ shotClockSeconds: 2 }, 0);
    r.checkBall();
    expect(r.tick(1)).toBeNull();
    expect(r.tick(1.5)).toBe('shotClock');
    expect(r.possession).toBe(1);
    expect(r.phase).toBe('checkBall');
  });
  it('pauses the clock while a shot is in the air', () => {
    const r = new OneOnOneRules({ shotClockSeconds: 5 }, 0);
    r.checkBall();
    r.shotInFlight = true;
    r.tick(4);
    expect(r.shotClock).toBe(5);
  });
  it('gives the ball to the other player after out of bounds', () => {
    const r = new OneOnOneRules({}, 0);
    r.checkBall();
    r.onOutOfBounds(0);
    expect(r.possession).toBe(1);
    expect(r.phase).toBe('checkBall');
  });
});

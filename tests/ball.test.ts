import { describe, it, expect } from 'vitest';
import { COURT } from '../src/sim/court';
import { createBall, launchVelocity, stepBall } from '../src/sim/ball';
import type { BallEvent } from '../src/sim/ball';

function shoot(dist: number, offX: number, offZ: number, h = 2.1): BallEvent[] {
  const from = { x: 0, y: h, z: COURT.hoopZ + dist };
  const to = { x: COURT.hoopX + offX, y: COURT.hoopY, z: COURT.hoopZ + offZ };
  const v = launchVelocity(from, to, 1.2 + 0.08 * dist);
  const b = { ...createBall(), x: from.x, y: from.y, z: from.z, vx: v.vx, vy: v.vy, vz: v.vz };
  const all: BallEvent[] = [];
  for (let i = 0; i < 600; i++) {
    const ev = stepBall(b, 1 / 60);
    all.push(...ev);
    if (ev.includes('floor')) break;
  }
  return all;
}

describe('ball physics', () => {
  it('scores clean makes from many distances', () => {
    for (const d of [2, 3.5, 5, 6.75, 8]) {
      expect(shoot(d, 0, 0)).toContain('score');
      expect(shoot(d, 0, 0, 2.6)).toContain('score');
    }
  });
  it('hits the front rim on a short miss', () => {
    const ev = shoot(5, 0, 0.3);
    expect(ev).toContain('rim');
    expect(ev).not.toContain('score');
  });
  it('does not score on an airball', () => {
    expect(shoot(5, 0, 0.9)).not.toContain('score');
  });
  it('bounces off the backboard', () => {
    const b = { ...createBall(), x: 0, y: 3.5, z: 1.5, vx: 0, vy: 0, vz: -5 };
    const ev: BallEvent[] = [];
    for (let i = 0; i < 10; i++) ev.push(...stepBall(b, 1 / 60));
    expect(ev).toContain('board');
    expect(b.vz).toBeGreaterThan(0);
  });
  it('bounces on the floor and loses energy', () => {
    const b = { ...createBall(), x: 3, y: 2, z: 8 };
    let first = 0;
    let ev: BallEvent[] = [];
    for (let i = 0; i < 120 && !ev.includes('floor'); i++) ev = stepBall(b, 1 / 60);
    expect(ev).toContain('floor');
    first = b.vy;
    expect(first).toBeGreaterThan(0);
    let peak = 0;
    for (let i = 0; i < 40; i++) { stepBall(b, 1 / 60); peak = Math.max(peak, b.y); }
    expect(peak).toBeLessThan(2);
  });
});

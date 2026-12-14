import { describe, it, expect } from 'vitest';
import { createPlayer, performMove, playerSpeed, stepPlayer } from '../src/sim/player';

const right = { moveX: 1, moveZ: 0, sprint: false };
const down = { moveX: 0, moveZ: 1, sprint: false };

describe('player movement', () => {
  it('accelerates with momentum and reaches walking speed', () => {
    const p = createPlayer(0, 'a', 0, 2);
    for (let i = 0; i < 12; i++) stepPlayer(p, down, 1 / 120);
    expect(playerSpeed(p)).toBeLessThan(4);
    expect(playerSpeed(p)).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) stepPlayer(p, down, 1 / 120);
    expect(playerSpeed(p)).toBeCloseTo(4.955, 1);
  });
  it('sprinting is faster and drains stamina until exhausted', () => {
    const p = createPlayer(0, 'a', -7, 7);
    const q = createPlayer(1, 'b', -7, 7);
    for (let i = 0; i < 60; i++) { stepPlayer(p, { ...right, sprint: true }, 1 / 120); stepPlayer(q, right, 1 / 120); }
    expect(playerSpeed(p)).toBeGreaterThan(playerSpeed(q));
    const s = createPlayer(2, 'c', 0, 7);
    for (let i = 0; i < 840; i++) { stepPlayer(s, { moveX: Math.sin(i / 20), moveZ: 0, sprint: true }, 1 / 120); }
    expect(s.stamina).toBeLessThan(0.3);
    expect(s.exhausted).toBe(true);
  });
  it('keeps players inside the court', () => {
    const p = createPlayer(0, 'a', 0, 7);
    for (let i = 0; i < 1200; i++) stepPlayer(p, right, 1 / 120);
    expect(p.x).toBeLessThanOrEqual(7.2 + 1e-9);
    for (let i = 0; i < 2400; i++) stepPlayer(p, { moveX: 0, moveZ: -1, sprint: true }, 1 / 120);
    expect(p.z).toBeGreaterThanOrEqual(0.3 - 1e-9);
  });
  it('crossover adds lateral velocity and respects its cooldown', () => {
    const p = createPlayer(0, 'a', 0, 7);
    expect(performMove(p, 'crossover', 1, 0, 1)).toBe(true);
    expect(p.vx).toBeCloseTo(3.2);
    expect(performMove(p, 'crossover', 1, 0, 1)).toBe(false);
  });
  it('step-back moves away from the basket and hesitation delays a burst', () => {
    const p = createPlayer(0, 'a', 0, 7);
    performMove(p, 'stepBack', 1, 0, 1);
    expect(p.vz).toBeCloseTo(3.8);
    const q = createPlayer(1, 'b', 0, 7);
    q.vz = -4;
    performMove(q, 'hesitation', 1, 0, 1);
    expect(Math.abs(q.vz)).toBeCloseTo(1);
    expect(q.pendingTimer).toBeGreaterThan(0);
  });
});

import { describe, it, expect } from 'vitest';
import { chooseShotType, contestLevel, shotProbability } from '../src/sim/shotModel';
import type { ShotInput } from '../src/sim/shotModel';

const base: ShotInput = { distance: 5, type: 'pullup', rating: 70, contest: 0, fatigue: 0, timingScore: 0.5, streak: 0 };

describe('shot model', () => {
  it('close shots beat long shots', () => {
    expect(shotProbability({ ...base, distance: 1, type: 'layup' })).toBeGreaterThan(shotProbability({ ...base, distance: 7.5 }));
  });
  it('contest lowers the chance', () => {
    expect(shotProbability({ ...base, contest: 0.8 })).toBeLessThan(shotProbability(base));
  });
  it('fatigue lowers the chance', () => {
    expect(shotProbability({ ...base, fatigue: 0.9 })).toBeLessThan(shotProbability(base));
  });
  it('better timing and ratings raise the chance', () => {
    expect(shotProbability({ ...base, timingScore: 1 })).toBeGreaterThan(shotProbability({ ...base, timingScore: 0.1 }));
    expect(shotProbability({ ...base, rating: 90 })).toBeGreaterThan(shotProbability({ ...base, rating: 50 }));
  });
  it('hot streaks help and cold streaks hurt', () => {
    expect(shotProbability({ ...base, streak: 1 })).toBeGreaterThan(shotProbability({ ...base, streak: -1 }));
  });
  it('stays within bounds', () => {
    expect(shotProbability({ ...base, distance: 1, type: 'dunk', rating: 99, timingScore: 1, streak: 1 })).toBeLessThanOrEqual(0.97);
    expect(shotProbability({ ...base, distance: 12, rating: 20, contest: 1, fatigue: 1, timingScore: 0, streak: -1 })).toBeGreaterThanOrEqual(0.02);
  });
  it('contest level falls with defender distance', () => {
    expect(contestLevel(0.4)).toBe(1);
    expect(contestLevel(3)).toBe(0);
    expect(contestLevel(1.5)).toBeCloseTo(0.6);
  });
  it('chooses shot types by situation', () => {
    expect(chooseShotType(1.5, 4, 0.2, 80)).toBe('dunk');
    expect(chooseShotType(1.5, 4, 0.2, 50)).toBe('layup');
    expect(chooseShotType(1.5, 0, 0.2)).toBe('hook');
    expect(chooseShotType(3, 3, 0.2)).toBe('floater');
    expect(chooseShotType(6, 0, 0.8)).toBe('fadeaway');
    expect(chooseShotType(6, 2, 0.1)).toBe('pullup');
    expect(chooseShotType(6, 0, 0.1)).toBe('catchShoot');
  });
});

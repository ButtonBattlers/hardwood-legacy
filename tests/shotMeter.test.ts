import { describe, it, expect } from 'vitest';
import { gradeRelease, meterPosition, timingScore } from '../src/sim/shotMeter';

describe('shot meter', () => {
  it('grades perfect at the center', () => {
    expect(gradeRelease(0.8).grade).toBe('perfect');
  });
  it('grades good inside the window', () => {
    expect(gradeRelease(0.7).grade).toBe('good');
    expect(gradeRelease(0.9).grade).toBe('good');
  });
  it('grades early and late outside the window', () => {
    expect(gradeRelease(0.3).grade).toBe('early');
    expect(gradeRelease(1).grade).toBe('late');
  });
  it('clamps meter position', () => {
    expect(meterPosition(5000)).toBe(1);
    expect(meterPosition(-10)).toBe(0);
    expect(meterPosition(450)).toBeCloseTo(0.5);
  });
  it('scores timing from 1 down to 0', () => {
    expect(timingScore(0)).toBe(1);
    expect(timingScore(0.2)).toBeCloseTo(0.5);
    expect(timingScore(0.4)).toBe(0);
    expect(timingScore(1)).toBe(0);
  });
});

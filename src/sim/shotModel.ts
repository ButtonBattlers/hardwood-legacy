import { clamp } from './court';

export type ShotType = 'layup' | 'dunk' | 'floater' | 'hook' | 'fadeaway' | 'pullup' | 'catchShoot';

export interface ShotInput {
  distance: number;
  type: ShotType;
  rating: number;
  contest: number;
  fatigue: number;
  timingScore: number;
  streak: number;
}

const TYPE_MOD: Record<ShotType, number> = {
  dunk: 0.2,
  layup: 0.05,
  floater: 0,
  hook: 0,
  fadeaway: -0.06,
  pullup: -0.02,
  catchShoot: 0.03,
};

export function baseChance(distance: number): number {
  if (distance <= 1.5) return 0.75;
  if (distance <= 7) return 0.75 - (distance - 1.5) * (0.37 / 5.5);
  return Math.max(0.12, 0.38 - (distance - 7) * 0.08);
}

export function contestLevel(defenderDistance: number): number {
  return clamp(1 - (defenderDistance - 0.5) / 2.5, 0, 1);
}

export function shotProbability(i: ShotInput): number {
  let p = baseChance(i.distance) + TYPE_MOD[i.type];
  p += ((i.rating - 70) / 100) * 0.35;
  p -= 0.35 * clamp(i.contest, 0, 1);
  p -= 0.12 * clamp(i.fatigue, 0, 1);
  p += (clamp(i.timingScore, 0, 1) - 0.5) * 0.4;
  p += 0.05 * clamp(i.streak, -1, 1);
  return clamp(p, 0.02, 0.97);
}

export function chooseShotType(distance: number, speed: number, contest: number, dunkRating = 60): ShotType {
  if (distance <= 2.2) {
    if (speed >= 3 && dunkRating >= 70) return 'dunk';
    return speed >= 2 ? 'layup' : 'hook';
  }
  if (distance <= 3.8) return speed >= 2.5 ? 'floater' : 'hook';
  if (contest >= 0.55) return 'fadeaway';
  return speed >= 1.5 ? 'pullup' : 'catchShoot';
}

export function releaseHeight(type: ShotType): number {
  return type === 'layup' || type === 'floater' || type === 'hook' || type === 'dunk' ? 2.5 : 2.1;
}

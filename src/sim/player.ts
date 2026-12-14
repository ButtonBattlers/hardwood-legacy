import { COURT, clamp } from './court';

export type DribbleMove = 'crossover' | 'hesitation' | 'behindBack' | 'spin' | 'stepBack';
export const DRIBBLE_MOVES: DribbleMove[] = ['crossover', 'hesitation', 'behindBack', 'spin', 'stepBack'];

export interface Ratings {
  speed: number; acceleration: number; stamina: number; shooting: number; threePoint: number;
  finishing: number; ballHandle: number; perimeterD: number; steal: number; block: number; dunk: number;
}

export function uniformRatings(v: number): Ratings {
  return { speed: v, acceleration: v, stamina: v, shooting: v, threePoint: v, finishing: v, ballHandle: v, perimeterD: v, steal: v, block: v, dunk: v };
}
export const DEFAULT_RATINGS: Ratings = uniformRatings(75);

export interface GameInput {
  moveX: number; moveZ: number; sprint: boolean; shoot: boolean; action: boolean; move: DribbleMove | null;
}
export const NO_INPUT: GameInput = { moveX: 0, moveZ: 0, sprint: false, shoot: false, action: false, move: null };

export interface Player {
  id: number; name: string; x: number; z: number; vx: number; vz: number; fx: number; fz: number;
  stamina: number; exhausted: boolean; streak: number; ratings: Ratings;
  moveCooldown: number; separationTimer: number; offBalance: number; jumpTimer: number;
  pendingTimer: number; pendingX: number; pendingZ: number; lastMove: DribbleMove | null;
}

export const WALK_SPEED = 4.6;
export const SPRINT_SPEED = 7.2;

export function createPlayer(id: number, name: string, x: number, z: number, ratings: Ratings = DEFAULT_RATINGS): Player {
  return {
    id, name, x, z, vx: 0, vz: 0, fx: 0, fz: -1, stamina: 1, exhausted: false, streak: 0, ratings: { ...ratings },
    moveCooldown: 0, separationTimer: 0, offBalance: 0, jumpTimer: 0, pendingTimer: 0, pendingX: 0, pendingZ: 0, lastMove: null,
  };
}

export const playerSpeed = (p: Player): number => Math.hypot(p.vx, p.vz);

export function stepPlayer(p: Player, input: Pick<GameInput, 'moveX' | 'moveZ' | 'sprint'>, dt: number, speedScale = 1): void {
  const r = p.ratings;
  let ix = input.moveX, iz = input.moveZ;
  const mag = Math.hypot(ix, iz);
  if (mag > 1) { ix /= mag; iz /= mag; }
  const moving = mag > 0.1;
  if (p.exhausted && p.stamina >= 0.25) p.exhausted = false;
  const sprinting = input.sprint && moving && !p.exhausted && p.stamina > 0;
  const top = (sprinting ? SPRINT_SPEED : WALK_SPEED) * (0.85 + (0.3 * r.speed) / 99) * (0.75 + 0.25 * p.stamina) * speedScale * (p.offBalance > 0 ? 0.5 : 1);
  const tx = moving ? ix * top : 0;
  const tz = moving ? iz * top : 0;
  const accel = moving ? 10 + (8 * r.acceleration) / 99 : 16;
  let dvx = tx - p.vx, dvz = tz - p.vz;
  const dl = Math.hypot(dvx, dvz);
  const maxD = accel * dt;
  if (dl > maxD) { dvx *= maxD / dl; dvz *= maxD / dl; }
  p.vx += dvx; p.vz += dvz;

  if (p.pendingTimer > 0) {
    p.pendingTimer -= dt;
    if (p.pendingTimer <= 0) { p.vx += p.pendingX; p.vz += p.pendingZ; p.pendingX = 0; p.pendingZ = 0; }
  }

  p.x += p.vx * dt; p.z += p.vz * dt;
  const maxX = COURT.halfWidth - 0.3;
  const nx = clamp(p.x, -maxX, maxX);
  if (nx !== p.x) { p.x = nx; p.vx = 0; }
  const nz = clamp(p.z, 0.3, COURT.length - 0.3);
  if (nz !== p.z) { p.z = nz; p.vz = 0; }

  if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 0.2 * (1.2 - (0.4 * r.stamina) / 99));
  else p.stamina = Math.min(1, p.stamina + dt * (moving ? 0.08 : 0.15));
  if (p.stamina <= 0.02) p.exhausted = true;

  const sp = playerSpeed(p);
  if (sp > 0.4) {
    const k = Math.min(1, 12 * dt);
    p.fx += (p.vx / sp - p.fx) * k;
    p.fz += (p.vz / sp - p.fz) * k;
    const fl = Math.hypot(p.fx, p.fz) || 1;
    p.fx /= fl; p.fz /= fl;
  }

  p.moveCooldown = Math.max(0, p.moveCooldown - dt);
  p.separationTimer = Math.max(0, p.separationTimer - dt);
  p.offBalance = Math.max(0, p.offBalance - dt);
  p.jumpTimer = Math.max(0, p.jumpTimer - dt);
  p.streak -= Math.sign(p.streak) * Math.min(Math.abs(p.streak), 0.02 * dt);
}

export function performMove(p: Player, move: DribbleMove, side: 1 | -1, awayX: number, awayZ: number): boolean {
  if (p.moveCooldown > 0 || p.stamina < 0.05) return false;
  const lx = -p.fz * side, lz = p.fx * side;
  switch (move) {
    case 'crossover':
      p.vx += lx * 3.2; p.vz += lz * 3.2; p.separationTimer = 0.35; break;
    case 'hesitation':
      p.vx *= 0.25; p.vz *= 0.25; p.pendingTimer = 0.25; p.pendingX = p.fx * 3.5; p.pendingZ = p.fz * 3.5; p.separationTimer = 0.5; break;
    case 'behindBack':
      p.vx += lx * 2.4 + p.fx; p.vz += lz * 2.4 + p.fz; p.separationTimer = 0.4; break;
    case 'spin':
      p.vx += lx * 2.2 + p.fx * 1.5; p.vz += lz * 2.2 + p.fz * 1.5; p.separationTimer = 0.4; break;
    case 'stepBack':
      p.vx += awayX * 3.8; p.vz += awayZ * 3.8; p.separationTimer = 0.45; break;
  }
  p.moveCooldown = 0.8 - (0.3 * p.ratings.ballHandle) / 99;
  p.stamina = Math.max(0, p.stamina - 0.03);
  p.lastMove = move;
  return true;
}

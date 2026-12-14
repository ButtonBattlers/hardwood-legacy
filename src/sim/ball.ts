import { COURT } from './court';

export interface Vec3 { x: number; y: number; z: number }
export interface BallState extends Vec3 { vx: number; vy: number; vz: number }
export type BallEvent = 'score' | 'rim' | 'board' | 'floor';

const G = 9.81;
const TUBE = 0.02;

export function createBall(x = 0, y = 1, z = 6): BallState {
  return { x, y, z, vx: 0, vy: 0, vz: 0 };
}

export function launchVelocity(from: Vec3, to: Vec3, arc: number) {
  const apex = Math.max(from.y, to.y) + arc;
  const vy = Math.sqrt(2 * G * (apex - from.y));
  const flight = vy / G + Math.sqrt((2 * (apex - to.y)) / G);
  return { vx: (to.x - from.x) / flight, vy, vz: (to.z - from.z) / flight, flight };
}

export function stepBall(b: BallState, dt: number): BallEvent[] {
  const events: BallEvent[] = [];
  const n = Math.max(1, Math.ceil(dt * 240));
  const h = dt / n;
  const R = COURT.ballRadius;
  for (let i = 0; i < n; i++) {
    const prevY = b.y;
    b.vy -= G * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.z += b.vz * h;

    if (b.z - R < COURT.boardZ && b.vz < 0 && Math.abs(b.x) < 0.9 && b.y > 2.9 && b.y < 4.0 && b.z > 0.9) {
      b.vz *= -0.6;
      b.z = COURT.boardZ + R;
      events.push('board');
    }

    const dx = b.x - COURT.hoopX;
    const dz = b.z - COURT.hoopZ;
    const dh = Math.hypot(dx, dz);
    if (Math.abs(b.y - COURT.hoopY) < R + TUBE + 0.05) {
      const ux = dh > 1e-6 ? dx / dh : 1;
      const uz = dh > 1e-6 ? dz / dh : 0;
      const nx = b.x - (COURT.hoopX + ux * COURT.rimRadius);
      const ny = b.y - COURT.hoopY;
      const nz = b.z - (COURT.hoopZ + uz * COURT.rimRadius);
      const d = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (d < R + TUBE && d > 1e-9) {
        const ex = nx / d, ey = ny / d, ez = nz / d;
        const vn = b.vx * ex + b.vy * ey + b.vz * ez;
        if (vn < 0) {
          b.vx -= 1.5 * vn * ex;
          b.vy -= 1.5 * vn * ey;
          b.vz -= 1.5 * vn * ez;
          const push = R + TUBE - d;
          b.x += ex * push;
          b.y += ey * push;
          b.z += ez * push;
          events.push('rim');
        }
      }
    }

    if (prevY >= COURT.hoopY && b.y < COURT.hoopY && b.vy < 0 && dh < COURT.rimRadius - 0.02) {
      events.push('score');
    }

    if (b.y < R && b.vy < 0) {
      const impact = -b.vy;
      b.y = R;
      b.vy = impact * 0.78;
      b.vx *= 0.97;
      b.vz *= 0.97;
      if (impact > 1) events.push('floor');
      if (b.vy < 0.6) b.vy = 0;
    }
    if (b.y <= R + 1e-6 && b.vy === 0) {
      const f = Math.max(0, 1 - 0.6 * h);
      b.vx *= f;
      b.vz *= f;
    }
  }
  return events;
}

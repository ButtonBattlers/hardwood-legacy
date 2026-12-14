import { COURT, clamp, distToHoop } from './court';
import { DEFAULT_METER } from './shotMeter';
import { DRIBBLE_MOVES, NO_INPUT } from './player';
import type { GameInput, Player } from './player';
import { gauss } from './rng';
import type { Rng } from './rng';

export interface AiContext {
  me: Player;
  opp: Player;
  hasBall: boolean;
  oppHasBall: boolean;
  ball: { x: number; y: number; z: number };
  mustClear: boolean;
  shotClock: number;
  meterActive: boolean;
  meterElapsed: number;
  oppShooting: boolean;
}

const ERR_STD = [0.14, 0.1, 0.07, 0.045, 0.03];

function toward(inp: GameInput, fx: number, fz: number, tx: number, tz: number): number {
  const dx = tx - fx, dz = tz - fz;
  const d = Math.hypot(dx, dz);
  if (d > 0.15) { inp.moveX = dx / d; inp.moveZ = dz / d; }
  return d;
}

export class AiBrain {
  private plan: 'drive' | 'pullup' | 'probe' = 'drive';
  private planTimer = 0;
  private side: 1 | -1 = 1;
  private target = DEFAULT_METER.perfectCenter;
  private moveTimer = 0;
  private stealTimer = 0;
  private reacted = false;

  constructor(private difficulty: number, private rng: Rng) {}

  decide(c: AiContext, dt: number): GameInput {
    const inp: GameInput = { ...NO_INPUT };
    const diff = clamp(Math.round(this.difficulty), 0, 4);
    this.planTimer -= dt;
    this.moveTimer -= dt;
    this.stealTimer -= dt;
    const dOpp = Math.hypot(c.opp.x - c.me.x, c.opp.z - c.me.z);
    const dHoop = distToHoop(c.me.x, c.me.z);

    if (c.hasBall) {
      if (c.meterActive) {
        inp.shoot = (c.meterElapsed * 1000) / DEFAULT_METER.durationMs < this.target;
        return inp;
      }
      const mx = c.me.x - COURT.hoopX, mz = c.me.z - COURT.hoopZ;
      const md = Math.hypot(mx, mz) || 1;
      if (c.mustClear) {
        inp.moveX = mx / md + this.side * 0.4;
        inp.moveZ = mz / md;
        inp.sprint = c.me.stamina > 0.4;
        return inp;
      }
      if (this.planTimer <= 0) {
        const r = this.rng();
        this.plan = r < 0.5 ? 'drive' : r < 0.8 ? 'pullup' : 'probe';
        this.side = this.rng() < 0.5 ? -1 : 1;
        this.planTimer = 1.2 + this.rng() * 1.5;
      }
      const wantShoot =
        dHoop < 2.3 ||
        c.shotClock < 2.2 ||
        (this.plan === 'pullup' && dHoop > 3.8 && dHoop < 7.8 && dOpp > 0.9) ||
        (dHoop > 3.8 && dHoop < 7.5 && dOpp > 2.2 && this.rng() < dt * 1.5);
      if (wantShoot) {
        this.target = clamp(DEFAULT_METER.perfectCenter + gauss(this.rng) * ERR_STD[diff], 0.05, 0.98);
        inp.shoot = true;
        return inp;
      }
      if (this.plan === 'drive') {
        toward(inp, c.me.x, c.me.z, COURT.hoopX + this.side * 1.5, COURT.hoopZ + 1.0);
        inp.sprint = c.me.stamina > 0.35;
      } else if (this.plan === 'pullup') {
        toward(inp, c.me.x, c.me.z, clamp(c.me.x + this.side * 3, -6, 6), COURT.hoopZ + 5.5);
      } else {
        toward(inp, c.me.x, c.me.z, this.side * 4, COURT.hoopZ + 6);
      }
      if (this.moveTimer <= 0 && dOpp < 1.8) {
        inp.move = DRIBBLE_MOVES[Math.floor(this.rng() * DRIBBLE_MOVES.length)];
        this.moveTimer = 1.6 - diff * 0.2 + this.rng();
      }
      return inp;
    }

    if (c.oppHasBall) {
      const gap = 2.0 - 0.275 * diff;
      const vx = COURT.hoopX - c.opp.x, vz = COURT.hoopZ - c.opp.z;
      const vl = Math.hypot(vx, vz) || 1;
      const d = toward(inp, c.me.x, c.me.z, c.opp.x + (vx / vl) * gap, c.opp.z + (vz / vl) * gap);
      inp.sprint = d > 2.5 && c.me.stamina > 0.4;
      if (dOpp < 1.4 && this.stealTimer <= 0) {
        this.stealTimer = 0.8 + this.rng() * 0.6;
        if (this.rng() < 0.35 + 0.08 * diff) inp.action = true;
      }
      if (c.oppShooting && !this.reacted) {
        this.reacted = true;
        if (dOpp < 2.0 && this.rng() < 0.3 + 0.15 * diff) inp.action = true;
      }
      if (!c.oppShooting) this.reacted = false;
      return inp;
    }

    toward(inp, c.me.x, c.me.z, c.ball.x, c.ball.z);
    inp.sprint = c.me.stamina > 0.4;
    return inp;
  }
}

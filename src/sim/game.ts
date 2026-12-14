import { COURT, clamp, distToHoop, isThree } from './court';
import { createBall, launchVelocity, stepBall } from './ball';
import type { BallEvent, BallState } from './ball';
import { AiBrain } from './ai';
import type { AiContext } from './ai';
import { gradeRelease, meterPosition, timingScore } from './shotMeter';
import type { Grade } from './shotMeter';
import { chooseShotType, contestLevel, releaseHeight, shotProbability } from './shotModel';
import type { ShotType } from './shotModel';
import { DEFAULT_RATINGS, NO_INPUT, createPlayer, performMove, playerSpeed, stepPlayer, uniformRatings } from './player';
import type { GameInput, Player, Ratings } from './player';
import { OneOnOneRules } from './rules';
import type { RulesConfig } from './rules';
import { mulberry32 } from './rng';
import type { Rng } from './rng';

export interface GameConfig {
  seed: number;
  rules: Partial<RulesConfig>;
  difficulty: number;
  humans: [boolean, boolean];
  ratings?: [Ratings, Ratings];
}

export interface Stats {
  fgm: number; fga: number; threes: number; steals: number; blocks: number; rebounds: number; turnovers: number;
}

export interface ShotRecord {
  shooter: 0 | 1; distance: number; three: boolean; type: ShotType; grade: Grade;
  probability: number; contest: number; age: number; resolved: boolean; made: boolean;
}

interface Meter { player: 0 | 1; elapsed: number; type: ShotType }

const newStats = (): Stats => ({ fgm: 0, fga: 0, threes: 0, steals: 0, blocks: 0, rebounds: 0, turnovers: 0 });
const METER_SECONDS = 0.9;

export class OneOnOneGame {
  cfg: GameConfig;
  rules: OneOnOneRules;
  rng: Rng;
  players: [Player, Player];
  ball: BallState = createBall();
  holder: 0 | 1 | null = 0;
  meter: Meter | null = null;
  shot: ShotRecord | null = null;
  lastShot: ShotRecord | null = null;
  stats: [Stats, Stats] = [newStats(), newStats()];
  message = '';
  msgTimer = 0;
  time = 0;
  events: BallEvent[] = [];
  private brains: (AiBrain | null)[];
  private prevShoot = [false, false];
  private prevAction = [false, false];
  private stealCd = [0, 0];
  private deadTimer = 0;
  private checkTimer = 0;
  private lastTouch: 0 | 1 = 0;
  private reboundPending = false;

  constructor(partial: Partial<GameConfig> = {}) {
    this.cfg = { seed: 1, rules: {}, difficulty: 2, humans: [true, false], ...partial };
    this.rng = mulberry32(this.cfg.seed);
    this.rules = new OneOnOneRules(this.cfg.rules, 0);
    const [r0, r1] = this.cfg.ratings ?? [DEFAULT_RATINGS, uniformRatings(58 + this.cfg.difficulty * 6)];
    this.players = [createPlayer(0, 'You', 0, 9, r0), createPlayer(1, 'CPU', 0, 7.6, r1)];
    this.brains = this.cfg.humans.map((h, i) => (h ? null : new AiBrain(this.cfg.difficulty, mulberry32(this.cfg.seed + 101 * (i + 1)))));
    this.setupCheckBall();
  }

  setMessage(text: string, seconds = 1.6): void {
    this.message = text;
    this.msgTimer = seconds;
  }

  meterPos(i: number): number | null {
    return this.meter && this.meter.player === i ? meterPosition(this.meter.elapsed * 1000) : null;
  }

  checkBall(): void {
    if (this.rules.checkBall()) {
      this.checkTimer = 0;
      this.setMessage('Play!', 0.8);
    }
  }

  private setupCheckBall(): void {
    const off = this.rules.possession;
    const def = off === 0 ? 1 : 0;
    const o = this.players[off], d = this.players[def];
    o.x = 0; o.z = 9; d.x = 0; d.z = 7.6;
    o.fx = 0; o.fz = -1; d.fx = 0; d.fz = 1;
    for (const p of this.players) {
      p.vx = 0; p.vz = 0; p.offBalance = 0; p.jumpTimer = 0; p.separationTimer = 0;
      p.pendingTimer = 0; p.pendingX = 0; p.pendingZ = 0;
      p.stamina = Math.min(1, p.stamina + 0.2);
    }
    this.meter = null;
    this.shot = null;
    this.reboundPending = false;
    this.holder = off;
    this.checkTimer = 0;
    this.syncHeld();
    this.setMessage('Check ball', 1.2);
  }

  private syncHeld(): void {
    if (this.holder === null) return;
    const p = this.players[this.holder];
    this.ball.x = p.x + p.fx * 0.4 - p.fz * 0.2;
    this.ball.z = p.z + p.fz * 0.4 + p.fx * 0.2;
    this.ball.y = 0.2 + 0.55 * Math.abs(Math.sin(this.time * 8.5));
    this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
  }

  private aiContext(i: 0 | 1): AiContext {
    const o = i === 0 ? 1 : 0;
    const m = this.meter;
    return {
      me: this.players[i], opp: this.players[o],
      hasBall: this.holder === i, oppHasBall: this.holder === o,
      ball: { x: this.ball.x, y: this.ball.y, z: this.ball.z },
      mustClear: this.rules.mustClear && this.rules.possession === i,
      shotClock: this.rules.shotClock,
      meterActive: !!m && m.player === i, meterElapsed: m && m.player === i ? m.elapsed : 0,
      oppShooting: !!m && m.player === o,
    };
  }

  private idle(dt: number): void {
    for (const p of this.players) stepPlayer(p, NO_INPUT, dt);
  }

  step(dt: number, humanInputs: [GameInput, GameInput] = [NO_INPUT, NO_INPUT]): void {
    this.time += dt;
    this.events = [];
    if (this.msgTimer > 0) this.msgTimer -= dt;
    const phase = this.rules.phase;
    if (phase === 'over') return;
    if (phase === 'checkBall') {
      this.checkTimer += dt;
      this.syncHeld();
      if (this.checkTimer >= 1.5) this.checkBall();
      return;
    }
    if (phase === 'dead') {
      this.deadTimer -= dt;
      this.events = stepBall(this.ball, dt);
      this.idle(dt);
      if (this.deadTimer <= 0) {
        this.rules.afterDead();
        this.setupCheckBall();
      }
      return;
    }

    const inputs: [GameInput, GameInput] = [0, 1].map((i) => {
      const brain = this.brains[i];
      return brain ? brain.decide(this.aiContext(i as 0 | 1), dt) : humanInputs[i];
    }) as [GameInput, GameInput];

    for (let k = 0; k < 2; k++) {
      const i = k as 0 | 1;
      const inp = inputs[i];
      const p = this.players[i];
      const actionEdge = inp.action && !this.prevAction[i];
      this.prevAction[i] = inp.action;
      this.stealCd[i] = Math.max(0, this.stealCd[i] - dt);

      if (inp.move && this.holder === i && !this.meter) {
        const cross = p.fx * inp.moveZ - p.fz * inp.moveX;
        const ax = p.x - COURT.hoopX, az = p.z - COURT.hoopZ;
        const al = Math.hypot(ax, az) || 1;
        performMove(p, inp.move, cross >= 0 ? 1 : -1, ax / al, az / al);
      }

      if (this.holder === i && !this.meter && inp.shoot && !this.prevShoot[i]) this.tryStartShot(i);
      if (this.meter && this.meter.player === i) {
        this.meter.elapsed += dt;
        if (!inp.shoot || this.meter.elapsed >= METER_SECONDS) this.releaseShot(i);
      }
      this.prevShoot[i] = inp.shoot;

      if (actionEdge) this.doAction(i);

      const shooting = this.meter !== null && this.meter.player === i;
      stepPlayer(p, inp, dt, shooting ? 0.25 : this.holder === i ? 0.95 : 1);
    }

    if (this.holder !== null) {
      this.syncHeld();
    } else {
      const ev = stepBall(this.ball, dt);
      this.events = ev;
      this.handleEvents(ev);
    }
    if (this.rules.phase !== 'live') return;

    if (this.shot) {
      this.shot.age += dt;
      if (!this.shot.resolved && this.shot.age > 6) this.resolveShot(false);
    }

    if (this.holder === null) {
      this.tryPickup();
      if (this.rules.phase === 'live' && this.isOut()) this.handleOut();
    }
    if (this.rules.phase !== 'live') return;

    if (this.holder !== null) {
      const p = this.players[this.holder];
      this.rules.updateClear(this.holder, distToHoop(p.x, p.z));
      if (this.rules.tick(dt) === 'shotClock') {
        this.stats[this.holder].turnovers++;
        this.setMessage('Shot clock violation');
        this.meter = null;
        this.setupCheckBall();
      }
    }
  }

  private isOut(): boolean {
    const b = this.ball;
    return Math.abs(b.x) > COURT.halfWidth + 0.3 || b.z < -0.5 || b.z > COURT.length + 0.5;
  }

  private handleOut(): void {
    if (this.shot && !this.shot.resolved) this.resolveShot(false);
    this.rules.onOutOfBounds(this.lastTouch);
    this.setMessage('Out of bounds');
    this.setupCheckBall();
  }

  private handleEvents(ev: BallEvent[]): void {
    for (const e of ev) {
      if (e === 'score' && this.shot && !this.shot.resolved) this.resolveShot(true);
      else if (e === 'floor' && this.shot && !this.shot.resolved && this.shot.age > 0.2) this.resolveShot(false);
      if (this.rules.phase !== 'live') return;
    }
  }

  private tryStartShot(i: 0 | 1): void {
    if (!this.rules.canShoot(i)) {
      if (this.rules.mustClear && this.rules.possession === i) this.setMessage('Clear the ball past the arc', 1.2);
      return;
    }
    const p = this.players[i], d = this.players[i === 0 ? 1 : 0];
    const dist = distToHoop(p.x, p.z);
    const contest = contestLevel(Math.hypot(d.x - p.x, d.z - p.z));
    this.meter = { player: i, elapsed: 0, type: chooseShotType(dist, playerSpeed(p), contest, p.ratings.dunk) };
  }

  private releaseShot(i: 0 | 1): void {
    const m = this.meter;
    if (!m) return;
    this.meter = null;
    const o = i === 0 ? 1 : 0;
    const p = this.players[i], d = this.players[o];
    const { grade, error } = gradeRelease(meterPosition(m.elapsed * 1000));
    const dist = distToHoop(p.x, p.z);
    const three = isThree(p.x, p.z);
    const dd = Math.hypot(d.x - p.x, d.z - p.z);
    const infront = (d.x - p.x) * (COURT.hoopX - p.x) + (d.z - p.z) * (COURT.hoopZ - p.z) > 0;
    let contest = contestLevel(dd) * (0.6 + (0.4 * d.ratings.perimeterD) / 99) * (infront ? 1 : 0.3);
    if (p.separationTimer > 0) contest *= 0.6;
    if (d.jumpTimer > 0) contest = Math.min(1, contest + 0.25);
    this.lastTouch = i;
    this.reboundPending = true;

    if (d.jumpTimer > 0 && dd < 1.4 && infront) {
      const pb = clamp(0.12 + (0.25 * d.ratings.block) / 99 - (0.1 * p.ratings.finishing) / 99, 0.03, 0.5);
      if (this.rng() < pb) {
        const l = dd || 1;
        this.ball.x = p.x; this.ball.y = 2.4; this.ball.z = p.z;
        this.ball.vx = ((d.x - p.x) / l) * 3 + (this.rng() - 0.5) * 2;
        this.ball.vy = 2;
        this.ball.vz = ((d.z - p.z) / l) * 3 + (this.rng() - 0.5) * 2;
        this.holder = null;
        this.shot = null;
        this.rules.shotInFlight = false;
        this.stats[i].fga++;
        this.stats[o].blocks++;
        p.streak = Math.max(-1, p.streak - 0.1);
        this.setMessage('Blocked!');
        return;
      }
    }

    const r = p.ratings;
    const rating = three ? r.threePoint : dist <= 3 ? r.finishing : r.shooting;
    const prob = shotProbability({
      distance: dist, type: m.type, rating, contest, fatigue: 1 - p.stamina, timingScore: timingScore(error), streak: p.streak,
    });
    const made = this.rng() < prob;
    const from = { x: p.x, y: releaseHeight(m.type), z: p.z };
    const b = this.ball;
    if (m.type === 'dunk' && made) {
      b.x = COURT.hoopX; b.y = COURT.hoopY + 0.3; b.z = COURT.hoopZ;
      b.vx = 0; b.vy = -3; b.vz = 0;
    } else {
      let target = { x: COURT.hoopX, y: COURT.hoopY, z: COURT.hoopZ };
      if (!made) {
        const airball = Math.abs(error) > 0.25 && this.rng() < 0.6;
        const ang = this.rng() * Math.PI * 2;
        const off = airball ? 0.5 + this.rng() * 0.4 : 0.25 + this.rng() * 0.1;
        target = { x: COURT.hoopX + Math.cos(ang) * off, y: COURT.hoopY, z: COURT.hoopZ + Math.sin(ang) * off };
      }
      const lv = launchVelocity(from, target, 1.2 + 0.08 * dist);
      b.x = from.x; b.y = from.y; b.z = from.z;
      b.vx = lv.vx; b.vy = lv.vy; b.vz = lv.vz;
    }
    this.holder = null;
    this.rules.shotInFlight = true;
    this.shot = { shooter: i, distance: dist, three, type: m.type, grade, probability: prob, contest, age: 0, resolved: false, made };
    this.lastShot = this.shot;
    this.setMessage(grade === 'perfect' ? 'Perfect release!' : grade === 'good' ? 'Good release' : grade === 'early' ? 'Early' : 'Late', 1.0);
  }

  private resolveShot(made: boolean): void {
    const s = this.shot;
    if (!s || s.resolved) return;
    s.resolved = true;
    s.made = made;
    const p = this.players[s.shooter];
    const st = this.stats[s.shooter];
    st.fga++;
    this.rules.shotInFlight = false;
    if (made) {
      st.fgm++;
      if (s.three) st.threes++;
      p.streak = Math.min(1, p.streak + 0.25);
      this.reboundPending = false;
      const pts = this.rules.onMake(s.shooter, s.three);
      this.holder = null;
      this.deadTimer = 1.6;
      this.setMessage(this.rules.phase === 'over' ? (this.rules.winner === 0 ? 'You win!' : 'CPU wins') : '+' + pts, 1.6);
    } else {
      p.streak = Math.max(-1, p.streak - 0.2);
      this.setMessage('Miss', 1.0);
    }
    this.shot = null;
  }

  private doAction(i: 0 | 1): void {
    const o = i === 0 ? 1 : 0;
    const p = this.players[i], q = this.players[o];
    if (this.holder === i || this.stealCd[i] > 0) return;
    this.stealCd[i] = 0.9;
    p.jumpTimer = 0.45;
    if (this.holder !== o || this.meter) return;
    const dist = Math.hypot(q.x - p.x, q.z - p.z);
    if (dist < 1.3) {
      const prob = clamp(0.16 + (p.ratings.steal - q.ratings.ballHandle) / 250 + (q.offBalance > 0 ? 0.1 : 0) - (q.separationTimer > 0 ? 0.1 : 0), 0.03, 0.5);
      if (this.rng() < prob) {
        this.holder = i;
        this.rules.onSteal(i);
        this.lastTouch = i;
        this.stats[i].steals++;
        this.stats[o].turnovers++;
        this.setMessage('Steal!');
      } else {
        p.offBalance = 0.6;
      }
    } else {
      p.offBalance = 0.35;
    }
  }

  private tryPickup(): void {
    if (this.ball.y > 2.4) return;
    if (this.shot && this.shot.age < 0.35) return;
    let best = -1, bd = 0.75;
    for (let i = 0; i < 2; i++) {
      const d = Math.hypot(this.players[i].x - this.ball.x, this.players[i].z - this.ball.z);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return;
    const i = best as 0 | 1;
    if (this.shot && !this.shot.resolved) this.resolveShot(false);
    if (this.rules.phase !== 'live') return;
    if (this.reboundPending) {
      this.stats[i].rebounds++;
      this.reboundPending = false;
    }
    this.rules.onRebound(i);
    this.holder = i;
    this.lastTouch = i;
    if (this.rules.mustClear) this.setMessage('Take it back', 1.2);
  }
}

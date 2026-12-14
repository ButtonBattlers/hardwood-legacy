export interface RulesConfig {
  targetScore: number;
  winByTwo: boolean;
  makeItTakeIt: boolean;
  insidePoints: number;
  outsidePoints: number;
  shotClockSeconds: number;
  clearDistance: number;
  maxScore: number;
}

export type Phase = 'checkBall' | 'live' | 'dead' | 'over';

export const DEFAULT_RULES: RulesConfig = {
  targetScore: 11,
  winByTwo: true,
  makeItTakeIt: true,
  insidePoints: 1,
  outsidePoints: 2,
  shotClockSeconds: 14,
  clearDistance: 6.9,
  maxScore: 15,
};

export class OneOnOneRules {
  cfg: RulesConfig;
  score: [number, number] = [0, 0];
  possession: 0 | 1;
  phase: Phase = 'checkBall';
  shotClock: number;
  mustClear = false;
  winner: 0 | 1 | null = null;
  shotInFlight = false;

  constructor(cfg: Partial<RulesConfig> = {}, firstPossession: 0 | 1 = 0) {
    const target = cfg.targetScore ?? DEFAULT_RULES.targetScore;
    this.cfg = { ...DEFAULT_RULES, maxScore: target + 4, ...cfg };
    this.possession = firstPossession;
    this.shotClock = this.cfg.shotClockSeconds;
  }

  private other(i: 0 | 1): 0 | 1 { return i === 0 ? 1 : 0; }

  checkBall(): boolean {
    if (this.phase !== 'checkBall') return false;
    this.phase = 'live';
    this.shotClock = this.cfg.shotClockSeconds;
    return true;
  }

  tick(dt: number): 'shotClock' | null {
    if (this.phase !== 'live' || this.shotInFlight) return null;
    this.shotClock -= dt;
    if (this.shotClock <= 0) {
      this.shotClock = 0;
      this.onTurnover();
      return 'shotClock';
    }
    return null;
  }

  canShoot(i: number): boolean {
    return this.phase === 'live' && this.possession === i && !this.mustClear;
  }

  updateClear(i: number, distToHoop: number): void {
    if (this.mustClear && this.possession === i && distToHoop >= this.cfg.clearDistance) this.mustClear = false;
  }

  pointsFor(three: boolean): number {
    return three ? this.cfg.outsidePoints : this.cfg.insidePoints;
  }

  onMake(i: 0 | 1, three: boolean): number {
    const pts = this.pointsFor(three);
    this.score[i] += pts;
    this.shotInFlight = false;
    const s = this.score[i];
    const o = this.score[this.other(i)];
    if (s >= this.cfg.maxScore || (s >= this.cfg.targetScore && (!this.cfg.winByTwo || s - o >= 2))) {
      this.phase = 'over';
      this.winner = i;
    } else {
      this.phase = 'dead';
      this.possession = this.cfg.makeItTakeIt ? i : this.other(i);
      this.mustClear = false;
    }
    return pts;
  }

  afterDead(): void {
    if (this.phase === 'dead') {
      this.phase = 'checkBall';
      this.shotClock = this.cfg.shotClockSeconds;
    }
  }

  onRebound(i: 0 | 1): void {
    if (i !== this.possession) {
      this.possession = i;
      this.mustClear = true;
    } else {
      this.mustClear = false;
    }
    this.shotInFlight = false;
    this.shotClock = this.cfg.shotClockSeconds;
  }

  onSteal(i: 0 | 1): void {
    this.possession = i;
    this.mustClear = true;
    this.shotInFlight = false;
    this.shotClock = this.cfg.shotClockSeconds;
  }

  onTurnover(): void {
    this.possession = this.other(this.possession);
    this.mustClear = false;
    this.shotInFlight = false;
    this.phase = 'checkBall';
    this.shotClock = this.cfg.shotClockSeconds;
  }

  onOutOfBounds(lastTouch: 0 | 1): void {
    this.possession = this.other(lastTouch);
    this.mustClear = false;
    this.shotInFlight = false;
    this.phase = 'checkBall';
    this.shotClock = this.cfg.shotClockSeconds;
  }
}

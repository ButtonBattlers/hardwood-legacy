export type Grade = 'early' | 'good' | 'perfect' | 'late';

export interface MeterConfig {
  durationMs: number;
  perfectCenter: number;
  perfectHalf: number;
  goodHalf: number;
  falloff: number;
}

export const DEFAULT_METER: MeterConfig = {
  durationMs: 900,
  perfectCenter: 0.8,
  perfectHalf: 0.04,
  goodHalf: 0.12,
  falloff: 0.4,
};

export function meterPosition(elapsedMs: number, cfg: MeterConfig = DEFAULT_METER): number {
  return Math.min(1, Math.max(0, elapsedMs / cfg.durationMs));
}

export function gradeRelease(pos: number, cfg: MeterConfig = DEFAULT_METER): { grade: Grade; error: number } {
  const error = pos - cfg.perfectCenter;
  const a = Math.abs(error);
  if (a <= cfg.perfectHalf) return { grade: 'perfect', error };
  if (a <= cfg.goodHalf) return { grade: 'good', error };
  return { grade: error < 0 ? 'early' : 'late', error };
}

export function timingScore(error: number, cfg: MeterConfig = DEFAULT_METER): number {
  return Math.max(0, 1 - Math.abs(error) / cfg.falloff);
}

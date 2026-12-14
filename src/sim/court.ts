export const COURT = {
  halfWidth: 7.5,
  length: 14,
  hoopX: 0,
  hoopY: 3.05,
  hoopZ: 1.575,
  rimRadius: 0.2286,
  ballRadius: 0.12,
  threeRadius: 6.75,
  boardZ: 1.2,
} as const;

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const distToHoop = (x: number, z: number): number => Math.hypot(x - COURT.hoopX, z - COURT.hoopZ);
export const isThree = (x: number, z: number): boolean => distToHoop(x, z) > COURT.threeRadius;

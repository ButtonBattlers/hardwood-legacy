import type { DribbleMove, GameInput } from './sim/player';

const MOVE_KEYS: Record<string, DribbleMove> = {
  Digit1: 'crossover', Digit2: 'hesitation', Digit3: 'behindBack', Digit4: 'spin', Digit5: 'stepBack',
};
const PAD_MOVES: Record<number, DribbleMove> = { 4: 'crossover', 12: 'hesitation', 1: 'behindBack', 3: 'spin', 5: 'stepBack' };

export class InputState {
  private keys = new Set<string>();
  private pendingMove: DribbleMove | null = null;
  private pendingCheck = false;
  private pendingCamera = false;
  private pendingHelp = false;
  private padPrev: boolean[] = [];

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        if (MOVE_KEYS[e.code]) this.pendingMove = MOVE_KEYS[e.code];
        if (e.code === 'Enter' || e.code === 'Space') this.pendingCheck = true;
        if (e.code === 'KeyC') this.pendingCamera = true;
        if (e.code === 'KeyH') this.pendingHelp = true;
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  consumeCheck(): boolean { const v = this.pendingCheck; this.pendingCheck = false; return v; }
  consumeCamera(): boolean { const v = this.pendingCamera; this.pendingCamera = false; return v; }
  consumeHelp(): boolean { const v = this.pendingHelp; this.pendingHelp = false; return v; }

  private down(...codes: string[]): boolean { return codes.some((c) => this.keys.has(c)); }

  read(): GameInput {
    let moveX = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0);
    let moveZ = (this.down('KeyS', 'ArrowDown') ? 1 : 0) - (this.down('KeyW', 'ArrowUp') ? 1 : 0);
    let sprint = this.down('ShiftLeft', 'ShiftRight');
    let shoot = this.down('Space', 'KeyK');
    let action = this.down('KeyJ');
    const move = this.pendingMove;
    this.pendingMove = null;
    let padMove: DribbleMove | null = null;

    const pad = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads()[0] : null;
    if (pad) {
      const ax = Math.abs(pad.axes[0]) > 0.15 ? pad.axes[0] : 0;
      const az = Math.abs(pad.axes[1]) > 0.15 ? pad.axes[1] : 0;
      if (ax !== 0 || az !== 0) { moveX = ax; moveZ = az; }
      sprint = sprint || !!pad.buttons[7]?.pressed;
      shoot = shoot || !!pad.buttons[0]?.pressed;
      action = action || !!pad.buttons[2]?.pressed;
      pad.buttons.forEach((b, idx) => {
        if (b.pressed && !this.padPrev[idx]) {
          if (PAD_MOVES[idx]) padMove = PAD_MOVES[idx];
          if (idx === 9 || idx === 0) this.pendingCheck = true;
        }
        this.padPrev[idx] = b.pressed;
      });
    }
    return { moveX, moveZ, sprint, shoot, action, move: move ?? padMove };
  }
}

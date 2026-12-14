import { DEFAULT_METER } from '../sim/shotMeter';
import type { OneOnOneGame } from '../sim/game';

const HELP = 'WASD / arrows  move\nShift  sprint\nHold Space or K  shot meter (release in green)\nJ  steal / block\n1-5  crossover, hesitation, behind-back, spin, step-back\nC  camera    H  hide help\nEnter  check ball\nGamepad: stick, A shoot, X steal, RT sprint';

export class Hud {
  private el: Record<string, HTMLElement> = {};
  private helpVisible = true;

  constructor(parent: HTMLElement) {
    const root = document.createElement('div');
    root.id = 'hud';
    const g = DEFAULT_METER;
    const good = `left:${(g.perfectCenter - g.goodHalf) * 100}%;width:${g.goodHalf * 200}%`;
    const perf = `left:${(g.perfectCenter - g.perfectHalf) * 100}%;width:${g.perfectHalf * 200}%`;
    root.innerHTML = `<div id='score'></div><div id='clock'></div><div id='msg'></div>` +
      `<div id='meter'><div class='good' style='${good}'></div><div class='perfect' style='${perf}'></div><div class='needle' id='needle'></div></div>` +
      `<div id='stam'><div id='stamfill'></div></div><div id='stats'></div><div id='help'>${HELP}</div>`;
    parent.appendChild(root);
    for (const id of ['score', 'clock', 'msg', 'meter', 'needle', 'stamfill', 'stats', 'help']) {
      this.el[id] = root.querySelector('#' + id) as HTMLElement;
    }
  }

  toggleHelp(): void {
    this.helpVisible = !this.helpVisible;
    this.el.help.style.display = this.helpVisible ? 'block' : 'none';
  }

  update(game: OneOnOneGame | null): void {
    if (!game) return;
    const r = game.rules;
    this.el.score.textContent = `YOU ${r.score[0]}  -  ${r.score[1]} CPU   (to ${r.cfg.targetScore})`;
    this.el.clock.textContent = r.phase === 'live' ? `Shot clock ${Math.ceil(r.shotClock)}  |  ${r.possession === 0 ? 'Your ball' : 'CPU ball'}` : r.phase === 'checkBall' ? 'Check ball (Enter)' : '';
    this.el.msg.textContent = game.msgTimer > 0 ? game.message : '';
    const pos = game.meterPos(0);
    this.el.meter.style.display = pos === null ? 'none' : 'block';
    if (pos !== null) this.el.needle.style.left = `${pos * 100}%`;
    this.el.stamfill.style.width = `${game.players[0].stamina * 100}%`;
    const s = game.stats[0], c = game.stats[1];
    this.el.stats.textContent = `You  FG ${s.fgm}/${s.fga}  3P ${s.threes}  STL ${s.steals}  BLK ${s.blocks}  REB ${s.rebounds}  TO ${s.turnovers}\nCPU  FG ${c.fgm}/${c.fga}  3P ${c.threes}  STL ${c.steals}  BLK ${c.blocks}  REB ${c.rebounds}  TO ${c.turnovers}`;
  }
}

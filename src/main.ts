import { GameView } from './render/view';
import { Hud } from './render/hud';
import { InputState } from './input';
import { OneOnOneGame } from './sim/game';
import { NO_INPUT } from './sim/player';

const STEP = 1 / 120;
const app = document.getElementById('app') as HTMLElement;
const view = new GameView(app);
const hud = new Hud(document.body);
const input = new InputState();
let game: OneOnOneGame | null = null;
let menuOpen = false;

function showMenu(result?: string): void {
  menuOpen = true;
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<h1>HARDWOOD LEGACY</h1><div>Street 1v1 (Milestone 1)</div>` + (result ? `<h2>${result}</h2>` : '') +
    `<label>Difficulty <select id='diff'><option value='0'>Rookie</option><option value='1'>Amateur</option><option value='2' selected>Pro</option><option value='3'>All-Star</option><option value='4'>Legend</option></select></label>` +
    `<label>Play to <select id='target'><option>7</option><option selected>11</option><option>15</option></select></label>` +
    `<button id='go'>Start</button>`;
  document.body.appendChild(o);
  (o.querySelector('#go') as HTMLElement).onclick = () => {
    const diff = Number((o.querySelector('#diff') as HTMLSelectElement).value);
    const target = Number((o.querySelector('#target') as HTMLSelectElement).value);
    game = new OneOnOneGame({ seed: Date.now() % 2147483647, difficulty: diff, rules: { targetScore: target } });
    o.remove();
    menuOpen = false;
  };
}

let last = performance.now();
let acc = 0;
function frame(now: number): void {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  if (input.consumeCamera()) view.cycleCamera();
  if (input.consumeHelp()) hud.toggleHelp();
  if (game && !menuOpen) {
    if (input.consumeCheck() && game.rules.phase === 'checkBall') game.checkBall();
    while (acc >= STEP) {
      game.step(STEP, [input.read(), NO_INPUT]);
      acc -= STEP;
    }
    if (game.rules.phase === 'over' && game.msgTimer <= 0) {
      showMenu(`${game.rules.winner === 0 ? 'You win' : 'CPU wins'} ${game.rules.score[0]} - ${game.rules.score[1]}`);
    }
  } else {
    acc = 0;
  }
  view.render(game);
  hud.update(game);
  requestAnimationFrame(frame);
}

showMenu();
requestAnimationFrame(frame);

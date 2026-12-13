// Keyboard and mouse, translated into world actions. One button does the
// fishing (hold to charge, release to cast, press to strike, hold to
// reel); the log screen adds S to sell, 1/2/3 to buy, Enter for tomorrow.

import { W } from './config.js';
import { pressDown, pressUp, confirmKey, sellCreel, buyGear, nextDay } from './world.js';
import { wakeAudio, toggleMute } from './audio.js';

export function attachInput(canvas, g) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    wakeAudio();
    const p = toGame(event);
    if (p.x > W - 72 && p.y < 58) { toggleMute(); return; }
    if (g.state === 'log') {
      if (p.y > 640) { nextDay(g); return; }
      if (p.x < 620 && p.y > 540) { sellCreel(g); return; }
      if (p.x > 700) {
        const row = Math.floor((p.y - 222) / 118);
        const tracks = ['rod', 'bait', 'line'];
        if (row >= 0 && row < 3) buyGear(g, tracks[row]);
        return;
      }
      return;
    }
    pressDown(g);
  });

  window.addEventListener('pointerup', () => pressUp(g));

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    wakeAudio();
    if (event.code === 'Space') {
      event.preventDefault();
      if (g.state === 'log') return;
      pressDown(g);
    } else if (event.code === 'Enter') {
      confirmKey(g);
    } else if (event.code === 'KeyM') {
      toggleMute();
    } else if (event.code === 'KeyS') {
      sellCreel(g);
    } else if (event.code === 'Digit1') {
      buyGear(g, 'rod');
    } else if (event.code === 'Digit2') {
      buyGear(g, 'bait');
    } else if (event.code === 'Digit3') {
      buyGear(g, 'line');
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') pressUp(g);
  });
}

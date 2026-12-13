// All drawing. The scene is layered back to front: sky and light, two
// mountain ridges, water with the sun's glitter path, fishing zones,
// fish shadows, jetty and angler, rod and line, then HUD and panels.
// Light comes from config's LIGHT_KEYS, lerped by the in-game hour, so a
// day visibly slides from dawn through dusk into night.

import {
  W, H, SURFACE_Y, JETTY_DECK_Y, ANGLER_X, CAST_MIN_X, CAST_MAX_X,
  ZONES, LIGHT_KEYS, GEAR, clockLabel, clamp, lerp,
} from './config.js';
import { speciesById, starRow } from './species.js';
import { drawFish, fishLengthPx } from './fish-art.js';
import { creelKg, creelCoins, rodTier, band } from './world.js';
import { isMuted } from './audio.js';

const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const UI_FONT = 'Verdana, Geneva, sans-serif';

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(',')})`;
}

export function lightAt(hour) {
  const keys = LIGHT_KEYS;
  if (hour <= keys[0].hour) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    if (hour <= keys[i].hour) {
      const a = keys[i - 1];
      const b = keys[i];
      const t = (hour - a.hour) / (b.hour - a.hour);
      const out = { hour };
      for (const k of ['skyTop', 'skyMid', 'skyLow', 'sun', 'waterTop', 'waterDeep', 'hillFar', 'hillNear']) {
        out[k] = mixHex(a[k], b[k], t);
      }
      out.sunY = lerp(a.sunY, b.sunY, t);
      out.glow = lerp(a.glow, b.glow, t);
      return out;
    }
  }
  return keys[keys.length - 1];
}

// Deterministic ridge line from layered sines — same mountains every load.
function ridgeY(x, base, amp, seed) {
  return base
    - Math.abs(Math.sin(x * 0.004 + seed)) * amp
    - Math.sin(x * 0.011 + seed * 2.3) * amp * 0.35
    - Math.sin(x * 0.027 + seed * 5.1) * amp * 0.14;
}

function drawRidge(ctx, base, amp, seed, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y + 2);
  for (let x = 0; x <= W; x += 16) ctx.lineTo(x, ridgeY(x, base, amp, seed));
  ctx.lineTo(W, SURFACE_Y + 2);
  ctx.closePath();
  ctx.fill();
}

const STAR_FIELD = Array.from({ length: 130 }, (_, i) => ({
  x: (i * 173.3) % W,
  y: (i * 97.7) % 330,
  r: 0.8 + ((i * 37) % 10) / 6,
  tw: i * 1.7,
}));

function drawSky(ctx, g, light, hour) {
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  grad.addColorStop(0, light.skyTop);
  grad.addColorStop(0.55, light.skyMid);
  grad.addColorStop(1, light.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURFACE_Y);

  const darkness = clamp((hour - 19.6) / 1.6, 0, 1) + clamp((6.4 - hour) / 1.2, 0, 0.6);
  if (darkness > 0.03) {
    for (const s of STAR_FIELD) {
      ctx.globalAlpha = darkness * (0.45 + 0.4 * Math.sin(g.time * 1.6 + s.tw));
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun (or moon after dark) and its halo.
  const sunX = lerp(430, 1010, clamp((hour - 5.5) / 15, 0, 1));
  const night = hour >= 20.4;
  const orbY = night ? 128 : light.sunY;
  const halo = ctx.createRadialGradient(sunX, orbY, 8, sunX, orbY, 240);
  halo.addColorStop(0, light.sun);
  halo.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.globalAlpha = night ? 0.35 : light.glow;
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 240, orbY - 240, 480, 480);
  ctx.globalAlpha = 1;
  if (night) {
    // Crescent moon: outer arc around the left, inner curve biting back.
    ctx.fillStyle = '#e9edff';
    ctx.beginPath();
    ctx.arc(sunX, orbY, 30, -Math.PI / 2, Math.PI / 2, true);
    ctx.quadraticCurveTo(sunX + 36, orbY, sunX, orbY - 30);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = light.sun;
    ctx.beginPath();
    ctx.arc(sunX, orbY, 40, 0, Math.PI * 2);
    ctx.fill();
  }
  return sunX;
}

function drawWater(ctx, g, light, sunX) {
  const grad = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
  grad.addColorStop(0, light.waterTop);
  grad.addColorStop(1, light.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);

  // Zone tints: where you cast is a decision, so the spots read at a
  // glance, but the edges feather into each other like real water.
  for (const z of ZONES) {
    const feather = ctx.createLinearGradient(z.x0 - 46, 0, z.x1 + 46, 0);
    feather.addColorStop(0, 'rgba(0,0,0,0)');
    feather.addColorStop(46 / (z.x1 - z.x0 + 92), z.tint);
    feather.addColorStop(1 - 46 / (z.x1 - z.x0 + 92), z.tint);
    feather.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = feather;
    ctx.fillRect(z.x0 - 46, SURFACE_Y, z.x1 - z.x0 + 92, H - SURFACE_Y);
  }
  // The deep hole itself, a darker bowl under the surface.
  const bowl = ctx.createRadialGradient(1075, SURFACE_Y + 150, 30, 1075, SURFACE_Y + 150, 240);
  bowl.addColorStop(0, 'rgba(8,12,40,0.5)');
  bowl.addColorStop(1, 'rgba(8,12,40,0)');
  ctx.fillStyle = bowl;
  ctx.fillRect(830, SURFACE_Y, 450, H - SURFACE_Y);

  // Sun glitter path: short bright dashes drifting under the orb.
  ctx.strokeStyle = light.sun;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = SURFACE_Y + 8 + row * (H - SURFACE_Y - 26);
    const spread = 26 + row * 190;
    const wob = Math.sin(g.time * 1.7 + i * 2.39) * spread * 0.55;
    const len = 14 + row * 54 * (0.6 + 0.4 * Math.sin(g.time * 2.3 + i));
    ctx.globalAlpha = 0.34 * (1 - row * 0.55) * light.glow + 0.05;
    ctx.lineWidth = 2 + row * 2.4;
    ctx.beginPath();
    ctx.moveTo(sunX + wob - len / 2, y);
    ctx.lineTo(sunX + wob + len / 2, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Gentle surface wavelets everywhere else.
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 34; i++) {
    const x = ((i * 211.7 + g.time * (9 + (i % 5) * 3)) % (W + 90)) - 45;
    const y = SURFACE_Y + 14 + ((i * 53.3) % (H - SURFACE_Y - 40));
    const len = 20 + (i % 4) * 13;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(g.time * 1.3 + i * 1.9);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Zone names resting on the water.
  ctx.font = `bold 21px ${UI_FONT}`;
  ctx.textAlign = 'center';
  for (const z of ZONES) {
    const cx = (z.x0 + z.x1) / 2;
    ctx.fillStyle = 'rgba(10,14,34,0.45)';
    ctx.fillText(z.name, cx + 2, SURFACE_Y + 34);
    ctx.fillStyle = 'rgba(255,244,220,0.92)';
    ctx.fillText(z.name, cx, SURFACE_Y + 32);
  }
  ctx.textAlign = 'left';
}

function drawReeds(ctx, g) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const x = 596 + ((i * 67.3) % 272);
    const hgt = 52 + ((i * 41) % 58);
    const sway = Math.sin(g.time * 1.1 + i * 1.37) * 5;
    ctx.strokeStyle = i % 3 ? 'rgba(46,94,62,0.9)' : 'rgba(74,128,74,0.9)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE_Y + 16);
    ctx.quadraticCurveTo(x + sway * 0.4, SURFACE_Y - hgt * 0.6, x + sway, SURFACE_Y - hgt);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = '#6e4a2a';
      ctx.beginPath();
      ctx.ellipse(x + sway, SURFACE_Y - hgt - 7, 4.5, 13, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawJetty(ctx) {
  // Posts going down into the water, then the plank deck.
  ctx.fillStyle = '#4a3423';
  for (const x of [36, 128, 220, 306]) ctx.fillRect(x, JETTY_DECK_Y, 15, 128);
  ctx.fillStyle = 'rgba(20,16,30,0.35)';
  for (const x of [36, 128, 220, 306]) ctx.fillRect(x, SURFACE_Y + 60, 15, 68);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#7d5836' : '#8a653e';
    ctx.fillRect(8 + i * 39, JETTY_DECK_Y - 13, 37, 13);
  }
  ctx.fillStyle = '#5e4028';
  ctx.fillRect(4, JETTY_DECK_Y, 356, 7);
  // A lantern on the end post: the jetty's own small sun after dark.
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(330, JETTY_DECK_Y - 62, 6, 50);
  ctx.fillStyle = '#ffd98f';
  ctx.beginPath();
  ctx.arc(333, JETTY_DECK_Y - 70, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(324, JETTY_DECK_Y - 82, 18, 24);
  // Creel basket waiting beside the angler.
  ctx.fillStyle = '#9a743f';
  ctx.beginPath();
  ctx.moveTo(96, JETTY_DECK_Y - 2);
  ctx.lineTo(104, JETTY_DECK_Y - 34);
  ctx.lineTo(148, JETTY_DECK_Y - 34);
  ctx.lineTo(156, JETTY_DECK_Y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,48,22,0.65)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(98 + i * 2, JETTY_DECK_Y - 2 - i * 8);
    ctx.lineTo(154 - i * 2, JETTY_DECK_Y - 2 - i * 8);
    ctx.stroke();
  }
}

// Rod tip position bends toward the fish as tension climbs.
export function rodTip(g) {
  const tension = g.state === 'fight' && g.fight ? g.fight.tension : 0;
  const bend = tension / 100;
  const charging = g.state === 'charging' ? g.power : 0;
  return {
    x: ANGLER_X + 158 - bend * 34 - charging * 26,
    y: 262 + bend * 66 + charging * 30,
    bend,
  };
}

function drawAngler(ctx, g) {
  const x = ANGLER_X;
  const feet = JETTY_DECK_Y - 13;
  const tip = rodTip(g);
  const handX = x + 40;
  const handY = feet - 74;

  ctx.lineCap = 'round';
  // Legs and boots.
  ctx.strokeStyle = '#33415e';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(x - 4, feet - 52); ctx.lineTo(x - 13, feet - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 8, feet - 52); ctx.lineTo(x + 17, feet - 2); ctx.stroke();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(x - 24, feet - 7, 22, 8);
  ctx.fillRect(x + 8, feet - 7, 24, 8);
  // Jacket torso, leaning into the cast a touch.
  ctx.strokeStyle = '#b8542e';
  ctx.lineWidth = 25;
  ctx.beginPath(); ctx.moveTo(x, feet - 48); ctx.lineTo(x + 9, feet - 102); ctx.stroke();
  ctx.strokeStyle = '#d8734a';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x + 9, feet - 100); ctx.lineTo(x + 3, feet - 58); ctx.stroke();
  // Head and wide-brim hat.
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(x + 13, feet - 122, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c87a';
  ctx.beginPath(); ctx.ellipse(x + 13, feet - 132, 27, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 12, feet - 140, 15, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#b8542e';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(x + 8, feet - 96); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, feet - 88); ctx.lineTo(handX - 13, handY + 12); ctx.stroke();
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(handX, handY, 6, 0, Math.PI * 2); ctx.fill();

  // The rod itself: a curve whose bend shows the strain.
  ctx.strokeStyle = '#5e4028';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(handX - 22, handY + 20);
  ctx.quadraticCurveTo(
    handX + 78, handY - 66 + tip.bend * 30,
    tip.x, tip.y,
  );
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(handX - 22, handY + 18);
  ctx.quadraticCurveTo(handX + 78, handY - 68 + tip.bend * 30, tip.x, tip.y - 1);
  ctx.stroke();
  // Reel spool.
  ctx.fillStyle = '#2c2c3c';
  ctx.beginPath(); ctx.arc(handX - 4, handY + 15, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8ccd8';
  ctx.beginPath(); ctx.arc(handX - 4, handY + 15, 3.4, 0, Math.PI * 2); ctx.fill();
  return tip;
}

function drawLine(ctx, g, tip) {
  let tx = null;
  let ty = null;
  let sag = 26;
  let strain = 0;
  if (g.state === 'casting' || g.state === 'waiting' || g.state === 'bite') {
    tx = g.bobber.x; ty = g.bobber.y;
    sag = g.state === 'casting' ? 8 : 34;
  } else if (g.state === 'fight' && g.fight) {
    tx = g.fight.fishX; ty = g.fight.fishY;
    strain = g.fight.tension / 100;
    sag = lerp(30, 2, strain);
  } else if (g.state === 'aim' || g.state === 'charging' || g.state === 'title') {
    tx = tip.x + 4; ty = tip.y + 34;
    sag = 6;
  }
  if (tx === null) return;
  const mx = (tip.x + tx) / 2;
  const my = (tip.y + ty) / 2 + sag;
  ctx.strokeStyle = strain > 0.85
    ? 'rgba(255,90,70,0.95)'
    : strain > 0.6
      ? 'rgba(255,205,120,0.9)'
      : 'rgba(240,244,255,0.75)';
  ctx.lineWidth = strain > 0.6 ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(mx, my, tx, ty);
  ctx.stroke();
}

function drawBobber(ctx, g) {
  if (!g.bobber) return;
  const b = g.bobber;
  let y = b.y;
  if (b.landed) {
    y = SURFACE_Y + Math.sin(g.time * 2.1) * 2.4;
    if (g.state === 'waiting' && g.wait && g.wait.nibbleFlash > 0) y += 7;
    if (g.state === 'bite') y += 17;
  }
  ctx.fillStyle = '#f4f0e6';
  ctx.beginPath(); ctx.arc(b.x, y, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d83a2e';
  ctx.beginPath(); ctx.arc(b.x, y, 11.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2c3c';
  ctx.fillRect(b.x - 2, y - 24, 4, 14);
  if (g.state === 'bite') {
    // The bite must read in a single frame: ring, plunge, exclamation.
    ctx.strokeStyle = 'rgba(255,230,150,0.95)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(b.x, SURFACE_Y + 4, 44, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `bold 64px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2c1c10';
    ctx.fillText('!', b.x + 3, SURFACE_Y - 52);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('!', b.x, SURFACE_Y - 55);
    ctx.textAlign = 'left';
  }
}

function drawShadowsAndEffects(ctx, g) {
  for (const s of g.shadows) {
    const wag = Math.sin(g.time * 3.4 + s.phase) * 0.8;
    drawFish(ctx, { depth: 0.34, tail: 'fork', pattern: 'plain', body: '#000', belly: '#000', fin: '#000' },
      s.x, s.y + Math.sin(g.time * 0.8 + s.phase) * 5, s.len,
      { flip: s.dir < 0, wag, shadow: true, alpha: 0.8 });
  }
  ctx.strokeStyle = 'rgba(235,248,255,0.85)';
  for (const r of g.ripples) {
    ctx.globalAlpha = clamp(r.alpha, 0, 1);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, SURFACE_Y + 5, r.r, r.r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(230,246,255,0.92)';
  for (const d of g.droplets) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h, radius = 18) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(16,20,42,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHud(ctx, g) {
  ctx.fillStyle = 'rgba(12,16,36,0.62)';
  ctx.fillRect(0, 0, W, 58);
  ctx.font = `bold 27px ${UI_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9c4';
  const phase = band(g).toUpperCase();
  ctx.fillText(`DAY ${g.day}   ${clockLabel(g.hour)}  ${phase}`, 26, 30);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(`CREEL  ${g.creel.length} fish · ${creelKg(g).toFixed(1)} kg`, W / 2, 30);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94a';
  ctx.fillText(`${g.coins} coins`, W - 86, 30);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Speaker corner (clickable; M does the same).
  ctx.strokeStyle = '#ffe9c4';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(W - 58, 24); ctx.lineTo(W - 48, 24); ctx.lineTo(W - 38, 15);
  ctx.lineTo(W - 38, 43); ctx.lineTo(W - 48, 34); ctx.lineTo(W - 58, 34);
  ctx.closePath(); ctx.stroke();
  if (isMuted()) {
    ctx.strokeStyle = '#ff7a5e';
    ctx.beginPath();
    ctx.moveTo(W - 34, 18); ctx.lineTo(W - 22, 40);
    ctx.moveTo(W - 22, 18); ctx.lineTo(W - 34, 40);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(W - 36, 29, 9, -0.9, 0.9);
    ctx.stroke();
  }
}

const HINTS = {
  aim: 'HOLD  SPACE / mouse  to charge the cast — power picks the spot',
  charging: 'RELEASE to cast!',
  casting: '…',
  waiting: 'Wait for the bobber to plunge… nibbles are not the bite',
  bite: 'STRIKE!  Press SPACE / click NOW!',
  fight: 'HOLD to reel · RELEASE when it surges · keep tension in the green',
  catch: 'SPACE / click to cast again',
  message: 'SPACE / click to continue',
};

function drawHint(ctx, g) {
  const text = HINTS[g.state];
  if (!text) return;
  ctx.font = `bold 25px ${UI_FONT}`;
  const w = ctx.measureText(text).width + 52;
  const x = (W - w) / 2;
  const y = H - 62;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 46, 23);
  ctx.fillStyle = g.state === 'bite' ? 'rgba(150,40,20,0.92)' : 'rgba(12,16,36,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#fff3da';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y + 32);
  ctx.textAlign = 'left';
}

function drawPowerMeter(ctx, g) {
  if (g.state !== 'charging' && g.state !== 'aim') return;
  const x0 = 380;
  const w = 520;
  const y = H - 128;
  const reachMax = CAST_MIN_X + (CAST_MAX_X - CAST_MIN_X) * rodTier(g).reach;
  const frac = (x) => clamp((x - CAST_MIN_X) / (reachMax - CAST_MIN_X), 0, 1);
  const segs = [
    [0, frac(ZONES[0].x1), '#e8b45e', 'SHALLOWS'],
    [frac(ZONES[0].x1), frac(ZONES[1].x1), '#5fae7a', 'REED BED'],
    [frac(ZONES[1].x1), 1, '#4a5fae', 'DEEP HOLE'],
  ];
  ctx.font = `bold 19px ${UI_FONT}`;
  ctx.textAlign = 'center';
  for (const [a, b, colour, label] of segs) {
    if (b - a < 0.02) continue;
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(x0 + a * w, y, (b - a) * w, 26);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#141a30';
    ctx.fillText(label, x0 + ((a + b) / 2) * w, y - 9);
  }
  ctx.strokeStyle = 'rgba(255,240,214,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y, w, 26);
  if (g.state === 'charging') {
    const mx = x0 + g.power * w;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(mx, y - 4);
    ctx.lineTo(mx - 10, y - 20);
    ctx.lineTo(mx + 10, y - 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(mx - 2.5, y - 2, 5, 30);
  }
  ctx.textAlign = 'left';
}

function drawTensionBar(ctx, g) {
  if (g.state !== 'fight' || !g.fight) return;
  const f = g.fight;
  const x0 = 330;
  const w = 620;
  const y = H - 138;
  // Species banner: what is on the line, and roughly how heavy.
  ctx.font = `bold 34px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,12,30,0.6)';
  ctx.fillText(`${f.species.name}  ·  ~${f.caught.kg.toFixed(1)} kg`, W / 2 + 2, y - 30);
  ctx.fillStyle = '#fff0d2';
  ctx.fillText(`${f.species.name}  ·  ~${f.caught.kg.toFixed(1)} kg`, W / 2, y - 32);

  const zones = [
    [0, 12, '#5e7eae'], [12, 30, '#8aa86a'], [30, 78, '#3fae5e'],
    [78, 88, '#e8a83a'], [88, 100, '#d83a2e'],
  ];
  for (const [a, b, colour] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(x0 + (a / 100) * w, y, ((b - a) / 100) * w, 32);
  }
  ctx.strokeStyle = 'rgba(255,240,214,0.9)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x0, y, w, 32);
  ctx.font = `bold 19px ${UI_FONT}`;
  ctx.fillStyle = '#dceaff';
  ctx.fillText('SLACK', x0 + 0.06 * w, y + 56);
  ctx.fillStyle = '#b8ffc8';
  ctx.fillText('TENSION — KEEP IT GREEN', x0 + 0.54 * w, y + 56);
  ctx.fillStyle = '#ffb0a0';
  ctx.fillText('SNAP', x0 + 0.94 * w, y + 56);

  const mx = x0 + (f.tension / 100) * w;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mx, y - 6);
  ctx.lineTo(mx - 12, y - 24);
  ctx.lineTo(mx + 12, y - 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(mx - 3, y - 4, 6, 40);

  if (f.snapMeter > 0.03) {
    ctx.fillStyle = 'rgba(216,58,46,0.95)';
    ctx.fillRect(x0, y - 52, w * clamp(f.snapMeter, 0, 1), 9);
  }
  ctx.font = `bold 30px ${UI_FONT}`;
  if (f.surging) {
    ctx.fillStyle = '#ffcf5e';
    ctx.fillText('SURGE — EASE OFF!', W / 2, y - 80);
  } else if (f.telegraph) {
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText('It gathers itself…', W / 2, y - 80);
  }
  ctx.textAlign = 'left';
}

function drawFightFish(ctx, g) {
  if (g.state !== 'fight' || !g.fight) return;
  const f = g.fight;
  const len = fishLengthPx(f.species, f.caught.kg);
  const leaping = f.fishY < SURFACE_Y - 6;
  const wag = Math.sin(g.time * 11) * 0.9;
  drawFish(ctx, f.species, f.fishX, f.fishY, len, {
    flip: true, // head toward the angler, fighting the line
    wag,
    rotate: leaping ? -0.35 : Math.sin(g.time * 5.2) * 0.08,
    alpha: leaping ? 1 : 0.92,
  });
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(10,12,32,0.34)';
  ctx.fillRect(0, 58, W, H - 58);
  ctx.textAlign = 'center';
  ctx.font = `bold 118px ${TITLE_FONT}`;
  ctx.fillStyle = 'rgba(20,14,40,0.75)';
  ctx.fillText('DUSKLINE', W / 2 + 4, 196);
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText('DUSKLINE', W / 2, 192);
  ctx.font = `bold 44px ${TITLE_FONT}`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('一 竿 黄 昏', W / 2, 252);
  ctx.font = `italic 27px ${TITLE_FONT}`;
  ctx.fillStyle = '#f2e6ce';
  ctx.fillText('One jetty, three spots, ten fish — and the light keeps moving.', W / 2, 298);

  panel(ctx, W / 2 - 470, 330, 940, 218, 20);
  ctx.font = `bold 25px ${UI_FONT}`;
  ctx.fillStyle = '#fff3da';
  const lines = [
    'HOLD to charge — power picks shallows, reed bed or deep hole',
    'STRIKE when the bobber plunges — nibbles are only curiosity',
    'HOLD to reel, RELEASE on the surge — red snaps, slack slips',
    'Sell the creel at dark, buy gear, fish a richer tomorrow',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 382 + i * 42));
  ctx.font = `bold 32px ${UI_FONT}`;
  ctx.fillStyle = '#ffd94a';
  if (Math.sin(g.time * 2.6) > -0.35) {
    ctx.fillText('Click or press SPACE to fish', W / 2, 612);
  }
  ctx.textAlign = 'left';
}

function drawCatchCard(ctx, g) {
  const c = g.lastCatch;
  if (!c) return;
  const sp = speciesById(c.speciesId);
  ctx.fillStyle = 'rgba(8,10,28,0.45)';
  ctx.fillRect(0, 58, W, H - 58);
  const w = 620;
  const h = 470;
  const x = (W - w) / 2;
  const y = 118;
  panel(ctx, x, y, w, h, 24);
  ctx.textAlign = 'center';
  ctx.font = `bold 25px ${UI_FONT}`;
  ctx.fillStyle = '#a8c8e8';
  ctx.fillText('— CAUGHT —', W / 2, y + 48);
  // The fish, big, over a soft pool of light.
  const pool = ctx.createRadialGradient(W / 2, y + 185, 20, W / 2, y + 185, 250);
  pool.addColorStop(0, 'rgba(140,190,230,0.4)');
  pool.addColorStop(1, 'rgba(140,190,230,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x + 30, y + 60, w - 60, 260);
  const len = Math.min(430, fishLengthPx(sp, c.kg) * 2.1);
  drawFish(ctx, sp, W / 2, y + 188, len, { wag: Math.sin(g.time * 2.4) * 0.35 });
  ctx.font = `bold 52px ${TITLE_FONT}`;
  ctx.fillStyle = '#fff0d2';
  ctx.fillText(c.name, W / 2, y + 322);
  ctx.font = `bold 40px ${UI_FONT}`;
  ctx.fillStyle = '#ffd94a';
  ctx.fillText(starRow(c.stars), W / 2, y + 368);
  ctx.font = `bold 34px ${UI_FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${c.kg.toFixed(2)} kg   ·   worth ${c.coins} coins`, W / 2, y + 414);
  ctx.font = `bold 25px ${UI_FONT}`;
  ctx.fillStyle = '#b8ffc8';
  ctx.fillText(`+1 to creel — now ${g.creel.length} fish · ${creelKg(g).toFixed(1)} kg`, W / 2, y + 450);
  ctx.textAlign = 'left';
}

function drawMessage(ctx, g) {
  if (!g.message) return;
  const w = 640;
  const x = (W - w) / 2;
  const y = 196;
  panel(ctx, x, y, w, 150, 20);
  ctx.textAlign = 'center';
  ctx.font = `bold 46px ${TITLE_FONT}`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(g.message.title, W / 2, y + 64);
  ctx.font = `24px ${UI_FONT}`;
  ctx.fillStyle = '#e8ecf8';
  ctx.fillText(g.message.sub, W / 2, y + 110);
  ctx.textAlign = 'left';
}

function drawLog(ctx, g) {
  ctx.fillStyle = 'rgba(6,8,24,0.55)';
  ctx.fillRect(0, 58, W, H - 58);
  const x = 110;
  const y = 76;
  const w = W - 220;
  const h = 560;
  panel(ctx, x, y, w, h, 24);
  ctx.textAlign = 'center';
  ctx.font = `bold 46px ${TITLE_FONT}`;
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(`DAY ${g.day} — THE LOG`, W / 2, y + 56);
  ctx.font = `italic 23px ${TITLE_FONT}`;
  ctx.fillStyle = '#b8c4e2';
  ctx.fillText('The lantern is lit. What did the lake give up today?', W / 2, y + 90);

  // Left: the creel, fish by fish.
  const lx = x + 44;
  ctx.textAlign = 'left';
  ctx.font = `bold 25px ${UI_FONT}`;
  ctx.fillStyle = '#a8c8e8';
  ctx.fillText('CREEL', lx, y + 130);
  ctx.font = `23px ${UI_FONT}`;
  if (g.creel.length === 0) {
    ctx.fillStyle = '#8a94b8';
    ctx.fillText('Empty. The fish tell stories about you.', lx, y + 168);
  }
  g.creel.slice(0, 9).forEach((c, i) => {
    const ly = y + 166 + i * 32;
    ctx.fillStyle = '#ffd94a';
    ctx.font = `20px ${UI_FONT}`;
    ctx.fillText('★'.repeat(c.stars), lx, ly);
    ctx.fillStyle = '#f2f4fc';
    ctx.font = `bold 23px ${UI_FONT}`;
    ctx.fillText(c.name, lx + 108, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(`${c.kg.toFixed(2)} kg`, lx + 400, ly);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText(`${c.coins}`, lx + 462, ly);
    ctx.textAlign = 'left';
  });
  if (g.creel.length > 9) {
    ctx.fillStyle = '#8a94b8';
    ctx.font = `21px ${UI_FONT}`;
    ctx.fillText(`…and ${g.creel.length - 9} more`, lx, y + 166 + 9 * 32);
  }
  const totalY = y + h - 104;
  ctx.strokeStyle = 'rgba(255,220,170,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(lx, totalY - 30); ctx.lineTo(lx + 462, totalY - 30); ctx.stroke();
  ctx.font = `bold 27px ${UI_FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    `${g.creel.length} fish · ${creelKg(g).toFixed(1)} kg · ${creelCoins(g)} coins`,
    lx, totalY + 8,
  );
  ctx.font = `bold 24px ${UI_FONT}`;
  if (g.soldToday) {
    ctx.fillStyle = '#b8ffc8';
    ctx.fillText(`Sold for ${g.logSoldCoins} coins.`, lx, totalY + 46);
  } else {
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('[S]  Sell the creel', lx, totalY + 46);
  }

  // Right: the gear shop.
  const rx = x + w - 470;
  ctx.font = `bold 25px ${UI_FONT}`;
  ctx.fillStyle = '#a8c8e8';
  ctx.fillText('GEAR SHOP', rx, y + 130);
  let gy = y + 158;
  for (const track of ['rod', 'bait', 'line']) {
    const def = GEAR[track];
    const owned = g.gear[track];
    const current = def.tiers[owned];
    const next = def.tiers[owned + 1];
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(rx - 14, gy - 28, 456, 100, 14);
    ctx.fill();
    ctx.font = `bold 21px ${UI_FONT}`;
    ctx.fillStyle = '#8a94b8';
    ctx.fillText(def.label, rx, gy);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('●'.repeat(owned + 1) + '○'.repeat(2 - owned), rx + 92, gy);
    ctx.font = `bold 26px ${UI_FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(current.name, rx, gy + 32);
    if (next) {
      ctx.fillStyle = '#9aa6c8';
      ctx.font = `italic 19px ${TITLE_FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(next.note, rx + 428, gy + 32);
      ctx.textAlign = 'left';
    }
    ctx.font = `21px ${UI_FONT}`;
    if (next) {
      const afford = g.coins >= next.price;
      ctx.fillStyle = afford ? '#b8ffc8' : '#ff9a86';
      ctx.fillText(`[${def.key}] ${next.name} — ${next.price} coins`, rx, gy + 62);
    } else {
      ctx.fillStyle = '#ffd94a';
      ctx.fillText('Best there is.', rx, gy + 60);
    }
    gy += 108;
  }
  ctx.font = `bold 24px ${UI_FONT}`;
  ctx.fillStyle = '#ffd94a';
  ctx.fillText(`Purse: ${g.coins} coins`, rx, gy + 2);
  ctx.fillStyle = '#9aa6c8';
  ctx.font = `21px ${UI_FONT}`;
  ctx.fillText(`Lifetime: ${g.totalFish} fish · best day ${g.bestDayKg.toFixed(1)} kg`, rx, gy + 30);

  ctx.textAlign = 'center';
  ctx.font = `bold 28px ${UI_FONT}`;
  ctx.fillStyle = '#ffd94a';
  ctx.fillText(`[ENTER]  Sleep — fish Day ${g.day + 1} at dawn`, W / 2 + 30, y + h - 20);
  ctx.textAlign = 'left';
}

export function drawScene(ctx, g) {
  const hour = g.state === 'title' ? 18.6 : g.hour;
  const light = lightAt(hour);
  const sunX = drawSky(ctx, g, light, hour);
  drawRidge(ctx, SURFACE_Y - 46, 150, 1.7, light.hillFar);
  drawRidge(ctx, SURFACE_Y - 8, 96, 4.2, light.hillNear);
  drawWater(ctx, g, light, sunX);
  drawShadowsAndEffects(ctx, g);
  drawReeds(ctx, g);
  drawJetty(ctx);
  const tip = drawAngler(ctx, g);
  drawLine(ctx, g, tip);
  drawBobber(ctx, g);
  drawFightFish(ctx, g);
  drawHud(ctx, g);
  if (g.titleRibbon) {
    // Cover-shot masthead over the dusk sky.
    ctx.textAlign = 'center';
    ctx.font = `bold 76px ${TITLE_FONT}`;
    ctx.fillStyle = 'rgba(24,16,44,0.65)';
    ctx.fillText('DUSKLINE', 452, 152);
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText('DUSKLINE', 448, 148);
    ctx.font = `bold 34px ${TITLE_FONT}`;
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('一 竿 黄 昏', 448, 196);
    ctx.textAlign = 'left';
  }
  drawPowerMeter(ctx, g);
  drawTensionBar(ctx, g);
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'catch') drawCatchCard(ctx, g);
  if (g.state === 'message') drawMessage(ctx, g);
  if (g.state === 'log') drawLog(ctx, g);
  drawHint(ctx, g);
}

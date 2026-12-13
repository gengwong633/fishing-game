// Canvas-drawn fish. One painter reads each species' shape numbers from
// species.js (body depth, tail kind, pattern, colours) so every fish reads
// as itself — in the water as a shadow, on the line mid-leap, and big on
// the catch card. Drawn facing right, centred on (x, y); flip mirrors it.

function bodyPath(ctx, len, depth) {
  const hl = len / 2;
  const hd = (len * depth) / 2;
  ctx.beginPath();
  ctx.moveTo(hl, 0);                                            // nose
  ctx.bezierCurveTo(hl * 0.55, -hd, -hl * 0.35, -hd * 1.02, -hl * 0.82, -hd * 0.34);
  ctx.lineTo(-hl * 0.82, hd * 0.34);
  ctx.bezierCurveTo(-hl * 0.35, hd * 1.02, hl * 0.55, hd, hl, 0);
  ctx.closePath();
}

function tailPath(ctx, len, depth, kind, wag) {
  const hl = len / 2;
  const hd = (len * depth) / 2;
  const sway = wag * len * 0.05;
  ctx.beginPath();
  if (kind === 'fan') {
    ctx.moveTo(-hl * 0.8, 0);
    ctx.quadraticCurveTo(-hl * 1.28, -hd * 1.25 + sway, -hl * 1.34, sway);
    ctx.quadraticCurveTo(-hl * 1.28, hd * 1.25 + sway, -hl * 0.8, 0);
  } else if (kind === 'ribbon') {
    ctx.moveTo(-hl * 0.8, -hd * 0.5);
    ctx.quadraticCurveTo(-hl * 1.5, -hd * 0.2 + sway, -hl * 1.72, sway);
    ctx.quadraticCurveTo(-hl * 1.5, hd * 0.2 + sway, -hl * 0.8, hd * 0.5);
  } else if (kind === 'point') {
    ctx.moveTo(-hl * 0.8, 0);
    ctx.lineTo(-hl * 1.3, -hd * 0.95 + sway);
    ctx.lineTo(-hl * 1.16, sway);
    ctx.lineTo(-hl * 1.3, hd * 0.95 + sway);
  } else { // fork
    ctx.moveTo(-hl * 0.8, 0);
    ctx.lineTo(-hl * 1.26, -hd * 1.05 + sway);
    ctx.lineTo(-hl * 1.02, sway);
    ctx.lineTo(-hl * 1.26, hd * 1.05 + sway);
  }
  ctx.closePath();
}

function paintPattern(ctx, sp, len, depth, alpha) {
  const hl = len / 2;
  const hd = (len * depth) / 2;
  ctx.save();
  bodyPath(ctx, len, depth);
  ctx.clip();
  ctx.globalAlpha = alpha;
  if (sp.pattern === 'stripes') {
    ctx.fillStyle = sp.fin;
    for (let i = 0; i < 5; i++) {
      const x = hl * 0.45 - i * len * 0.17;
      ctx.beginPath();
      ctx.moveTo(x, -hd);
      ctx.lineTo(x - len * 0.07, hd);
      ctx.lineTo(x - len * 0.15, hd);
      ctx.lineTo(x - len * 0.08, -hd);
      ctx.closePath();
      ctx.fill();
    }
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = sp.fin;
    const spots = [[0.35, -0.3], [0.05, 0.25], [-0.25, -0.35], [-0.5, 0.15], [0.2, -0.62], [-0.05, -0.05]];
    for (const [fx, fy] of spots) {
      ctx.beginPath();
      ctx.arc(fx * len, fy * hd * 1.4, len * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = sp.fin;
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (let row = -2; row <= 2; row++) {
      for (let col = 0; col < 6; col++) {
        ctx.beginPath();
        ctx.arc(hl * 0.5 - col * len * 0.16, row * hd * 0.42, len * 0.09, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = sp.fin;
    const blobs = [[0.28, -0.25, 0.16], [-0.12, 0.3, 0.2], [-0.48, -0.2, 0.13], [0.02, -0.55, 0.11]];
    for (const [fx, fy, r] of blobs) {
      ctx.beginPath();
      ctx.ellipse(fx * len, fy * hd * 1.3, len * r, len * r * 0.62, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'glowline') {
    ctx.strokeStyle = sp.fin;
    ctx.lineWidth = Math.max(1.5, len * 0.03);
    ctx.beginPath();
    ctx.moveTo(hl * 0.92, 0);
    ctx.quadraticCurveTo(0, -hd * 0.35, -hl * 0.8, 0);
    ctx.stroke();
  }
  ctx.restore();
}

// opts: { flip, wag (-1..1 tail sway), shadow (silhouette only), alpha }
export function drawFish(ctx, sp, x, y, len, opts = {}) {
  const depth = sp.depth;
  const hd = (len * depth) / 2;
  const wag = opts.wag || 0;
  ctx.save();
  ctx.translate(x, y);
  if (opts.flip) ctx.scale(-1, 1);
  if (opts.rotate) ctx.rotate(opts.rotate);
  ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;

  if (sp.glow && !opts.shadow) {
    const halo = ctx.createRadialGradient(0, 0, len * 0.1, 0, 0, len * 0.85);
    halo.addColorStop(0, 'rgba(190,205,255,0.5)');
    halo.addColorStop(1, 'rgba(190,205,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  const bodyCol = opts.shadow ? 'rgba(16,24,48,0.55)' : sp.body;
  const finCol = opts.shadow ? 'rgba(16,24,48,0.55)' : sp.fin;

  // Tail and dorsal fin behind the body.
  ctx.fillStyle = finCol;
  tailPath(ctx, len, depth, sp.tail, wag);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -hd * 0.92);
  ctx.quadraticCurveTo(-len * 0.08, -hd * 1.55, -len * 0.3, -hd * 0.85);
  ctx.quadraticCurveTo(-len * 0.08, -hd * 0.72, len * 0.12, -hd * 0.92);
  ctx.fill();

  // Body: back colour fading into the pale belly.
  bodyPath(ctx, len, depth);
  if (opts.shadow) {
    ctx.fillStyle = bodyCol;
  } else {
    const grad = ctx.createLinearGradient(0, -hd, 0, hd);
    grad.addColorStop(0, sp.body);
    grad.addColorStop(0.62, sp.body);
    grad.addColorStop(1, sp.belly);
    ctx.fillStyle = grad;
  }
  ctx.fill();
  if (!opts.shadow) paintPattern(ctx, sp, len, depth, 0.75);

  // Pectoral fin, gill curve, eye.
  if (!opts.shadow) {
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.16, hd * 0.25);
    ctx.quadraticCurveTo(len * 0.02, hd * 0.95, -len * 0.1, hd * 0.8);
    ctx.quadraticCurveTo(len * 0.02, hd * 0.35, len * 0.16, hd * 0.25);
    ctx.fill();

    ctx.strokeStyle = 'rgba(30,30,50,0.35)';
    ctx.lineWidth = Math.max(1, len * 0.014);
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, hd * 0.78, -0.9, 0.9);
    ctx.stroke();

    ctx.fillStyle = '#1c1c2c';
    ctx.beginPath();
    ctx.arc(len * 0.36, -hd * 0.28, Math.max(1.6, len * 0.032), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(len * 0.375, -hd * 0.36, Math.max(0.7, len * 0.012), 0, Math.PI * 2);
    ctx.fill();

    if (sp.whiskers) {
      ctx.strokeStyle = sp.belly;
      ctx.lineWidth = Math.max(1.2, len * 0.016);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.48, hd * 0.18 * s);
        ctx.quadraticCurveTo(len * 0.68, hd * 0.5 * s, len * 0.8, hd * 0.28 * s);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// Rough on-screen length for a fish of a given weight: heavier species
// draw bigger, with a soft cap so the catfish does not eat the lake.
export function fishLengthPx(sp, kg) {
  const base = 46 + Math.sqrt(kg) * 52;
  return Math.min(210, base * (sp.depth < 0.22 ? 1.35 : 1));
}

// Procedural kart and roadside art, drawn fresh every frame on canvas.
// Every kart is a chunky rear three-quarter view: fat rear tyres, spoiler,
// coloured body shell, exhausts and a helmeted driver with a visor, so the
// grid reads instantly even shrunk to a contact-sheet thumbnail.

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws one kart centred at (cx, groundY); w is the kart's pixel width.
// steer leans the body, spin rotates a hit kart, boost draws exhaust flame.
export function drawKart(ctx, racer, cx, groundY, w, opts = {}) {
  const steer = opts.steer || 0;
  const spin = opts.spin || 0;
  const h = w * 0.78;
  ctx.save();
  ctx.translate(cx, groundY);
  if (spin) ctx.rotate(Math.sin(spin * 14) * 0.5);
  // Ellipse shadow glued to the road.
  ctx.fillStyle = 'rgba(10,10,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(steer * 0.06);
  ctx.translate(steer * w * 0.03, 0);

  const tyre = '#15151d';
  const hub = '#d9dee8';
  const wheel = (x, y, ww, hh) => {
    ctx.fillStyle = tyre;
    roundRect(ctx, x - ww / 2, y - hh, ww, hh, ww * 0.32);
    ctx.fill();
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.ellipse(x, y - hh * 0.42, ww * 0.2, hh * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  // Front wheels peek out ahead of the body, rear wheels are fat.
  wheel(-w * 0.34, -h * 0.1, w * 0.15, h * 0.3);
  wheel(w * 0.34, -h * 0.1, w * 0.15, h * 0.3);
  wheel(-w * 0.42, 0, w * 0.2, h * 0.42);
  wheel(w * 0.42, 0, w * 0.2, h * 0.42);

  // Boost flames behind the exhausts.
  if (opts.boost) {
    for (const sx of [-0.14, 0.14]) {
      const flicker = 0.8 + Math.random() * 0.5;
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, h * 0.3 * flicker);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.4, '#ff9f1c');
      grad.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * sx - w * 0.055, -h * 0.16);
      ctx.lineTo(w * sx + w * 0.055, -h * 0.16);
      ctx.lineTo(w * sx, h * 0.32 * flicker);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Body shell with a darker lower skirt and a bright nose stripe.
  ctx.fillStyle = shade(racer.body, -45);
  roundRect(ctx, -w * 0.4, -h * 0.34, w * 0.8, h * 0.3, w * 0.08);
  ctx.fill();
  ctx.fillStyle = racer.body;
  roundRect(ctx, -w * 0.38, -h * 0.52, w * 0.76, h * 0.34, w * 0.1);
  ctx.fill();
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.1, -h * 0.52, w * 0.2, h * 0.3, w * 0.05);
  ctx.fill();
  // Side pods.
  ctx.fillStyle = shade(racer.body, -25);
  roundRect(ctx, -w * 0.46, -h * 0.4, w * 0.16, h * 0.2, w * 0.05);
  ctx.fill();
  roundRect(ctx, w * 0.3, -h * 0.4, w * 0.16, h * 0.2, w * 0.05);
  ctx.fill();
  // Exhaust pipes.
  ctx.fillStyle = '#8d99ae';
  for (const sx of [-0.14, 0.14]) {
    ctx.beginPath();
    ctx.ellipse(w * sx, -h * 0.17, w * 0.045, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.ellipse(w * sx, -h * 0.17, w * 0.025, h * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d99ae';
  }

  // Spoiler on two struts, trim-coloured with end plates.
  ctx.fillStyle = '#23233a';
  ctx.fillRect(-w * 0.26, -h * 0.72, w * 0.05, h * 0.24);
  ctx.fillRect(w * 0.21, -h * 0.72, w * 0.05, h * 0.24);
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.4, -h * 0.82, w * 0.8, h * 0.13, w * 0.04);
  ctx.fill();
  ctx.fillStyle = shade(racer.trim, -30);
  ctx.fillRect(-w * 0.4, -h * 0.72, w * 0.8, h * 0.035);

  // Driver: suit shoulders, arms to the wheel, helmet with visor and stripe.
  ctx.fillStyle = shade(racer.body, -60);
  roundRect(ctx, -w * 0.2, -h * 0.66, w * 0.4, h * 0.26, w * 0.09);
  ctx.fill();
  ctx.strokeStyle = shade(racer.body, -60);
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.18, -h * 0.58);
  ctx.lineTo(-w * 0.26 - steer * w * 0.03, -h * 0.44);
  ctx.moveTo(w * 0.18, -h * 0.58);
  ctx.lineTo(w * 0.26 - steer * w * 0.03, -h * 0.44);
  ctx.stroke();
  const helmetR = w * 0.165;
  const helmetY = -h * 0.78;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath();
  ctx.arc(steer * w * 0.02, helmetY, helmetR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath();
  ctx.arc(steer * w * 0.02, helmetY, helmetR, Math.PI * 1.15, Math.PI * 1.85);
  ctx.lineTo(steer * w * 0.02, helmetY);
  ctx.fill();
  // Visor band across the back of the helmet reads as a stripe from behind.
  ctx.fillStyle = '#14213d';
  roundRect(ctx, -helmetR * 0.85 + steer * w * 0.02, helmetY - helmetR * 0.18, helmetR * 1.7, helmetR * 0.42, helmetR * 0.2);
  ctx.fill();
  ctx.fillStyle = 'rgba(140,220,255,0.85)';
  roundRect(ctx, -helmetR * 0.62 + steer * w * 0.02, helmetY - helmetR * 0.11, helmetR * 0.6, helmetR * 0.15, helmetR * 0.07);
  ctx.fill();

  if (opts.shield) {
    ctx.strokeStyle = 'rgba(46,213,115,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(46,213,115,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.42, w * 0.58, h * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

// A floating golden item box: rotating cube faces with a bold question mark.
export function drawItemBox(ctx, cx, cy, size, spin) {
  const squash = Math.abs(Math.cos(spin)) * 0.55 + 0.45;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(spin * 1.7) * size * 0.12);
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#ffe45e');
  grad.addColorStop(0.55, '#ffb400');
  grad.addColorStop(1, '#ff7b00');
  ctx.fillStyle = grad;
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.16);
  ctx.fill();
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.font = `900 ${size * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

// Roadside scenery sprites. kind: palm, gate (candi bentar), tower (bamboo),
// island, rock, rail, plank (shortcut), banner (overhead cloth).
export function drawScenery(ctx, kind, cx, groundY, size) {
  ctx.save();
  ctx.translate(cx, groundY);
  if (kind === 'palm') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = size * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.12, -size * 0.55, size * 0.3, -size * 0.92);
    ctx.stroke();
    ctx.strokeStyle = '#1e9e57';
    ctx.lineWidth = size * 0.055;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * (0.08 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(size * 0.3, -size * 0.92);
      ctx.quadraticCurveTo(
        size * 0.3 + Math.cos(a) * size * 0.42, -size * 0.92 + Math.sin(a) * size * 0.34 - size * 0.12,
        size * 0.3 + Math.cos(a) * size * 0.62, -size * 0.92 + Math.sin(a) * size * 0.34 + size * 0.16);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.arc(size * 0.24, -size * 0.88, size * 0.06, 0, Math.PI * 2);
    ctx.arc(size * 0.37, -size * 0.86, size * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'gate') {
    // Split gate: two stepped stone halves with a gap between them.
    for (const side of [-1, 1]) {
      for (let step = 0; step < 5; step++) {
        const wStep = size * (0.34 - step * 0.045);
        const yStep = -size * step * 0.19;
        ctx.fillStyle = step % 2 ? '#9c6644' : '#b08968';
        ctx.fillRect(side * size * 0.1 + (side < 0 ? -wStep : 0), yStep - size * 0.19, wStep, size * 0.19);
      }
      ctx.fillStyle = '#7f5539';
      ctx.fillRect(side * size * 0.1 + (side < 0 ? -size * 0.16 : 0), -size * 1.02, size * 0.16, size * 0.08);
    }
  } else if (kind === 'tower') {
    ctx.fillStyle = '#c9a227';
    for (const dx of [-0.16, 0, 0.16]) ctx.fillRect(size * dx - size * 0.035, -size * 0.72, size * 0.07, size * 0.72);
    ctx.fillStyle = '#a67c1a';
    ctx.fillRect(-size * 0.3, -size * 0.78, size * 0.6, size * 0.09);
    ctx.fillStyle = '#7c4a1e';
    ctx.beginPath();
    ctx.moveTo(-size * 0.42, -size * 0.78);
    ctx.lineTo(0, -size * 1.12);
    ctx.lineTo(size * 0.42, -size * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff2e63';
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.12);
    ctx.lineTo(size * 0.2, -size * 1.04);
    ctx.lineTo(0, -size * 0.97);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'island') {
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.62, size * 0.14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a9d5c';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.05, size * 0.46, size * 0.16, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'rock') {
    ctx.fillStyle = '#6c757d';
    ctx.beginPath();
    ctx.moveTo(-size * 0.3, 0);
    ctx.lineTo(-size * 0.12, -size * 0.34);
    ctx.lineTo(size * 0.16, -size * 0.42);
    ctx.lineTo(size * 0.32, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#868e96';
    ctx.beginPath();
    ctx.moveTo(-size * 0.12, -size * 0.34);
    ctx.lineTo(size * 0.16, -size * 0.42);
    ctx.lineTo(size * 0.05, -size * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'rail') {
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-size * 0.05, -size * 0.5, size * 0.1, size * 0.5);
    ctx.fillStyle = '#f1faee';
    ctx.fillRect(-size * 0.05, -size * 0.38, size * 0.1, size * 0.12);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -size * 0.55, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'plank') {
    ctx.fillStyle = '#b08968';
    ctx.fillRect(-size * 0.55, -size * 0.07, size * 1.1, size * 0.07);
    ctx.fillStyle = '#8a5a33';
    for (let i = -2; i <= 2; i++) ctx.fillRect(size * i * 0.22 - size * 0.02, -size * 0.07, size * 0.04, size * 0.07);
  } else if (kind === 'banner') {
    // Overhead festival cloth strung across the road on bamboo poles.
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(-size * 1.65, -size * 1.5, size * 0.06, size * 1.5);
    ctx.fillRect(size * 1.59, -size * 1.5, size * 0.06, size * 1.5);
    const colors = ['#ff2e63', '#ffb400', '#06d6a0', '#4361ee', '#ff6b35'];
    for (let i = 0; i < 9; i++) {
      const x = -size * 1.6 + i * size * 0.36;
      const sag = Math.sin((i + 0.5) / 9 * Math.PI) * size * 0.16;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(x, -size * 1.48 + sag);
      ctx.lineTo(x + size * 0.34, -size * 1.48 + sag + size * 0.02);
      ctx.lineTo(x + size * 0.17, -size * 1.14 + sag);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

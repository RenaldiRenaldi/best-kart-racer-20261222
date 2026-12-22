// Pseudo-3D chase-camera renderer: bright daylight over terraced rice
// fields and turquoise water, miniature islands, a curving asphalt ribbon
// with red-white kerbs and bridges, then karts, item boxes, rockets and a
// big readable HUD on top. TERASERING TURBO — the terraces are the track's
// signature: stepped green paddies climb both sides of the road.
import {
  SEGMENT_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH, DRAW_DISTANCE,
  FOG_DENSITY, TOTAL_LAPS, MAX_SPEED, ITEMS, DRIFT_TIERS, clamp, lerp, formatTime,
} from './config.js';
import { drawKart, drawItemBox, drawScenery } from './kart-art.js';
import { findSegmentIndex } from './track.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = -cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW_W / 2 + point.screen.scale * point.camera.x * VIEW_W / 2);
  point.screen.y = Math.round(VIEW_H / 2 - point.screen.scale * point.camera.y * VIEW_H / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * VIEW_W / 2);
}

export class Renderer {
  constructor(track, minimap) {
    this.track = track;
    this.minimap = minimap;
  }

  draw(ctx, race, now, uiState = 'race') {
    this.drawSkyAndSea(ctx, race, now);
    const segments = this.track.segments;
    const player = race.player;
    const playerZ = race.trackZ(player);
    const position = playerZ - PLAYER_Z;
    const baseIndex = findSegmentIndex(segments, position);
    const base = segments[baseIndex];
    const basePercent = ((position % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
    const playerSegment = race.segmentOf(player);
    const playerPercent = (playerZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
    let maxY = VIEW_H;
    let x = 0;
    let dx = -(base.curve * basePercent);

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = segments[(baseIndex + n) % segments.length];
      seg.looped = seg.index < baseIndex;
      seg.fog = Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DISTANCE, 2) * 0.55);
      seg.clip = maxY;
      const cameraZ = position - (seg.looped ? this.track.length : 0);
      project(seg.p1, player.x * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, cameraZ);
      project(seg.p2, player.x * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, cameraZ);
      x += dx;
      dx += seg.curve;
      seg.drawn = false;
      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
      this.drawSegment(ctx, seg);
      seg.drawn = true;
      maxY = seg.p1.screen.y;
    }

    // Far to near so nearer karts and scenery paint over distant ones.
    for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
      const seg = segments[(baseIndex + n) % segments.length];
      if (!seg.drawn) continue;
      this.drawSegmentObjects(ctx, race, seg, now);
    }
    this.drawProjectilesAndParticles(ctx, race);
    this.drawPlayerKart(ctx, race, now);
    if (uiState === 'race' || uiState === 'paused') this.drawHud(ctx, race, now);
  }

  drawSkyAndSea(ctx, race, now) {
    const horizon = VIEW_H * 0.46;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#1d7fe0');
    sky.addColorStop(0.45, '#4db2f0');
    sky.addColorStop(0.8, '#a8e0f7');
    sky.addColorStop(1, '#e8f9e8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, horizon + 2);
    // High midday sun with a soft halo, drifting slowly against the drive.
    const sunX = VIEW_W * 0.78 - (race.player.total * 0.004 % 160);
    const halo = ctx.createRadialGradient(sunX, 86, 10, sunX, 86, 210);
    halo.addColorStop(0, 'rgba(255,246,190,0.95)');
    halo.addColorStop(0.3, 'rgba(255,240,170,0.45)');
    halo.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 230, -140, 460, 460);
    ctx.fillStyle = '#fff3a6';
    ctx.beginPath();
    ctx.arc(sunX, 86, 44, 0, Math.PI * 2);
    ctx.fill();
    // White daylight clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 263 + now * 6) % (VIEW_W + 240)) - 120;
      const cy = 46 + (i % 3) * 52;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 92, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 52, cy + 8, 64, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant terraced hills: stepped green paddies, the signature view.
    for (let i = 0; i < 6; i++) {
      const ix = ((i * 331 - race.player.total * 0.01) % (VIEW_W + 400) + VIEW_W + 400) % (VIEW_W + 400) - 200;
      const iw = 220 + (i % 3) * 90;
      const ih = 62 + (i % 3) * 26;
      const steps = 5;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const wTop = iw * (1 - t * 0.78);
        const wBot = iw * (1 - (s + 1) / steps * 0.78);
        const yTop = horizon - ih * (t + 1 / steps);
        const yBot = horizon - ih * t;
        ctx.fillStyle = ['#57b84a', '#6fca52', '#8fdd5e', '#a8e063', '#c4ec7d'][s];
        ctx.beginPath();
        ctx.moveTo(ix - wBot / 2, yBot);
        ctx.lineTo(ix - wTop / 2, yTop);
        ctx.lineTo(ix + wTop / 2, yTop);
        ctx.lineTo(ix + wBot / 2, yBot);
        ctx.closePath();
        ctx.fill();
        // Flooded paddy glint on each terrace lip.
        ctx.fillStyle = 'rgba(190,240,255,0.55)';
        ctx.fillRect(ix - wTop / 2, yTop, wTop, 3);
      }
    }
    // Turquoise water with moving daylight sparkle.
    const sea = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
    sea.addColorStop(0, '#2fb3c9');
    sea.addColorStop(0.4, '#1a8fb5');
    sea.addColorStop(1, '#0d6e96');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const row = (i * 37) % 100 / 100;
      const y = horizon + 8 + row * (VIEW_H - horizon - 16);
      const drift = (now * (14 + row * 40) + i * 173) % (VIEW_W + 120);
      const len = 16 + row * 64;
      ctx.globalAlpha = 0.18 + row * 0.5;
      ctx.beginPath();
      ctx.moveTo(drift - 60, y);
      ctx.lineTo(drift - 60 + len, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawSegment(ctx, seg) {
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const alt = seg.color === 0;
    if (seg.bridge) {
      polygon(ctx, 0, p2.y, VIEW_W, p2.y, VIEW_W, p1.y, 0, p1.y, 'rgba(9,60,96,0)');
      polygon(ctx, p1.x - p1.w * 1.5, p1.y, p1.x + p1.w * 1.5, p1.y,
        p2.x + p2.w * 1.5, p2.y, p2.x - p2.w * 1.5, p2.y, alt ? '#8a5a33' : '#7c4f2b');
    } else {
      // Terraced paddies step down to the road: alternating flooded and
      // green bands, each band a terrace lip catching the daylight.
      const terraceBand = Math.floor(seg.index / 4) % 3;
      const bands = [
        [4.4, ['#3f9e4d', '#4caf50', '#43a047'][terraceBand]],
        [3.7, ['#79c94f', '#8fdd5e', '#6fca52'][terraceBand]],
        [3.05, ['#b9e7a8', '#cdeeb4', '#a8e063'][terraceBand]],
        [2.5, alt ? '#2f9e5f' : '#289152'],
      ];
      for (const [width, color] of bands) {
        polygon(ctx, p1.x - p1.w * width, p1.y, p1.x + p1.w * width, p1.y,
          p2.x + p2.w * width, p2.y, p2.x - p2.w * width, p2.y, color);
      }
    }
    // Red-white kerbs, then asphalt.
    polygon(ctx, p1.x - p1.w * 1.16, p1.y, p1.x + p1.w * 1.16, p1.y,
      p2.x + p2.w * 1.16, p2.y, p2.x - p2.w * 1.16, p2.y, alt ? '#e63946' : '#f8f9fa');
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? '#3d405b' : '#363a52');
    if (seg.boostPad) {
      polygon(ctx, p1.x - p1.w * 0.62, p1.y, p1.x + p1.w * 0.62, p1.y,
        p2.x + p2.w * 0.62, p2.y, p2.x - p2.w * 0.62, p2.y, '#00b4ff');
      polygon(ctx, p1.x - p1.w * 0.3, p1.y, p1.x + p1.w * 0.3, p1.y,
        p2.x + p2.w * 0.3, p2.y, p2.x - p2.w * 0.3, p2.y, '#b8f1ff');
    } else if (alt) {
      // Dashed centre line.
      polygon(ctx, p1.x - p1.w * 0.035, p1.y, p1.x + p1.w * 0.035, p1.y,
        p2.x + p2.w * 0.035, p2.y, p2.x - p2.w * 0.035, p2.y, '#f4f1de');
    }
    if (seg.shortcut) {
      polygon(ctx, p1.x + p1.w * 1.02, p1.y, p1.x + p1.w * 1.72, p1.y,
        p2.x + p2.w * 1.72, p2.y, p2.x + p2.w * 1.02, p2.y, alt ? '#c69a6b' : '#b98a5c');
    }
    if (seg.finish || seg.index === 1) {
      const cells = 10;
      for (let i = 0; i < cells; i++) {
        const a = -1 + (2 * i) / cells;
        const b = -1 + (2 * (i + 1)) / cells;
        polygon(ctx, p1.x + p1.w * a, p1.y, p1.x + p1.w * b, p1.y,
          p2.x + p2.w * b, p2.y, p2.x + p2.w * a, p2.y,
          (i + seg.index) % 2 ? '#111111' : '#ffffff');
      }
    }
    const total = this.track.segments.length;
    if (seg.index > total - 9) {
      // Painted grid slots behind the finish line.
      for (const lane of [-0.42, 0.42]) {
        polygon(ctx, p1.x + p1.w * (lane - 0.2), p1.y, p1.x + p1.w * (lane + 0.2), p1.y,
          p2.x + p2.w * (lane + 0.2), p2.y, p2.x + p2.w * (lane - 0.2), p2.y,
          'rgba(255,255,255,0.55)');
      }
    }
    if (seg.fog < 0.985) {
      ctx.fillStyle = `rgba(200,235,250,${(1 - seg.fog) * 0.5})`;
      ctx.fillRect(0, p2.y, VIEW_W, Math.max(1, p1.y - p2.y));
    }
  }

  // Screen position of anything at an absolute race distance.
  projectTotal(race, total, xOffset) {
    const dz = total - race.player.total;
    if (dz < -SEGMENT_LENGTH * 2 || dz > DRAW_DISTANCE * SEGMENT_LENGTH) return null;
    const segIndex = findSegmentIndex(this.track.segments, ((total % this.track.length) + this.track.length) % this.track.length);
    const seg = this.track.segments[segIndex];
    if (!seg.p1.screen || seg.p1.screen.y === undefined) return null;
    const percent = (((total % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const centerX = lerp(seg.p1.screen.x, seg.p2.screen.x, percent);
    const groundY = lerp(seg.p1.screen.y, seg.p2.screen.y, percent);
    const roadW = lerp(seg.p1.screen.w, seg.p2.screen.w, percent);
    const scale = CAMERA_DEPTH / Math.max(60, dz + PLAYER_Z);
    return {
      x: centerX + xOffset * roadW,
      y: groundY,
      roadW,
      scale,
      dz,
      clip: seg.clip ?? VIEW_H,
    };
  }

  drawSegmentObjects(ctx, race, seg, now) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, seg.clip ?? VIEW_H);
    ctx.clip();
    for (const sprite of seg.sprites) {
      const centerX = seg.p1.screen.x + sprite.offset * seg.p1.screen.w;
      if (sprite.kind === 'banner') {
        if (seg.p1.screen.w < 400) {
          drawScenery(ctx, 'banner', seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w / 1.65);
        }
      } else {
        const size = seg.p1.screen.scale * 2500 * sprite.scale * VIEW_H / 2;
        if (size > 4) drawScenery(ctx, sprite.kind, centerX, seg.p1.screen.y, size);
      }
    }
    if (seg.finish) this.drawFinishGantry(ctx, seg);
    for (const box of seg.itemBoxes) {
      if (box.taken) continue;
      const size = seg.p1.screen.w * 0.21;
      if (size < 5) continue;
      drawItemBox(ctx, seg.p1.screen.x + box.x * seg.p1.screen.w,
        seg.p1.screen.y - size * 0.85, size, now * 3.2 + box.spin);
    }
    ctx.restore();

    // AI karts standing on this segment.
    for (let i = 1; i < race.karts.length; i++) {
      const kart = race.karts[i];
      const kartSeg = findSegmentIndex(this.track.segments, race.trackZ(kart));
      if (kartSeg !== seg.index) continue;
      const pos = this.projectTotal(race, kart.total, kart.x);
      if (!pos || pos.dz < -SEGMENT_LENGTH * 0.5) continue;
      const w = clamp(pos.scale * 560 * VIEW_W / 2, 8, 330);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, pos.clip);
      ctx.clip();
      drawKart(ctx, kart.racer, pos.x, pos.y, w, {
        steer: kart.steerVisual,
        spin: kart.spinTime > 0 ? kart.spinTime : 0,
        boost: kart.boostTime > 0,
        shield: kart.shieldTime > 0,
      });
      if (pos.dz < SEGMENT_LENGTH * 48 && w > 40) {
        ctx.font = `800 ${clamp(w * 0.17, 12, 24)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(10,10,30,0.75)';
        ctx.strokeText(kart.racer.name, pos.x, pos.y - w * 0.92);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(kart.racer.name, pos.x, pos.y - w * 0.92);
      }
      ctx.restore();
    }
  }

  drawFinishGantry(ctx, seg) {
    const p = seg.p1.screen;
    const top = p.y - p.w * 0.74;
    ctx.fillStyle = '#23233a';
    ctx.fillRect(p.x - p.w * 1.22, top, p.w * 0.14, p.y - top);
    ctx.fillRect(p.x + p.w * 1.08, top, p.w * 0.14, p.y - top);
    const bannerH = p.w * 0.26;
    const cells = 12;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#111111' : '#ffffff';
      ctx.fillRect(p.x - p.w * 1.22 + (p.w * 2.44 * i) / cells, top, (p.w * 2.44) / cells, bannerH / 2);
      ctx.fillStyle = i % 2 ? '#ffffff' : '#111111';
      ctx.fillRect(p.x - p.w * 1.22 + (p.w * 2.44 * i) / cells, top + bannerH / 2, (p.w * 2.44) / cells, bannerH / 2);
    }
    ctx.font = `900 ${clamp(p.w * 0.3, 10, 64)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10,10,30,0.8)';
    ctx.strokeText('FINISH', p.x, top - p.w * 0.08);
    ctx.fillStyle = '#ffe45e';
    ctx.fillText('FINISH', p.x, top - p.w * 0.08);
  }

  drawProjectilesAndParticles(ctx, race) {
    for (const oil of race.oils) {
      const pos = this.projectTotal(race, oil.total, oil.x);
      if (!pos) continue;
      ctx.fillStyle = 'rgba(18,18,28,0.85)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, pos.roadW * 0.3, Math.max(2, pos.roadW * 0.07), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,160,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(pos.x - pos.roadW * 0.08, pos.y - 1, pos.roadW * 0.12, Math.max(1, pos.roadW * 0.025), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const rocket of race.rockets) {
      const pos = this.projectTotal(race, rocket.total, rocket.x);
      if (!pos) continue;
      const size = clamp(pos.scale * 420 * VIEW_W / 2, 10, 120);
      const y = pos.y - size * 0.55;
      ctx.save();
      ctx.translate(pos.x, y);
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(-size * 0.16, size * 0.3);
      ctx.lineTo(0, size * (0.85 + Math.random() * 0.3));
      ctx.lineTo(size * 0.16, size * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.62);
      ctx.quadraticCurveTo(size * 0.3, -size * 0.1, size * 0.22, size * 0.34);
      ctx.lineTo(-size * 0.22, size * 0.34);
      ctx.quadraticCurveTo(-size * 0.3, -size * 0.1, 0, -size * 0.62);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -size * 0.05, size * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-size * 0.22, size * 0.34);
      ctx.lineTo(-size * 0.48, size * 0.55);
      ctx.lineTo(-size * 0.2, size * 0.55);
      ctx.moveTo(size * 0.22, size * 0.34);
      ctx.lineTo(size * 0.48, size * 0.55);
      ctx.lineTo(size * 0.2, size * 0.55);
      ctx.fill();
      ctx.restore();
    }
    for (const particle of race.particles) {
      const pos = this.projectTotal(race, particle.total, particle.x);
      if (!pos) continue;
      const alpha = particle.life / particle.maxLife;
      const size = clamp(pos.scale * 900 * particle.size * VIEW_W / 2, 2, 26);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y - size * particle.rise * (1 - alpha), size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPlayerKart(ctx, race, now) {
    const p = race.player;
    const speedRatio = p.speed / MAX_SPEED;
    const offroad = Math.abs(p.x) > 1;
    const bounce = Math.sin(now * (18 + speedRatio * 26)) * (offroad ? 4 : 1.6) * speedRatio;
    const cx = VIEW_W / 2 - p.steerVisual * 26;
    const groundY = VIEW_H - 16 + bounce;
    const w = 300;
    // Drift sparks spray from both rear tyres, coloured by charge tier.
    if (p.driftDir !== 0) {
      const tier = [...DRIFT_TIERS].reverse().find((t) => p.driftCharge >= t.charge);
      ctx.fillStyle = tier ? tier.color : '#e2e8f0';
      for (const side of [-1, 1]) {
        for (let i = 0; i < 14; i++) {
          const spread = Math.random();
          ctx.globalAlpha = 0.45 + Math.random() * 0.55;
          ctx.beginPath();
          ctx.arc(cx + side * w * 0.42 + side * spread * 90 + p.driftDir * spread * 40,
            groundY - 8 - Math.random() * 46, 3 + Math.random() * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    drawKart(ctx, p.racer, cx, groundY, w, {
      steer: p.steerVisual,
      spin: p.spinTime > 0 ? p.spinTime : 0,
      boost: p.boostTime > 0,
      shield: p.shieldTime > 0,
    });
    // Speed lines when boosting.
    if (p.boostTime > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1;
        const y = 120 + (i * 53 + now * 900) % 520;
        const x = VIEW_W / 2 + side * (330 + (i * 37) % 260);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + side * 70, y + 26);
        ctx.stroke();
      }
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(12,14,38,0.72)';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();
  }

  drawHud(ctx, race, now) {
    const p = race.player;
    ctx.textBaseline = 'alphabetic';
    // Position, top left, huge.
    this.panel(ctx, 22, 20, 196, 118);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe45e';
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText(`${race.position}`, 40, 102);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('/8', 118, 102);
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = '#b8c6ff';
    ctx.fillText('POSITION', 42, 130);
    // Lap counter, top right, huge.
    this.panel(ctx, VIEW_W - 272, 20, 250, 118);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText(`LAP ${p.lap}/${TOTAL_LAPS}`, VIEW_W - 42, 96);
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = '#b8c6ff';
    ctx.fillText(p.lap === TOTAL_LAPS ? 'FINAL LAP' : 'KEEP PUSHING', VIEW_W - 42, 128);
    // Race clock, top centre.
    this.panel(ctx, VIEW_W / 2 - 110, 20, 220, 58);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(formatTime(race.raceTime), VIEW_W / 2, 62);

    this.drawMinimap(ctx, race);
    this.drawItemSlot(ctx, race, now);
    // Speedometer, bottom right.
    this.panel(ctx, VIEW_W - 236, VIEW_H - 138, 214, 116);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.boostTime > 0 ? '#00e5ff' : '#ffffff';
    ctx.font = '900 66px system-ui, sans-serif';
    ctx.fillText(`${Math.round(p.speed / MAX_SPEED * 132)}`, VIEW_W - 108, VIEW_H - 62);
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('km/h', VIEW_W - 42, VIEW_H - 62);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(VIEW_W - 214, VIEW_H - 46, 170, 12);
    ctx.fillStyle = p.boostTime > 0 ? '#00e5ff' : '#ffb400';
    ctx.fillRect(VIEW_W - 214, VIEW_H - 46, 170 * clamp(p.speed / (MAX_SPEED * 1.25), 0, 1), 12);

    // Drift charge bar under the kart.
    if (p.driftDir !== 0) {
      const tier = [...DRIFT_TIERS].reverse().find((t) => p.driftCharge >= t.charge);
      const frac = clamp(p.driftCharge / DRIFT_TIERS[2].charge, 0, 1);
      ctx.fillStyle = 'rgba(12,14,38,0.78)';
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - 190, 196, 380, 62, 14);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText(tier ? `${tier.name} DRIFT — RELEASE!` : 'DRIFTING…', VIEW_W / 2, 224);
      ctx.fillStyle = tier ? tier.color : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - 170, 234, 340 * frac, 14, 7);
      ctx.fill();
    }

    if (race.messageTime > 0 && race.state === 'racing') {
      ctx.textAlign = 'center';
      ctx.font = '900 52px system-ui, sans-serif';
      ctx.lineWidth = 9;
      ctx.strokeStyle = 'rgba(12,14,38,0.85)';
      ctx.strokeText(race.message, VIEW_W / 2, 168);
      ctx.fillStyle = '#ffe45e';
      ctx.fillText(race.message, VIEW_W / 2, 168);
    }
    if (race.state === 'countdown') {
      const shown = race.countdown > 2.6 ? '3' : race.countdown > 1.6 ? '2' : race.countdown > 0.6 ? '1' : 'GO!';
      ctx.textAlign = 'center';
      ctx.font = '900 190px system-ui, sans-serif';
      ctx.lineWidth = 16;
      ctx.strokeStyle = 'rgba(12,14,38,0.9)';
      ctx.strokeText(shown, VIEW_W / 2, VIEW_H * 0.52);
      ctx.fillStyle = shown === 'GO!' ? '#2ed573' : '#ffe45e';
      ctx.fillText(shown, VIEW_W / 2, VIEW_H * 0.52);
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 6;
      const hint = 'Hold W in the last second for a ROCKET START!';
      ctx.strokeText(hint, VIEW_W / 2, VIEW_H * 0.52 + 58);
      ctx.fillText(hint, VIEW_W / 2, VIEW_H * 0.52 + 58);
    }
    if (race.state === 'racing' && race.raceTime < 14) {
      ctx.textAlign = 'center';
      ctx.font = '700 23px system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(12,14,38,0.8)';
      const hint = 'WASD drive · SHIFT drift · E item · ESC pause · M mute';
      ctx.strokeText(hint, VIEW_W / 2, VIEW_H - 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(hint, VIEW_W / 2, VIEW_H - 18);
    }
  }

  drawItemSlot(ctx, race, now) {
    const p = race.player;
    const x = 246;
    const y = VIEW_H - 138;
    this.panel(ctx, x, y, 132, 116);
    ctx.textAlign = 'center';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillStyle = '#b8c6ff';
    ctx.fillText('ITEM [E]', x + 66, y + 28);
    if (p.roulette > 0) {
      const item = ITEMS[Math.floor(now * 14) % ITEMS.length];
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillStyle = item.color;
      ctx.fillText(item.glyph, x + 66, y + 86);
    } else if (p.item) {
      const item = ITEMS.find((i) => i.id === p.item);
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillStyle = item.color;
      ctx.fillText(item.glyph, x + 66, y + 82);
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(item.label, x + 66, y + 108);
    } else {
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillText('—', x + 66, y + 84);
    }
    if (p.shieldTime > 0) {
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillStyle = '#2ed573';
      ctx.fillText(`SHIELD ${Math.ceil(p.shieldTime)}s`, x + 66, y - 10);
    }
  }

  drawMinimap(ctx, race) {
    const { points, minX, maxX, minY, maxY } = this.minimap;
    const boxX = 22;
    const boxY = VIEW_H - 216;
    const boxW = 204;
    const boxH = 194;
    this.panel(ctx, boxX, boxY, boxW, boxH);
    const scale = Math.min((boxW - 28) / (maxX - minX), (boxH - 40) / (maxY - minY));
    const toScreen = (pt) => ({
      x: boxX + boxW / 2 + (pt.x - (minX + maxX) / 2) * scale,
      y: boxY + boxH / 2 + 8 + (pt.y - (minY + maxY) / 2) * scale,
    });
    ctx.strokeStyle = '#f4f1de';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach((pt, i) => {
      const s = toScreen(pt);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#3d405b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = '#b8c6ff';
    ctx.fillText('TERRACE CIRCUIT', boxX + 16, boxY + 26);
    for (const kart of race.karts) {
      const segIndex = findSegmentIndex(this.track.segments, race.trackZ(kart));
      const nearest = points.reduce((best, pt) =>
        Math.abs(pt.index - segIndex) < Math.abs(best.index - segIndex) ? pt : best, points[0]);
      const s = toScreen(nearest);
      ctx.fillStyle = kart.racer.body;
      ctx.beginPath();
      ctx.arc(s.x, s.y, kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();
      if (kart.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }
}

// Race simulation: player kart physics, seven rubber-band AI rivals,
// drift mini-turbos, item boxes and weapons, laps, positions and finishes.
// Distances are absolute "total" units from the grid; the track position is
// total modulo the circuit length, so laps and rankings never wrap wrong.
import {
  RACERS, ITEMS, SEGMENT_LENGTH, MAX_SPEED, ACCELERATION, BRAKING, DECELERATION,
  OFFROAD_LIMIT, CENTRIFUGAL, DRIFT_TIERS, BOOST_PAD_TIME, NITRO_TIME,
  MINI_TURBO_GAIN, TOTAL_LAPS, clamp, overlap,
} from './config.js';
import { findSegmentIndex } from './track.js';

let seed = 20261222;
export function setSeed(value) { seed = value >>> 0; }
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

export class Race {
  constructor(track, audio) {
    this.track = track;
    this.audio = audio;
    this.reset();
  }

  reset() {
    this.state = 'countdown'; // countdown | racing | finished
    this.countdown = 3.6;
    this.countBeeped = 4;
    this.raceTime = 0;
    this.message = '';
    this.messageTime = 0;
    this.rockets = [];
    this.oils = [];
    this.particles = [];
    this.finishOrder = [];
    for (const seg of this.track.segments) {
      for (const box of seg.itemBoxes) { box.taken = false; box.respawn = 0; }
    }
    this.karts = RACERS.map((racer, i) => {
      // The player starts at the back of the grid: seven rivals to hunt down.
      const slot = i === 0 ? 7 : i - 1;
      const row = Math.floor(slot / 2);
      const lane = i === 0 ? 0.66 : slot % 2 === 0 ? -0.42 : 0.42;
      return {
        index: i,
        racer,
        isPlayer: i === 0,
        total: -row * SEGMENT_LENGTH * 4.2 - SEGMENT_LENGTH * 30 - (slot % 2) * SEGMENT_LENGTH * 0.6,
        x: lane,
        speed: 0,
        steerVisual: 0,
        lap: 1,
        lapStart: 0,
        bestLap: Infinity,
        finished: false,
        finishTime: 0,
        item: null,
        roulette: 0,
        boostTime: 0,
        boostKind: '',
        shieldTime: 0,
        spinTime: 0,
        driftDir: 0,
        driftCharge: 0,
        slipTime: 0,
        laneTarget: lane,
        laneTimer: rand() * 2,
        itemTimer: 6 + rand() * 10,
        wobble: rand() * Math.PI * 2,
      };
    });
    this.player = this.karts[0];
    this.gasPressedAt = -99;
    this.gasHeldFromStart = false;
    this.position = 8;
    this.updateStandings();
  }

  trackZ(kart) {
    const len = this.track.length;
    return ((kart.total % len) + len) % len;
  }

  segmentOf(kart) {
    return this.track.segments[findSegmentIndex(this.track.segments, this.trackZ(kart))];
  }

  say(text, seconds = 1.6) {
    this.message = text;
    this.messageTime = seconds;
  }

  update(dt, input) {
    if (this.messageTime > 0) this.messageTime -= dt;
    this.updateParticles(dt);
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown - 0.6);
      if (whole !== this.countBeeped && whole >= 0 && whole <= 3) {
        this.countBeeped = whole;
        this.audio.countBeep(whole === 0);
      }
      if (input.up && this.gasPressedAt < -50) this.gasPressedAt = this.countdown;
      if (!input.up) this.gasPressedAt = -99;
      if (this.countdown <= 0.6 && this.state === 'countdown') {
        this.state = 'racing';
        // Rocket start: press the gas inside the last second before GO.
        if (input.up && this.gasPressedAt > 0 && this.gasPressedAt <= 1.6) {
          this.player.boostTime = 1.1;
          this.player.boostKind = 'rocket-start';
          this.say('ROCKET START!', 1.4);
          this.audio.boost();
        } else if (input.up) {
          this.player.spinTime = 0.7; // held it too early: wheelspin
          this.say('WHEELSPIN!', 1.2);
        } else {
          this.say('GO!', 0.9);
        }
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.raceTime += dt;
    this.updatePlayer(dt, input);
    for (let i = 1; i < this.karts.length; i++) this.updateAi(dt, this.karts[i]);
    this.updateRockets(dt);
    this.updatePickups(dt);
    this.updateStandings();
    this.audio.updateEngine(this.player.speed / MAX_SPEED, this.player.driftDir !== 0, true);
  }

  speedCap(kart, seg) {
    let cap = MAX_SPEED;
    const offroad = Math.abs(kart.x) > 1 && !(seg.shortcut && kart.x > 1 && kart.x < 1.75);
    if (offroad) cap = OFFROAD_LIMIT;
    if (kart.boostTime > 0) cap = MAX_SPEED * MINI_TURBO_GAIN;
    if (kart.spinTime > 0) cap = MAX_SPEED * 0.18;
    return cap;
  }

  moveKart(dt, kart) {
    const seg = this.segmentOf(kart);
    kart.total += kart.speed * dt;
    const newLap = clamp(Math.floor(kart.total / this.track.length) + 1, 1, TOTAL_LAPS);
    if (newLap > kart.lap) {
      const lapTime = this.raceTime - kart.lapStart;
      if (kart.lapStart > 0 || kart.lap > 1) kart.bestLap = Math.min(kart.bestLap, lapTime);
      kart.lapStart = this.raceTime;
      kart.lap = newLap;
      if (kart.isPlayer) {
        this.say(newLap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${newLap}/${TOTAL_LAPS}`, 1.8);
        this.audio.itemPickup();
      }
    }
    if (!kart.finished && kart.total >= TOTAL_LAPS * this.track.length) {
      kart.finished = true;
      kart.finishTime = this.raceTime;
      this.finishOrder.push(kart.index);
      if (kart.isPlayer) {
        this.state = 'finished';
        this.audio.finishFanfare();
        this.audio.updateEngine(0, false, false);
      }
    }
    if (kart.boostTime > 0) kart.boostTime -= dt;
    if (kart.shieldTime > 0) kart.shieldTime -= dt;
    if (kart.spinTime > 0) kart.spinTime -= dt;
    return seg;
  }

  updatePlayer(dt, input) {
    const p = this.player;
    const seg = this.segmentOf(p);
    const speedRatio = p.speed / MAX_SPEED;
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.steerVisual += (steerInput - p.steerVisual) * Math.min(1, dt * 10);

    // Drift: hold Shift/Space while steering at speed. Charge builds through
    // blue, orange and violet sparks; releasing fires the mini-turbo.
    const wantsDrift = input.drift && steerInput !== 0 && p.speed > MAX_SPEED * 0.35 && p.spinTime <= 0;
    if (wantsDrift && p.driftDir === 0) {
      p.driftDir = steerInput;
      p.driftCharge = 0;
    }
    if (p.driftDir !== 0) {
      if (!input.drift || p.speed < MAX_SPEED * 0.2) {
        const tier = [...DRIFT_TIERS].reverse().find((t) => p.driftCharge >= t.charge);
        if (tier) {
          p.boostTime = Math.max(p.boostTime, tier.boostTime);
          p.boostKind = 'mini-turbo';
          this.say(`${tier.name} MINI-TURBO!`, 1.1);
          this.audio.boost();
        }
        p.driftDir = 0;
        p.driftCharge = 0;
      } else {
        p.driftCharge += dt * (steerInput === p.driftDir ? 1 : 0.45);
        this.spawnSparks(p);
      }
    }

    const steerPower = (p.driftDir !== 0 ? 2.5 : 1.9) * dt * (0.35 + speedRatio * 0.85);
    p.x += steerInput * steerPower;
    if (p.driftDir !== 0) p.x += p.driftDir * dt * 0.55;
    // Centrifugal push throws the kart wide; the bamboo shortcut softens it.
    const curvePush = seg.curve * speedRatio * CENTRIFUGAL * dt * 2.1;
    p.x -= curvePush * (seg.shortcut && p.x > 1 ? 0.35 : 1);

    const cap = this.speedCap(p, seg);
    if (input.up && p.spinTime <= 0) p.speed += ACCELERATION * dt * (p.boostTime > 0 ? 1.5 : 1);
    else if (input.down) p.speed += BRAKING * dt;
    else p.speed += DECELERATION * dt;
    if (p.driftDir !== 0) p.speed -= MAX_SPEED * 0.045 * dt;
    p.speed = clamp(p.speed, 0, Math.max(cap, p.speed - MAX_SPEED * 0.8 * dt));
    if (p.speed > cap && p.boostTime <= 0) p.speed = Math.max(cap, p.speed - MAX_SPEED * 0.55 * dt);

    // Falling in the water: splash and respawn on the racing line.
    if (Math.abs(p.x) > 2.35) {
      this.audio.splash();
      this.say('SPLASH! BACK ON TRACK', 1.3);
      p.x = clamp(p.x, -0.5, 0.5);
      p.speed = Math.min(p.speed, MAX_SPEED * 0.35);
      p.driftDir = 0;
      p.driftCharge = 0;
    }
    p.x = clamp(p.x, -2.6, 2.6);

    this.moveKart(dt, p);
    this.checkKartCollisions(p);
    this.checkPlayerPickups(seg);
    this.updateSlipstream(dt);
    if (p.roulette > 0) {
      p.roulette -= dt;
      if (p.roulette <= 0) {
        p.item = ITEMS[Math.floor(rand() * ITEMS.length)].id;
        this.audio.itemPickup();
      }
    }
  }

  updateAi(dt, kart) {
    const seg = this.segmentOf(kart);
    const ahead = this.track.segments[(seg.index + 14) % this.track.segments.length];
    kart.laneTimer -= dt;
    if (kart.laneTimer <= 0) {
      kart.laneTimer = 1.6 + rand() * 2.6;
      // Aim for the inside of the next bend, with personal variation.
      kart.laneTarget = clamp(-ahead.curve * 0.11 + (rand() - 0.5) * 0.9, -0.78, 0.78);
    }
    // Steer toward the lane, dodging oil and slower karts just ahead.
    let target = kart.laneTarget;
    for (const oil of this.oils) {
      const dz = oil.total - kart.total;
      if (dz > 0 && dz < SEGMENT_LENGTH * 5 && Math.abs(oil.x - kart.x) < 0.45) {
        target = clamp(oil.x + (kart.x >= oil.x ? 0.8 : -0.8), -0.85, 0.85);
      }
    }
    const steerRate = 1.15 * dt * (0.4 + kart.speed / MAX_SPEED);
    kart.x += clamp(target - kart.x, -steerRate, steerRate);
    kart.x -= seg.curve * (kart.speed / MAX_SPEED) * CENTRIFUGAL * dt * 1.15;
    kart.x = clamp(kart.x, -1.25, 1.25);
    kart.steerVisual = clamp((target - kart.x) * 2, -1, 1);

    // Pace: personal skill, braking for bends, rubber-band within +/-8%.
    const gap = this.player.total - kart.total;
    const rubber = clamp(gap / (SEGMENT_LENGTH * 130), -0.08, 0.08);
    const curveSlow = 1 - Math.min(0.26, Math.abs(ahead.curve) * 0.034);
    let targetSpeed = MAX_SPEED * kart.racer.skill * curveSlow * (1 + rubber);
    if (kart.finished) targetSpeed = MAX_SPEED * 0.55;
    if (kart.spinTime > 0) targetSpeed = MAX_SPEED * 0.15;
    if (kart.boostTime > 0) targetSpeed = MAX_SPEED * MINI_TURBO_GAIN;
    const accel = kart.speed < targetSpeed ? ACCELERATION * 0.92 : BRAKING * 0.7;
    kart.speed = clamp(kart.speed + accel * dt, 0, MAX_SPEED * MINI_TURBO_GAIN);
    if (Math.abs(kart.speed - targetSpeed) < ACCELERATION * dt) kart.speed = targetSpeed;

    // AI item use: occasional nitro or a dropped oil slick, never spammy.
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0 && !kart.finished && this.raceTime > 12) {
      kart.itemTimer = 14 + rand() * 16;
      if (rand() < 0.55) {
        kart.boostTime = Math.max(kart.boostTime, 1.4);
        kart.boostKind = 'nitro';
      } else {
        this.oils.push({ total: kart.total - SEGMENT_LENGTH * 1.5, x: kart.x, life: 25, owner: kart.index });
      }
    }
    this.moveKart(dt, kart);
    this.checkKartCollisions(kart);
    this.checkHazards(kart);
  }

  checkKartCollisions(kart) {
    for (const other of this.karts) {
      if (other === kart) continue;
      const dz = other.total - kart.total;
      if (Math.abs(dz) < SEGMENT_LENGTH * 0.85 && overlap(kart.x, 0.42, other.x, 0.42, 0.85)) {
        if (kart.isPlayer || other.isPlayer) this.audio.bump();
        const push = kart.x <= other.x ? -1 : 1;
        kart.x = clamp(kart.x + push * 0.012, -2.4, 2.4);
        if (dz > 0 && kart.speed > other.speed) kart.speed = other.speed * 0.94;
      }
    }
  }

  checkHazards(kart) {
    for (const oil of this.oils) {
      if (oil.owner === kart.index) continue;
      if (Math.abs(oil.total - kart.total) < SEGMENT_LENGTH * 0.7 && Math.abs(oil.x - kart.x) < 0.34) {
        this.hitKart(kart, 'oil');
        oil.life = 0;
      }
    }
  }

  hitKart(kart, cause) {
    if (kart.shieldTime > 0) {
      kart.shieldTime = 0;
      if (kart.isPlayer) { this.say('SHIELD BLOCKED IT!', 1.3); this.audio.shieldUp(); }
      return;
    }
    if (kart.spinTime > 0) return;
    kart.spinTime = 1.25; // exactly one spin per hit
    kart.speed *= 0.32;
    kart.driftDir = 0;
    kart.driftCharge = 0;
    if (kart.isPlayer) {
      this.say(cause === 'oil' ? 'OIL SLICK! YOU SPIN!' : 'ROCKET HIT! YOU SPIN!', 1.5);
      this.audio.hit();
    }
  }

  checkPlayerPickups(seg) {
    const p = this.player;
    for (const box of seg.itemBoxes) {
      if (!box.taken && !p.item && p.roulette <= 0 && Math.abs(box.x - p.x) < 0.42) {
        box.taken = true;
        box.respawn = 9;
        p.roulette = 0.75;
        this.say('ITEM BOX!', 0.8);
        this.audio.itemPickup();
      }
    }
    if (seg.boostPad && Math.abs(p.x) < 0.85 && p.boostTime < BOOST_PAD_TIME * 0.6) {
      p.boostTime = BOOST_PAD_TIME;
      p.boostKind = 'pad';
      this.audio.boost();
    }
    this.checkHazards(p);
  }

  updatePickups(dt) {
    for (const seg of this.track.segments) {
      for (const box of seg.itemBoxes) {
        if (box.taken) {
          box.respawn -= dt;
          if (box.respawn <= 0) box.taken = false;
        }
      }
    }
    for (const oil of this.oils) oil.life -= dt;
    this.oils = this.oils.filter((o) => o.life > 0);
  }

  useItem() {
    const p = this.player;
    if (this.state !== 'racing' || !p.item || p.spinTime > 0) return;
    const item = p.item;
    p.item = null;
    if (item === 'nitro') {
      p.boostTime = NITRO_TIME;
      p.boostKind = 'nitro';
      this.say('NITRO!', 1.0);
      this.audio.boost();
    } else if (item === 'shield') {
      p.shieldTime = 8;
      this.say('SHIELD UP!', 1.0);
      this.audio.shieldUp();
    } else if (item === 'oil') {
      this.oils.push({ total: p.total - SEGMENT_LENGTH * 1.6, x: p.x, life: 25, owner: 0 });
      this.say('OIL DROPPED!', 1.0);
      this.audio.bump();
    } else if (item === 'rocket') {
      // Homing rocket: locks the nearest rival ahead within range.
      let target = null;
      let best = SEGMENT_LENGTH * 90;
      for (let i = 1; i < this.karts.length; i++) {
        const dz = this.karts[i].total - p.total;
        if (dz > 0 && dz < best) { best = dz; target = this.karts[i]; }
      }
      this.rockets.push({
        total: p.total + SEGMENT_LENGTH * 1.2,
        x: p.x,
        speed: MAX_SPEED * 1.55,
        target: target ? target.index : -1,
        life: 6,
        owner: 0,
      });
      this.say(target ? `ROCKET AWAY — ${target.racer.name}!` : 'ROCKET AWAY!', 1.2);
      this.audio.rocketLaunch();
    }
  }

  updateRockets(dt) {
    for (const rocket of this.rockets) {
      rocket.life -= dt;
      const target = rocket.target >= 0 ? this.karts[rocket.target] : null;
      if (target && !target.finished) {
        rocket.x += clamp(target.x - rocket.x, -dt * 2.4, dt * 2.4);
        if (rocket.total >= target.total - SEGMENT_LENGTH * 0.5) {
          this.hitKart(target, 'rocket');
          this.say(`DIRECT HIT ON ${target.racer.name}!`, 1.4);
          this.audio.hit();
          rocket.life = 0;
        }
      }
      rocket.total += rocket.speed * dt;
      this.particles.push({
        total: rocket.total, x: rocket.x, life: 0.4, maxLife: 0.4,
        color: '#ffb400', size: 0.16, rise: 0.4,
      });
    }
    this.rockets = this.rockets.filter((r) => r.life > 0);
  }

  updateSlipstream(dt) {
    const p = this.player;
    let drafting = false;
    for (let i = 1; i < this.karts.length; i++) {
      const dz = this.karts[i].total - p.total;
      if (dz > SEGMENT_LENGTH * 1.2 && dz < SEGMENT_LENGTH * 6 && Math.abs(this.karts[i].x - p.x) < 0.34) {
        drafting = true;
      }
    }
    if (drafting && p.speed > MAX_SPEED * 0.5) {
      p.slipTime += dt;
      if (p.slipTime > 1.0) {
        p.slipTime = 0;
        p.boostTime = Math.max(p.boostTime, 0.85);
        p.boostKind = 'slipstream';
        this.say('SLIPSTREAM BOOST!', 1.1);
        this.audio.slipstream();
      }
    } else {
      p.slipTime = Math.max(0, p.slipTime - dt * 2);
    }
  }

  spawnSparks(kart) {
    const tier = [...DRIFT_TIERS].reverse().find((t) => kart.driftCharge >= t.charge);
    const color = tier ? tier.color : '#e2e8f0';
    for (const side of [-0.34, 0.34]) {
      this.particles.push({
        total: kart.total - SEGMENT_LENGTH * 0.4,
        x: kart.x + side,
        life: 0.38, maxLife: 0.38,
        color, size: tier ? 0.2 : 0.12, rise: 0.9,
      });
    }
  }

  updateParticles(dt) {
    for (const particle of this.particles) particle.life -= dt;
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  updateStandings() {
    this.standings = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.total - a.total;
    });
    this.position = this.standings.findIndex((k) => k.isPlayer) + 1;
  }
}

// NUSANTARA KART GP — entry point: input, game states, menus and the loop.
// Title -> countdown grid -> 3-lap race against 7 AI rivals -> podium.
import { buildTrack, minimapOutline } from './track.js';
import { Race, setSeed } from './race.js';
import { Renderer, VIEW_W, VIEW_H } from './render.js';
import { KartAudio } from './audio.js';
import { applyShot } from './shots.js';
import { formatTime } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
if (params.has('seed')) setSeed(Number(params.get('seed')) || 1);

const track = buildTrack();
const audio = new KartAudio();
const race = new Race(track, audio);
const renderer = new Renderer(track, minimapOutline(track.segments));

const overlays = {
  title: document.getElementById('title-screen'),
  pause: document.getElementById('pause-screen'),
  podium: document.getElementById('podium-screen'),
};
let uiState = 'title'; // title | race | paused | podium
const shot = params.get('shot');
let shotMode = false;
if (shot) {
  const staged = applyShot(race, shot);
  if (staged) {
    shotMode = true;
    uiState = staged;
    if (staged === 'podium') showPodium();
  }
}
refreshOverlays();

const input = { up: false, down: false, left: false, right: false, drift: false };
const keyMap = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift',
};

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  audio.ensureStarted();
  if (keyMap[event.code]) input[keyMap[event.code]] = true;
  if (event.code === 'KeyE' && uiState === 'race') race.useItem();
  if (event.code === 'KeyM') toggleMute();
  if ((event.code === 'Escape' || event.code === 'KeyP') && (uiState === 'race' || uiState === 'paused')) {
    uiState = uiState === 'race' ? 'paused' : 'race';
    refreshOverlays();
  }
  if (event.code === 'Enter' && (uiState === 'title' || uiState === 'podium')) startRace();
  if (event.code === 'KeyR' && (uiState === 'paused' || uiState === 'podium')) startRace();
});
window.addEventListener('keyup', (event) => {
  if (keyMap[event.code]) input[keyMap[event.code]] = false;
});
window.addEventListener('blur', () => {
  for (const key of Object.keys(input)) input[key] = false;
  if (uiState === 'race' && race.state === 'racing') {
    uiState = 'paused';
    refreshOverlays();
  }
});

function refreshOverlays() {
  overlays.title.classList.toggle('hidden', uiState !== 'title');
  overlays.pause.classList.toggle('hidden', uiState !== 'paused');
  overlays.podium.classList.toggle('hidden', uiState !== 'podium');
}

function startRace() {
  audio.ensureStarted();
  race.reset();
  uiState = 'race';
  refreshOverlays();
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  document.getElementById('mute-button').textContent = audio.muted ? 'SOUND: OFF' : 'SOUND: ON';
}

function showPodium() {
  race.updateStandings();
  const place = race.position;
  const headline = place === 1 ? 'YOU WIN THE NUSANTARA CUP!'
    : place <= 3 ? `PODIUM FINISH — ${place}${place === 2 ? 'ND' : 'RD'} PLACE!`
    : `FINISHED ${place}TH OF 8`;
  document.getElementById('podium-headline').textContent = headline;
  document.getElementById('podium-sub').textContent =
    `Your time ${formatTime(race.player.finishTime || race.raceTime)} · Best lap ${formatTime(race.player.bestLap)}`;
  const list = document.getElementById('podium-list');
  list.innerHTML = '';
  race.standings.forEach((kart, i) => {
    const row = document.createElement('li');
    row.className = kart.isPlayer ? 'you' : '';
    const detail = kart.finished
      ? formatTime(kart.finishTime)
      : `+${Math.max(1, Math.round((race.player.total - kart.total) / 118))} m behind`;
    row.innerHTML = `<span class="place">${i + 1}</span>` +
      `<span class="swatch" style="background:${kart.racer.body}"></span>` +
      `<span class="name">${kart.racer.name}</span><span class="detail">${detail}</span>`;
    list.appendChild(row);
  });
}

document.getElementById('start-button').addEventListener('click', startRace);
document.getElementById('resume-button').addEventListener('click', () => {
  uiState = 'race';
  refreshOverlays();
});
document.getElementById('restart-button').addEventListener('click', startRace);
document.getElementById('again-button').addEventListener('click', startRace);
document.getElementById('mute-button').addEventListener('click', () => {
  audio.ensureStarted();
  toggleMute();
});
canvas.addEventListener('pointerdown', () => audio.ensureStarted());

// Read-only telemetry handle so automated playtests can steer by the same
// numbers the HUD shows. It cannot change the race.
window.raceTelemetry = {
  get state() { return race.state; },
  get uiState() { return uiState; },
  get position() { return race.position; },
  get lap() { return race.player.lap; },
  get speed() { return race.player.speed; },
  get x() { return race.player.x; },
  get total() { return race.player.total; },
  get item() { return race.player.item; },
  get raceTime() { return race.raceTime; },
  get curveAhead() {
    const seg = race.segmentOf(race.player);
    return track.segments[(seg.index + 18) % track.segments.length].curve;
  },
  get standings() { return race.standings.map((k) => k.racer.name); },
};

let lastTime = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastTime) / 1000);
  lastTime = nowMs;
  if (uiState === 'race' && !shotMode) {
    race.update(dt, input);
    if (race.state === 'finished') {
      uiState = 'podium';
      showPodium();
      refreshOverlays();
    }
  }
  renderer.draw(ctx, race, nowMs / 1000, uiState);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Screenshot staging: ?shot=cover|grid|rocket|podium places the race in a
// state any player can reach (mid-drift on lap 2, the starting grid, a
// rocket chase over a boost pad, the finish) so screenshots are honest
// renders of the real game. Normal play never passes a shot parameter.
import { SEGMENT_LENGTH, MAX_SPEED } from './config.js';

export function applyShot(race, name) {
  const track = race.track;
  const player = race.player;
  if (name === 'grid') {
    race.state = 'countdown';
    race.countdown = 2.2; // shows "2" over the full grid
    return 'race';
  }
  if (name === 'cover') {
    race.state = 'racing';
    race.raceTime = 74.3;
    // Lap 2, running 3rd, drifting with orange sparks toward the item boxes
    // and the finish gantry on the home straight.
    player.total = track.length * 2 - SEGMENT_LENGTH * 46;
    player.lap = 2;
    player.x = -0.18;
    player.speed = MAX_SPEED * 0.92;
    player.steerVisual = 0.8;
    player.driftDir = 1;
    player.driftCharge = 1.95; // orange tier
    player.item = 'rocket';
    // Rivals sit in the gaps between the item-box lanes (-0.62/0/0.62) so
    // no box ever covers a kart on the cover.
    const ahead = [11, 21];
    const behind = [-10, -22, -36, -52, -70];
    race.karts.slice(1).forEach((kart, i) => {
      const offset = i < 2 ? ahead[i] : behind[i - 2];
      kart.total = player.total + offset * SEGMENT_LENGTH;
      kart.lap = 2;
      kart.x = [-0.31, 0.31, 0.55, -0.6, 0.15, -0.3, 0.65][i];
      kart.speed = MAX_SPEED * 0.9;
    });
    // No banner here: the drift charge bar already says ORANGE DRIFT —
    // RELEASE!, and saying it twice wastes the cover.
    race.updateStandings();
    return 'race';
  }
  if (name === 'rocket') {
    race.state = 'racing';
    race.raceTime = 41.6;
    // Boost pad under the kart, homing rocket chasing the rival ahead.
    player.total = SEGMENT_LENGTH * 1204;
    player.lap = 1;
    player.x = -0.1;
    player.speed = MAX_SPEED * 1.18;
    player.boostTime = 1.0;
    player.boostKind = 'pad';
    race.karts.slice(1).forEach((kart, i) => {
      kart.total = player.total + [16, 30, -8, -18, -30, -44, -58][i] * SEGMENT_LENGTH;
      kart.lap = 1;
      kart.x = [0.25, -0.5, 0.6, -0.65, 0.2, -0.25, 0.5][i];
      kart.speed = MAX_SPEED * 0.9;
    });
    race.rockets.push({
      total: player.total + SEGMENT_LENGTH * 8,
      x: 0.08,
      speed: MAX_SPEED * 1.55,
      target: 1,
      life: 6,
      owner: 0,
    });
    race.say('ROCKET AWAY — SARI!', 99);
    race.updateStandings();
    return 'race';
  }
  if (name === 'podium') {
    race.state = 'finished';
    race.raceTime = 168.4;
    player.total = track.length * 3 + SEGMENT_LENGTH * 6;
    player.lap = 3;
    player.x = 0;
    player.speed = MAX_SPEED * 0.4;
    player.finished = true;
    player.finishTime = 168.4;
    player.bestLap = 54.2;
    race.finishOrder = [0];
    race.karts.slice(1).forEach((kart, i) => {
      kart.total = player.total - (i + 2) * SEGMENT_LENGTH * 7;
      kart.lap = 3;
      kart.x = [-0.5, 0.45, -0.2, 0.65, -0.65, 0.15, -0.4][i];
      kart.speed = MAX_SPEED * 0.7;
      if (i < 2) {
        kart.finished = true;
        kart.finishTime = 170.1 + i * 2.3;
        race.finishOrder.push(kart.index);
      }
    });
    race.updateStandings();
    return 'podium';
  }
  return null;
}

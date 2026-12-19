// Aurora Courier — course data, terrain maths and the flight model.
// Everything is procedural: a seeded valley, a river, patchwork fields,
// twelve courier rings and one lit runway at the far end.
"use strict";

const COURSE = {
  length: 26000,          // metres from take-off roll to runway threshold
  runwayStart: 24800,
  runwayEnd: 26200,
  ringCount: 12,
  valleyHalfWidth: 900,   // lateral metres before the ridges close in
};

const DIFFICULTIES = [
  { name: "Cadet",   label: "1 · CADET",   wind: 0.4, fuel: 150, ringR: 95,  gust: 0.3 },
  { name: "Courier", label: "2 · COURIER", wind: 1.0, fuel: 120, ringR: 78,  gust: 0.8 },
  { name: "Ace",     label: "3 · ACE",     wind: 1.7, fuel: 100, ringR: 62,  gust: 1.4 },
];

// Deterministic RNG so every screenshot and every run shares one valley.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCourse(seed) {
  const rand = mulberry32(seed);
  const rings = [];
  for (let i = 0; i < COURSE.ringCount; i++) {
    const dist = 2600 + i * 1850 + rand() * 500;
    rings.push({
      dist,
      x: Math.sin(i * 1.35) * 420 + (rand() - 0.5) * 260,
      alt: 260 + Math.sin(i * 0.9 + 1) * 190 + rand() * 140,
      state: "pending", // pending | hit | missed
      spin: rand() * Math.PI * 2,
    });
  }
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      dist: rand() * (COURSE.length + 6000),
      x: (rand() - 0.5) * 5200,
      alt: 620 + rand() * 700,
      scale: 0.7 + rand() * 1.9,
      puffs: 4 + Math.floor(rand() * 4),
      seed: rand() * 100,
    });
  }
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    trees.push({
      dist: rand() * COURSE.length,
      x: side * (180 + rand() * 1500),
      h: 14 + rand() * 26,
    });
  }
  const houses = [];
  for (let i = 0; i < 70; i++) {
    houses.push({
      dist: 1500 + rand() * 21000,
      x: (rand() < 0.5 ? -1 : 1) * (260 + rand() * 700),
      w: 26 + rand() * 30,
      lit: rand(),
    });
  }
  return { rings, clouds, trees, houses };
}

// River centreline and ridge height as functions of distance along course.
function riverX(dist) { return Math.sin(dist * 0.00042) * 520 + Math.sin(dist * 0.0016) * 90; }
function ridgeHeight(dist, side) {
  return 420 + Math.sin(dist * 0.0009 + side * 2.1) * 190 + Math.sin(dist * 0.0031 + side) * 70;
}
function fieldShade(seg, lane) {
  const n = Math.sin(seg * 127.1 + lane * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function newFlight(diffIndex) {
  const diff = DIFFICULTIES[diffIndex];
  return {
    mode: "title",            // title | flying | paused | landed | crashed
    diffIndex,
    dist: 0, x: 0, alt: 320,
    speed: 62,                // m/s
    heading: 0,               // degrees, 0 = down the valley
    pitch: 0, roll: 0,        // radians, smoothed
    throttle: 0.62,
    vy: 0,
    fuel: diff.fuel,
    time: 0,
    score: 0, ringsHit: 0, combo: 0, bestCombo: 0,
    message: "", messageT: 0,
    shake: 0, stallWarn: false,
    grade: "", endReason: "",
    course: buildCourse(20261219),
    windPhase: Math.random() * 10,
  };
}

// One physics step. Input: {pitch:-1..1, roll:-1..1, throttleDelta, boost}
function stepFlight(s, input, dt) {
  const diff = DIFFICULTIES[s.diffIndex];
  s.time += dt;
  s.windPhase += dt;

  s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const targetRoll = input.roll * 0.85;
  const targetPitch = input.pitch * 0.42;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 5);
  s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 4);

  // Turn rate follows bank; heading drifts the nose across the valley.
  s.heading += Math.sin(s.roll) * 26 * dt;
  s.heading = wrapDeg(s.heading);

  // Gusting crosswind, stronger on the harder routes.
  const gust = (Math.sin(s.windPhase * 0.7) + Math.sin(s.windPhase * 1.9) * 0.5) * diff.gust;
  const windX = (diff.wind * 3.2 + gust * 4) * dt;

  const thrust = s.throttle * 46 + (input.boost ? 16 : 0);
  const drag = 0.0062 * s.speed * s.speed + Math.max(0, s.pitch) * 26;
  const gravityAlongPath = -Math.sin(s.pitch) * 9.8 * 2.2;
  s.speed = clamp(s.speed + (thrust - drag + gravityAlongPath) * dt, 18, 118);

  s.vy = Math.sin(s.pitch) * s.speed * 0.92 - Math.max(0, 34 - s.speed) * 0.55;
  s.alt += s.vy * dt;
  s.dist += Math.cos(deg2rad(s.heading)) * s.speed * dt;
  s.x += Math.sin(deg2rad(s.heading)) * s.speed * dt + windX;
  s.fuel -= dt * (0.55 + s.throttle * 0.75 + (input.boost ? 0.8 : 0));

  s.stallWarn = s.speed < 36 && s.alt > 40;
  if (s.messageT > 0) s.messageT -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 2.4);

  checkRings(s);
  checkGround(s);
  if (s.fuel <= 0 && s.mode === "flying") {
    s.fuel = 0;
    endFlight(s, false, "Out of fuel over the valley. The courier glides to a field.");
  }
  if (s.dist > COURSE.runwayEnd + 1400 && s.mode === "flying") {
    endFlight(s, false, "You overshot Aurora Field and the light ran out.");
  }
}

function checkRings(s) {
  const diff = DIFFICULTIES[s.diffIndex];
  for (const ring of s.course.rings) {
    if (ring.state !== "pending") continue;
    if (s.dist >= ring.dist) {
      const dx = s.x - ring.x, da = s.alt - ring.alt;
      const off = Math.hypot(dx, da);
      if (off <= diff.ringR) {
        ring.state = "hit";
        s.ringsHit += 1;
        s.combo += 1;
        s.bestCombo = Math.max(s.bestCombo, s.combo);
        const centreBonus = Math.round(120 * (1 - off / diff.ringR));
        const gained = 300 + centreBonus + (s.combo - 1) * 60;
        s.score += gained;
        s.fuel = Math.min(DIFFICULTIES[s.diffIndex].fuel, s.fuel + 4);
        say(s, off < diff.ringR * 0.32 ? `Dead centre! +${gained}` : `Ring ${s.ringsHit}/${COURSE.ringCount}  +${gained}`);
        if (window.CourierAudio) CourierAudio.ring(s.combo);
      } else {
        ring.state = "missed";
        s.combo = 0;
        say(s, "Ring missed — the next one is already lit");
        if (window.CourierAudio) CourierAudio.miss();
      }
    }
  }
}

function checkGround(s) {
  if (s.mode !== "flying") return;
  const onRunwayStrip =
    s.dist >= COURSE.runwayStart - 200 && s.dist <= COURSE.runwayEnd &&
    Math.abs(s.x) < 46;
  if (s.alt <= 6) {
    if (onRunwayStrip && s.speed < 74 && s.vy > -9) {
      const smoothness = clamp(1 - Math.abs(s.vy) / 9, 0, 1);
      const centre = clamp(1 - Math.abs(s.x) / 46, 0, 1);
      s.score += Math.round(600 + smoothness * 500 + centre * 400 + s.ringsHit * 40);
      s.alt = 6;
      endFlight(s, true,
        `Touchdown at Aurora Field — ${s.ringsHit}/${COURSE.ringCount} rings, ` +
        `${Math.round(s.fuel)}s of fuel to spare.`);
    } else if (onRunwayStrip) {
      s.shake = 1;
      endFlight(s, false, s.speed >= 74
        ? "Too fast over the threshold — the gear folded on touchdown."
        : "Dropped onto the runway too hard. Flare earlier next run.");
    } else {
      s.shake = 1;
      endFlight(s, false, "The valley floor arrived before the runway did.");
    }
  }
  if (Math.abs(s.x) > COURSE.valleyHalfWidth + 650 && s.alt < 520) {
    s.shake = 1;
    endFlight(s, false, "Clipped the ridge in the dusk. Stay over the river lights.");
  }
}

function endFlight(s, landed, reason) {
  s.mode = landed ? "landed" : "crashed";
  s.endReason = reason;
  const total = s.score;
  s.grade = !landed ? "—"
    : total >= 5200 ? "S · Aurora Ace"
    : total >= 4200 ? "A · Sky Courier"
    : total >= 3100 ? "B · Reliable Post"
    : total >= 2000 ? "C · Dusk Runner"
    : "D · Lucky Landing";
  if (window.CourierAudio) (landed ? CourierAudio.land : CourierAudio.crash)();
}

function say(s, text) { s.message = text; s.messageT = 2.6; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function deg2rad(d) { return (d * Math.PI) / 180; }
function wrapDeg(d) { while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
function nextRing(s) { return s.course.rings.find((r) => r.state === "pending") || null; }

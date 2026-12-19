// Aurora Courier — input, game loop and screenshot staging.
// ?shot=title|flight|ring|landing|win pins a deterministic scene so the
// entry screenshots are real renders of exactly this code.
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let state = newFlight(1);
const keys = new Set();
let mouse = null; // {x:-1..1, y:-1..1} while the pointer is over the canvas
let warnCooldown = 0;

function startFlight() {
  const diff = state.diffIndex;
  state = newFlight(diff);
  state.mode = "flying";
  say(state, "Aurora Courier airborne — first ring ahead");
  CourierAudio.unlock();
}

function readInput() {
  let pitch = 0, roll = 0, throttleDelta = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) pitch += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) pitch -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) roll -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) roll += 1;
  if (keys.has("KeyR")) throttleDelta += 1;
  if (keys.has("KeyF")) throttleDelta -= 1;
  if (mouse && pitch === 0 && roll === 0) {
    roll = clamp(mouse.x * 1.5, -1, 1);
    pitch = clamp(-mouse.y * 1.4, -1, 1);
    if (Math.abs(roll) < 0.08) roll = 0;
    if (Math.abs(pitch) < 0.08) pitch = 0;
  }
  return { pitch, roll, throttleDelta, boost: keys.has("ShiftLeft") || keys.has("ShiftRight") };
}

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") {
    state.diffIndex = Number(e.code.slice(-1)) - 1;
    if (state.mode === "title") state.course = buildCourse(20261219);
  }
  if (e.code === "Enter" || e.code === "Space") {
    if (state.mode === "title" || state.mode === "landed" || state.mode === "crashed") startFlight();
  }
  if (e.code === "KeyP") {
    if (state.mode === "flying") state.mode = "paused";
    else if (state.mode === "paused") state.mode = "flying";
  }
  if (e.code === "KeyM") CourierAudio.toggleMute();
  CourierAudio.unlock();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse = {
    x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
    y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
  };
});
canvas.addEventListener("pointerleave", () => { mouse = null; });
canvas.addEventListener("pointerdown", () => {
  CourierAudio.unlock();
  if (state.mode === "title" || state.mode === "landed" || state.mode === "crashed") startFlight();
});

// --- Deterministic scenes for the entry screenshots -----------------------
function stageShot(name) {
  state = newFlight(1);
  const ring = state.course.rings[2];
  if (name === "title") {
    state.mode = "title";
    state.dist = 900; state.alt = 430; state.x = -60;
    state.roll = -0.18; state.pitch = 0.05; state.speed = 68;
  } else if (name === "flight") {
    state.mode = "flying";
    state.dist = ring.dist - 950; state.x = ring.x - 130; state.alt = ring.alt + 60;
    state.roll = 0.34; state.pitch = 0.08; state.heading = 6;
    state.speed = 74; state.throttle = 0.78; state.fuel = 96;
    state.score = 1240; state.ringsHit = 2; state.combo = 2; state.time = 74;
    state.course.rings[0].state = "hit";
    state.course.rings[1].state = "hit";
    say(state, "Ring 2/12  +420");
  } else if (name === "ring") {
    state.mode = "flying";
    state.dist = ring.dist - 520; state.x = ring.x - 26; state.alt = ring.alt + 14;
    state.roll = -0.22; state.pitch = 0.03; state.heading = -3;
    state.speed = 70; state.throttle = 0.7; state.fuel = 88;
    state.score = 2140; state.ringsHit = 2; state.combo = 2; state.time = 96;
    state.course.rings[0].state = "hit";
    state.course.rings[1].state = "hit";
  } else if (name === "landing") {
    state.mode = "flying";
    state.dist = COURSE.runwayStart - 520; state.x = 10; state.alt = 42;
    state.roll = 0.06; state.pitch = -0.05; state.heading = 1;
    state.speed = 52; state.throttle = 0.34; state.fuel = 31;
    state.score = 4380; state.ringsHit = 10; state.combo = 4; state.bestCombo = 5;
    state.time = 318;
    state.course.rings.forEach((r, i) => { r.state = i < 10 ? "hit" : i === 10 ? "missed" : "hit"; });
  } else if (name === "win") {
    state.mode = "flying";
    state.dist = COURSE.runwayStart - 1500; state.x = -10; state.alt = 130;
    state.roll = -0.1; state.pitch = -0.02; state.speed = 55; state.throttle = 0.4;
    state.score = 4920; state.ringsHit = 11; state.bestCombo = 6; state.fuel = 26;
    state.time = 342;
    state.course.rings.forEach((r, i) => { r.state = i === 7 ? "missed" : "hit"; });
    endFlight(state, true,
      "Touchdown at Aurora Field — 11/12 rings, 26s of fuel to spare.");
    state.score = 4920;
  }
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!shot && state.mode === "flying") {
    stepFlight(state, readInput(), dt);
    if (state.stallWarn) {
      warnCooldown -= dt;
      if (warnCooldown <= 0) { CourierAudio.warn(); warnCooldown = 0.9; }
    }
  }
  CourierAudio.setEngine(state.throttle, state.speed, state.mode === "flying" && !shot);
  drawScene(ctx, state, shot ? 12.5 : t);
  if (state.mode === "title") drawTitle(ctx, state, shot ? 12.5 : t);
  else if (state.mode === "landed" || state.mode === "crashed") {
    drawHud(ctx, state, t);
    drawEnd(ctx, state);
  } else {
    drawHud(ctx, state, shot ? 12.5 : t);
    if (state.mode === "paused") {
      ctx.fillStyle = "rgba(8,12,32,0.5)";
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 44px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED — press P to resume", VIEW.w / 2, 420);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

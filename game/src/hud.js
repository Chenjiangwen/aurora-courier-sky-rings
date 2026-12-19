// Aurora Courier — instruments, title and end screens.
// The HUD is drawn as lit glass panels: compass tape, altitude and speed
// tapes, artificial horizon, throttle/fuel bars and a course strip.
"use strict";

const HUD = { ink: "#e8f2ff", dim: "#9fb4d8", amber: "#ffd166", teal: "#5eead4", red: "#ff6b6b" };

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(10,16,38,${alpha == null ? 0.58 : alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(148,197,255,0.35)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawHud(ctx, s, t) {
  drawCompass(ctx, s);
  drawTape(ctx, 26, 150, "ALT", Math.round(s.alt * 3.281), "ft", 118, HUD.teal);
  drawTape(ctx, VIEW.w - 144, 150, "SPD", Math.round(s.speed * 1.944), "kt", 118, HUD.amber);
  drawAttitude(ctx, s);
  drawBars(ctx, s);
  drawCourseStrip(ctx, s);
  drawScoreBox(ctx, s);
  drawTargetArrow(ctx, s, t);
  if (s.messageT > 0) drawMessage(ctx, s);
  if (s.stallWarn && Math.floor(t * 3) % 2 === 0) {
    ctx.fillStyle = HUD.red;
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ STALL — nose down, add power", VIEW.w / 2, 150);
  }
  const aheadRunway = COURSE.runwayStart - s.dist;
  if (aheadRunway > 0 && aheadRunway < 3200 && !nextRing(s)) {
    ctx.fillStyle = HUD.amber;
    ctx.font = "700 24px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Aurora Field ${Math.round(aheadRunway)} m — line up, slow to under 145 kt`, VIEW.w / 2, 112);
  }
}

function drawCompass(ctx, s) {
  const w = 460, x = VIEW.w / 2 - w / 2, y = 18;
  panel(ctx, x, y, w, 52);
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x + 4, y + 4, w - 8, 44, 11); ctx.clip();
  const pxPerDeg = 4.2;
  const centre = ((s.heading % 360) + 360) % 360;
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round(centre / 5) * 5 + d) % 360 + 360) % 360;
    const px = VIEW.w / 2 + (d - (centre - Math.round(centre / 5) * 5)) * pxPerDeg;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? HUD.ink : "rgba(159,180,216,0.6)";
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(px, y + 36);
    ctx.lineTo(px, y + (major ? 22 : 29));
    ctx.stroke();
    if (major) {
      const names = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15",
                      180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" };
      ctx.fillStyle = heading === 0 ? HUD.amber : HUD.ink;
      ctx.fillText(names[heading] || String(heading / 10), px, y + 19);
    }
  }
  ctx.restore();
  // Lubber line and digital heading.
  ctx.fillStyle = HUD.amber;
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 8, y + 52);
  ctx.lineTo(VIEW.w / 2 + 8, y + 52);
  ctx.lineTo(VIEW.w / 2, y + 40);
  ctx.closePath(); ctx.fill();
  ctx.font = "800 19px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`HDG ${String(Math.round(centre)).padStart(3, "0")}°`, VIEW.w / 2, y + 78);
}

function drawTape(ctx, x, y, label, value, unit, w, colour) {
  panel(ctx, x, y, w, 300);
  ctx.fillStyle = HUD.dim;
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + 28);
  ctx.fillStyle = colour;
  ctx.font = "800 34px ui-monospace, monospace";
  ctx.fillText(String(value), x + w / 2, y + 68);
  ctx.fillStyle = HUD.dim;
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText(unit, x + w / 2, y + 90);
  // Scrolling ticks behind the readout.
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x + 8, y + 104, w - 16, 178, 10); ctx.clip();
  const step = label === "ALT" ? 100 : 10;
  const pxPerUnit = label === "ALT" ? 0.42 : 3.4;
  const base = Math.round(value / step) * step;
  ctx.font = "600 13px ui-monospace, monospace";
  for (let i = -6; i <= 6; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const py = y + 193 - (v - value) * pxPerUnit;
    if (py < y + 104 || py > y + 282) continue;
    ctx.strokeStyle = "rgba(159,180,216,0.55)";
    ctx.beginPath();
    ctx.moveTo(x + 14, py); ctx.lineTo(x + 34, py);
    ctx.moveTo(x + w - 34, py); ctx.lineTo(x + w - 14, py);
    ctx.stroke();
    ctx.fillStyle = HUD.dim;
    ctx.fillText(String(v), x + w / 2, py + 4);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 9, y + 186);
  ctx.lineTo(x + w / 2 + 9, y + 186);
  ctx.lineTo(x + w / 2, y + 198);
  ctx.closePath(); ctx.fill();
}

function drawAttitude(ctx, s) {
  const cx = 112, cy = 648, r = 74;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll);
  const pitchPx = clamp(s.pitch, -0.6, 0.6) * 130;
  const skyG = ctx.createLinearGradient(0, -r, 0, r);
  skyG.addColorStop(0, "#3b6ea5"); skyG.addColorStop(0.5, "#7fb2d9");
  skyG.addColorStop(0.52, "#8a6b4a"); skyG.addColorStop(1, "#5d4630");
  ctx.fillStyle = skyG;
  ctx.fillRect(-r - 30, -r - 40 + pitchPx, (r + 30) * 2, (r + 40) * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r - 20, pitchPx); ctx.lineTo(r + 20, pitchPx); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.6;
  for (const off of [-44, -22, 22, 44]) {
    ctx.beginPath();
    ctx.moveTo(-26, pitchPx + off); ctx.lineTo(26, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol and bezel.
  ctx.strokeStyle = HUD.amber;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 44, cy); ctx.lineTo(cx - 14, cy); ctx.lineTo(cx - 14, cy + 10);
  ctx.moveTo(cx + 44, cy); ctx.lineTo(cx + 14, cy); ctx.lineTo(cx + 14, cy + 10);
  ctx.stroke();
  ctx.fillStyle = HUD.amber;
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(148,197,255,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = HUD.dim;
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", cx, cy + r + 22);
  ctx.fillStyle = HUD.ink;
  ctx.font = "700 16px ui-monospace, monospace";
  const vs = Math.round(s.vy * 196.85);
  ctx.fillText(`V/S ${vs >= 0 ? "+" : ""}${vs} fpm`, cx, cy + r + 44);
}

function drawBars(ctx, s) {
  const x = VIEW.w - 252, y = 648, w = 216;
  panel(ctx, x - 14, y - 52, w + 28, 140);
  bar(ctx, x, y - 30, w, "THROTTLE", s.throttle, HUD.amber,
    `${Math.round(s.throttle * 100)}%`);
  const fuelFrac = clamp(s.fuel / DIFFICULTIES[s.diffIndex].fuel, 0, 1);
  bar(ctx, x, y + 22, w, "FUEL", fuelFrac, fuelFrac < 0.22 ? HUD.red : HUD.teal,
    `${Math.ceil(s.fuel)}s`);
  ctx.fillStyle = HUD.dim;
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.textAlign = "left";
  const wind = DIFFICULTIES[s.diffIndex].wind * 6;
  ctx.fillText(`Wind → ${wind.toFixed(0)} kt   ${DIFFICULTIES[s.diffIndex].name} route`, x, y + 74);
}

function bar(ctx, x, y, w, label, frac, colour, valueText) {
  ctx.fillStyle = HUD.dim;
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = "right";
  ctx.fillStyle = HUD.ink;
  ctx.font = "700 15px ui-monospace, monospace";
  ctx.fillText(valueText, x + w, y - 6);
  ctx.fillStyle = "rgba(148,197,255,0.18)";
  roundRect(ctx, x, y, w, 14, 7); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) { roundRect(ctx, x, y, Math.max(14, w * clamp(frac, 0, 1)), 14, 7); ctx.fill(); }
}

function drawCourseStrip(ctx, s) {
  const x = 330, y = VIEW.h - 44, w = 620;
  panel(ctx, x - 14, y - 16, w + 28, 44, 0.5);
  ctx.strokeStyle = "rgba(159,180,216,0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x + w, y + 6); ctx.stroke();
  for (const ring of s.course.rings) {
    const px = x + (ring.dist / COURSE.runwayEnd) * w;
    ctx.fillStyle = ring.state === "hit" ? HUD.teal
      : ring.state === "missed" ? "#64748b" : HUD.amber;
    ctx.beginPath(); ctx.arc(px, y + 6, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(10,16,38,0.8)"; ctx.lineWidth = 1.4; ctx.stroke();
  }
  const rx = x + (COURSE.runwayStart / COURSE.runwayEnd) * w;
  ctx.fillStyle = "#f4f6f8";
  ctx.fillRect(rx, y - 2, 26, 16);
  ctx.fillStyle = "#2e3138";
  for (let i = 0; i < 4; i++) ctx.fillRect(rx + 3 + i * 6, y, 3, 12);
  const px = x + clamp(s.dist / COURSE.runwayEnd, 0, 1) * w;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(px, y - 10); ctx.lineTo(px - 7, y - 22); ctx.lineTo(px + 7, y - 22);
  ctx.closePath(); ctx.fill();
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = HUD.dim;
  ctx.fillText("VALLEY POST RUN", x, y - 24);
  ctx.textAlign = "right";
  ctx.fillText("AURORA FIELD", x + w, y - 24);
}

function drawScoreBox(ctx, s) {
  panel(ctx, 26, 18, 252, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = HUD.dim;
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillText("SCORE", 44, 44);
  ctx.fillStyle = HUD.ink;
  ctx.font = "800 34px ui-monospace, monospace";
  ctx.fillText(String(s.score).padStart(5, "0"), 44, 80);
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillStyle = HUD.amber;
  ctx.fillText(`◎ ${s.ringsHit}/${COURSE.ringCount} rings`, 168, 62);
  ctx.fillStyle = s.combo > 1 ? HUD.teal : HUD.dim;
  ctx.fillText(s.combo > 1 ? `combo ×${s.combo}` : "no combo", 168, 88);
  const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
  ctx.fillStyle = HUD.dim;
  ctx.font = "600 14px ui-monospace, monospace";
  ctx.fillText(`${mm}:${String(ss).padStart(2, "0")}`, 44, 106);
}

function drawTargetArrow(ctx, s, t) {
  const ring = nextRing(s);
  const target = ring
    ? { x: ring.x, alt: ring.alt, dist: ring.dist, label: "next ring" }
    : { x: 0, alt: 0, dist: COURSE.runwayStart, label: "runway" };
  const dx = target.x - s.x, da = target.alt - s.alt;
  const ahead = target.dist - s.dist;
  if (ahead < 0) return;
  // Off-centre cue: an arrow at the screen edge pointing at the target.
  const p = project(s, target.x, target.alt, Math.max(ahead, 30));
  if (p.x > 90 && p.x < VIEW.w - 90 && p.y > 90 && p.y < VIEW.h - 120) return;
  const angle = Math.atan2(clamp(p.y, 110, VIEW.h - 140) - 400, clamp(p.x, 110, VIEW.w - 110) - 640);
  const ex = clamp(p.x, 92, VIEW.w - 92), ey = clamp(p.y, 112, VIEW.h - 142);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = HUD.amber;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -12); ctx.lineTo(-5, 0); ctx.lineTo(-12, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = HUD.amber;
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${target.label} ${Math.round(ahead)} m`, ex, ey + 34);
  void dx; void da; void t;
}

function drawMessage(ctx, s) {
  ctx.save();
  ctx.globalAlpha = clamp(s.messageT, 0, 1);
  ctx.font = "800 30px system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(s.message).width + 52;
  panel(ctx, VIEW.w / 2 - w / 2, 176, w, 54, 0.66);
  ctx.fillStyle = "#ffe9bd";
  ctx.fillText(s.message, VIEW.w / 2, 213);
  ctx.restore();
}

function drawTitle(ctx, s, t) {
  ctx.fillStyle = "rgba(8,12,32,0.34)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = HUD.teal;
  ctx.font = "700 21px system-ui, sans-serif";
  ctx.fillText("T H E   V A L L E Y   P O S T   R U N", VIEW.w / 2, 118);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 92px system-ui, sans-serif";
  ctx.shadowColor = "rgba(45,212,191,0.65)";
  ctx.shadowBlur = 34;
  ctx.fillText("AURORA COURIER", VIEW.w / 2, 208);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffe9bd";
  ctx.font = "600 25px system-ui, sans-serif";
  ctx.fillText("Thread twelve glowing rings down the dusk valley,", VIEW.w / 2, 256);
  ctx.fillText("then grease the landing at Aurora Field before the fuel runs dry.", VIEW.w / 2, 290);

  // Route cards.
  DIFFICULTIES.forEach((d, i) => {
    const x = VIEW.w / 2 - 390 + i * 270, y = 338;
    const selected = s.diffIndex === i;
    panel(ctx, x, y, 240, 118, selected ? 0.82 : 0.55);
    if (selected) {
      ctx.strokeStyle = HUD.amber; ctx.lineWidth = 3;
      roundRect(ctx, x, y, 240, 118, 14); ctx.stroke();
    }
    ctx.fillStyle = selected ? HUD.amber : HUD.ink;
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText(d.label, x + 120, y + 42);
    ctx.fillStyle = HUD.dim;
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText(`wind ${d.wind.toFixed(1)} · fuel ${d.fuel}s`, x + 120, y + 72);
    ctx.fillText(`ring radius ${d.ringR} m`, x + 120, y + 96);
  });

  const blink = Math.floor(t * 1.6) % 2 === 0;
  ctx.fillStyle = blink ? "#ffffff" : HUD.amber;
  ctx.font = "800 30px system-ui, sans-serif";
  ctx.fillText("Press ENTER or click to take off", VIEW.w / 2, 536);
  ctx.fillStyle = HUD.ink;
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText("W/S or ↑/↓ pitch    A/D or ←/→ bank & turn    R/F throttle    SHIFT boost", VIEW.w / 2, 592);
  ctx.fillText("Mouse steers too — move to bank and climb · P pause · M mute · 1/2/3 route", VIEW.w / 2, 624);
  ctx.fillStyle = HUD.dim;
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText("Land under 145 kt, centred on the lights. Centre hits and combos pay best.", VIEW.w / 2, 668);
}

function drawEnd(ctx, s) {
  const landed = s.mode === "landed";
  ctx.fillStyle = landed ? "rgba(6,32,28,0.45)" : "rgba(38,10,16,0.5)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 360, 150, 720, 430, 0.78);
  ctx.textAlign = "center";
  ctx.fillStyle = landed ? HUD.teal : HUD.red;
  ctx.font = "900 62px system-ui, sans-serif";
  ctx.fillText(landed ? "DELIVERED!" : "DOWN IN THE VALLEY", VIEW.w / 2, 238);
  ctx.fillStyle = HUD.ink;
  ctx.font = "600 21px system-ui, sans-serif";
  wrapText(ctx, s.endReason, VIEW.w / 2, 292, 620, 30);
  const rows = [
    ["Final score", String(s.score)],
    ["Rings threaded", `${s.ringsHit} / ${COURSE.ringCount}`],
    ["Best combo", `×${s.bestCombo}`],
    ["Flight time", `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, "0")}`],
    ["Route", DIFFICULTIES[s.diffIndex].name],
  ];
  ctx.font = "600 21px system-ui, sans-serif";
  rows.forEach((row, i) => {
    const y = 372 + i * 36;
    ctx.textAlign = "left"; ctx.fillStyle = HUD.dim;
    ctx.fillText(row[0], VIEW.w / 2 - 230, y);
    ctx.textAlign = "right"; ctx.fillStyle = HUD.ink;
    ctx.fillText(row[1], VIEW.w / 2 + 230, y);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = HUD.amber;
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(s.grade, VIEW.w / 2, 372 + rows.length * 36 + 8);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 22px system-ui, sans-serif";
  ctx.fillText("Press ENTER to fly the post run again", VIEW.w / 2, 640);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

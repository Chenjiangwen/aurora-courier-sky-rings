// Aurora Courier — chase-view renderer.
// A hand-rolled perspective projection draws the dusk valley: gradient sky,
// aurora ribbons, layered ridges, patchwork fields, the river, courier rings,
// the lit runway, clouds, and the aircraft itself banking in frame.
"use strict";

const VIEW = { w: 1280, h: 800, horizon: 372, focal: 620 };

// Project a world point (lateral x, altitude, distance ahead) to screen.
// The camera sits behind and slightly above the aircraft.
function project(s, x, alt, distAhead) {
  const z = Math.max(1, distAhead);
  const camAlt = s.alt + 26;
  const scale = VIEW.focal / z;
  return {
    x: VIEW.w / 2 + (x - s.x) * scale - Math.sin(s.roll) * 60,
    y: VIEW.horizon + (camAlt - alt) * scale + Math.sin(s.pitch) * 90,
    scale,
    z,
  };
}

function drawScene(ctx, s, t) {
  ctx.save();
  if (s.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 14 * s.shake, (Math.random() - 0.5) * 10 * s.shake);
  }
  drawSky(ctx, s, t);
  drawRidges(ctx, s);
  drawGround(ctx, s);
  drawRunway(ctx, s, t);
  drawHousesAndTrees(ctx, s);
  drawRings(ctx, s, t);
  drawClouds(ctx, s);
  drawAircraft(ctx, s, t);
  drawVignette(ctx);
  ctx.restore();
}

function drawSky(ctx, s, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 130);
  sky.addColorStop(0, "#141c44");
  sky.addColorStop(0.42, "#33477e");
  sky.addColorStop(0.72, "#8a5f8e");
  sky.addColorStop(0.92, "#e88a5a");
  sky.addColorStop(1, "#f7b267");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Stars fading in overhead.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 110; i++) {
    const sx = (i * 173.3 + 40) % VIEW.w;
    const sy = (i * 97.7) % 240;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = tw * (1 - sy / 280);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons — the courier flies under them all evening.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= VIEW.w + 40; x += 32) {
      const y = 66 + band * 34 + Math.sin(x * 0.004 + t * 0.22 + band * 1.7) * 26
        + Math.sin(x * 0.011 - t * 0.13) * 10;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = VIEW.w + 40; x >= -40; x -= 32) {
      const y = 118 + band * 34 + Math.sin(x * 0.004 + t * 0.22 + band * 1.7) * 26;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 40, 0, 190);
    grad.addColorStop(0, "rgba(94,234,190,0)");
    grad.addColorStop(0.5, `rgba(94,234,190,${0.16 - band * 0.04})`);
    grad.addColorStop(1, "rgba(124,93,250,0)");
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Low sun on the valley axis.
  const sunX = VIEW.w / 2 - Math.sin(deg2rad(s.heading)) * 340;
  const sun = ctx.createRadialGradient(sunX, VIEW.horizon - 26, 4, sunX, VIEW.horizon - 26, 190);
  sun.addColorStop(0, "rgba(255,236,190,0.95)");
  sun.addColorStop(0.18, "rgba(255,190,110,0.55)");
  sun.addColorStop(1, "rgba(255,160,90,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - 200, VIEW.horizon - 230, 400, 400);
  ctx.fillStyle = "#ffe9bd";
  ctx.beginPath(); ctx.arc(sunX, VIEW.horizon - 26, 30, 0, Math.PI * 2); ctx.fill();
}

function ridgePath(ctx, s, side, distBase, amp, colour) {
  ctx.beginPath();
  ctx.moveTo(side < 0 ? -60 : VIEW.w + 60, VIEW.h);
  for (let i = 0; i <= 14; i++) {
    const ahead = 500 + i * 620;
    const wx = side * (1150 + Math.sin((s.dist + ahead) * 0.0006 + side) * 260);
    const p = project(s, wx, ridgeHeight(s.dist + ahead, side) * amp, ahead);
    const px = clamp(p.x, -120, VIEW.w + 120);
    if (i === 0) ctx.lineTo(px, VIEW.h);
    ctx.lineTo(px, clamp(p.y, 60, VIEW.h));
  }
  ctx.lineTo(side < 0 ? -60 : VIEW.w + 60, VIEW.h);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawRidges(ctx, s) {
  ridgePath(ctx, s, -1, 0, 1.25, "#2c3560");
  ridgePath(ctx, s, 1, 0, 1.25, "#2c3560");
  ridgePath(ctx, s, -1, 0, 0.92, "#232b4e");
  ridgePath(ctx, s, 1, 0, 0.92, "#232b4e");
  // Snow catching the last light on the far peaks.
  ctx.fillStyle = "rgba(255,214,190,0.35)";
  for (const side of [-1, 1]) {
    for (let i = 2; i < 12; i += 3) {
      const ahead = 500 + i * 620;
      const wx = side * (1150 + Math.sin((s.dist + ahead) * 0.0006 + side) * 260);
      const p = project(s, wx, ridgeHeight(s.dist + ahead, side) * 1.25, ahead);
      if (p.x < -40 || p.x > VIEW.w + 40) continue;
      ctx.beginPath();
      ctx.moveTo(p.x - 26 * p.scale * 8, p.y + 16);
      ctx.lineTo(p.x, p.y - 4);
      ctx.lineTo(p.x + 26 * p.scale * 8, p.y + 16);
      ctx.closePath(); ctx.fill();
    }
  }
}

const FIELD_COLOURS = ["#3d5a3a", "#4a6b3f", "#5d7a42", "#6b7f3e", "#46624a", "#7a8148", "#39543f"];

function drawGround(ctx, s) {
  const segLen = 200;
  const firstSeg = Math.floor(s.dist / segLen);
  // Far to near so nearer fields paint over distant ones.
  for (let i = 42; i >= 0; i--) {
    const seg = firstSeg + i;
    const d0 = seg * segLen - s.dist, d1 = d0 + segLen;
    if (d1 < 4) continue;
    const lanes = [-2400, -1500, -950, -560, -260, 0, 260, 560, 950, 1500, 2400];
    for (let l = 0; l < lanes.length - 1; l++) {
      const a = project(s, lanes[l], 0, Math.max(d0, 4));
      const b = project(s, lanes[l + 1], 0, Math.max(d0, 4));
      const c = project(s, lanes[l + 1], 0, d1);
      const d = project(s, lanes[l], 0, d1);
      const shade = fieldShade(seg, l);
      ctx.fillStyle = FIELD_COLOURS[Math.floor(shade * FIELD_COLOURS.length)];
      // Dusk haze: distant ground melts toward the sunset colour.
      const haze = clamp(i / 42, 0, 1) * 0.55;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
      if (haze > 0.03) {
        ctx.fillStyle = `rgba(232,150,105,${haze * 0.5})`;
        ctx.fill();
      }
    }
    // The river, catching the sky.
    const r0 = riverX(seg * segLen), r1 = riverX((seg + 1) * segLen);
    const ra = project(s, r0 - 55, 0, Math.max(d0, 4));
    const rb = project(s, r0 + 55, 0, Math.max(d0, 4));
    const rc = project(s, r1 + 55, 0, d1);
    const rd = project(s, r1 - 55, 0, d1);
    const riverGrad = ctx.createLinearGradient(0, rd.y, 0, ra.y);
    riverGrad.addColorStop(0, "#7fb2d9");
    riverGrad.addColorStop(1, "#f2a56b");
    ctx.fillStyle = riverGrad;
    ctx.beginPath();
    ctx.moveTo(ra.x, ra.y); ctx.lineTo(rb.x, rb.y); ctx.lineTo(rc.x, rc.y); ctx.lineTo(rd.x, rd.y);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRunway(ctx, s, t) {
  const ahead0 = COURSE.runwayStart - s.dist;
  const ahead1 = COURSE.runwayEnd - s.dist;
  if (ahead1 < 30 || ahead0 > 15000) return;
  const halfW = 68;
  const near = Math.max(ahead0, 6);
  const a = project(s, -halfW, 0, near), b = project(s, halfW, 0, near);
  const c = project(s, halfW, 0, Math.max(ahead1, near + 10));
  const d = project(s, -halfW, 0, Math.max(ahead1, near + 10));
  ctx.fillStyle = "#3b404c";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(244,246,248,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  // Threshold piano keys and centreline dashes.
  ctx.fillStyle = "#f4f6f8";
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const p0 = project(s, i * 8 - 2.4, 0, near + 26);
    const p1 = project(s, i * 8 + 2.4, 0, near + 26);
    const p2 = project(s, i * 8 + 2.4, 0, near + 150);
    const p3 = project(s, i * 8 - 2.4, 0, near + 150);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
    ctx.closePath(); ctx.fill();
  }
  for (let dd = 260; dd < 1300; dd += 170) {
    const z0 = ahead0 + dd, z1 = z0 + 80;
    if (z0 < 8) continue;
    const p0 = project(s, -1.6, 0, z0), p1 = project(s, 1.6, 0, z0);
    const p2 = project(s, 1.6, 0, z1), p3 = project(s, -1.6, 0, z1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
    ctx.closePath(); ctx.fill();
  }
  // Edge lights, amber, pulsing gently; green threshold bar.
  for (let dd = 0; dd <= 1400; dd += 140) {
    const z = ahead0 + dd;
    if (z < 10) continue;
    for (const side of [-1, 1]) {
      const p = project(s, side * (halfW + 5), 2, z);
      const r = clamp(2.2 * p.scale * 10, 1.2, 4.5);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
      glow.addColorStop(0, "rgba(255,196,86,0.95)");
      glow.addColorStop(1, "rgba(255,196,86,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI-style glide lights left of the threshold: two white, two red = on slope.
  const papi = project(s, -halfW - 26, 3, Math.max(ahead0 + 120, 12));
  const slope = s.alt / Math.max(ahead0, 1);
  const whites = slope > 0.11 ? 4 : slope > 0.075 ? 3 : slope > 0.05 ? 2 : slope > 0.03 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < whites ? "#ffffff" : "#ff4d4d";
    ctx.beginPath();
    ctx.arc(papi.x + i * clamp(9 * papi.scale * 10, 5, 15), papi.y, clamp(3 * papi.scale * 10, 2, 6), 0, Math.PI * 2);
    ctx.fill();
  }
  // Approach strobes flashing toward the threshold.
  const flash = Math.floor(t * 2.2) % 5;
  for (let i = 0; i < 5; i++) {
    const z = ahead0 - 120 - i * 130;
    if (z < 12) continue;
    const p = project(s, 0, 2, z);
    ctx.fillStyle = i === flash ? "rgba(255,255,255,0.95)" : "rgba(255,220,160,0.5)";
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.6 * p.scale * 10, 1.4, 6), 0, Math.PI * 2); ctx.fill();
  }
}

function drawHousesAndTrees(ctx, s) {
  const items = [];
  for (const h of s.course.houses) {
    const ahead = h.dist - s.dist;
    if (ahead > 60 && ahead < 7000) items.push({ kind: "house", ahead, ...h });
  }
  for (const tr of s.course.trees) {
    const ahead = tr.dist - s.dist;
    if (ahead > 40 && ahead < 5200) items.push({ kind: "tree", ahead, ...tr });
  }
  items.sort((p, q) => q.ahead - p.ahead);
  for (const it of items) {
    if (it.kind === "tree") {
      const base = project(s, it.x, 0, it.ahead);
      const top = project(s, it.x, it.h, it.ahead);
      const wdt = clamp(it.h * 0.55 * base.scale, 1, 46);
      ctx.fillStyle = "#24382c";
      ctx.beginPath();
      ctx.moveTo(base.x - wdt / 2, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(base.x + wdt / 2, base.y);
      ctx.closePath(); ctx.fill();
    } else {
      const p = project(s, it.x, 0, it.ahead);
      const wdt = clamp(it.w * p.scale, 2, 90);
      const hgt = wdt * 0.55;
      ctx.fillStyle = "#3a3f52";
      ctx.fillRect(p.x - wdt / 2, p.y - hgt, wdt, hgt);
      ctx.fillStyle = "#5a3d3d";
      ctx.beginPath();
      ctx.moveTo(p.x - wdt * 0.58, p.y - hgt);
      ctx.lineTo(p.x, p.y - hgt * 1.55);
      ctx.lineTo(p.x + wdt * 0.58, p.y - hgt);
      ctx.closePath(); ctx.fill();
      // Lit windows — somebody is waiting for the post.
      ctx.fillStyle = "rgba(255,205,110,0.95)";
      const cols = Math.max(1, Math.floor(wdt / 14));
      for (let i = 0; i < cols; i++) {
        if (fieldShade(it.dist, i) > 0.35) {
          ctx.fillRect(p.x - wdt / 2 + 4 + i * 14 * p.scale * 4, p.y - hgt * 0.62,
            clamp(4 * p.scale * 6, 1.5, 6), clamp(5 * p.scale * 6, 2, 7));
        }
      }
    }
  }
}

function drawRings(ctx, s, t) {
  const diff = DIFFICULTIES[s.diffIndex];
  const upcoming = nextRing(s);
  const sorted = [...s.course.rings].sort((a, b) => b.dist - a.dist);
  for (const ring of sorted) {
    const ahead = ring.dist - s.dist;
    if (ahead < -60 || ahead > 11000) continue;
    const p = project(s, ring.x, ring.alt, Math.max(ahead, 8));
    const r = diff.ringR * p.scale;
    if (r < 2) continue;
    const isNext = ring === upcoming;
    const pulse = isNext ? 1 + Math.sin(t * 3.2) * 0.045 : 1;
    const colours = ring.state === "hit" ? ["#5eead4", "rgba(94,234,212,0.25)"]
      : ring.state === "missed" ? ["#64748b", "rgba(100,116,139,0.12)"]
      : isNext ? ["#ffd166", "rgba(255,209,102,0.30)"]
      : ["#7dd3fc", "rgba(125,211,252,0.16)"];
    // Halo, then the torus itself as a thick stroked ellipse.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse * 1.12, r * pulse * 1.12, 0, 0, Math.PI * 2);
    ctx.fillStyle = colours[1];
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse, r * pulse, 0, 0, Math.PI * 2);
    ctx.strokeStyle = colours[0];
    ctx.lineWidth = clamp(r * 0.09, 2, 15);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse * 0.9, r * pulse * 0.9, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = clamp(r * 0.028, 1, 4);
    ctx.stroke();
    // Beacon lights around the rim.
    const beads = 12;
    for (let i = 0; i < beads; i++) {
      const a = ring.spin + (i / beads) * Math.PI * 2 + t * (isNext ? 0.9 : 0.25);
      const bx = p.x + Math.cos(a) * r * pulse;
      const by = p.y + Math.sin(a) * r * pulse;
      ctx.fillStyle = i % 2 ? "#ffffff" : colours[0];
      ctx.beginPath();
      ctx.arc(bx, by, clamp(r * 0.045, 1.2, 6), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext && ahead > 120) {
      ctx.fillStyle = "rgba(10,16,38,0.62)";
      const label = `${Math.round(ahead)} m`;
      ctx.font = "600 17px system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      roundRect(ctx, p.x - tw / 2 - 9, p.y - r * pulse - 38, tw + 18, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#ffe9bd";
      ctx.textAlign = "center";
      ctx.fillText(label, p.x, p.y - r * pulse - 20);
    }
  }
}

function drawClouds(ctx, s) {
  const sorted = [...s.course.clouds]
    .map((c) => ({ ...c, ahead: c.dist - s.dist }))
    .filter((c) => c.ahead > 120 && c.ahead < 14000)
    .sort((a, b) => b.ahead - a.ahead);
  for (const c of sorted) {
    const p = project(s, c.x, c.alt, c.ahead);
    const base = Math.min(86 * c.scale * p.scale, 120);
    if (base < 4) continue;
    for (let i = 0; i < c.puffs; i++) {
      const ox = (fieldShade(c.seed, i) - 0.5) * base * 2.4;
      const oy = (fieldShade(c.seed + 9, i) - 0.5) * base * 0.5;
      const pr = base * (0.55 + fieldShade(c.seed + 3, i) * 0.7);
      const grad = ctx.createRadialGradient(p.x + ox, p.y + oy - pr * 0.3, pr * 0.1, p.x + ox, p.y + oy, pr);
      grad.addColorStop(0, "rgba(255,226,205,0.5)");
      grad.addColorStop(0.65, "rgba(214,178,205,0.26)");
      grad.addColorStop(1, "rgba(160,150,200,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, pr, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// The courier plane, seen from behind-above, banking with the roll input.
function drawAircraft(ctx, s, t) {
  const cx = VIEW.w / 2 + Math.sin(s.roll) * -34;
  const cy = 618 - Math.sin(s.pitch) * 46 + Math.sin(t * 2.1) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.roll * 0.82);

  // Soft shadow of the wings on the slipstream — a blurred dark copy below.
  ctx.save();
  ctx.translate(0, 26);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#10142e";
  wingShape(ctx, 1.02);
  ctx.fill();
  ctx.restore();

  // Main wing, swept, with aurora-teal tips.
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, "#2dd4bf");
  wingGrad.addColorStop(0.16, "#e8eef7");
  wingGrad.addColorStop(0.5, "#f7fafc");
  wingGrad.addColorStop(0.84, "#e8eef7");
  wingGrad.addColorStop(1, "#2dd4bf");
  ctx.fillStyle = wingGrad;
  wingShape(ctx, 1);
  ctx.fill();
  ctx.strokeStyle = "rgba(30,41,82,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Aileron hinge lines and the courier stripe.
  ctx.strokeStyle = "rgba(30,41,82,0.28)";
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 118, 6);
    ctx.lineTo(side * 302, 40);
    ctx.stroke();
  }
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-308, 30, 616, 7);

  // Tailplane and fin.
  ctx.fillStyle = "#dbe5f2";
  ctx.beginPath();
  ctx.moveTo(-118, 92); ctx.lineTo(-30, 74); ctx.lineTo(30, 74); ctx.lineTo(118, 92);
  ctx.lineTo(104, 108); ctx.lineTo(-104, 108);
  ctx.closePath(); ctx.fill();
  const finGrad = ctx.createLinearGradient(0, -6, 0, 96);
  finGrad.addColorStop(0, "#0f766e");
  finGrad.addColorStop(1, "#134e4a");
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-7, 96); ctx.lineTo(-4, 8); ctx.quadraticCurveTo(0, -8, 14, 2);
  ctx.lineTo(30, 62); ctx.lineTo(10, 96);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath(); ctx.arc(8, 34, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#134e4a";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("A", 8, 39);

  // Fuselage: a tapered body running away from the camera.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, "#b9c7dc");
  bodyGrad.addColorStop(0.35, "#ffffff");
  bodyGrad.addColorStop(0.62, "#eef3fa");
  bodyGrad.addColorStop(1, "#a9bcd6");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-40, 108);
  ctx.quadraticCurveTo(-52, 30, -34, -34);
  ctx.quadraticCurveTo(-20, -86, 0, -96);
  ctx.quadraticCurveTo(20, -86, 34, -34);
  ctx.quadraticCurveTo(52, 30, 40, 108);
  ctx.quadraticCurveTo(0, 122, -40, 108);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(30,41,82,0.3)";
  ctx.stroke();

  // Canopy glass with the sunset reflected in it.
  const glass = ctx.createLinearGradient(-24, -92, 24, -18);
  glass.addColorStop(0, "#f7b267");
  glass.addColorStop(0.45, "#7c5dfa");
  glass.addColorStop(1, "#1e2a52");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-23, -22);
  ctx.quadraticCurveTo(-25, -72, 0, -88);
  ctx.quadraticCurveTo(25, -72, 23, -22);
  ctx.quadraticCurveTo(0, -10, -23, -22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath();
  ctx.ellipse(-9, -62, 6, 17, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Engine cowling ring and spinning prop disc at the nose.
  ctx.fillStyle = "#0f766e";
  ctx.beginPath(); ctx.ellipse(0, -94, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.16 + s.throttle * 0.14;
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath(); ctx.ellipse(0, -96, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(226,232,240,0.5)";
  ctx.lineWidth = 3;
  const bladeA = t * (14 + s.throttle * 30);
  for (let i = 0; i < 3; i++) {
    const a = bladeA + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, -96 + Math.sin(a) * 2);
    ctx.lineTo(Math.cos(a) * 82, -96 + Math.sin(a) * 14);
    ctx.stroke();
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  navLight(ctx, -326, 44, "#ff4d4d");
  navLight(ctx, 326, 44, "#34d399");
  if (Math.floor(t * 1.6) % 2 === 0) navLight(ctx, 0, 112, "#ffffff");
  // Landing light beam when low over the field.
  if (s.alt < 240) {
    const beam = ctx.createLinearGradient(0, -90, 0, -330);
    beam.addColorStop(0, "rgba(255,240,200,0.30)");
    beam.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-12, -92); ctx.lineTo(12, -92);
    ctx.lineTo(120, -340); ctx.lineTo(-120, -340);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function wingShape(ctx, k) {
  ctx.beginPath();
  ctx.moveTo(-332 * k, 46 * k);
  ctx.quadraticCurveTo(-210 * k, 2 * k, -46 * k, -14 * k);
  ctx.lineTo(46 * k, -14 * k);
  ctx.quadraticCurveTo(210 * k, 2 * k, 332 * k, 46 * k);
  ctx.lineTo(318 * k, 66 * k);
  ctx.quadraticCurveTo(170 * k, 40 * k, 40 * k, 34 * k);
  ctx.lineTo(-40 * k, 34 * k);
  ctx.quadraticCurveTo(-170 * k, 40 * k, -318 * k, 66 * k);
  ctx.closePath();
}

function navLight(ctx, x, y, colour) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawVignette(ctx) {
  const v = ctx.createRadialGradient(640, 400, 420, 640, 400, 880);
  v.addColorStop(0, "rgba(8,10,28,0)");
  v.addColorStop(1, "rgba(8,10,28,0.42)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Aurora Courier — synthesised engine, wind and chimes. No audio files.
"use strict";

const CourierAudio = (() => {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    // Looped filtered noise stands in for slipstream wind.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function setEngine(throttle, speed, flying) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
    engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.1);
    windGain.gain.setTargetAtTime(flying ? clamp(speed / 118, 0, 1) * 0.05 : 0, t, 0.15);
  }

  function tone(freq, when, dur, gain, type) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || "sine"; osc.frequency.value = freq;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(when); osc.stop(when + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setEngine,
    toggleMute() {
      muted = !muted;
      if (muted && ctx) { engineGain.gain.value = 0; windGain.gain.value = 0; }
      return muted;
    },
    get muted() { return muted; },
    ring(combo) {
      if (!ensure()) return;
      const base = 660 * Math.pow(1.059, Math.min(combo, 8));
      tone(base, ctx.currentTime, 0.35, 0.12);
      tone(base * 1.5, ctx.currentTime + 0.07, 0.4, 0.1);
    },
    miss() { if (ensure()) tone(196, ctx.currentTime, 0.3, 0.08, "triangle"); },
    warn() { if (ensure()) tone(880, ctx.currentTime, 0.12, 0.05, "square"); },
    land() {
      if (!ensure()) return;
      [523, 659, 784, 1046].forEach((f, i) => tone(f, ctx.currentTime + i * 0.13, 0.5, 0.11));
    },
    crash() {
      if (!ensure()) return;
      tone(90, ctx.currentTime, 0.7, 0.16, "sawtooth");
      tone(55, ctx.currentTime + 0.05, 0.9, 0.14, "triangle");
    },
  };
})();
window.CourierAudio = CourierAudio;

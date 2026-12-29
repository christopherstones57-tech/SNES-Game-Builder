/* SNES Game Builder — Web Audio synth: editable SFX sweeps + multi-channel tracker tunes */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};

  const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteToFreq(note) {
    const m = /^([A-G])([#b]?)([0-7])$/.exec(String(note || ''));
    if (!m) return 0;
    let midi = NOTE_BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  const Audio = {
    ctx: null,
    master: null,
    comp: null,
    noiseBuf: null,
    waveCache: null,
    muted: false,
    playingTune: null,
    _timer: null,
    _nextTime: 0,
    _step: 0,
    onStep: null,

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.8;
          this.comp = this.ctx.createDynamicsCompressor ? this.ctx.createDynamicsCompressor() : null;
          if (this.comp) {
            this.comp.threshold.value = -14; this.comp.knee.value = 22; this.comp.ratio.value = 5;
            this.comp.attack.value = 0.004; this.comp.release.value = 0.18;
            this.master.connect(this.comp); this.comp.connect(this.ctx.destination);
          } else {
            this.master.connect(this.ctx.destination);
          }
          this.waveCache = new Map();
          // white-noise buffer reused by drums and SFX
          const len = Math.floor(this.ctx.sampleRate * 1.2);
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        } catch (e) { this.ctx = null; return null; }
      }
      if (this.ctx.state === 'suspended') { this.ctx.resume().catch(() => {}); }
      return this.ctx;
    },

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
      }
    },

    _pulseWave(duty) {
      const key = 'pulse' + duty;
      if (this.waveCache.has(key)) return this.waveCache.get(key);
      const n = 24;
      const real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
      for (let k = 1; k <= n; k++) {
        real[k] = 0;
        imag[k] = (2 / (Math.PI * k)) * (1 - Math.cos(2 * Math.PI * k * duty));
      }
      let w;
      try { w = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false }); }
      catch (e) { w = null; }
      this.waveCache.set(key, w);
      return w;
    },

    _applyWave(osc, wave) {
      if (wave === 'pulse' || wave === 'pulse12') {
        const w = this._pulseWave(wave === 'pulse' ? 0.25 : 0.125);
        if (w) { osc.setPeriodicWave(w); return; }
        osc.type = 'square'; return;
      }
      if (wave === 'noise') { osc.type = 'square'; return; }
      osc.type = wave || 'square';
    },

    _tone(wave, f1, f2, dur, gain, when, dest) {
      const c = this.ctx; if (!c) return;
      const t0 = when || c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      this._applyWave(osc, wave);
      const a = Math.max(20, f1), b = Math.max(20, f2 || f1);
      osc.frequency.setValueAtTime(a, t0);
      if (Math.abs(b - a) > 1) osc.frequency.exponentialRampToValueAtTime(b, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(dest || this.master);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    },

    _noise(f1, f2, dur, gain, when, dest, type) {
      const c = this.ctx; if (!c || !this.noiseBuf) return;
      const t0 = when || c.currentTime;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const filt = c.createBiquadFilter();
      filt.type = type || 'bandpass';
      filt.Q.value = 0.8;
      const a = Math.max(60, f1), b = Math.max(60, f2 || f1);
      filt.frequency.setValueAtTime(a, t0);
      if (Math.abs(b - a) > 1) filt.frequency.exponentialRampToValueAtTime(b, t0 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt); filt.connect(g); g.connect(dest || this.master);
      src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.03);
    },

    playSfxObject(sfx) {
      const c = this.unlock(); if (!c || !sfx) return;
      const dur = Math.max(0.03, (sfx.dur || 100) / 1000);
      const vol = Math.max(0.001, (sfx.vol == null ? 0.3 : sfx.vol) * 0.55);
      if (sfx.wave === 'noise') {
        this._noise(sfx.f1, sfx.f2, dur, vol, 0, null, 'bandpass');
      } else {
        this._tone(sfx.wave, sfx.f1, sfx.f2, dur, vol, 0, null);
      }
    },

    playSfxById(project, id) {
      if (!project || !Array.isArray(project.sfx)) return;
      const s = project.sfx.find((x) => x.id === id);
      if (s) this.playSfxObject(s);
    },

    /* Short item-get fanfare: quick rising arpeggio landing on a held high note. */
    playItemFanfare() {
      const c = this.unlock(); if (!c) return;
      const t0 = c.currentTime + 0.04;
      const lead = [
        ['C5', 0.00, 0.10], ['E5', 0.10, 0.10], ['G5', 0.20, 0.10],
        ['C6', 0.30, 0.18], ['G5', 0.50, 0.11], ['C6', 0.62, 0.42]
      ];
      for (let i = 0; i < lead.length; i++) {
        const f = noteToFreq(lead[i][0]); if (!f) continue;
        this._tone('pulse', f, f, lead[i][2], 0.22, t0 + lead[i][1], null);
      }
      const bass = [['C3', 0.00, 0.30], ['G2', 0.30, 0.18], ['C3', 0.50, 0.54]];
      for (let i = 0; i < bass.length; i++) {
        const f = noteToFreq(bass[i][0]); if (!f) continue;
        this._tone('triangle', f, f, bass[i][2], 0.2, t0 + bass[i][1], null);
      }
    },

    previewNote(note, wave, volume) {
      const c = this.unlock(); if (!c) return;
      const freq = noteToFreq(note); if (!freq) return;
      this._tone(wave, freq, freq, 0.22, Math.max(0.02, (volume || 0.6) * 0.35), 0, null);
    },

    _drum(code, when, gain) {
      const c = this.ctx; if (!c) return;
      const t0 = when || c.currentTime;
      if (code === 'K') {
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(155, t0);
        osc.frequency.exponentialRampToValueAtTime(46, t0 + 0.13);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.02, gain), t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.17);
        osc.connect(g); g.connect(this.master); osc.start(t0); osc.stop(t0 + 0.2);
      } else if (code === 'S') {
        this._noise(1900, 900, 0.13, gain * 0.85, t0, null, 'bandpass');
        this._tone('triangle', 190, 120, 0.09, gain * 0.4, t0, null);
      } else if (code === 'H') {
        this._noise(7200, 6200, 0.045, gain * 0.38, t0, null, 'highpass');
      } else if (code === 'C') {
        this._noise(5200, 2400, 0.42, gain * 0.7, t0, null, 'highpass');
      }
    },

    playTune(tune) {
      const c = this.unlock(); if (!c || !tune) return;
      this.stopTune();
      const steps = [16, 32, 64, 128].indexOf(+tune.steps) >= 0 ? +tune.steps : 32;
      const stepDur = 60 / Math.max(40, tune.bpm || 120) / 4;
      const channels = (tune.channels || []).slice(0, 3);
      this.playingTune = tune;
      this._step = 0;
      this._nextTime = c.currentTime + 0.08;
      const schedule = () => {
        if (!this.playingTune || this.ctx !== c) return;
        const horizon = c.currentTime + 0.16;
        let guard = 0;
        while (this._nextTime < horizon && guard++ < 12) {
          const step = this._step, t = this._nextTime;
          for (let i = 0; i < channels.length; i++) {
            const ch = channels[i];
            const token = ch.notes && ch.notes[step];
            if (!token) continue;
            const vol = (ch.volume == null ? 0.6 : ch.volume);
            if (i === 2) {
              this._drum(token, t, Math.max(0.02, vol * 0.38));
            } else {
              const freq = noteToFreq(token);
              if (!freq) continue;
              const dur = stepDur * (i === 1 ? 3.1 : 1.7);
              const g = Math.max(0.01, vol * (i === 1 ? 0.27 : 0.24));
              this._tone(ch.wave, freq, freq, dur, g, t, null);
            }
          }
          if (typeof this.onStep === 'function') {
            const s = step;
            try { this.onStep(s); } catch (e) { /* ignore UI errors */ }
          }
          this._nextTime += stepDur;
          this._step = (step + 1) % steps;
        }
      };
      this._timer = setInterval(schedule, 30);
      schedule();
    },

    stopTune() {
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      this.playingTune = null;
    },

    isTunePlaying(id) {
      return !!(this.playingTune && (!id || this.playingTune.id === id));
    }
  };

  SGB.Audio = Audio;
  SGB.Audio.noteToFreq = noteToFreq;
})();

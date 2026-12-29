/* SNES Game Builder — SNES ROM export
   Builds a real LoROM .sfc cartridge image (valid header, checksum, 65816 game code)
   that compiles the project's built areas into a playable SNES game: the hero walks with
   the D-pad, swings the sword, raises the shield, talks to NPCs, fights enemies and leaves
   each area through its edges into the connected neighbouring area. */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};

  /* ------------------------------------------------------------ 5x7 font */
  const FONT = {
    'A': '01110,10001,10001,11111,10001,10001,10001', 'B': '11110,10001,10001,11110,10001,10001,11110',
    'C': '01111,10000,10000,10000,10000,10000,01111', 'D': '11110,10001,10001,10001,10001,10001,11110',
    'E': '11111,10000,10000,11110,10000,10000,11111', 'F': '11111,10000,10000,11110,10000,10000,10000',
    'G': '01111,10000,10000,10111,10001,10001,01111', 'H': '10001,10001,10001,11111,10001,10001,10001',
    'I': '11111,00100,00100,00100,00100,00100,11111', 'J': '00111,00010,00010,00010,00010,10010,01100',
    'K': '10001,10010,10100,11000,10100,10010,10001', 'L': '10000,10000,10000,10000,10000,10000,11111',
    'M': '10001,11011,10101,10101,10001,10001,10001', 'N': '10001,11001,10101,10011,10001,10001,10001',
    'O': '01110,10001,10001,10001,10001,10001,01110', 'P': '11110,10001,10001,11110,10000,10000,10000',
    'Q': '01110,10001,10001,10001,10101,10010,01101', 'R': '11110,10001,10001,11110,10100,10010,10001',
    'S': '01111,10000,10000,01110,00001,00001,11110', 'T': '11111,00100,00100,00100,00100,00100,00100',
    'U': '10001,10001,10001,10001,10001,10001,01110', 'V': '10001,10001,10001,10001,10001,01010,00100',
    'W': '10001,10001,10001,10101,10101,11011,10001', 'X': '10001,10001,01010,00100,01010,10001,10001',
    'Y': '10001,10001,01010,00100,00100,00100,00100', 'Z': '11111,00001,00010,00100,01000,10000,11111',
    '0': '01110,10001,10011,10101,11001,10001,01110', '1': '00100,01100,00100,00100,00100,00100,01110',
    '2': '01110,10001,00001,00010,00100,01000,11111', '3': '11110,00001,00001,01110,00001,00001,11110',
    '4': '00010,00110,01010,10010,11111,00010,00010', '5': '11111,10000,11110,00001,00001,10001,01110',
    '6': '00110,01000,10000,11110,10001,10001,01110', '7': '11111,00001,00010,00100,01000,01000,01000',
    '8': '01110,10001,10001,01110,10001,10001,01110', '9': '01110,10001,10001,01111,00001,00010,01100',
    ' ': '00000,00000,00000,00000,00000,00000,00000', '.': '00000,00000,00000,00000,00000,01100,01100',
    ',': '00000,00000,00000,00000,01100,01100,11000', ':': '00000,01100,01100,00000,01100,01100,00000',
    '-': '00000,00000,00000,11111,00000,00000,00000', '!': '00100,00100,00100,00100,00100,00000,00100',
    '?': '01110,10001,00001,00010,00100,00000,00100', "'": '00100,00100,01000,00000,00000,00000,00000',
    '/': '00001,00010,00010,00100,01000,01000,10000', '+': '00000,00100,00100,11111,00100,00100,00000',
    '>': '10000,01000,00100,00010,00100,01000,10000',
    '×': '00000,10001,01010,00100,01010,10001,00000'
  };
  const glyphRows = {};
  Object.keys(FONT).forEach((k) => { glyphRows[k] = FONT[k].split(','); });

  /* Shared crisp 5x7 bitmap text for the in-game HUD and maps (Play Test). */
  const pfCache = new Map();
  function pfNormalize(s) {
    return String(s == null ? '' : s).toUpperCase()
      .replace(/[’`]/g, "'")
      .replace(/[—–]/g, '-')
      .replace(/[^A-Z0-9 .,:!?'/+\-·×]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function pfEntry(text, color, shadow, scale, shadowOffset) {
    const raw = pfNormalize(text);
    if (!raw) return null;
    scale = scale || 1;
    const off = shadow ? (shadowOffset == null ? Math.max(1, scale) : shadowOffset) : 0;
    const key = raw + '|' + color + '|' + (shadow || '') + '|' + scale + '|' + off;
    let entry = pfCache.get(key);
    if (entry) return entry;
    const w = raw.length * 6 * scale - scale;
    const h = 7 * scale;
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, w + off);
    cv.height = Math.max(1, h + off);
    const cg = cv.getContext('2d');
    const paint = (ox, oy, col) => {
      cg.fillStyle = col;
      let cx = ox;
      for (let i = 0; i < raw.length; i++) {
        const rows = glyphRows[raw.charAt(i)] || glyphRows[' '];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
          if (rows[r].charAt(c) === '1') cg.fillRect(cx + c * scale, oy + r * scale, scale, scale);
        }
        cx += 6 * scale;
      }
    };
    if (shadow) paint(off, off, shadow);
    paint(0, 0, color || '#ffffff');
    entry = { cv, w, h };
    if (pfCache.size > 600) pfCache.clear();
    pfCache.set(key, entry);
    return entry;
  }
  function pfDraw(g, text, x, y, opts) {
    opts = opts || {};
    const scale = opts.scale || 1;
    const entry = pfEntry(text, opts.color || '#ffffff', opts.shadow || null, scale, opts.shadowOffset);
    if (!entry) return 0;
    let dx = x;
    if (opts.align === 'center') dx = x - entry.w / 2;
    else if (opts.align === 'right') dx = x - entry.w;
    g.drawImage(entry.cv, Math.round(dx), Math.round(y));
    return entry.w;
  }
  function pfWidth(text, scale) {
    const raw = pfNormalize(text);
    scale = scale || 1;
    return raw ? raw.length * 6 * scale - scale : 0;
  }
  function pfFit(text, maxW, scale) {
    scale = scale || 1;
    const raw = pfNormalize(text);
    const maxChars = Math.max(1, Math.floor((maxW + scale) / (6 * scale)));
    if (raw.length <= maxChars) return raw;
    if (maxChars <= 2) return raw.slice(0, maxChars);
    return raw.slice(0, maxChars - 2) + '..';
  }
  SGB.PixelFont = { draw: pfDraw, width: pfWidth, fit: pfFit, normalize: pfNormalize };

  function cleanText(s, maxLen) {
    const out = String(s || '').toUpperCase().replace(/[^A-Z0-9 .,:!?>'/+\-]/g, ' ').replace(/\s+/g, ' ').trim();
    return maxLen ? out.slice(0, maxLen) : out;
  }

  /* --------------------------------------------------------- 65816 builder */
  function Asm(origin) {
    this.origin = origin; this.b = []; this.labels = {}; this.fix = [];
  }
  Asm.prototype.pc = function () { return this.origin + this.b.length; };
  Asm.prototype.emit = function () { for (let i = 0; i < arguments.length; i++) this.b.push(arguments[i] & 255); };
  Asm.prototype.label = function (n) { this.labels[n] = this.pc(); };
  Asm.prototype.lda8 = function (v) { this.emit(0xA9, v & 255); };
  Asm.prototype.lda16 = function (v) { this.emit(0xA9, v & 255, (v >> 8) & 255); };
  Asm.prototype.ldaAbs = function (addr) { this.emit(0xAD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldaAbsX = function (addr) { this.emit(0xBD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldaAbsY = function (addr) { this.emit(0xB9, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldaLong = function (addr) { this.emit(0xAF, addr & 255, (addr >> 8) & 255, (addr >> 16) & 255); };
  Asm.prototype.ldaLongX = function (addr) { this.emit(0xBF, addr & 255, (addr >> 8) & 255, (addr >> 16) & 255); };
  Asm.prototype.ldaLongInd = function (dp) { this.emit(0xA7, dp & 255); };
  Asm.prototype.ldaLongIndY = function (dp) { this.emit(0xB7, dp & 255); };
  Asm.prototype.ldaIndY = function (dp) { this.emit(0xB1, dp & 255); };
  Asm.prototype.sta = function (addr) { this.emit(0x8D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.staAbs = Asm.prototype.sta;
  Asm.prototype.staAbsX = function (addr) { this.emit(0x9D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.staAbsY = function (addr) { this.emit(0x99, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.staLong = function (addr) { this.emit(0x8F, addr & 255, (addr >> 8) & 255, (addr >> 16) & 255); };
  Asm.prototype.staLongInd = function (dp) { this.emit(0x87, dp & 255); };
  Asm.prototype.staLongIndY = function (dp) { this.emit(0x97, dp & 255); };
  Asm.prototype.staIndY = function (dp) { this.emit(0x91, dp & 255); };
  Asm.prototype.stz = function (addr) { this.emit(0x9C, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.stzAbsX = function (addr) { this.emit(0x9E, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldx16 = function (v) { this.emit(0xA2, v & 255, (v >> 8) & 255); };
  Asm.prototype.ldy16 = function (v) { this.emit(0xA0, v & 255, (v >> 8) & 255); };
  Asm.prototype.ldxAbs = function (addr) { this.emit(0xAE, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldyAbs = function (addr) { this.emit(0xAC, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.bitAbs = function (addr) { this.emit(0x2C, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.oraAbs = function (addr) { this.emit(0x0D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.andAbs = function (addr) { this.emit(0x2D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.eorAbs = function (addr) { this.emit(0x4D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.cmpAbs = function (addr) { this.emit(0xCD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.cmpAbsX = function (addr) { this.emit(0xDD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.cmpAbsY = function (addr) { this.emit(0xD9, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.adcAbs = function (addr) { this.emit(0x6D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.adcAbsX = function (addr) { this.emit(0x7D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.sbcAbs = function (addr) { this.emit(0xED, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.sbcAbsX = function (addr) { this.emit(0xFD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.sbcAbsY = function (addr) { this.emit(0xF9, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.andAbsX = function (addr) { this.emit(0x3D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.oraAbsX = function (addr) { this.emit(0x1D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.eorAbsX = function (addr) { this.emit(0x5D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.decAbsX = function (addr) { this.emit(0xDE, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.incAbsX = function (addr) { this.emit(0xFE, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.adc16 = function (v) { this.emit(0x69, v & 255, (v >> 8) & 255); };
  Asm.prototype.cmp8 = function (v) { this.emit(0xC9, v & 255); };
  Asm.prototype.cmp16 = function (v) { this.emit(0xC9, v & 255, (v >> 8) & 255); };
  Asm.prototype.cpx16 = function (v) { this.emit(0xE0, v & 255, (v >> 8) & 255); };
  Asm.prototype.cpy16 = function (v) { this.emit(0xC0, v & 255, (v >> 8) & 255); };
  Asm.prototype.and8 = function (v) { this.emit(0x29, v & 255); };
  Asm.prototype.ora8 = function (v) { this.emit(0x09, v & 255); };
  Asm.prototype.eor8 = function (v) { this.emit(0x49, v & 255); };
  Asm.prototype.adc8 = function (v) { this.emit(0x69, v & 255); };
  Asm.prototype.sbc8 = function (v) { this.emit(0xE9, v & 255); };
  Asm.prototype.rolAbs = function (addr) { this.emit(0x2E, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.rorAbs = function (addr) { this.emit(0x6E, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.aslAbs = function (addr) { this.emit(0x0E, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.lsrAbs = function (addr) { this.emit(0x4E, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.incAbs = function (addr) { this.emit(0xEE, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.decAbs = function (addr) { this.emit(0xCE, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.inxA = function () { this.emit(0xE8); };
  Asm.prototype.inx = function () { this.emit(0xE8); };
  Asm.prototype.dex = function () { this.emit(0xCA); };
  Asm.prototype.iny = function () { this.emit(0xC8); };
  Asm.prototype.dey = function () { this.emit(0x88); };
  Asm.prototype.incA = function () { this.emit(0x1A); };
  Asm.prototype.decA = function () { this.emit(0x3A); };
  Asm.prototype.clc = function () { this.emit(0x18); };
  Asm.prototype.sec = function () { this.emit(0x38); };
  Asm.prototype.clv = function () { this.emit(0xB8); };
  Asm.prototype.cld = function () { this.emit(0xD8); };
  Asm.prototype.sed = function () { this.emit(0xF8); };
  Asm.prototype.sei = function () { this.emit(0x78); };
  Asm.prototype.cli = function () { this.emit(0x58); };
  Asm.prototype.lsr = function () { this.emit(0x4A); };
  Asm.prototype.asl = function () { this.emit(0x0A); };
  Asm.prototype.rep = function (v) { this.emit(0xC2, v & 255); };
  Asm.prototype.sep = function (v) { this.emit(0xE2, v & 255); };
  Asm.prototype.pha = function () { this.emit(0x48); };
  Asm.prototype.pla = function () { this.emit(0x68); };
  Asm.prototype.phx = function () { this.emit(0xDA); };
  Asm.prototype.plx = function () { this.emit(0xFA); };
  Asm.prototype.phy = function () { this.emit(0x5A); };
  Asm.prototype.ply = function () { this.emit(0x7A); };
  Asm.prototype.php = function () { this.emit(0x08); };
  Asm.prototype.plp = function () { this.emit(0x28); };
  Asm.prototype.phb = function () { this.emit(0x8B); };
  Asm.prototype.plb = function () { this.emit(0xAB); };
  Asm.prototype.tax = function () { this.emit(0xAA); };
  Asm.prototype.txa = function () { this.emit(0x8A); };
  Asm.prototype.tay = function () { this.emit(0xA8); };
  Asm.prototype.tya = function () { this.emit(0x98); };
  Asm.prototype.tax8 = function () { this.sep(0x10); this.tax(); this.rep(0x10); };
  Asm.prototype.tay8 = function () { this.sep(0x10); this.tay(); this.rep(0x10); };
  Asm.prototype.txy = function () { this.emit(0x9B); };
  Asm.prototype.tyx = function () { this.emit(0xBB); };
  Asm.prototype.txs = function () { this.emit(0x9A); };
  Asm.prototype.tsx = function () { this.emit(0xBA); };
  Asm.prototype.tcd = function () { this.emit(0x5B); };
  Asm.prototype.tcs = function () { this.emit(0x1B); };
  Asm.prototype.nop = function () { this.emit(0xEA); };
  Asm.prototype.branch = function (op, label) {
    if (op === 0x80) {
      this.emit(0x4C, 0, 0);
      this.fix.push({ rel: false, at: this.b.length - 2, label });
      return;
    }
    const inv = {
      0x10: 0x30, 0x30: 0x10, 0x50: 0x70, 0x70: 0x50,
      0x90: 0xB0, 0xB0: 0x90, 0xD0: 0xF0, 0xF0: 0xD0
    }[op];
    if (!inv) throw new Error('ROM asm: bad branch opcode ' + op);
    // long conditional branch: inverted short branch over a 16-bit JMP
    this.emit(inv, 0x03, 0x4C, 0, 0);
    this.fix.push({ rel: false, at: this.b.length - 2, label });
  };
  Asm.prototype.bpl = function (l) { this.branch(0x10, l); };
  Asm.prototype.bmi = function (l) { this.branch(0x30, l); };
  Asm.prototype.bvc = function (l) { this.branch(0x50, l); };
  Asm.prototype.bvs = function (l) { this.branch(0x70, l); };
  Asm.prototype.bcc = function (l) { this.branch(0x90, l); };
  Asm.prototype.bcs = function (l) { this.branch(0xB0, l); };
  Asm.prototype.bne = function (l) { this.branch(0xD0, l); };
  Asm.prototype.beq = function (l) { this.branch(0xF0, l); };
  Asm.prototype.bra = function (l) { this.branch(0x80, l); };
  Asm.prototype.jmp = function (label) { this.emit(0x4C, 0, 0); this.fix.push({ rel: false, at: this.b.length - 2, label }); };
  Asm.prototype.jsr = function (label) { this.emit(0x20, 0, 0); this.fix.push({ rel: false, at: this.b.length - 2, label }); };
  Asm.prototype.rts = function () { this.emit(0x60); };
  Asm.prototype.rti = function () { this.emit(0x40); };
  Asm.prototype.resolve = function () {
    for (const f of this.fix) {
      const target = this.labels[f.label];
      if (target === undefined) throw new Error('ROM asm: missing label ' + f.label);
      if (f.rel) {
        const off = target - f.base;
        if (off < -128 || off > 127) throw new Error('ROM asm: branch out of range for ' + f.label + ' (' + off + ')');
        this.b[f.at] = off & 255;
      } else {
        this.b[f.at] = target & 255; this.b[f.at + 1] = (target >> 8) & 255;
      }
    }
    return new Uint8Array(this.b);
  };


  /* ---------------------------------------------------- colour quantizer */
  function toBgr16(c) {
    return (((c[2] >> 3) & 31) << 10) | (((c[1] >> 3) & 31) << 5) | ((c[0] >> 3) & 31);
  }

  function colorDistSq(a, b) {
    const dr = ((a >> 16) & 255) - ((b >> 16) & 255);
    const dg = ((a >> 8) & 255) - ((b >> 8) & 255);
    const db = (a & 255) - (b & 255);
    return dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
  }

  /* Groups 8x8 tile colour sets into up to NP palettes of at most MAXC colours each,
     keeping every tile's exact colours whenever they fit in one palette. */
  function buildTilePalettes(blocks, NP, MAXC) {
    const palettes = [];
    const order = [];
    for (let i = 0; i < blocks.length; i++) if (blocks[i].colors.size > 0) order.push(i);
    order.sort((a, b) => blocks[b].weight - blocks[a].weight);
    for (const bi of order) {
      const b = blocks[bi];
      const keys = Array.from(b.colors.keys());
      let best = -1, bestScore = -1, bestMissing = null;
      for (let p = 0; p < palettes.length; p++) {
        const set = palettes[p];
        let all = true;
        for (let i = 0; i < keys.length; i++) if (!set.has(keys[i])) { all = false; break; }
        if (!all) continue;
        let shared = 0;
        for (const k of keys) shared += b.colors.get(k);
        if (shared > bestScore) { bestScore = shared; best = p; bestMissing = []; }
      }
      if (best < 0) {
        for (let p = 0; p < palettes.length; p++) {
          const set = palettes[p];
          const missing = [];
          for (const k of keys) if (!set.has(k)) missing.push(k);
          if (set.size + missing.length > MAXC) continue;
          let shared = 0;
          for (const k of keys) if (set.has(k)) shared += b.colors.get(k);
          const score = shared * 2 + (MAXC - set.size - missing.length);
          if (score > bestScore) { bestScore = score; best = p; bestMissing = missing; }
        }
      }
      if (best >= 0) {
        if (bestMissing) for (const k of bestMissing) palettes[best].add(k);
        continue;
      }
      if (palettes.length < NP) {
        const set = new Set();
        const ks = keys.slice().sort((a, c) => b.colors.get(c) - b.colors.get(a)).slice(0, MAXC);
        for (const k of ks) set.add(k);
        palettes.push(set);
      }
    }
    while (palettes.length < NP) palettes.push(new Set());
    const assigned = new Int16Array(blocks.length);
    for (let iter = 0; iter < 4; iter++) {
      const palArr = palettes.map((s) => Array.from(s));
      for (let bi = 0; bi < blocks.length; bi++) {
        const b = blocks[bi];
        if (!b.colors.size) { assigned[bi] = 0; continue; }
        let bestP = 0, bestErr = Infinity;
        for (let p = 0; p < NP; p++) {
          const pal = palArr[p];
          let err;
          if (!pal.length) err = 1e12;
          else {
            err = 0;
            for (const [k, w] of b.colors) {
              let bd = Infinity;
              for (let j = 0; j < pal.length; j++) {
                const d = colorDistSq(k, pal[j]);
                if (d < bd) { bd = d; if (bd === 0) break; }
              }
              err += w * bd;
              if (err >= bestErr) break;
            }
          }
          if (err < bestErr) { bestErr = err; bestP = p; }
        }
        assigned[bi] = bestP;
      }
      for (let p = 0; p < NP; p++) {
        const cw = new Map();
        for (let bi = 0; bi < blocks.length; bi++) {
          if (assigned[bi] !== p) continue;
          for (const [k, w] of blocks[bi].colors) cw.set(k, (cw.get(k) || 0) + w);
        }
        if (cw.size <= MAXC) { palettes[p] = new Set(cw.keys()); continue; }
        const cols = Array.from(cw.entries());
        let first = 0;
        for (let i = 1; i < cols.length; i++) if (cols[i][1] > cols[first][1]) first = i;
        const chosen = [cols[first][0]];
        const cur = new Float64Array(cols.length);
        for (let x = 0; x < cols.length; x++) cur[x] = colorDistSq(cols[x][0], chosen[0]);
        while (chosen.length < MAXC) {
          let bestGain = 0, bestIdx = -1;
          for (let ci = 0; ci < cols.length; ci++) {
            const c = cols[ci][0];
            if (chosen.indexOf(c) >= 0) continue;
            let gain = 0;
            for (let x = 0; x < cols.length; x++) {
              if (cur[x] === 0) continue;
              const d = colorDistSq(cols[x][0], c);
              if (d < cur[x]) gain += cols[x][1] * (cur[x] - d);
            }
            if (gain > bestGain) { bestGain = gain; bestIdx = ci; }
          }
          if (bestIdx < 0 || bestGain <= 0) break;
          const c = cols[bestIdx][0];
          chosen.push(c);
          for (let x = 0; x < cols.length; x++) {
            const d = colorDistSq(cols[x][0], c);
            if (d < cur[x]) cur[x] = d;
          }
        }
        palettes[p] = new Set(chosen);
      }
    }
    return palettes;
  }

  function quantizeImage(imageData, NP) {
    const data = imageData.data;
    const W = imageData.width, H = imageData.height;
    const counts = new Map();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    if (!counts.size) counts.set(0, 1);
    let backdropKey = 0, bestW = -1;
    for (const [key, w] of counts) if (w > bestW) { bestW = w; backdropKey = key; }
    const tw = Math.ceil(W / 8), th = Math.ceil(H / 8);
    const blocks = [];
    const meta = [];
    for (let ty = 0; ty < th; ty++) {
      for (let tx = 0; tx < tw; tx++) {
        const colors = new Map();
        let weight = 0;
        for (let y = 0; y < 8; y++) {
          const sy = ty * 8 + y;
          if (sy >= H) break;
          for (let x = 0; x < 8; x++) {
            const sx = tx * 8 + x;
            if (sx >= W) continue;
            const o = (sy * W + sx) * 4;
            if (data[o + 3] < 128) continue;
            weight++;
            const key = (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
            if (key !== backdropKey) colors.set(key, (colors.get(key) || 0) + 1);
          }
        }
        blocks.push({ colors, weight });
        meta.push({ tx, ty });
      }
    }
    const palSets = buildTilePalettes(blocks, NP, 15);
    const paletteKeys = palSets.map((set) => {
      const arr = [backdropKey];
      for (const k of set) { if (arr.length < 16) arr.push(k); }
      while (arr.length < 16) arr.push(backdropKey);
      return arr;
    });
    const colorKeys = Array.from(counts.keys());
    const nearest = paletteKeys.map((pal) => {
      const m = new Map();
      for (const key of colorKeys) {
        let bestQ = 0, bd = Infinity;
        for (let q = 0; q < 16; q++) {
          const d = colorDistSq(key, pal[q]);
          if (d < bd) { bd = d; bestQ = q; if (bd === 0) break; }
        }
        m.set(key, [bestQ, bd]);
      }
      return m;
    });
    const paletteIdx = new Uint8Array(W * H);
    const colorIdx = new Uint8Array(W * H);
    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi];
      const m = meta[bi];
      let bestP = 0, bestErr = Infinity;
      for (let p = 0; p < NP; p++) {
        const map = nearest[p];
        let err = 0;
        for (const [k, w] of b.colors) { err += w * map.get(k)[1]; if (err >= bestErr) break; }
        if (err < bestErr) { bestErr = err; bestP = p; }
      }
      const map = nearest[bestP];
      for (let y = 0; y < 8; y++) {
        const sy = m.ty * 8 + y;
        if (sy >= H) break;
        for (let x = 0; x < 8; x++) {
          const sx = m.tx * 8 + x;
          if (sx >= W) continue;
          const pos = sy * W + sx;
          const o = pos * 4;
          paletteIdx[pos] = bestP;
          if (data[o + 3] < 128) { colorIdx[pos] = 0; continue; }
          const key = (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
          colorIdx[pos] = map.get(key)[0];
        }
      }
    }
    const paletteBytes = new Uint8Array(NP * 32);
    for (let p = 0; p < NP; p++) {
      for (let q = 0; q < 16; q++) {
        const key = paletteKeys[p][q];
        const bgr = toBgr16([(key >> 16) & 255, (key >> 8) & 255, key & 255]);
        const at = (p * 16 + q) * 2;
        paletteBytes[at] = bgr & 255;
        paletteBytes[at + 1] = (bgr >> 8) & 255;
      }
    }
    const br = (backdropKey >> 16) & 255, bg = (backdropKey >> 8) & 255, bb = backdropKey & 255;
    return { palettes: paletteBytes, paletteIdx, colorIdx, W, H, backdrop: { r: br, g: bg, b: bb } };
  }

  function packTile8bpp(pixels) {
    const b = new Uint8Array(64);
    for (let y = 0; y < 8; y++) {
      let p0 = 0, p1 = 0, p2 = 0, p3 = 0, p4 = 0, p5 = 0, p6 = 0, p7 = 0;
      for (let x = 0; x < 8; x++) {
        const c = pixels[y * 8 + x] | 0;
        const bit = 1 << (7 - x);
        if (c & 1) p0 |= bit;
        if (c & 2) p1 |= bit;
        if (c & 4) p2 |= bit;
        if (c & 8) p3 |= bit;
        if (c & 16) p4 |= bit;
        if (c & 32) p5 |= bit;
        if (c & 64) p6 |= bit;
        if (c & 128) p7 |= bit;
      }
      b[y * 2] = p0; b[y * 2 + 1] = p1;
      b[16 + y * 2] = p2; b[16 + y * 2 + 1] = p3;
      b[32 + y * 2] = p4; b[32 + y * 2 + 1] = p5;
      b[48 + y * 2] = p6; b[48 + y * 2 + 1] = p7;
    }
    return b;
  }

  function rgbToBgr15(r, g, b) {
    return (((b >> 3) & 31) << 10) | (((g >> 3) & 31) << 5) | ((r >> 3) & 31);
  }
  function bgr15DistSq(a, b) {
    const dr = (a & 31) - (b & 31);
    const dg = ((a >> 5) & 31) - ((b >> 5) & 31);
    const db = ((a >> 10) & 31) - ((b >> 10) & 31);
    return dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
  }
  function parseHexColor15(hexStr) {
    const h = hexStr.charAt(0) === '#' ? hexStr.slice(1) : hexStr;
    return rgbToBgr15(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
  }
  /* Fixed UI / weather palette sits at CGRAM 112..127 (BG2 weather uses palette 7). */
  const UI_CGRAM_BASE = 112;
  const UI_PAL_HEX = [
    null,
    '#ffffff', '#12102a', '#ffcf4a', '#8fe0ff', '#ff4d6d', '#3fbf68', '#7880a0', '#ffa040',
    '#1f2d63', '#12102a', '#12102a', '#12102a', '#12102a', '#12102a', '#12102a'
  ];

  function spriteKindImportance(key) {
    if (key === 'hero') return 5;
    if (key.indexOf('boss:') === 0) return 6;
    if (key.indexOf('enemy:') === 0) return 4.5;
    if (key.indexOf('npc:') === 0) return 3.5;
    if (key.indexOf('static:') === 0) return 1.5;
    return 2.5;
  }

  function quantizeSpriteFrames(frameList, frameKeys) {
    const NP = 8, MAXC = 15;
    const frameMetas = [];
    const allBlocks = [];
    const kindBlocks = new Map();
    for (let fi = 0; fi < frameList.length; fi++) {
      const f = frameList[fi];
      const kindKey = (frameKeys && frameKeys[fi]) || 'misc';
      const bw = Math.ceil(f.width / 8), bh = Math.ceil(f.height / 8);
      const blkList = [];
      for (let by = 0; by < bh; by++) {
        for (let bx = 0; bx < bw; bx++) {
          const colors = new Map();
          let weight = 0;
          for (let y = 0; y < 8; y++) {
            const sy = by * 8 + y;
            if (sy >= f.height) break;
            for (let x = 0; x < 8; x++) {
              const sx = bx * 8 + x;
              if (sx >= f.width) continue;
              const o = (sy * f.width + sx) * 4;
              if (f.data[o + 3] < 128) continue;
              const c15 = rgbToBgr15(f.data[o], f.data[o + 1], f.data[o + 2]);
              colors.set(c15, (colors.get(c15) || 0) + 1);
              weight++;
            }
          }
          if (!weight) { blkList.push(null); continue; }
          const blk = { kindKey, colors, weight };
          blkList.push(blk);
          allBlocks.push(blk);
          if (!kindBlocks.has(kindKey)) kindBlocks.set(kindKey, []);
          kindBlocks.get(kindKey).push(blk);
        }
      }
      frameMetas.push({ f, bw, bh, blocks: blkList });
    }
    /* Per-kind colour histograms normalised to the kind's importance, then partition
       kinds into the 8 sprite palettes so each sprite's colours stay together. */
    const kindHist = new Map();
    const kindTotals = new Map();
    for (const [key, blocks] of kindBlocks) {
      const hist = new Map();
      let total = 0;
      for (const b of blocks) for (const [c, n] of b.colors) { hist.set(c, (hist.get(c) || 0) + n); total += n; }
      const scale = total > 0 ? spriteKindImportance(key) / total : 0;
      const scaled = new Map();
      for (const [c, n] of hist) scaled.set(c, n * scale);
      kindHist.set(key, scaled);
      kindTotals.set(key, total);
    }
    const kindNames = Array.from(kindHist.keys());
    function mergeHist(kinds) {
      const h = new Map();
      for (const k of kinds) {
        const kh = kindHist.get(k);
        for (const [c, w] of kh) h.set(c, (h.get(c) || 0) + w);
      }
      return h;
    }
    function pickPalette(hist) {
      const entries = Array.from(hist.entries());
      if (!entries.length) return { pal: [], cost: 0 };
      let first = 0;
      for (let i = 1; i < entries.length; i++) if (entries[i][1] > entries[first][1]) first = i;
      const pal = [entries[first][0]];
      const cur = entries.map((e) => bgr15DistSq(e[0], pal[0]));
      while (pal.length < MAXC) {
        let bestGain = 0, bestIdx = -1;
        for (let i = 0; i < entries.length; i++) {
          const c = entries[i][0];
          if (pal.indexOf(c) >= 0) continue;
          let gain = 0;
          for (let j = 0; j < entries.length; j++) {
            if (cur[j] === 0) continue;
            const d = bgr15DistSq(entries[j][0], c);
            if (d < cur[j]) gain += entries[j][1] * (cur[j] - d);
          }
          if (gain > bestGain) { bestGain = gain; bestIdx = i; }
        }
        if (bestIdx < 0 || bestGain <= 0) break;
        const best = entries[bestIdx][0];
        pal.push(best);
        for (let j = 0; j < entries.length; j++) { const d = bgr15DistSq(entries[j][0], best); if (d < cur[j]) cur[j] = d; }
      }
      let cost = 0;
      for (let j = 0; j < entries.length; j++) cost += entries[j][1] * cur[j];
      return { pal, cost };
    }
    const palettesWords = [];
    // The hero is always on screen: two dedicated palettes keep every hero pixel exact.
    let clusterNames = kindNames;
    if (kindHist.has('hero')) {
      const heroBlocks = kindBlocks.get('hero') || [];
      const heroFreq = new Map();
      for (const b of heroBlocks) for (const [c, n] of b.colors) heroFreq.set(c, (heroFreq.get(c) || 0) + n);
      const heroColors = Array.from(heroFreq.keys()).sort((a, b) => heroFreq.get(b) - heroFreq.get(a));
      let palA = heroColors.slice(0, MAXC);
      let palB = heroColors.slice(Math.max(0, heroColors.length - MAXC));
      while (palA.length < MAXC) palA.push(-1);
      while (palB.length < MAXC) palB.push(-1);
      if (palB[0] < 0) palB = palA.slice();
      const blockCost = (b, pal) => {
        let e = 0;
        for (const [c, n] of b.colors) {
          let bd = Infinity;
          for (const p of pal) { if (p < 0) continue; const d = bgr15DistSq(c, p); if (d < bd) bd = d; }
          e += n * bd;
        }
        return e;
      };
      const cost2 = (p0, p1) => {
        let tot = 0;
        for (const b of heroBlocks) {
          const e0 = blockCost(b, p0);
          const e1 = blockCost(b, p1);
          tot += e0 < e1 ? e0 : e1;
        }
        return tot;
      };
      let seed = 0x5eed1234 >>> 0;
      const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      let bestCost = cost2(palA, palB);
      for (let iter = 0; iter < 1600 && heroColors.length > MAXC; iter++) {
        const pi = iter & 1;
        const src = pi ? palB : palA;
        const cand = src.slice();
        const slot = Math.floor(rnd() * MAXC);
        const col = heroColors[Math.floor(rnd() * heroColors.length)];
        if (cand.indexOf(col) >= 0) continue;
        cand[slot] = col;
        const c = pi ? cost2(palA, cand) : cost2(cand, palB);
        if (c < bestCost - 1e-9) {
          bestCost = c;
          if (pi) palB = cand; else palA = cand;
        }
      }
      palettesWords.push(palA, palB);
      clusterNames = kindNames.filter((k) => k !== 'hero');
    }
    const NP_KINDS = NP - palettesWords.length;
    const groups = [];
    for (let g = 0; g < NP_KINDS; g++) groups.push({ kinds: [], hist: new Map(), pal: [], cost: 0 });
    const order = clusterNames.slice().sort((a, b) => (kindTotals.get(b) * kindHist.get(b).size) - (kindTotals.get(a) * kindHist.get(a).size));
    for (const k of order) {
      let bestG = 0, bestInc = Infinity, bestH = null, bestR = null;
      for (let g = 0; g < NP_KINDS; g++) {
        const h = mergeHist(groups[g].kinds.concat(k));
        const r = pickPalette(h);
        const inc = r.cost - groups[g].cost;
        if (inc < bestInc) { bestInc = inc; bestG = g; bestH = h; bestR = r; }
      }
      groups[bestG].kinds.push(k);
      groups[bestG].hist = bestH;
      groups[bestG].pal = bestR.pal;
      groups[bestG].cost = bestR.cost;
    }
    const groupCache = new Map();
    function cachedOpt(kinds) {
      const sig = kinds.slice().sort().join('|');
      let r = groupCache.get(sig);
      if (!r) {
        const h = mergeHist(kinds);
        r = { hist: h, res: pickPalette(h) };
        groupCache.set(sig, r);
      }
      return r;
    }
    for (let iter = 0; iter < 6; iter++) {
      let improved = false;
      for (const k of clusterNames) {
        let fromG = -1;
        for (let g = 0; g < NP_KINDS; g++) if (groups[g].kinds.indexOf(k) >= 0) { fromG = g; break; }
        if (fromG < 0 || groups[fromG].kinds.length <= 1) continue;
        const without = groups[fromG].kinds.filter((x) => x !== k);
        const fromOpt = cachedOpt(without);
        const baseDelta = fromOpt.res.cost - groups[fromG].cost;
        let bestMove = null, bestDelta = 0;
        for (let g = 0; g < NP_KINDS; g++) {
          if (g === fromG) continue;
          const toOpt = cachedOpt(groups[g].kinds.concat(k));
          const delta = baseDelta + (toOpt.res.cost - groups[g].cost);
          if (delta < bestDelta - 1e-6) { bestDelta = delta; bestMove = { to: g, opt: toOpt }; }
        }
        if (bestMove) {
          groups[fromG].kinds = without;
          groups[fromG].hist = fromOpt.hist;
          groups[fromG].pal = fromOpt.res.pal;
          groups[fromG].cost = fromOpt.res.cost;
          groups[bestMove.to].kinds.push(k);
          groups[bestMove.to].hist = bestMove.opt.hist;
          groups[bestMove.to].pal = bestMove.opt.res.pal;
          groups[bestMove.to].cost = bestMove.opt.res.cost;
          improved = true;
        }
      }
      if (!improved) break;
    }
    for (const g of groups) {
      if (!g.kinds.length || !g.pal.length) continue;
      const pal = g.pal.slice(0, MAXC);
      while (pal.length < MAXC) pal.push(-1);
      palettesWords.push(pal);
    }
    while (palettesWords.length < NP) palettesWords.push(new Array(MAXC).fill(-1));
    palettesWords.length = NP;
    const allColorSet = new Set();
    for (const b of allBlocks) for (const c of b.colors.keys()) allColorSet.add(c);
    const allColors = Array.from(allColorSet);
    const palMaps = palettesWords.map((pal) => {
      const m = new Map();
      for (const c of allColors) {
        let bestQ = 1, bd = Infinity;
        for (let q = 1; q <= MAXC; q++) {
          if (pal[q - 1] < 0) continue;
          const d = bgr15DistSq(c, pal[q - 1]);
          if (d < bd) { bd = d; bestQ = q; if (bd === 0) break; }
        }
        m.set(c, bestQ);
      }
      return m;
    });
    // Each 8x8 block picks whichever palette reproduces its colours best
    // (hero blocks only use the two dedicated hero palettes).
    for (const b of allBlocks) {
      let bestP = 0, bestErr = Infinity;
      const heroOnly = b.kindKey === 'hero' && palettesWords.length >= 2 && palettesWords[1][0] >= 0;
      const limit = heroOnly ? 2 : NP;
      for (let p = 0; p < limit; p++) {
        const pal = palettesWords[p];
        if (pal[0] < 0) continue;
        const map = palMaps[p];
        let err = 0;
        for (const [c, cnt] of b.colors) {
          const q = map.get(c) || 1;
          const pw = pal[q - 1];
          if (pw < 0) { err += cnt * 100000; continue; }
          err += cnt * bgr15DistSq(c, pw);
        }
        if (err < bestErr) { bestErr = err; bestP = p; }
      }
      b.p = bestP;
    }
    const tiles = [];
    const tileIndex = new Map();
    function addTile(bytes) {
      const key = Array.from(bytes).join(',');
      let i = tileIndex.get(key);
      if (i === undefined) {
        if (tiles.length >= 512) throw new Error('Too many sprite tiles for the SNES cartridge');
        i = tiles.length;
        tiles.push(bytes);
        tileIndex.set(key, i);
      }
      return i;
    }
    const frameEntries = [];
    for (const fm of frameMetas) {
      const f = fm.f, bw = fm.bw, bh = fm.bh;
      const entries = [];
      for (let by = 0; by < bh; by++) {
        for (let bx = 0; bx < bw; bx++) {
          const blk = fm.blocks[by * bw + bx];
          const p = blk ? (blk.p || 0) : 0;
          const pmap = palMaps[p];
          const pixels = new Uint8Array(64);
          for (let y = 0; y < 8; y++) {
            const sy = by * 8 + y;
            for (let x = 0; x < 8; x++) {
              const sx = bx * 8 + x;
              let q = 0;
              if (sx < f.width && sy < f.height) {
                const o = (sy * f.width + sx) * 4;
                if (f.data[o + 3] >= 128) {
                  const c15 = rgbToBgr15(f.data[o], f.data[o + 1], f.data[o + 2]);
                  q = pmap.get(c15) || 0;
                }
              }
              pixels[y * 8 + x] = q;
            }
          }
          const ti = addTile(packTile4bpp(pixels));
          entries.push(ti & 255, (p << 1) | (ti >= 256 ? 1 : 0));
        }
      }
      frameEntries.push(entries);
    }
    const palEntries = [];
    const freeSlots = [];
    const paletteBytes = new Uint8Array(NP * 32);
    for (let p = 0; p < NP; p++) {
      const arr = new Array(16).fill(-1);
      const pal = palettesWords[p];
      for (let q = 0; q < MAXC; q++) { if (pal[q] >= 0) arr[q + 1] = pal[q]; }
      palEntries.push(arr);
      freeSlots.push(128 + p * 16);
      for (let q = 1; q < 16; q++) if (arr[q] < 0) freeSlots.push(128 + p * 16 + q);
      for (let q = 0; q < 16; q++) {
        const w = arr[q] >= 0 ? arr[q] : 0;
        paletteBytes[(p * 16 + q) * 2] = w & 255;
        paletteBytes[(p * 16 + q) * 2 + 1] = (w >> 8) & 255;
      }
    }
    return { palettes: paletteBytes, palEntries, freeSlots, tiles, frameEntries };
  }

  function quantizeImageLegacy(imageData, NP) {
    const data = imageData.data;
    const W = imageData.width, H = imageData.height;
    const counts = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const all = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const K = Math.min(128, all.length);
    const cols = all.slice(0, K).map(([key, w]) => ({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, w }));
    const backdrop = { r: cols[0].r, g: cols[0].g, b: cols[0].b };
    const px = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      let best = 0, bd = Infinity;
      for (let k = 0; k < K; k++) {
        const c = cols[k];
        const dr = c.r - r, dg = c.g - g, db = c.b - b;
        const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (d < bd) { bd = d; best = k; }
      }
      px[p] = best;
    }
    const MAXC = 15;
    const other = [];
    for (let i = 1; i < K; i++) other.push(i);
    const reservedIdx = [];
    for (const idx of other) {
      const c = cols[idx];
      const dr = c.r - backdrop.r, dg = c.g - backdrop.g, db = c.b - backdrop.b;
      if (dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 < 900) continue;
      reservedIdx.push(idx);
      if (reservedIdx.length >= 2) break;
    }
    const reserved = reservedIdx.map((idx) => cols[idx]);
    const free = other.filter((idx) => reservedIdx.indexOf(idx) < 0);
    const clusterCap = Math.max(1, MAXC - reserved.length);
    const centers = [];
    if (free.length > 0) {
      let start = 0;
      for (let i = 1; i < free.length; i++) if (cols[free[i]].w > cols[free[start]].w) start = i;
      centers.push({ r: cols[free[start]].r, g: cols[free[start]].g, b: cols[free[start]].b, idx: free[start] });
      while (centers.length < NP && centers.length < free.length) {
        let best = -1, bestScore = -1;
        for (const idx of free) {
          const c = cols[idx];
          if (c.w < 4 && free.length > 16) continue;
          let md = Infinity;
          for (const ce of centers) {
            const dr = ce.r - c.r, dg = ce.g - c.g, db = ce.b - c.b;
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < md) md = d;
          }
          const score = md * (1 + Math.sqrt(c.w));
          if (score > bestScore) { bestScore = score; best = idx; }
        }
        if (best < 0) {
          for (const idx of free) { if (!centers.some((ce) => ce.idx === idx)) { best = idx; break; } }
        }
        if (best < 0) break;
        const c = cols[best];
        centers.push({ r: c.r, g: c.g, b: c.b, idx: best });
      }
    }
    while (centers.length < NP) centers.push({ r: backdrop.r, g: backdrop.g, b: backdrop.b, idx: -1 });
    const assign = new Uint8Array(K);
    if (free.length > 0) {
      for (let iter = 0; iter < 25; iter++) {
        const sums = Array.from({ length: NP }, () => ({ r: 0, g: 0, b: 0, w: 0 }));
        for (const idx of free) {
          const c = cols[idx];
          let best = 0, bd = Infinity;
          for (let j = 0; j < NP; j++) {
            const ce = centers[j];
            const dr = ce.r - c.r, dg = ce.g - c.g, db = ce.b - c.b;
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < bd) { bd = d; best = j; }
          }
          assign[idx] = best;
          const s = sums[best]; s.r += c.r * c.w; s.g += c.g * c.w; s.b += c.b * c.w; s.w += c.w;
        }
        for (let j = 0; j < NP; j++) {
          const s = sums[j];
          if (s.w > 0) centers[j] = { r: s.r / s.w, g: s.g / s.w, b: s.b / s.w, idx: centers[j].idx };
        }
      }
    }
    const palettes = [];
    for (let p = 0; p < NP; p++) {
      const entries = [];
      for (const idx of free) {
        if (assign[idx] !== p) continue;
        const c = cols[idx];
        entries.push({ r: c.r, g: c.g, b: c.b, w: c.w });
      }
      while (entries.length > clusterCap) {
        let bi = 0, bj = 1, bd = Infinity;
        for (let a = 0; a < entries.length; a++) {
          for (let b = a + 1; b < entries.length; b++) {
            const dr = entries[a].r - entries[b].r, dg = entries[a].g - entries[b].g, db = entries[a].b - entries[b].b;
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < bd) { bd = d; bi = a; bj = b; }
          }
        }
        const A = entries[bi], B = entries[bj];
        const w = A.w + B.w;
        entries[bi] = {
          r: Math.round((A.r * A.w + B.r * B.w) / w),
          g: Math.round((A.g * A.w + B.g * B.w) / w),
          b: Math.round((A.b * A.w + B.b * B.w) / w),
          w
        };
        entries.splice(bj, 1);
      }
      const pal = [backdrop];
      for (const e of reserved) pal.push({ r: e.r, g: e.g, b: e.b, w: e.w });
      for (const e of entries) pal.push(e);
      while (pal.length < 16) pal.push(backdrop);
      palettes.push(pal);
    }
    const toLocal = [];
    const errors = [];
    for (let p = 0; p < NP; p++) {
      const map = new Uint8Array(K);
      const err = new Float32Array(K);
      const pal = palettes[p];
      for (let i = 0; i < K; i++) {
        const c = cols[i];
        let best = 0, bd = Infinity;
        for (let q = 0; q < 16; q++) {
          const pc = pal[q];
          const dr = pc.r - c.r, dg = pc.g - c.g, db = pc.b - c.b;
          const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          if (d < bd) { bd = d; best = q; }
        }
        map[i] = best; err[i] = bd;
      }
      toLocal.push(map); errors.push(err);
    }
    const tw = Math.ceil(W / 8), th = Math.ceil(H / 8);
    const paletteIdx = new Uint8Array(W * H);
    const colorIdx = new Uint8Array(W * H);
    for (let ty = 0; ty < th; ty++) {
      for (let tx = 0; tx < tw; tx++) {
        let bestP = 0, bestErr = Infinity;
        for (let p = 0; p < NP && bestErr > 0; p++) {
          let err = 0;
          const errMap = errors[p];
          for (let y = 0; y < 8 && err < bestErr; y++) {
            const sy = ty * 8 + y;
            if (sy >= H) break;
            for (let x = 0; x < 8; x++) {
              const sx = tx * 8 + x;
              if (sx >= W) continue;
              err += errMap[px[sy * W + sx]];
              if (err >= bestErr) break;
            }
          }
          if (err < bestErr) { bestErr = err; bestP = p; }
        }
        const map = toLocal[bestP];
        for (let y = 0; y < 8; y++) {
          const sy = ty * 8 + y;
          if (sy >= H) break;
          for (let x = 0; x < 8; x++) {
            const sx = tx * 8 + x;
            if (sx >= W) continue;
            const pos = sy * W + sx;
            paletteIdx[pos] = bestP;
            colorIdx[pos] = map[px[pos]];
          }
        }
      }
    }
    const paletteBytes = new Uint8Array(NP * 32);
    for (let p = 0; p < NP; p++) {
      for (let q = 0; q < 16; q++) {
        const c = palettes[p][q];
        const bgr = toBgr16([c.r, c.g, c.b]);
        const at = (p * 16 + q) * 2;
        paletteBytes[at] = bgr & 255;
        paletteBytes[at + 1] = (bgr >> 8) & 255;
      }
    }
    return { palettes: paletteBytes, paletteIdx, colorIdx, W, H, backdrop };
  }

  function packTile4bpp(pixels) {
    const b = new Uint8Array(32);
    for (let y = 0; y < 8; y++) {
      let p0 = 0, p1 = 0, p2 = 0, p3 = 0;
      for (let x = 0; x < 8; x++) {
        const c = pixels[y * 8 + x];
        const bit = 7 - x;
        if (c & 1) p0 |= 1 << bit;
        if (c & 2) p1 |= 1 << bit;
        if (c & 4) p2 |= 1 << bit;
        if (c & 8) p3 |= 1 << bit;
      }
      b[y * 2] = p0; b[y * 2 + 1] = p1;
      b[16 + y * 2] = p2; b[16 + y * 2 + 1] = p3;
    }
    return b;
  }

  function makeBgAtlas() {
    const tiles = [];
    const index = new Map();
    function add(bytes) {
      const key = Array.from(bytes).join(',');
      let i = index.get(key);
      if (i === undefined) {
        if (tiles.length >= 512) throw new Error('Too many background tiles for the SNES cartridge');
        i = tiles.length;
        tiles.push(bytes);
        index.set(key, i);
      }
      return i;
    }
    return { tiles, add };
  }

  function makeHudBgCanvas() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 32;
    const hg = cv.getContext('2d');
    const grad = hg.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, '#241d52');
    grad.addColorStop(0.42, '#15102f');
    grad.addColorStop(1, '#0b081d');
    hg.fillStyle = grad; hg.fillRect(0, 0, 256, 32);
    hg.fillStyle = 'rgba(255,255,255,0.028)';
    for (let x = 0; x < 256; x += 8) hg.fillRect(x, 2, 1, 27);
    hg.fillStyle = 'rgba(255,255,255,0.08)'; hg.fillRect(0, 0, 256, 1);
    hg.fillStyle = 'rgba(255,255,255,0.03)'; hg.fillRect(0, 1, 256, 2);
    hg.fillStyle = '#5e430c'; hg.fillRect(0, 29, 256, 1);
    hg.fillStyle = '#d89f25'; hg.fillRect(0, 30, 256, 2);
    hg.fillStyle = '#ffe680'; hg.fillRect(0, 30, 256, 1);
    return cv;
  }

  /* Renders every used tile variant (with baked Play Test cast shadows) plus the HUD
     background strip into one 8bpp (256 colour, mode 3) background atlas and builds the
     shared 256-entry CGRAM palette (BG colours at 0..127 + sprite palettes at 128..255). */
  function renderWorldTileMap(project, orderedKeys, spriteAtlas, maxTiles) {
    const atlas = makeBgAtlas();
    const defCache = new Map();
    function defOf(id) {
      let d = defCache.get(id);
      if (d === undefined) {
        try { d = SGB.Tiles.getDef(id, project); } catch (err) { d = SGB.Tiles.getDef('grass', project); }
        defCache.set(id, d);
      }
      return d;
    }
    function castsShadow(id) { const d = defOf(id); return !!(d && d.solid && !d.liquid && d.id !== 'pit'); }
    const variantDefs = new Map();
    const doorColorsUsed = new Set();
    orderedKeys.forEach((k) => {
      const tiles = (project.sections[k] && Array.isArray(project.sections[k].tiles)) ? project.sections[k].tiles : [];
      for (const id of tiles) {
        if (id === 'door_red' || id === 'door_blue' || id === 'door_green' || id === 'door_yellow' || id === 'door_boss') {
          doorColorsUsed.add(id.slice(5));
        }
      }
    });
    let cellKeys = {};
    function collectVariants(withShadows) {
      variantDefs.clear();
      cellKeys = {};
      for (const k of orderedKeys) {
        const sec = project.sections[k];
        const tiles = (sec && Array.isArray(sec.tiles)) ? sec.tiles : [];
        const keys = new Array(192);
        for (let r = 0; r < 12; r++) {
          for (let c = 0; c < 16; c++) {
            const id = tiles[r * 16 + c] || 'grass';
            let vk = id;
            if (withShadows) {
              const here = defOf(id);
              let mask = 0;
              if (here && !here.solid && !here.liquid) {
                if (r > 0 && castsShadow(tiles[(r - 1) * 16 + c] || 'grass')) mask |= 1;
                if (c > 0 && castsShadow(tiles[r * 16 + c - 1] || 'grass')) mask |= 2;
              }
              if (mask) vk = id + '|' + mask;
            }
            keys[r * 16 + c] = vk;
            if (!variantDefs.has(vk)) {
              const bar = vk.indexOf('|');
              variantDefs.set(vk, bar >= 0
                ? { key: vk, id: vk.slice(0, bar), mask: parseInt(vk.slice(bar + 1), 10) }
                : { key: vk, id: vk, mask: 0 });
            }
          }
        }
        cellKeys[k] = keys;
      }
      for (const color of doorColorsUsed) {
        variantDefs.set('open:door_' + color, { key: 'open:door_' + color, id: 'door_' + color, open: true, color, mask: 0 });
      }
    }
    function buildSheet(withShadows) {
      collectVariants(withShadows);
      const list = Array.from(variantDefs.values());
      const cols = 16;
      const rows = Math.max(1, Math.ceil(list.length / cols));
      const W = cols * 16, H = rows * 16;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      const shDown = document.createElement('canvas'); shDown.width = 16; shDown.height = 5;
      const sg = shDown.getContext('2d'); const alphas = [0.46, 0.34, 0.23, 0.13, 0.05];
      for (let i = 0; i < 5; i++) { sg.fillStyle = 'rgba(5,4,14,' + alphas[i] + ')'; sg.fillRect(0, i, 16, 1); }
      const shRight = document.createElement('canvas'); shRight.width = 5; shRight.height = 16;
      const rg = shRight.getContext('2d');
      for (let i = 0; i < 5; i++) { rg.fillStyle = 'rgba(5,4,14,' + alphas[i] + ')'; rg.fillRect(i, 0, 1, 16); }
      list.forEach((v, i) => {
        const x = (i % cols) * 16, y = Math.floor(i / cols) * 16;
        let img;
        if (v.open) {
          try { img = SGB.Tiles.getOpenDoorImage(v.color); } catch (err) { img = SGB.Tiles.getImage('grass', project, 0); }
        } else {
          try { img = SGB.Tiles.getImage(v.id, project, 0); } catch (err) { img = SGB.Tiles.getImage('grass', project, 0); }
        }
        g.drawImage(img, x, y);
        if (v.mask & 1) g.drawImage(shDown, x, y);
        if (v.mask & 2) g.drawImage(shRight, x, y);
      });
      return { list, cols, rows, W, H, sheet: g.getImageData(0, 0, W, H) };
    }
    function countUniqueBlocks(info) {
      const d = info.sheet.data, W = info.W, H = info.H;
      const set = new Set();
      for (let by = 0; by < H; by += 8) {
        for (let bx = 0; bx < W; bx += 8) {
          let key = '';
          for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
              const o = ((by + y) * W + bx + x) * 4;
              key += (d[o] << 16 | d[o + 1] << 8 | d[o + 2]) + ',';
            }
          }
          set.add(key);
        }
      }
      return set.size;
    }
    let info = buildSheet(true);
    if (countUniqueBlocks(info) > maxTiles) {
      info = buildSheet(false);
      if (countUniqueBlocks(info) > maxTiles) throw new Error('Too many background tiles for the SNES cartridge');
    }
    const hudCv = makeHudBgCanvas();
    const hudImg = hudCv.getContext('2d').getImageData(0, 0, 256, 32);
    /* 1. Collect colour frequencies (sheet + HUD background). */
    const sheetFreq = new Map();
    const sd = info.sheet.data;
    for (let i = 0; i < sd.length; i += 4) {
      const c = rgbToBgr15(sd[i], sd[i + 1], sd[i + 2]);
      sheetFreq.set(c, (sheetFreq.get(c) || 0) + 1);
    }
    let backdrop = 0, bestW = -1;
    for (const [c, w] of sheetFreq) if (w > bestW) { bestW = w; backdrop = c; }
    const freq = new Map(sheetFreq);
    for (let i = 0; i < hudImg.data.length; i += 4) {
      const c = rgbToBgr15(hudImg.data[i], hudImg.data[i + 1], hudImg.data[i + 2]);
      freq.set(c, (freq.get(c) || 0) + 1000000);
    }
    /* 2. Build the shared 256-colour CGRAM. */
    const cgramWords = new Array(256).fill(-1);
    cgramWords[0] = backdrop;
    cgramWords[UI_CGRAM_BASE] = backdrop;
    for (let i = 1; i < 16; i++) cgramWords[UI_CGRAM_BASE + i] = parseHexColor15(UI_PAL_HEX[i]);
    for (let p = 0; p < 8; p++) {
      for (let q = 0; q < 16; q++) {
        const w = spriteAtlas.palEntries[p][q];
        if (w >= 0) cgramWords[128 + p * 16 + q] = w;
      }
    }
    const fixedColors = new Set();
    for (let i = 0; i < 256; i++) if (cgramWords[i] >= 0) fixedColors.add(cgramWords[i]);
    const freeSlots = [];
    for (let i = 1; i < 112; i++) freeSlots.push(i);
    for (const s of spriteAtlas.freeSlots) { if (cgramWords[s] < 0) freeSlots.push(s); }
    const ranked = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
    let freeIdx = 0;
    for (const [c] of ranked) {
      if (freeIdx >= freeSlots.length) break;
      if (fixedColors.has(c)) continue;
      cgramWords[freeSlots[freeIdx]] = c;
      fixedColors.add(c);
      freeIdx++;
    }
    for (; freeIdx < freeSlots.length; freeIdx++) cgramWords[freeSlots[freeIdx]] = backdrop;
    const cgram = new Uint8Array(512);
    for (let i = 0; i < 256; i++) {
      const w = (cgramWords[i] >= 0 ? cgramWords[i] : backdrop) & 0x7FFF;
      cgram[i * 2] = w & 255;
      cgram[i * 2 + 1] = (w >> 8) & 255;
    }
    const exactMap = new Map();
    const nearestList = [];
    for (let i = 1; i < 256; i++) {
      const w = cgramWords[i];
      if (w < 0) continue;
      if (!exactMap.has(w)) exactMap.set(w, i);
      nearestList.push([w, i]);
    }
    const colorIndexCache = new Map();
    function colorIndexFor(c15) {
      let idx = colorIndexCache.get(c15);
      if (idx !== undefined) return idx;
      idx = exactMap.get(c15);
      if (idx === undefined) {
        let bestD = Infinity, bestI = 1;
        for (let k = 0; k < nearestList.length; k++) {
          const d = bgr15DistSq(c15, nearestList[k][0]);
          if (d < bestD) { bestD = d; bestI = nearestList[k][1]; if (d === 0) break; }
        }
        idx = bestI;
      }
      colorIndexCache.set(c15, idx);
      return idx;
    }
    /* 3. Quantize every 16x16 tile variant to 4 8bpp tiles. */
    const entryMap = new Map();
    info.list.forEach((v, i) => {
      const tc = i % info.cols, tr = Math.floor(i / info.cols);
      const entries = new Array(4);
      for (let by = 0; by < 2; by++) {
        for (let bx = 0; bx < 2; bx++) {
          const pixels = new Uint8Array(64);
          for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
              const sx = (tc * 2 + bx) * 8 + x;
              const sy = (tr * 2 + by) * 8 + y;
              const o = (sy * info.W + sx) * 4;
              pixels[y * 8 + x] = colorIndexFor(rgbToBgr15(sd[o], sd[o + 1], sd[o + 2]));
            }
          }
          entries[by * 2 + bx] = atlas.add(packTile8bpp(pixels));
        }
      }
      entryMap.set(v.key, entries);
    });
    /* 4. HUD background rows (4 tiles, 8px tall each, repeated across the 32 columns). */
    const hudRowWords = [];
    for (let ty = 0; ty < 4; ty++) {
      const pixels = new Uint8Array(64);
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const o = ((ty * 8 + y) * 256 + x) * 4;
          pixels[y * 8 + x] = colorIndexFor(rgbToBgr15(hudImg.data[o], hudImg.data[o + 1], hudImg.data[o + 2]));
        }
      }
      hudRowWords.push(atlas.add(packTile8bpp(pixels)) | 0x2000);
    }
    return { atlas, entryMap, cellKeys, hudRowWords, backdrop, cgram };
  }

  function addUiAndFontTiles(atlas) {
    const PRIO = 0x2000;
    const DARK = UI_CGRAM_BASE + 2;
    const WHITE = UI_CGRAM_BASE + 1;
    const GOLD = UI_CGRAM_BASE + 3;
    function tileWord(fn) {
      const pixels = new Uint8Array(64);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) pixels[y * 8 + x] = fn(x, y);
      return atlas.add(packTile8bpp(pixels)) | PRIO;
    }
    const uiDark = tileWord(() => DARK);
    const uiTop = tileWord((x, y) => (y === 0 ? GOLD : DARK));
    const uiBottom = tileWord((x, y) => (y >= 6 ? GOLD : DARK));
    const fontMap = new Uint16Array(128);
    for (let i = 0; i < 128; i++) fontMap[i] = uiDark;
    Object.keys(FONT).forEach((ch) => {
      if (ch.length !== 1) return;
      const code = ch.charCodeAt(0);
      if (code < 32 || code >= 127) return;
      if (ch === ' ') { fontMap[code] = uiDark; return; }
      const rows = glyphRows[ch];
      const word = tileWord((x, y) => {
        if (y < 7 && x >= 1 && x <= 5 && rows[y].charAt(x - 1) === '1') return WHITE;
        return DARK;
      });
      fontMap[code] = word;
    });
    function cellBlockTiles(borderCol, fillCol, centerCol, inset, size) {
      const out = [];
      for (let qy = 0; qy < 2; qy++) {
        for (let qx = 0; qx < 2; qx++) {
          out.push(tileWord((x, y) => {
            const px = qx * 8 + x, py = qy * 8 + y;
            if (px === 0 || py === 0 || px === 15 || py === 15) return borderCol;
            if (px === 1 || py === 1 || px === 14 || py === 14) return DARK;
            if (px >= inset && px < inset + size && py >= inset && py < inset + size) return centerCol;
            return fillCol;
          }));
        }
      }
      return out;
    }
    const mapFill = UI_CGRAM_BASE + 9;
    const mapCell = cellBlockTiles(UI_CGRAM_BASE + 7, mapFill, UI_CGRAM_BASE + 4, 6, 4);
    const mapCur = cellBlockTiles(GOLD, mapFill, WHITE, 6, 4);
    function borderTile(top, bottom, left, right) {
      return tileWord((x, y) => {
        if ((top && y === 0) || (bottom && y === 7) || (left && x === 0) || (right && x === 7)) return GOLD;
        return DARK;
      });
    }
    const itemBorder = [
      borderTile(true, false, true, false),   // top-left
      borderTile(true, false, false, false),  // top
      borderTile(true, false, false, true),   // top-right
      borderTile(false, false, true, false),  // left
      borderTile(false, false, false, true),  // right
      borderTile(false, true, true, false),   // bottom-left
      borderTile(false, true, false, false),  // bottom
      borderTile(false, true, false, true)    // bottom-right
    ];
    return { uiDark, uiTop, uiBottom, fontMap, mapCell, mapCur, itemBorder };
  }

  function countUiFontTiles() {
    let n = 3 + 8 + 8;
    Object.keys(FONT).forEach((ch) => {
      if (ch.length !== 1 || ch === ' ') return;
      const code = ch.charCodeAt(0);
      if (code >= 32 && code < 127) n++;
    });
    return n;
  }

  /* ------------------------------------------------------- sprite atlas */
  function quantizeSpriteFramesLegacy(frameList) {
    const counts = new Map();
    for (const f of frameList) {
      const d = f.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    let cols = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).map(([key, w]) => ({
      key, r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, w
    }));
    if (!cols.length) cols = [{ key: 0xffffff, r: 255, g: 255, b: 255, w: 1 }];
    const K = Math.min(cols.length, 128);
    cols = cols.slice(0, K);
    const keyToIdx = new Map();
    cols.forEach((c, i) => keyToIdx.set(c.key, i));
    const NP = 8, MAXC = 15;
    const nRes = Math.min(2, cols.length);
    const reserved = cols.slice(0, nRes);
    const free = [];
    for (let i = nRes; i < K; i++) free.push(i);
    const clusterCap = Math.max(1, MAXC - nRes);
    const centers = [];
    if (free.length > 0) {
      centers.push({ r: cols[free[0]].r, g: cols[free[0]].g, b: cols[free[0]].b });
      while (centers.length < NP && centers.length < free.length) {
        let best = -1, bestScore = -1;
        for (const idx of free) {
          const c = cols[idx];
          let md = Infinity;
          for (const ce of centers) {
            const dr = ce.r - c.r, dg = ce.g - c.g, db = ce.b - c.b;
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < md) md = d;
          }
          const score = md * (1 + Math.sqrt(c.w));
          if (score > bestScore) { bestScore = score; best = idx; }
        }
        if (best < 0) {
          for (const idx of free) { if (!centers.some((ce) => ce.idx === idx)) { best = idx; break; } }
        }
        if (best < 0) break;
        const c = cols[best];
        centers.push({ r: c.r, g: c.g, b: c.b });
      }
    }
    while (centers.length < NP) centers.push({ r: 0, g: 0, b: 0 });
    const assign = new Uint8Array(K);
    if (free.length > 0) {
      for (let iter = 0; iter < 20; iter++) {
        const sums = Array.from({ length: NP }, () => ({ r: 0, g: 0, b: 0, w: 0 }));
        for (const idx of free) {
          const c = cols[idx];
          let best = 0, bd = Infinity;
          for (let j = 0; j < NP; j++) {
            const ce = centers[j];
            const dr = ce.r - c.r, dg = ce.g - c.g, db = ce.b - c.b;
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < bd) { bd = d; best = j; }
          }
          assign[idx] = best;
          const s = sums[best]; s.r += c.r * c.w; s.g += c.g * c.w; s.b += c.b * c.w; s.w += c.w;
        }
        for (let j = 0; j < NP; j++) {
          const s = sums[j];
          if (s.w > 0) centers[j] = { r: s.r / s.w, g: s.g / s.w, b: s.b / s.w };
        }
      }
    }
    const palettes = [];
    for (let p = 0; p < NP; p++) {
      const entries = [];
      for (const idx of free) {
        if (assign[idx] !== p) continue;
        const c = cols[idx];
        entries.push({ r: c.r, g: c.g, b: c.b, w: c.w });
      }
      while (entries.length > clusterCap) {
        let bi = 0, bj = 1, bd = Infinity;
        for (let a = 0; a < entries.length; a++) {
          for (let b = a + 1; b < entries.length; b++) {
            const dr = entries[a].r - entries[b].r, dg = entries[a].g - entries[b].g, db = entries[a].b - entries[b].b;
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < bd) { bd = d; bi = a; bj = b; }
          }
        }
        const A = entries[bi], B = entries[bj];
        const w = A.w + B.w;
        entries[bi] = {
          r: Math.round((A.r * A.w + B.r * B.w) / w),
          g: Math.round((A.g * A.w + B.g * B.w) / w),
          b: Math.round((A.b * A.w + B.b * B.w) / w),
          w
        };
        entries.splice(bj, 1);
      }
      const pal = [{ r: 0, g: 0, b: 0 }];
      for (const e of reserved) pal.push({ r: e.r, g: e.g, b: e.b, w: e.w });
      for (const e of entries) pal.push(e);
      while (pal.length < 16) pal.push({ r: 0, g: 0, b: 0 });
      palettes.push(pal);
    }
    const toLocal = [];
    for (let p = 0; p < NP; p++) {
      const map = new Uint8Array(K);
      for (let i = 0; i < K; i++) {
        const c = cols[i];
        let best = 1, bd = Infinity;
        for (let q = 1; q < 16; q++) {
          const pc = palettes[p][q];
          const dr = pc.r - c.r, dg = pc.g - c.g, db = pc.b - c.b;
          const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          if (d < bd) { bd = d; best = q; }
        }
        map[i] = best;
      }
      toLocal.push(map);
    }
    const paletteBytes = new Uint8Array(NP * 32);
    for (let p = 0; p < NP; p++) {
      for (let q = 0; q < 16; q++) {
        const c = palettes[p][q];
        const bgr = toBgr16([c.r, c.g, c.b]);
        const at = (p * 16 + q) * 2;
        paletteBytes[at] = bgr & 255;
        paletteBytes[at + 1] = (bgr >> 8) & 255;
      }
    }
    const tiles = [];
    const tileIndex = new Map();
    function addTile(bytes) {
      const key = Array.from(bytes).join(',');
      let i = tileIndex.get(key);
      if (i === undefined) {
        if (tiles.length >= 512) throw new Error('Too many sprite tiles for the SNES cartridge');
        i = tiles.length;
        tiles.push(bytes);
        tileIndex.set(key, i);
      }
      return i;
    }
    function nearestColorIndex(r, g, b) {
      const key = (r << 16) | (g << 8) | b;
      const exact = keyToIdx.get(key);
      if (exact !== undefined) return exact;
      let best = 0, bd = Infinity;
      for (let i = 0; i < K; i++) {
        const cc = cols[i];
        const dr = cc.r - r, dg = cc.g - g, db = cc.b - b;
        const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }
    const frameEntries = [];
    for (const f of frameList) {
      const bw = Math.ceil(f.width / 8), bh = Math.ceil(f.height / 8);
      const fw = f.width, fh = f.height;
      const opaque = new Uint8Array(fw * fh);
      const ciMap = new Uint8Array(fw * fh);
      for (let i = 0, p = 0; i < f.data.length; i += 4, p++) {
        if (f.data[i + 3] < 128) { opaque[p] = 0; continue; }
        opaque[p] = 1;
        ciMap[p] = nearestColorIndex(f.data[i], f.data[i + 1], f.data[i + 2]);
      }
      const entries = [];
      for (let by = 0; by < bh; by++) {
        for (let bx = 0; bx < bw; bx++) {
          let bestP = 0, bestErr = Infinity;
          for (let p = 0; p < NP && bestErr > 0; p++) {
            let err = 0;
            const map = toLocal[p];
            for (let y = 0; y < 8 && err < bestErr; y++) {
              const sy = by * 8 + y;
              if (sy >= fh) break;
              for (let x = 0; x < 8; x++) {
                const sx = bx * 8 + x;
                if (sx >= fw) continue;
                const pos = sy * fw + sx;
                if (!opaque[pos]) continue;
                const o = pos * 4;
                const q = map[ciMap[pos]];
                const pc = palettes[p][q];
                const dr = pc.r - f.data[o], dg = pc.g - f.data[o + 1], db = pc.b - f.data[o + 2];
                err += dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
                if (err >= bestErr) break;
              }
            }
            if (err < bestErr) { bestErr = err; bestP = p; }
          }
          const map = toLocal[bestP];
          const pixels = new Uint8Array(64);
          for (let y = 0; y < 8; y++) {
            const sy = by * 8 + y;
            for (let x = 0; x < 8; x++) {
              const sx = bx * 8 + x;
              if (sx >= fw || sy >= fh) { pixels[y * 8 + x] = 0; continue; }
              const pos = sy * fw + sx;
              if (!opaque[pos]) { pixels[y * 8 + x] = 0; continue; }
              pixels[y * 8 + x] = map[ciMap[pos]];
            }
          }
          const ti = addTile(packTile4bpp(pixels));
          const tileLow = ti & 255;
          const attrLow = (bestP << 1) | (ti >= 256 ? 1 : 0);
          entries.push(tileLow, attrLow);
        }
      }
      frameEntries.push(entries);
    }
    return { palettes: paletteBytes, tiles, frameEntries };
  }

  function getFrameImageData(kind, frame, opts) {
    const cv = SGB.Sprites.getFrame(kind, frame, opts || {});
    return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
  }

  function customCanvasFrame(w, h, drawFn) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    drawFn(g);
    return g.getImageData(0, 0, w, h);
  }


  if (false) {
  /* ---------------------------------------------------- game asset plan */
  function planGameAssets(project) {
    const sections = project.sections || {};
    const keys = Object.keys(sections);
    const activeSectionKeys = [];
    const areaByKey = {};
    const validKeys = new Set(keys);
    const edgeList = [];
    const edgeIndex = new Map();
    const npcList = [];
    const npcIndex = new Map();
    const enemyList = [];
    const enemyIndex = new Map();
    const bossList = [];
    const bossIndex = new Map();

    const tileIds = new Set();
    const bgIds = [];
    keys.forEach((k) => {
      const sec = sections[k];
      if (!sec || !Array.isArray(sec.tiles)) return;
      const idx = activeSectionKeys.length;
      activeSectionKeys.push(k);
      const tiles = new Uint8Array(192);
      for (let i = 0; i < 192; i++) {
        const id = sec.tiles[i] || 'grass';
        let def = null;
        try { def = SGB.Tiles.getDef(id, project); } catch (err) { def = null; }
        tiles[i] = def && (def.solid || def.liquid) ? 1 : 0;
        if (def && def.hazard) tiles[i] |= 2;
        if (def && def.liquid) tiles[i] |= 4;
        tileIds.add(id);
      }
      areaByKey[k] = idx;
    });
    Array.from(tileIds).forEach((id) => bgIds.push(id));
    bgIds.push('grass', 'tree', 'path', 'water');
    const bgIdIndex = new Map();
    bgIds.forEach((id, i) => { if (!bgIdIndex.has(id)) bgIdIndex.set(id, i); });

    keys.forEach((k) => {
      const sec = sections[k];
      if (!sec || !areaByKey.hasOwnProperty(k)) return;
      const areaIdx = areaByKey[k];
      const [cx, cy] = k.split(',').map(Number);
      const dirs = [
        ['left', cx - 1, cy, 0], ['right', cx + 1, cy, 1],
        ['up', cx, cy - 1, 2], ['down', cx, cy + 1, 3]
      ];
      dirs.forEach(([side, nx, ny, dir]) => {
        const nk = nx + ',' + ny;
        if (!validKeys.has(nk) || !areaByKey.hasOwnProperty(nk)) return;
        const toIdx = areaByKey[nk];
        const ek = areaIdx + '>' + toIdx + ':' + dir;
        if (edgeIndex.has(ek)) return;
        const eIdx = edgeList.length;
        edgeIndex.set(ek, eIdx);
        edgeList.push({ from: areaIdx, to: toIdx, dir, toKey: nk });
      });
      (sec.entities || []).forEach((e) => {
        if (!e || typeof e !== 'object') return;
        if (e.type === 'npc') {
          const fk = 'npc:' + (SGB.Sprites && SGB.Sprites.hasNpc && SGB.Sprites.hasNpc(e.kind) ? e.kind : 'elder');
          let frameId = npcIndex.get(fk);
          if (frameId === undefined) { frameId = npcList.length; npcIndex.set(fk, frameId); npcList.push(fk); }
          let x = e.x | 0, y = e.y | 0;
          x = Math.max(0, Math.min(15, x)); y = Math.max(0, Math.min(11, y));
          const txt = encodeGameText(e.name || 'VILLAGER', e.text || 'HELLO, HERO!');
          const strIdx = pushGameStrings(txt);
          const rec = { area: areaIdx, x, y, frameId, nameStr: strIdx.name, textStr: strIdx.text, kind: e.kind || 'elder' };
          areaExtras[areaIdx] = areaExtras[areaIdx] || [];
          areaExtras[areaIdx].push({ type: 1, ...rec });
        } else if (e.type === 'enemy' && SGB.Data && SGB.Data.ENEMIES && SGB.Data.ENEMIES[e.kind]) {
          const def = SGB.Data.ENEMIES[e.kind];
          let fk = null;
          if (SGB.Sprites && SGB.Sprites.hasEnemy && SGB.Sprites.hasEnemy(e.kind)) fk = e.kind;
          else fk = 'stalfos';
          let frameId = enemyIndex.get(fk);
          if (frameId === undefined) { frameId = enemyList.length; enemyIndex.set(fk, frameId); enemyList.push(fk); }
          const hp = def.hpRange ? Math.max(def.hpRange[0], Math.min(def.hpRange[1], (e.hp | 0) || def.hp)) : (def.hp || 2);
          areaExtras[areaIdx] = areaExtras[areaIdx] || [];
          areaExtras[areaIdx].push({
            type: 2, x: Math.max(0, Math.min(15, e.x | 0)), y: Math.max(0, Math.min(11, e.y | 0)),
            frameId, hp: Math.max(1, Math.min(9, hp)), speed: Math.max(1, Math.min(255, Math.round((def.speed || 0.5) * 60))),
            dmg: Math.max(1, Math.min(4, def.damage || 1)), category: def.category === 'shooter' ? 1 : 0
          });
        } else if (e.type === 'boss' && SGB.Data && SGB.Data.BOSSES && SGB.Data.BOSSES[e.kind]) {
          const def = SGB.Data.BOSSES[e.kind];
          let fk = null;
          if (SGB.Sprites && SGB.Sprites.hasEnemy && SGB.Sprites.hasEnemy(e.kind)) fk = e.kind;
          else fk = 'stalfos';
          let frameId = bossIndex.get(fk);
          if (frameId === undefined) { frameId = bossList.length; bossIndex.set(fk, frameId); bossList.push(fk); }
          const hp = Math.max(3, Math.min(9, (e.hp | 0) || def.hp || 5));
          areaExtras[areaIdx] = areaExtras[areaIdx] || [];
          areaExtras[areaIdx].push({
            type: 3, x: Math.max(0, Math.min(15, e.x | 0)), y: Math.max(0, Math.min(11, e.y | 0)),
            frameId, hp, speed: Math.max(1, Math.min(255, Math.round((def.speed || 0.45) * 60))),
            dmg: 1, category: def.category === 'shooter' ? 1 : 0
          });
        }
      });
    });

    return {
      activeSectionKeys, areaByKey, edgeList, npcList, enemyList, bossList,
      bgIds, bgIdIndex, areaExtras, sections
    };
  }

  const gameStringPool = [];
  const gameStringIndex = new Map();
  function pushGameStrings(pair) {
    if (!pair) return { name: 0, text: 0 };
    function push(s) {
      if (gameStringIndex.has(s)) return gameStringIndex.get(s);
      let off = 0;
      for (const item of gameStringPool) off += item.length;
      const idx = off;
      gameStringPool.push(s);
      gameStringIndex.set(s, idx);
      return idx;
    }
    return { name: push(pair.name), text: push(pair.text) };
  }
  function encodeGameText(name, text) {
    const clean = (s, max) => cleanText(s, max || 0);
    const n = clean(name, 24) || 'VILLAGER';
    let t = clean(text, 360);
    t = t.replace(/\s+/g, ' ');
    // split long text into <= 32-char display chunks, separated by '-'
    const words = t.split(' ').filter(Boolean);
    const chunks = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > 31) { if (cur) chunks.push(cur); cur = w; } else cur = (cur ? cur + ' ' : '') + w;
    }
    if (cur) chunks.push(cur);
    const joined = (chunks.join('-') || 'HELLO').slice(0, 420);
    return { name: n + '\0', text: joined + '\0' };
  }
  /* The string pool is module-level but rebuilt per export by planGameAssets. */
  function resetGameStrings() {
    gameStringPool.length = 0;
    gameStringIndex.clear();
  }
  let areaExtras = {};

  /* ---------------------------------------------------- 65816 game code */
  function buildGameCode(project, plan, assets) {
    const C = {
      TILE: 16, COLS: 16, ROWS: 12, VIEW_W: 256, VIEW_H: 192, HUD_H: 32,
      SCREEN_W: 256, SCREEN_H: 224
    };
    const W = 256, PH = 192;
    const start = project.start && plan.areaByKey.hasOwnProperty(project.start.section)
      ? project.start : { section: plan.activeSectionKeys[0] || '0,0', x: 8, y: 5 };
    const startArea = plan.areaByKey[start.section];
    if (startArea === undefined) throw new Error('The project has no built areas to export');
    const startCol = Math.max(0, Math.min(15, start.x | 0));
    const startRow = Math.max(0, Math.min(11, start.y | 0));

    const a = new Asm(0x8000);
    // zero page / low WRAM state
    const Z = {
      heroX: 0x10, heroY: 0x11, heroDir: 0x12, heroFrame: 0x13, heroAnim: 0x14,
      padCur: 0x15, padPrev: 0x16, padEdge: 0x17, heroMoving: 0x18,
      attackTimer: 0x19, attackDir: 0x1A, attackCooldown: 0x1B,
      shieldDown: 0x1C, t1: 0x1D, t2: 0x1E, t3: 0x1F, t4: 0x20,
      areaIdx: 0x22, areaBase: 0x24, areaBaseHi: 0x25,
      frameTick: 0x26, nmiFlag: 0x28, dlgTimer: 0x29,
      transition: 0x30, flashTimer: 0x31, invuln: 0x32, msgTimer: 0x33,
      dlgNameP: 0x36, dlgNameB: 0x38, dlgTextP: 0x3A, dlgTextB: 0x3C,
      strPos: 0x40, strRemain: 0x41, strLine: 0x42, readBank: 0x43, readPtr: 0x44,
      cellRow: 0x46, cellCol: 0x47, cellVal: 0x48,
      tryX: 0x4A, tryY: 0x4C, boxX: 0x4E, boxY: 0x50, boxW: 0x52, boxH: 0x53,
      dmgX: 0x54, dmgY: 0x56, hitCount: 0x58, enemyCnt: 0x59,
      hitX: 0x5A, hitY: 0x5C, hitW: 0x5E, hitH: 0x5F, hitSource: 0x60,
      curAreaTileBase: 0x62, curAreaNpcBase: 0x64,
      tmpWord: 0x66, tmpWord2: 0x68, tmpByte: 0x6A, ppuTick: 0x6B,
      bossHp: 0x6C, bossMax: 0x6D, heroHp: 0x6E, heroHpMax: 0x6F
    };
    const abs = (addr) => { a.emit(0x0D, addr & 255, (addr >> 8) & 255); };
    const ldaZ = (z) => { a.emit(0xA5, z & 255); };
    const staZ = (z) => { a.emit(0x85, z & 255); };
    const ldxZ = (z) => { a.emit(0xA6, z & 255); };
    const ldyZ = (z) => { a.emit(0xA4, z & 255); };
    const stxZ = (z) => { a.emit(0x86, z & 255); };
    const incZ = (z) => { a.emit(0xE6, z & 255); };
    const decZ = (z) => { a.emit(0xC6, z & 255); };
    const cmpZ = (z) => { a.emit(0xC5, z & 255); };
    const ldaZAbsX = (z) => { a.emit(0xB5, z & 255); };
    const staZAbsX = (z) => { a.emit(0x95, z & 255); };
    const adcZ = (z) => { a.emit(0x65, z & 255); };
    const sbcZ = (z) => { a.emit(0xE5, z & 255); };
    const andZ = (z) => { a.emit(0x25, z & 255); };
    const oraZ = (z) => { a.emit(0x05, z & 255); };
    const ldaZInd = (z) => { a.emit(0xB2, z & 255); };
    const staZInd = (z) => { a.emit(0x92, z & 255); };
    const ldaZIndY = (z) => { a.emit(0xB1, z & 255); };

    a.emit(0x78, 0x18, 0xFB, 0xD8); // SEI; CLC; XCE; CLD
    a.rep(0x30);
    a.lda16(0x1FFF); a.tcs();
    a.lda16(0x0000); a.tcd();
    a.sep(0x20);
    a.lda8(0x00); a.pha(); a.plb();
    a.lda8(0x00);
    [0x4200, 0x4201, 0x420B, 0x420C, 0x420D].forEach((r) => a.sta(r));
    a.lda8(0x80); a.sta(0x2100);
    a.label('vb0'); a.bitAbs(0x4212); a.bpl('vb0');
    a.label('vb0b'); a.bitAbs(0x4212); a.bpl('vb0b');
    // PPU init
    a.lda8(0x00);
    [0x2101, 0x2102, 0x2103, 0x2105, 0x2106, 0x2107, 0x2108, 0x2109, 0x210A, 0x210B, 0x210C,
      0x210F, 0x2110, 0x2111, 0x2112, 0x2113, 0x2114, 0x211A, 0x211B, 0x211C, 0x211D, 0x211E,
      0x211F, 0x2120, 0x2123, 0x2124, 0x2125, 0x2126, 0x2127, 0x2128, 0x2129, 0x212A, 0x212B,
      0x212C, 0x212D, 0x212E, 0x212F, 0x2130, 0x2131, 0x2132, 0x2133].forEach((r) => a.sta(r));
    // scroll: BG1 horizontal 0, vertical -1
    a.lda8(0x00); a.sta(0x210D); a.sta(0x210D);
    a.lda8(0xFF); a.sta(0x210E); a.sta(0x210E);
    a.lda8(0x80); a.sta(0x2115);
    // VRAM: tilemap at word $0000 (BG1SC=0), tiles at word $1000 (BG12NBA=1 -> $1000), sprite tiles $2000 (OBSEL=1)
    a.lda8(0x00); a.sta(0x2116); a.sta(0x2117);
    a.lda8(0x00); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.lda8(0x00); a.sta(0x4302); a.lda8(0xA0); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x08); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B); // tilemap from bank 0 $A000? (see file layout)
    // BG palette + UI palette from bank 0 $B000
    a.lda8(0x00); a.sta(0x2121);
    dmaFrom(a, 0x00, 0xB000, 0x22, 0x0100, 0x00);
    // BG tile atlas from bank 0 $C000 (or bank 4) at word $1000
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x10); a.sta(0x2117);
    dmaFrom(a, assets.bgTileBank, 0x8000, 0x18, assets.bgTileLen, 0x01);
    // sprite tiles at word $2000
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x20); a.sta(0x2117);
    dmaFrom(a, assets.spriteTileBank, 0x8000, 0x18, assets.spriteTileLen, 0x01);
    // object palette at CGRAM 128
    a.lda8(0x80); a.sta(0x2121);
    dmaFrom(a, 0x00, assets.spritePalOff, 0x22, 0x0100, 0x00);
    // OAM template: hide all sprites
    a.ldx16(0x0000);
    a.label('oamInit');
    a.lda8(0x00); a.staAbsX(0x0200); a.lda8(0xE0); a.staAbsX(0x0201);
    a.lda8(0x00); a.staAbsX(0x0202); a.lda8(0x00); a.staAbsX(0x0203);
    a.inx(); a.inx(); a.inx(); a.inx();
    a.cpx16(0x0200); a.bne('oamInit');
    a.ldx16(0x0000);
    a.label('hiInit'); a.lda8(0x00); a.staAbsX(0x0400); a.inx(); a.cpx16(0x0020); a.bne('hiInit');
    // clear hero + dynamic state
    a.lda8(startCol * 16); a.sta(Z.heroX); a.sta(Z.heroX + 0x30);
    a.lda8(startRow * 16); a.sta(Z.heroY); a.sta(Z.heroY + 0x30);
    a.lda8(0x02); a.sta(Z.heroDir);
    a.lda8(0x00);
    [Z.heroFrame, Z.heroAnim, Z.padCur, Z.padPrev, Z.padEdge, Z.heroMoving, Z.attackTimer,
      Z.attackDir, Z.attackCooldown, Z.shieldDown, Z.frameTick, Z.nmiFlag, Z.dlgTimer,
      Z.transition, Z.flashTimer, Z.invuln, Z.msgTimer, Z.areaIdx, Z.heroHp, Z.heroHpMax,
      Z.bossHp, Z.bossMax].forEach((z) => a.sta(z));
    a.lda8(0x05); a.sta(Z.heroHpMax); a.sta(Z.heroHp);
    a.lda8(startArea); a.sta(Z.areaIdx);
    a.jsr('loadArea');
    a.lda8(0x01); a.sta(0x212C); // enable BG1+OBJ
    a.lda8(0x0F); a.sta(0x2100);
    a.lda8(0x80); a.sta(0x4200); // NMI on
    a.cli();
    a.label('forever');
    a.jsr('waitFrame');
    a.jsr('gameFrame');
    a.jmp('forever');

    function dmaFrom(asm, srcBank, srcAddr, bReg, len, mode) {
      asm.lda8(mode || 0); asm.sta(0x4300);
      asm.lda8(bReg); asm.sta(0x4301);
      asm.lda8(srcAddr & 255); asm.sta(0x4302);
      asm.lda8((srcAddr >> 8) & 255); asm.sta(0x4303);
      asm.lda8(srcBank & 255); asm.sta(0x4304);
      asm.lda8(len & 255); asm.sta(0x4305);
      asm.lda8((len >> 8) & 255); asm.sta(0x4306);
      asm.lda8(0x01); asm.sta(0x420B);
    }

    // NMI handler
    a.label('nmi');
    a.pha(); a.phx(); a.phy(); a.phb();
    a.lda8(0x00); a.pha(); a.plb();
    a.ldaAbs(0x4210);
    a.lda8(0x01); a.sta(Z.nmiFlag);
    a.lda8(0x40); a.sta(0x2119); // ack? harmless
    a.jsr('oamDma');
    a.ldx16(0x0000); a.stxZ(Z.strPos);
    a.plb(); a.ply(); a.plx(); a.pla();
    a.rti();

    // waitFrame: wait for NMI flag
    a.label('waitFrame');
    a.lda8(0x00); a.sta(Z.nmiFlag);
    a.label('wfLoop'); a.ldaAbs(0x4210); a.ldaAbs(Z.nmiFlag); a.beq('wfLoop');
    a.lda8(0x00); a.sta(Z.nmiFlag);
    a.rts();

    // loadArea: read current area descriptor, load BG tilemap, clear enemies
    a.label('loadArea');
    // area descriptor = 16 bytes each at bank 5:$8000
    a.ldaAbs(Z.areaIdx);
    a.rep(0x20); a.asl(); a.asl(); a.asl(); a.asl(); a.tax();
    a.sep(0x20);
    a.ldaLongX(0x058000); a.sta(Z.curAreaTileBase);
    a.ldaLongX(0x058001); a.sta(Z.curAreaTileBase + 1);
    a.ldaLongX(0x058002); a.sta(Z.curAreaNpcBase);
    a.ldaLongX(0x058003); a.sta(Z.curAreaNpcBase + 1);
    a.jsr('uploadTilemap');
    // reset enemies
    a.lda8(0x00); a.sta(Z.enemyCnt);
    // reset attack state
    a.lda8(0x00); a.sta(Z.attackTimer); a.sta(Z.attackCooldown); a.sta(Z.shieldDown); a.sta(Z.heroAnim);
    a.lda8(0x00); a.sta(Z.bossHp);
    a.jsr('spawnAreaEnemies');
    a.jsr('updateOam');
    a.rts();

    // uploadTilemap: 32x32 BG tilemap to VRAM $0000, centered 256x224 window from 16x12 source
    a.label('uploadTilemap');
    a.rep(0x30);
    a.lda16(0x0000); a.sta(0x2116); // VRAM word address $0000
    a.sep(0x20);
    a.ldy16(0x0000);
    a.label('utRow');
    a.ldx16(0x0000);
    a.label('utCol');
    // write tile word for screen position X=col, Y=row: source = scene shifted by -8,-16 on X/Y
    // xSrc = col - 8, ySrc = row - 16 -> both multiples of 8; tile coords = xSrc/8, ySrc/8
    // if out of 0..31 -> tile 0 (grass)
    a.tya(); a.clc(); a.sbc8(0x10); // ySrc = row - 16 -> can be negative; use 0..27? tile rows 0..31 from 16..31? We store 16x12 tiles at tile col 0..15,row 0..11
    a.jmp('utWriteZero'); // placeholder replaced below
    a.label('utWriteZero');
    a.lda8(0x00);
    a.sta(0x2118); a.sta(0x2119);
    a.inx(); a.cpx16(0x0020); a.bne('utCol');
    a.iny(); a.cpy16(0x0020); a.bne('utRow');
    a.rts();

    /* Everything past the boot stub is appended by the second half of this file:
       input, movement, sword, shield, NPC dialogue, enemies, OAM and area transitions. */
    return { a, Z, W, PH, abs, ldaZ, staZ, ldxZ, ldyZ, stxZ, incZ, decZ, cmpZ, ldaZAbsX, staZAbsX, adcZ, sbcZ, andZ, oraZ, ldaZInd, staZInd, ldaZIndY, dmaFrom, startCol, startRow, startArea, assets, plan, project };
  }
  }



  if (false) {
  /* ==================================================== playable ROM engine */
  function makeCodeContext(assets) {
    const a = new Asm(0x8000);
    const Z = {
      heroX: 0x10, heroY: 0x11, dir: 0x12, frame: 0x13, walkTimer: 0x14,
      pad: 0x15, padExtra: 0x16, prevSword: 0x17,
      attackTimer: 0x18, attackCooldown: 0x19, attackDir: 0x1A, shieldFlag: 0x1B,
      hp: 0x1C, maxHp: 0x1D, invuln: 0x1E, frameCounter: 0x1F,
      section: 0x20, sectionHi: 0x21, dialogueActive: 0x22, dialoguePage: 0x23,
      dialoguePages: 0x24, deathFlag: 0x25, entityCount: 0x26, dmaMode: 0x28,
      pageLo: 0x38, pageHi: 0x39, pageBank: 0x3A,
      dlgLo: 0x3B, dlgHi: 0x3C, dlgBank: 0x3D,
      oamLo: 0x60, oamHi: 0x61, shieldCd: 0x62,
      shieldHold: 0x3E, shieldHoldHi: 0x3F,
      descLo: 0x70, descHi: 0x71, sprPrio: 0x37
    };
    return { a, Z, assets };
  }

  function emitBoot(c) {
    const a = c.a, Z = c.Z, assets = c.assets;
    a.emit(0x78, 0x18, 0xFB, 0xD8); // SEI; CLC; XCE; CLD
    a.rep(0x30);
    a.lda16(0x1FFF); a.tcs();
    a.lda16(0x0000); a.tcd();
    a.sep(0x20);
    a.lda8(0x00); a.pha(); a.plb();
    a.lda8(0x00);
    [0x4200, 0x4201, 0x420B, 0x420C, 0x420D].forEach((r) => a.sta(r));
    a.lda8(0x80); a.sta(0x2100);
    a.label('vb0'); a.bitAbs(0x4212); a.bpl('vb0');
    a.label('vb0b'); a.bitAbs(0x4212); a.bpl('vb0b');
    // PPU register setup
    a.lda8(0x02); a.sta(0x2101); // OBJSEL: 8x8/16x16, name base 2 -> word $4000
    a.lda8(0x01); a.sta(0x2105); // BGMODE: mode 1
    a.lda8(0x1F); a.sta(0x2107); // BG1SC: tilemap at word $7C00
    a.lda8(0x00); a.sta(0x210B); // BG12NBA: BG1 tiles at word $0000
    a.lda8(0x00);
    [0x2102, 0x2103, 0x2106, 0x2108, 0x2109, 0x210A, 0x210C, 0x211A, 0x211B, 0x211C, 0x211D,
      0x211E, 0x211F, 0x2120, 0x2123, 0x2124, 0x2125, 0x2126, 0x2127, 0x2128, 0x2129, 0x212A,
      0x212B, 0x212C, 0x212D, 0x212E, 0x212F, 0x2130, 0x2131, 0x2132, 0x2133].forEach((r) => a.sta(r));
    a.lda8(0x00); a.sta(0x210D); a.sta(0x210D); // BG1HOFS = 0
    a.lda8(0xFF); a.sta(0x210E); a.sta(0x210E); // BG1VOFS = -1 (row 0 at top)
    a.lda8(0x80); a.sta(0x2115); // VMAIN: increment word after high byte
    // BG palettes
    a.lda8(0x00); a.sta(0x2121);
    dmaSetup(a, 0x00, 0xC000, 0x22, 0x0100, 0x00);
    // OBJ palettes
    a.lda8(0x80); a.sta(0x2121);
    dmaSetup(a, 0x00, 0xC100, 0x22, 0x0100, 0x00);
    // BG tiles -> VRAM word $0000
    a.lda8(0x00); a.sta(0x2116); a.sta(0x2117);
    dmaSetup(a, assets.bgTileBank, 0x8000, 0x18, assets.bgTileLen, 0x01);
    // OBJ tiles -> VRAM word $4000
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x40); a.sta(0x2117);
    dmaSetup(a, assets.spriteTileBank, 0x8000, 0x18, assets.spriteTileLen, 0x01);
    // clear OAM high table $0400-$041F
    a.ldx16(0x0000);
    a.label('bootHiClear');
    a.lda8(0x00); a.staAbsX(0x0400); a.inx(); a.cpx16(0x0020); a.bne('bootHiClear');
    // reset game state
    a.lda8(0x00);
    [Z.dir, Z.frame, Z.walkTimer, Z.pad, Z.padExtra, Z.prevSword, Z.attackTimer, Z.attackCooldown,
      Z.attackDir, Z.shieldFlag, Z.invuln, Z.frameCounter, Z.sectionHi, Z.dialogueActive,
      Z.dialoguePage, Z.dialoguePages, Z.deathFlag, Z.entityCount, Z.dmaMode].forEach((z) => a.sta(z));
    a.lda8(0x03); a.sta(Z.hp); a.sta(Z.maxHp);
    a.lda8(0x00); a.sta(Z.section);
    // hero position from globals at $C520: [0]=startArea, [1]=startCol, [2]=startRow
    a.ldaAbs(0xC520); a.sta(Z.section);
    a.ldaAbs(0xC521); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroX);
    a.ldaAbs(0xC522); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroY);
    a.jsr('loadSection');
    a.jsr('processDmaMode');
    a.lda8(0x11); a.sta(0x212C); // enable BG1 + OBJ on main screen
    a.jsr('buildOam');
    a.jsr('oamDma');
    a.jsr('waitVblank');
    a.lda8(0x0F); a.sta(0x2100);
    a.jmp('mainLoop');
  }

  function dmaSetup(a, srcBank, srcAddr, bReg, len, mode) {
    a.lda8(mode || 0); a.sta(0x4300);
    a.lda8(bReg); a.sta(0x4301);
    a.lda8(srcAddr & 255); a.sta(0x4302);
    a.lda8((srcAddr >> 8) & 255); a.sta(0x4303);
    a.lda8(srcBank & 255); a.sta(0x4304);
    a.lda8(len & 255); a.sta(0x4305);
    a.lda8((len >> 8) & 255); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
  }

  function emitCore(c) {
    const a = c.a, Z = c.Z, assets = c.assets;
    const heroKind = assets.heroKind, shieldKind = assets.shieldKind, slashKind = assets.slashKind;
    const shotKind = assets.shotKind, heartFullKind = assets.heartFullKind, heartEmptyKind = assets.heartEmptyKind;

    a.label('mainLoop');
    a.jsr('readPad');
    a.incAbs(Z.frameCounter);
    // sword button edge (B/Y): $15 & $C0
    a.ldaAbs(Z.pad); a.and8(0xC0); a.sta(0x30);
    a.ldaAbs(Z.prevSword); a.eor8(0xFF); a.andAbs(0x30); a.sta(0x31);
    a.ldaAbs(0x30); a.sta(Z.prevSword);
    // shield buttons (A/X/L/R): $16 & $0F
    a.ldaAbs(Z.padExtra); a.and8(0x0F); a.sta(0x32);
    // dialogue?
    a.ldaAbs(Z.dialogueActive); a.bne('mainDialogue');
    a.ldaAbs(0x31); a.beq('noAction');
    a.jsr('tryTalkOrAttack');
    a.label('noAction');
    a.stz(Z.shieldFlag);
    a.ldaAbs(0x32); a.beq('shieldDone');
    a.ldaAbs(Z.attackTimer); a.bne('shieldDone');
    a.lda8(0x01); a.sta(Z.shieldFlag);
    a.label('shieldDone');
    a.ldaAbs(Z.attackTimer); a.beq('atZero'); a.decAbs(Z.attackTimer);
    a.label('atZero');
    a.ldaAbs(Z.attackCooldown); a.beq('acZero'); a.decAbs(Z.attackCooldown);
    a.label('acZero');
    a.ldaAbs(Z.invuln); a.beq('invZero'); a.decAbs(Z.invuln);
    a.label('invZero');
    a.ldaAbs(Z.shieldSfxCd); a.beq('shZero'); a.decAbs(Z.shieldSfxCd);
    a.label('shZero');
    a.jsr('updateHero');
    a.jsr('updateEntities');
    a.jsr('updateProjectiles');
    a.jsr('updateBeams');
    a.ldaAbs(Z.deathFlag); a.beq('mainOam');
    a.jsr('respawnRun');
    a.bra('mainOam');
    a.label('mainDialogue');
    a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.ldaAbs(0x31); a.beq('mainOam');
    a.jsr('advanceDialogue');
    a.label('mainOam');
    a.jsr('updateFx');
    a.jsr('serviceDoorRedraw');
    a.jsr('buildOam');
    a.jsr('waitVblank');
    a.jsr('oamDma');
    a.jsr('processDmaMode');
    a.jsr('applyPpu');
    a.jmp('mainLoop');

    // readPad: 12 bits -> $15 (B,Y,Select,Start,Up,Down,Left,Right) and $16 (A,X,L,R)
    a.label('readPad');
    a.lda8(0x01); a.sta(0x4016);
    a.lda8(0x00); a.sta(0x4016);
    a.stz(Z.pad);
    a.ldx16(0x0008);
    a.label('padLoop1');
    a.ldaAbs(0x4016); a.lsr(); a.rolAbs(Z.pad); a.dex(); a.bne('padLoop1');
    a.stz(Z.padExtra);
    a.ldx16(0x0004);
    a.label('padLoop2');
    a.ldaAbs(0x4016); a.lsr(); a.rolAbs(Z.padExtra); a.dex(); a.bne('padLoop2');
    a.rts();

    a.label('waitVblank');
    a.label('wvClear'); a.bitAbs(0x4212); a.bmi('wvClear');
    a.label('wvSet'); a.bitAbs(0x4212); a.bpl('wvSet');
    a.rts();

    a.label('oamDma');
    a.lda8(0x00); a.sta(0x2102); a.sta(0x2103);
    a.lda8(0x00); a.sta(0x4300); a.lda8(0x04); a.sta(0x4301);
    a.lda8(0x00); a.sta(0x4302); a.lda8(0x02); a.sta(0x4303); a.lda8(0x7E); a.sta(0x4304);
    a.lda8(0x20); a.sta(0x4305); a.lda8(0x02); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.rts();

    // processDmaMode: 1 full tilemap, 2 dialogue page overlay, 3 restore bottom rows
    a.label('processDmaMode');
    a.ldaAbs(Z.dmaMode); a.beq('pdDone');
    a.cmp8(0x01); a.beq('pdFull');
    a.cmp8(0x02); a.beq('pdPage');
    a.cmp8(0x03); a.beq('pdRestore');
    a.label('pdDone');
    a.stz(Z.dmaMode); a.rts();
    a.label('pdFull');
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x80); a.sta(0x2115);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldy16(1); a.ldaIndY(Z.descLo); a.sta(0x4302);
    a.ldy16(2); a.ldaIndY(Z.descLo); a.sta(0x4303);
    a.ldy16(0); a.ldaIndY(Z.descLo); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x08); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdPage');
    a.lda8(0xC0); a.sta(0x2116); a.lda8(0x7E); a.sta(0x2117);
    a.ldaAbs(Z.pageLo); a.sta(0x4302); a.ldaAbs(Z.pageHi); a.sta(0x4303); a.ldaAbs(Z.pageBank); a.sta(0x4304);
    a.lda8(0x80); a.sta(0x4305); a.lda8(0x01); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdRestore');
    a.lda8(0xC0); a.sta(0x2116); a.lda8(0x7E); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldy16(1); a.ldaIndY(Z.descLo); a.clc(); a.adc8(0x80); a.sta(0x4302);
    a.ldy16(2); a.ldaIndY(Z.descLo); a.adc8(0x05); a.sta(0x4303);
    a.ldy16(0); a.ldaIndY(Z.descLo); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x01); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();

    // loadSection: compute descriptor addr in $70/$71, copy collision + entities, clear projectiles
    a.label('loadSection');
    a.rep(0x20);
    a.ldaAbs(Z.section);
    a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adc16(0xC320);
    a.staAbs(Z.descLo);
    a.sep(0x20);
    // collision pointer
    a.ldy16(3); a.ldaIndY(Z.descLo); a.sta(0x46);
    a.ldy16(4); a.ldaIndY(Z.descLo); a.sta(0x44);
    a.ldy16(5); a.ldaIndY(Z.descLo); a.sta(0x45);
    a.ldx16(0); a.ldy16(0);
    a.label('lsCollLoop');
    a.ldaLongIndY(0x44);
    a.staAbsX(0x0500);
    a.inx(); a.iny();
    a.cpx16(0x00C0); a.bne('lsCollLoop');
    // entity list pointer
    a.ldy16(6); a.ldaIndY(Z.descLo); a.sta(0x46);
    a.ldy16(7); a.ldaIndY(Z.descLo); a.sta(0x44);
    a.ldy16(8); a.ldaIndY(Z.descLo); a.sta(0x45);
    a.ldx16(0); a.ldy16(0); a.stz(Z.entityCount);
    a.label('lsEntLoop');
    a.ldaLongIndY(0x44);
    a.beq('lsEntDone');
    a.lda8(16); a.sta(0x30);
    a.label('lsEntCopy');
    a.ldaLongIndY(0x44);
    a.staAbsX(0x0800);
    a.iny(); a.inx();
    a.decAbs(0x30); a.bne('lsEntCopy');
    a.incAbs(Z.entityCount);
    a.phy();
    a.ldaAbs(Z.section); a.sta(0x50);
    a.ldaAbs(Z.entityCount); a.decA(); a.sta(0x51);
    a.jsr('pickupBitPrep');
    a.ldaAbs(0x52); a.sta(0x55); a.stz(0x56);
    a.ldyAbs(0x55);
    a.ldaAbsY(0x0E00); a.andAbs(0x53); a.beq('lsEntNotTaken');
    a.ldaAbsX(0x07F0); a.cmp8(4); a.bne('lsEntNotTaken');
    a.lda8(0); a.staAbsX(0x07F0);
    a.label('lsEntNotTaken');
    a.ply();
    a.ldaAbs(Z.entityCount); a.cmp8(32); a.bcc('lsEntLoop');
    a.label('lsEntDone');
    // clear projectiles
    a.ldx16(0);
    a.label('lsProjLoop');
    a.lda8(0x00); a.staAbsX(0x0A00);
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('lsProjLoop');
    a.stz(Z.dialogueActive);
    a.lda8(0x01); a.sta(Z.dmaMode);
    a.rts();

    // buildOam
    a.label('buildOam');
    a.ldx16(0);
    a.lda8(0xF0);
    a.label('boHide');
    a.staAbsX(0x0201);
    for (let i = 0; i < 4; i++) a.inx();
    a.cpx16(0x0200); a.bne('boHide');
    a.lda8(0x00); a.sta(Z.oamLo); a.lda8(0x02); a.sta(Z.oamHi);
    // hero
    a.ldaAbs(Z.heroX); a.sta(0x40);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x1F); a.sta(0x41);
    a.lda8(heroKind); a.sta(0x42);
    a.ldaAbs(Z.dir); a.asl(); a.asl(); a.oraAbs(Z.frame); a.sta(0x43);
    a.stz(0x44);
    a.jsr('drawSprite');
    // shield overlay
    a.ldaAbs(Z.shieldFlag); a.beq('boNoShield');
    a.ldaAbs(Z.heroX); a.sta(0x40);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x1F); a.sta(0x41);
    a.lda8(shieldKind); a.sta(0x42);
    a.ldaAbs(Z.dir); a.sta(0x43);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoShield');
    // sword slash
    a.ldaAbs(Z.attackTimer); a.beq('boNoSlash');
    a.ldaAbs(Z.heroX); a.sta(0x40);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x1F); a.sta(0x41);
    a.ldaAbs(Z.attackDir); a.beq('slashDown');
    a.cmp8(0x01); a.beq('slashUp');
    a.cmp8(0x02); a.beq('slashLeft');
    // right
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(0x0A); a.sta(0x40);
    a.bra('slashDraw');
    a.label('slashDown'); a.ldaAbs(0x41); a.clc(); a.adc8(0x0A); a.sta(0x41); a.bra('slashDraw');
    a.label('slashUp'); a.ldaAbs(0x41); a.sec(); a.sbc8(0x0A); a.sta(0x41); a.bra('slashDraw');
    a.label('slashLeft');
    a.ldaAbs(Z.heroX); a.cmp8(0x0A); a.bcc('slashLeftZero');
    a.sec(); a.sbc8(0x0A); a.sta(0x40); a.bra('slashDraw');
    a.label('slashLeftZero'); a.lda8(0x00); a.sta(0x40);
    a.label('slashDraw');
    a.lda8(slashKind); a.sta(0x42);
    a.ldaAbs(Z.attackDir); a.sta(0x43);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoSlash');
    // draw entities
    a.ldaAbs(Z.entityCount); a.beq('boNoEnt');
    a.sta(0x30);
    a.ldx16(0);
    a.label('boEntLoop');
    a.ldaAbsX(0x0800); a.beq('boEntNext');
    a.pha();
    a.ldaAbsX(0x0802); a.sta(0x40);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(0x1F); a.sta(0x41);
    a.ldaAbsX(0x0801); a.sta(0x42);
    a.pla();
    a.cmp8(0x01); a.beq('boNpcFrame');
    // enemy/boss/pickup frame
    a.ldaAbs(Z.frameCounter); a.lsr(); a.lsr(); a.and8(0x03); a.sta(0x43);
    a.ldaAbsX(0x0808); a.and8(0x01); a.sta(0x44);
    a.bra('boEntDraw');
    a.label('boNpcFrame');
    a.stz(0x43); a.stz(0x44);
    a.label('boEntDraw');
    a.phx();
    a.jsr('drawSprite');
    a.plx();
    a.label('boEntNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('boEntLoop');
    a.label('boNoEnt');
    // draw projectiles
    a.ldx16(0);
    a.label('boProjLoop');
    a.ldaAbsX(0x0A00); a.beq('boProjNext');
    a.ldaAbsX(0x0A01); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x1F); a.sta(0x41);
    a.lda8(shotKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.label('boProjNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('boProjLoop');
    a.label('boDone');
    a.rts();

    // drawSprite: params $40 x, $41 y(OAM), $42 kind, $43 frame, $44 flags(bit0 flipH)
    a.label('drawSprite');
    a.ldaAbs(Z.oamHi); a.cmp8(0x04); a.bcc('dsStart');
    a.jmp('dsDone');
    a.label('dsStart');
    // descriptor offset = kind * 8 into $52/$53
    a.ldaAbs(0x42); a.sta(0x52); a.stz(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.ldxAbs(0x52);
    a.ldaAbsX(0xE000); a.sta(0x45); // widthTiles
    a.ldaAbsX(0xE001); a.sta(0x46); // heightTiles
    a.ldaAbsX(0xE002); a.sta(0x48); // frameMask
    a.ldaAbsX(0xE004); a.sta(0x4A);
    a.ldaAbsX(0xE005); a.sta(0x4B);
    a.ldaAbs(0x43); a.andAbs(0x48); a.sta(0x49); // masked frame
    // stride = width * height * 2
    a.stz(0x50); a.stz(0x51);
    a.ldaAbs(0x46); a.sta(0x54);
    a.label('dsStride');
    a.ldaAbs(0x54); a.beq('dsStrideDone');
    a.clc(); a.ldaAbs(0x50); a.adcAbs(0x45); a.sta(0x50);
    a.ldaAbs(0x51); a.adc8(0x00); a.sta(0x51);
    a.decAbs(0x54); a.bra('dsStride');
    a.label('dsStrideDone');
    a.aslAbs(0x50); a.rolAbs(0x51);
    // frameOffset += frame * stride
    a.ldaAbs(0x49); a.beq('dsMulDone');
    a.label('dsMul');
    a.clc(); a.ldaAbs(0x4A); a.adcAbs(0x50); a.sta(0x4A);
    a.ldaAbs(0x4B); a.adcAbs(0x51); a.sta(0x4B);
    a.decAbs(0x49); a.bne('dsMul');
    a.label('dsMulDone');
    a.ldxAbs(0x4A);
    // rows
    a.ldaAbs(0x41); a.sta(0x4D);
    a.stz(0x47);
    a.label('dsRowLoop');
    a.ldaAbs(0x47); a.cmpAbs(0x46); a.bcs('dsDone');
    a.ldaAbs(0x40); a.sta(0x4C);
    a.stz(0x48);
    a.label('dsColLoop');
    a.ldaAbs(0x48); a.cmpAbs(0x45); a.bcs('dsRowNext');
    a.ldy16(0); a.ldaAbs(0x4C); a.staIndY(0x60);
    a.ldy16(1); a.ldaAbs(0x4D); a.staIndY(0x60);
    a.ldy16(2); a.ldaAbsX(0xD000); a.staIndY(0x60);
    a.ldaAbsX(0xD001); a.oraAbs(Z.sprPrio); a.sta(0x4F);
    a.ldaAbs(0x44); a.and8(0x01); a.beq('dsNoFlip');
    a.ldaAbs(0x4F); a.ora8(0x40); a.sta(0x4F);
    a.label('dsNoFlip');
    a.ldaAbs(0x44); a.and8(0x02); a.beq('dsNoVFlip');
    a.ldaAbs(0x4F); a.ora8(0x80); a.sta(0x4F);
    a.label('dsNoVFlip');
    a.ldy16(3); a.ldaAbs(0x4F); a.staIndY(0x60);
    a.inx(); a.inx();
    a.clc(); a.ldaAbs(0x60); a.adc8(0x04); a.sta(0x60);
    a.ldaAbs(0x61); a.adc8(0x00); a.sta(0x61);
    a.ldaAbs(0x61); a.cmp8(0x04); a.bcs('dsDone');
    a.ldaAbs(0x4C); a.clc(); a.adc8(0x08); a.sta(0x4C);
    a.incAbs(0x48); a.bra('dsColLoop');
    a.label('dsRowNext');
    a.ldaAbs(0x4D); a.clc(); a.adc8(0x08); a.sta(0x4D);
    a.incAbs(0x47); a.jmp('dsRowLoop');
    a.label('dsDone');
    a.rts();
  }


  function emitHero(c) {
    const a = c.a, Z = c.Z;
    // updateHero: read d-pad and move
    a.label('updateHero');
    a.ldaAbs(Z.pad); a.and8(0x08); a.bne('goUp');
    a.ldaAbs(Z.pad); a.and8(0x04); a.bne('goDown');
    a.ldaAbs(Z.pad); a.and8(0x02); a.bne('goLeft');
    a.ldaAbs(Z.pad); a.and8(0x01); a.bne('goRight');
    a.stz(Z.frame); a.stz(Z.walkTimer);
    a.rts();
    a.label('goUp');
    a.ldaAbs(Z.heroY); a.bne('upMove');
    a.jsr('tryTransUp'); a.rts();
    a.label('upMove');
    a.lda8(0x01); a.sta(Z.dir);
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.cmp8(0x02); a.bcc('upClamp');
    a.sec(); a.sbc8(0x02); a.bra('upSetY');
    a.label('upClamp'); a.lda8(0x00);
    a.label('upSetY'); a.sta(0x59); a.jmp('tryMove');
    a.label('goDown');
    a.ldaAbs(Z.heroY); a.cmp8(0xB0); a.bcs('goDownTrans');
    a.lda8(0x00); a.sta(Z.dir);
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x02); a.sta(0x59); a.jmp('tryMove');
    a.label('goDownTrans'); a.jsr('tryTransDown'); a.rts();
    a.label('goLeft');
    a.ldaAbs(Z.heroX); a.bne('leftMove');
    a.jsr('tryTransLeft'); a.rts();
    a.label('leftMove');
    a.lda8(0x02); a.sta(Z.dir);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.ldaAbs(Z.heroX); a.cmp8(0x02); a.bcc('leftClamp');
    a.sec(); a.sbc8(0x02); a.bra('leftSetX');
    a.label('leftClamp'); a.lda8(0x00);
    a.label('leftSetX'); a.sta(0x58); a.jmp('tryMove');
    a.label('goRight');
    a.ldaAbs(Z.heroX); a.cmp8(0xF0); a.bcs('goRightTrans');
    a.lda8(0x03); a.sta(Z.dir);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(0x02); a.sta(0x58); a.jmp('tryMove');
    a.label('goRightTrans'); a.jsr('tryTransRight'); a.rts();

    a.label('tryMove');
    a.ldaAbs(0x58); a.cmp8(0xF1); a.bcs('moveBlocked');
    a.ldaAbs(0x59); a.cmp8(0xB1); a.bcs('moveBlocked');
    a.jsr('checkPos');
    a.beq('tryMoveGo');
    a.jsr('tryUnlockDoors');
    a.beq('tryBlockPush');
    a.jsr('checkPos');
    a.beq('tryMoveGo');
    a.bra('moveBlocked');
    a.label('tryBlockPush');
    a.jsr('tryPushBlock');
    a.beq('moveBlocked');
    a.jsr('checkPos');
    a.bne('moveBlocked');
    a.label('tryMoveGo');
    a.ldaAbs(0x58); a.sta(Z.heroX);
    a.ldaAbs(0x59); a.sta(Z.heroY);
    a.incAbs(Z.walkTimer);
    a.ldaAbs(Z.walkTimer); a.cmp8(8); a.bcc('moveDone');
    a.stz(Z.walkTimer);
    a.ldaAbs(Z.frame); a.incA(); a.and8(3); a.sta(Z.frame);
    a.label('moveDone'); a.rts();
    a.label('moveBlocked');
    a.stz(Z.frame); a.stz(Z.walkTimer);
    a.rts();

    a.label('checkEntityBlock');
    a.ldaAbs(Z.entityCount); a.beq('cebFree');
    a.sta(0x5A);
    a.ldx16(0);
    a.label('cebLoop');
    a.ldaAbsX(0x0800); a.cmp8(2); a.beq('cebActive');
    a.cmp8(3); a.beq('cebActive');
    a.cmp8(5); a.bne('cebNext');
    a.ldaAbsX(0x0806); a.cmp8(5); a.beq('cebSolid');
    a.cmp8(6); a.bne('cebNext');
    a.label('cebSolid');
    a.lda8(14); a.sta(0x5D); a.bra('cebOverlap');
    a.label('cebActive');
    a.ldaAbsX(0x0804); a.beq('cebNext');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('cebBoss');
    a.lda8(14); a.bra('cebThSet');
    a.label('cebBoss'); a.lda8(22);
    a.label('cebThSet'); a.sta(0x5D);
    a.label('cebOverlap');
    a.ldaAbs(0x58); a.cmpAbsX(0x0802); a.bcc('cebCandXNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x50); a.bra('cebCandXOk');
    a.label('cebCandXNeg'); a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(0x58); a.sta(0x50);
    a.label('cebCandXOk');
    a.ldaAbs(0x50); a.cmpAbs(0x5D); a.bcs('cebNext');
    a.ldaAbs(0x59); a.cmpAbsX(0x0803); a.bcc('cebCandYNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x51); a.bra('cebCandYOk');
    a.label('cebCandYNeg'); a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(0x59); a.sta(0x51);
    a.label('cebCandYOk');
    a.ldaAbs(0x51); a.cmpAbs(0x5D); a.bcs('cebNext');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('cebCurXNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.bra('cebCurXOk');
    a.label('cebCurXNeg'); a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52);
    a.label('cebCurXOk');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('cebCurYNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x53); a.bra('cebCurYOk');
    a.label('cebCurYNeg'); a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x53);
    a.label('cebCurYOk');
    a.ldaAbs(0x52); a.cmpAbs(0x5D); a.bcs('cebBlock');
    a.ldaAbs(0x53); a.cmpAbs(0x5D); a.bcs('cebBlock');
    a.ldaAbs(0x50); a.cmpAbs(0x52); a.bcc('cebBlock');
    a.ldaAbs(0x51); a.cmpAbs(0x53); a.bcc('cebBlock');
    a.ldaAbs(0x50); a.cmpAbs(0x52); a.bne('cebNext');
    a.ldaAbs(0x51); a.cmpAbs(0x53); a.beq('cebBlock');
    a.bra('cebNext');
    a.label('cebBlock'); a.lda8(1); a.rts();
    a.label('cebNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x5A); a.bne('cebLoop');
    a.label('cebFree'); a.lda8(0); a.rts();
    a.label('checkPos');
    a.ldaAbs(0x59); a.clc(); a.adc8(0x02); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x50);
    a.ldaAbs(0x59); a.clc(); a.adc8(0x0D); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x51);
    a.ldaAbs(0x58); a.clc(); a.adc8(0x02); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x52);
    a.ldaAbs(0x58); a.clc(); a.adc8(0x0D); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x53);
    a.jsr('checkCorners'); a.bne('cpBlocked');
    a.jsr('checkEntityBlock'); a.rts();
    a.label('cpBlocked'); a.lda8(0x01); a.rts();
    a.label('checkCorners');
    a.ldaAbs(0x50); a.sta(0x54); a.ldaAbs(0x52); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.ldaAbs(0x50); a.sta(0x54); a.ldaAbs(0x53); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.ldaAbs(0x51); a.sta(0x54); a.ldaAbs(0x52); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.ldaAbs(0x51); a.sta(0x54); a.ldaAbs(0x53); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.lda8(0x00); a.rts();
    a.label('ccBlocked'); a.lda8(0x01); a.rts();
    a.label('cellSolid');
    a.ldaAbs(0x54); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x55); a.sta(0x56);
    a.stz(0x57);
    a.ldyAbs(0x56);
    a.ldaAbsY(0x0500); a.and8(0x01);
    a.rts();

    a.label('tryTransLeft'); a.lda8(0x00); a.sta(0x5E); a.ldy16(9); a.bra('transCommon');
    a.label('tryTransRight'); a.lda8(0x01); a.sta(0x5E); a.ldy16(10); a.bra('transCommon');
    a.label('tryTransUp'); a.lda8(0x02); a.sta(0x5E); a.ldy16(11); a.bra('transCommon');
    a.label('tryTransDown'); a.lda8(0x03); a.sta(0x5E); a.ldy16(12); a.bra('transCommon');
    a.label('transCommon');
    a.ldaIndY(Z.descLo);
    a.cmp8(0xFF); a.bne('transGo'); a.jmp('transNone');
    a.label('transGo');
    a.sta(Z.section); a.stz(Z.sectionHi);
    a.jsr('loadSection');
    a.ldaAbs(0x5E); a.beq('transDoLeft');
    a.cmp8(0x01); a.beq('transDoRight');
    a.cmp8(0x02); a.beq('transDoUp');
    a.lda8(0x00); a.sta(Z.heroY); a.bra('adjX');
    a.label('transDoLeft'); a.lda8(0xF0); a.sta(Z.heroX); a.bra('adjY');
    a.label('transDoRight'); a.lda8(0x00); a.sta(Z.heroX); a.bra('adjY');
    a.label('transDoUp'); a.lda8(0xB0); a.sta(Z.heroY); a.bra('adjX');
    a.label('adjY');
    a.lda8(12); a.sta(0x5F);
    a.label('adjYLoop');
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.jsr('checkPos'); a.beq('transDone');
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x10); a.sta(Z.heroY);
    a.cmp8(0xC0); a.bcc('adjYNext');
    a.lda8(0x00); a.sta(Z.heroY);
    a.label('adjYNext');
    a.decAbs(0x5F); a.bne('adjYLoop');
    a.bra('transDone');
    a.label('adjX');
    a.lda8(16); a.sta(0x5F);
    a.label('adjXLoop');
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.jsr('checkPos'); a.beq('transDone');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(0x10); a.sta(Z.heroX);
    a.decAbs(0x5F); a.bne('adjXLoop');
    a.label('transDone');
    a.stz(Z.attackTimer); a.stz(Z.attackCooldown);
    a.rts();
    a.label('transNone');
    a.rts();

    // tryTalkOrAttack
    a.label('tryTalkOrAttack');
    a.ldaAbs(Z.entityCount); a.beq('ttaAttack');
    a.sta(0x30);
    a.ldx16(0);
    a.label('ttaLoop');
    a.ldaAbsX(0x0800); a.cmp8(0x01); a.bne('ttaNext');
    // dx = |x - heroX|
    a.ldaAbsX(0x0802); a.cmpAbs(Z.heroX); a.bcc('ttaDxNeg');
    a.sec(); a.sbcAbs(Z.heroX); a.bra('ttaDxSet');
    a.label('ttaDxNeg'); a.ldaAbs(Z.heroX); a.sec(); a.sbcAbsX(0x0802);
    a.label('ttaDxSet'); a.cmp8(23); a.bcs('ttaNext');
    // dy = |y - heroY|
    a.ldaAbsX(0x0803); a.cmpAbs(Z.heroY); a.bcc('ttaDyNeg');
    a.sec(); a.sbcAbs(Z.heroY); a.bra('ttaDySet');
    a.label('ttaDyNeg'); a.ldaAbs(Z.heroY); a.sec(); a.sbcAbsX(0x0803);
    a.label('ttaDySet'); a.cmp8(23); a.bcs('ttaNext');
    a.jsr('openDialogueX');
    a.rts();
    a.label('ttaNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('ttaLoop');
    a.label('ttaAttack');
    a.ldaAbs(Z.attackCooldown); a.bne('ttaDone');
    a.lda8(12); a.sta(Z.attackTimer);
    a.lda8(22); a.sta(Z.attackCooldown);
    a.ldaAbs(Z.dir); a.sta(Z.attackDir);
    a.jsr('doSwordHit');
    a.label('ttaDone'); a.rts();

    // doSwordHit: check enemies/bosses in the sword arc once per swing
    a.label('doSwordHit');
    a.ldaAbs(Z.entityCount); a.beq('dshDone');
    a.sta(0x30);
    a.ldx16(0);
    a.label('dshLoop');
    a.ldaAbsX(0x0800); a.cmp8(0x02); a.beq('dshCheck');
    a.cmp8(0x03); a.bne('dshNext');
    a.label('dshCheck');
    a.ldaAbsX(0x0804); a.beq('dshNext');
    // center offset: boss 16 else 8
    a.ldaAbsX(0x0800); a.cmp8(0x03); a.beq('dshBossOff');
    a.lda8(8); a.bra('dshOffSet');
    a.label('dshBossOff'); a.lda8(16);
    a.label('dshOffSet'); a.sta(0x5D);
    a.ldaAbsX(0x0802); a.clc(); a.adcAbs(0x5D); a.sta(0x5B); // ex
    a.ldaAbsX(0x0803); a.clc(); a.adcAbs(0x5D); a.sta(0x5C); // ey
    // hero center $50/$51
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    // dxAbs $52, signX $53
    a.ldaAbs(0x5B); a.cmpAbs(0x50); a.bcc('dshDxNeg');
    a.sec(); a.sbcAbs(0x50); a.sta(0x52); a.lda8(1); a.sta(0x53); a.bra('dshDxOk');
    a.label('dshDxNeg');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x5B); a.sta(0x52); a.stz(0x53);
    a.label('dshDxOk');
    // dyAbs $54, signY $55
    a.ldaAbs(0x5C); a.cmpAbs(0x51); a.bcc('dshDyNeg');
    a.sec(); a.sbcAbs(0x51); a.sta(0x54); a.lda8(1); a.sta(0x55); a.bra('dshDyOk');
    a.label('dshDyNeg');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x5C); a.sta(0x54); a.stz(0x55);
    a.label('dshDyOk');
    a.ldaAbs(Z.attackDir); a.beq('dshDown'); a.cmp8(1); a.beq('dshUp'); a.cmp8(2); a.beq('dshLeft');
    // right
    a.ldaAbs(0x52); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x53); a.beq('dshNext');
    a.ldaAbs(0x54); a.cmp8(17); a.bcs('dshNext'); a.bra('dshHit');
    a.label('dshLeft');
    a.ldaAbs(0x52); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x53); a.bne('dshNext');
    a.ldaAbs(0x54); a.cmp8(17); a.bcs('dshNext'); a.bra('dshHit');
    a.label('dshDown');
    a.ldaAbs(0x54); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x55); a.beq('dshNext');
    a.ldaAbs(0x52); a.cmp8(17); a.bcs('dshNext'); a.bra('dshHit');
    a.label('dshUp');
    a.ldaAbs(0x54); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x55); a.bne('dshNext');
    a.ldaAbs(0x52); a.cmp8(17); a.bcs('dshNext');
    a.label('dshHit');
    a.decAbsX(0x0804);
    a.bne('dshNext');
    a.lda8(0x00); a.staAbsX(0x0800);
    a.label('dshNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('dshLoop');
    a.label('dshDone'); a.rts();

    // checkShieldBlock: source center in $5B/$5C -> A=1 if shield faces it
    a.label('checkShieldBlock');
    a.ldaAbs(Z.shieldFlag); a.beq('csbNo');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x5B); a.sec(); a.sbcAbs(0x50); a.sta(0x52);
    a.ldaAbs(0x5C); a.sec(); a.sbcAbs(0x51); a.sta(0x53);
    a.ldaAbs(Z.dir); a.beq('csbDown'); a.cmp8(1); a.beq('csbUp'); a.cmp8(2); a.beq('csbLeft');
    // right
    a.ldaAbs(0x52); a.beq('csbNo'); a.cmp8(41); a.bcs('csbNo'); a.bra('csbYes');
    a.label('csbDown');
    a.ldaAbs(0x53); a.beq('csbNo'); a.cmp8(41); a.bcs('csbNo'); a.bra('csbYes');
    a.label('csbUp');
    a.ldaAbs(0x53); a.cmp8(0xD8); a.bcc('csbNo'); a.bra('csbYes');
    a.label('csbLeft');
    a.ldaAbs(0x52); a.cmp8(0xD8); a.bcc('csbNo');
    a.label('csbYes');
    a.ldaAbs(Z.shieldSfxCd); a.bne('csbYesDone');
    a.lda8(sfxCmdFor('shield_block')); a.jsr('playSfx');
    a.lda8(20); a.sta(Z.shieldSfxCd);
    a.label('csbYesDone');
    a.lda8(0x01); a.rts();
    a.label('csbNo'); a.lda8(0x00); a.rts();

    a.label('hurtHero');
    a.ldaAbs(Z.invuln); a.bne('hurtDone');
    a.lda8(sfxCmdFor('hurt')); a.jsr('playSfx');
    a.decAbs(Z.hp);
    a.ldaAbs(Z.hp); a.beq('hurtDeath');
    a.bra('hurtSetInv');
    a.label('hurtDeath');
    a.lda8(0x01); a.sta(Z.deathFlag);
    a.label('hurtSetInv');
    a.lda8(75); a.sta(Z.invuln);
    a.label('hurtDone'); a.rts();

    a.label('respawnRun');
    a.lda8(0x00); a.sta(Z.section); a.stz(Z.sectionHi);
    a.ldaAbs(0xC521); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroX);
    a.ldaAbs(0xC522); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroY);
    a.lda8(3); a.sta(Z.hp);
    a.lda8(0x3C); a.sta(Z.invuln);
    a.stz(Z.attackTimer); a.stz(Z.attackCooldown); a.stz(Z.shieldFlag);
    a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi); a.stz(Z.shieldCd);
    a.stz(Z.dialogueActive); a.stz(Z.deathFlag); a.stz(Z.frame); a.stz(Z.walkTimer);
    a.stz(0x0D12); a.stz(0x0D17); a.stz(0x0D0C); a.stz(0x0D16); a.stz(0x0D0B);
    a.jsr('loadSection');
    a.rts();
  }

  function emitDialogue(c) {
    const a = c.a, Z = c.Z;
    // openDialogueX: X = entity offset
    a.label('openDialogueX');
    a.ldaAbsX(0x0806); a.sta(Z.dlgLo);
    a.ldaAbsX(0x0807); a.sta(Z.dlgHi);
    a.ldaAbsX(0x0808); a.sta(Z.dlgBank);
    a.ldaAbs(0x0D3C); a.cmp8(99); a.bcs('odClueMax');
    a.incAbs(0x0D3C);
    a.label('odClueMax');
    a.ldy16(0); a.ldaLongIndY(Z.dlgLo); a.sta(Z.dialoguePages);
    a.stz(Z.dialoguePage);
    // page pointer = desc + 4
    a.ldaAbs(Z.dlgLo); a.clc(); a.adc8(4); a.sta(Z.pageLo);
    a.ldaAbs(Z.dlgHi); a.adc8(0); a.sta(Z.pageHi);
    a.ldaAbs(Z.dlgBank); a.sta(Z.pageBank);
    a.lda8(1); a.sta(Z.dialogueActive);
    a.stz(Z.attackTimer); a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.lda8(2); a.sta(Z.dmaMode);
    a.rts();

    a.label('advanceDialogue');
    a.ldaAbs(Z.dialoguePage); a.incA(); a.sta(0x50);
    a.cmpAbs(Z.dialoguePages); a.bcs('dlgClose');
    a.ldaAbs(0x50); a.sta(Z.dialoguePage);
    // advance page pointer by 384 = 0x0180
    a.clc();
    a.ldaAbs(Z.pageLo); a.adc8(0x80); a.sta(Z.pageLo);
    a.ldaAbs(Z.pageHi); a.adc8(0x01); a.sta(Z.pageHi);
    a.lda8(2); a.sta(Z.dmaMode);
    a.rts();
    a.label('dlgClose');
    a.stz(Z.dialogueActive);
    a.lda8(3); a.sta(Z.dmaMode);
    a.rts();
  }


  function emitEntities(c) {
    const a = c.a, Z = c.Z;
    // updateEntities
    a.label('updateEntities');
    a.ldaAbs(Z.entityCount); a.beq('ueDone');
    a.sta(0x30);
    a.ldx16(0);
    a.label('ueLoop');
    a.ldaAbsX(0x0800); a.cmp8(0x04); a.beq('uePickup');
    a.cmp8(0x02); a.beq('ueEnemy');
    a.cmp8(0x03); a.beq('ueBoss');
    a.cmp8(0x05); a.beq('ueSpecial');
    a.bra('ueNext');
    a.label('uePickup');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('upkDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.bra('upkDxOk');
    a.label('upkDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52);
    a.label('upkDxOk');
    a.ldaAbs(0x52); a.cmp8(14); a.bcs('upkAway');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('upkDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.bra('upkDyOk');
    a.label('upkDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54);
    a.label('upkDyOk');
    a.ldaAbs(0x54); a.cmp8(14); a.bcs('upkAway');
    a.ldaAbsX(0x080A); a.bne('ueNext');
    a.ldaAbsX(0x0805); a.sta(0x56);
    a.and8(0x01); a.beq('upkNotHeart');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.bcs('upkHeartDone');
    a.incAbs(Z.hp);
    a.label('upkHeartDone');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkNotHeart');
    a.ldaAbs(0x56); a.and8(0x02); a.beq('upkSpecial');
    a.ldaAbsX(0x0809); a.jsr('addRupeeBCD');
    a.lda8(sfxCmdFor('rupee')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkSpecial');
    a.ldaAbsX(0x0809); a.beq('upkGeneric');
    a.cmp8(7); a.beq('upkFireball');
    a.cmp8(8); a.beq('upkPotion');
    a.cmp8(9); a.beq('upkLantern');
    a.cmp8(0x0A); a.beq('upkBossKey');
    a.cmp8(0x0B); a.beq('upkInvItem');
    a.cmp8(0x0E); a.beq('upkCompass');
    a.cmp8(0x10); a.bcc('upkNotKeyCode');
    a.cmp8(0x14); a.bcc('upkKeyPickup');
    a.label('upkNotKeyCode');
    a.cmp8(1); a.bcc('upkGeneric');
    a.cmp8(7); a.bcs('upkGeneric');
    a.label('upkInvItem');
    a.sta(0x57);
    a.ldaAbsX(0x080B); a.bne('upkHaveCount');
    a.lda8(1);
    a.label('upkHaveCount');
    a.sta(0x5B);
    a.phx();
    a.jsr('addItemToInv');
    a.plx();
    a.cmp8(0xFF); a.beq('upkInvFull');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('upkNoFan');
    a.jsr('startItemGet');
    a.label('upkNoFan');
    a.bra('upkRemove');
    a.label('upkInvFull');
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('upkFullNoFan');
    a.jsr('startItemGet');
    a.label('upkFullNoFan');
    a.phx();
    a.jsr('findOldestSlot');
    a.ldaAbsX(0x0D1A); a.sta(0x5C);
    a.ldaAbs(0x57); a.staAbsX(0x0D04);
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('upkNewApple');
    a.lda8(1); a.bra('upkNewCountSet');
    a.label('upkNewApple');
    a.ldaAbs(0x5B);
    a.label('upkNewCountSet');
    a.staAbsX(0x0D1A);
    a.incAbs(0x0D22);
    a.ldaAbs(0x0D22); a.staAbsX(0x0D1E);
    a.plx();
    a.ldaAbs(0x58); a.sta(0x57);
    a.ldaAbs(0x57); a.decA(); a.tay8(); a.ldaAbsY(0xC730); a.staAbsX(0x0801);
    a.ldaAbs(0x57); a.staAbsX(0x0809);
    a.lda8(1); a.staAbsX(0x080A);
    a.lda8(0); a.staAbsX(0x080B);
    a.ldaAbs(0x57); a.cmp8(0x0B); a.bne('upkDropDone');
    a.ldaAbs(0x5C); a.staAbsX(0x080B);
    a.label('upkDropDone');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('ueNext');
    a.label('upkFireball');
    a.lda8(0x01); a.sta(0x0D03);
    a.ldaAbs(0x0D02); a.clc(); a.adc8(3); a.cmp8(7); a.bcc('upkManaOk');
    a.lda8(6);
    a.label('upkManaOk');
    a.sta(0x0D02);
    a.lda8(sfxCmdFor('mana_refill')); a.jsr('playSfx');
    a.lda8(7); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkPotion');
    a.lda8(6); a.sta(0x0D02);
    a.lda8(sfxCmdFor('mana_refill')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkLantern');
    a.lda8(1); a.sta(0x0F02);
    a.stz(0x0F0E);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.lda8(9); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkBossKey');
    a.lda8(1); a.sta(0x0D3A);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.lda8(0x0A); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkCompass');
    a.lda8(1); a.sta(0x0D3B);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.lda8(0x0E); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkKeyPickup');
    a.cmp8(0x10); a.beq('upkKeyRed');
    a.cmp8(0x11); a.beq('upkKeyBlue');
    a.cmp8(0x12); a.beq('upkKeyGreen');
    a.incAbs(0x0D39); a.bra('upkKeyGot');
    a.label('upkKeyRed'); a.incAbs(0x0D35); a.bra('upkKeyGot');
    a.label('upkKeyBlue'); a.incAbs(0x0D37); a.bra('upkKeyGot');
    a.label('upkKeyGreen'); a.incAbs(0x0D38);
    a.label('upkKeyGot');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkGeneric');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.label('upkRemove');
    a.rep(0x20); a.txa(); a.sta(0x52); a.sep(0x20);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.ldaAbs(0x52); a.sta(0x51);
    a.ldaAbs(Z.section); a.sta(0x50);
    a.jsr('markPickupTaken');
    a.lda8(0x00); a.staAbsX(0x0800);
    a.bra('ueNext');
    a.label('upkAway');
    a.ldaAbsX(0x080A); a.beq('ueNext');
    a.lda8(0x00); a.staAbsX(0x080A);
    a.bra('ueNext');
    a.label('ueSpecial');
    a.ldaAbsX(0x0806); a.cmp8(3); a.bne('ueNext');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('usDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.bra('usDxOk');
    a.label('usDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52);
    a.label('usDxOk');
    a.ldaAbs(0x52); a.cmp8(14); a.bcs('ueNext');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('usDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.bra('usDyOk');
    a.label('usDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54);
    a.label('usDyOk');
    a.ldaAbs(0x54); a.cmp8(14); a.bcs('ueNext');
    a.lda8(0x0B); a.sta(0x57);
    a.lda8(1); a.sta(0x5B);
    a.phx();
    a.jsr('addItemToInv');
    a.plx();
    a.cmp8(0xFF); a.beq('usTreeFull');
    a.lda8(4); a.staAbsX(0x0806);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('ueNext');
    a.label('usTreeFull');
    a.ldaAbsX(0x0802); a.sta(0x54);
    a.ldaAbsX(0x0803); a.sta(0x55);
    a.phx();
    a.jsr('findOldestSlot');
    a.ldaAbsX(0x0D1A); a.sta(0x5C);
    a.ldaAbs(0x57); a.staAbsX(0x0D04);
    a.lda8(1); a.staAbsX(0x0D1A);
    a.incAbs(0x0D22);
    a.ldaAbs(0x0D22); a.staAbsX(0x0D1E);
    a.plx();
    a.lda8(4); a.staAbsX(0x0806);
    a.ldaAbs(0x58); a.sta(0x57);
    a.ldaAbs(0x58); a.cmp8(0x0B); a.bne('usDropCount1');
    a.ldaAbs(0x5C); a.sta(0x5B); a.bra('usDropCountSet');
    a.label('usDropCount1');
    a.lda8(1); a.sta(0x5B);
    a.label('usDropCountSet');
    a.ldaAbs(0x54); a.sta(0x50);
    a.ldaAbs(0x55); a.sta(0x51);
    a.phx();
    a.jsr('spawnDroppedPickup');
    a.plx();
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('ueNext');
    a.label('ueEnemy');
    a.ldaAbsX(0x0804); a.beq('ueNext');
    a.ldaAbsX(0x080E); a.beq('ueEnemyAi');
    a.jsr('knockMove');
    a.bra('ueNext');
    a.label('ueEnemyAi');
    // dx = heroX - ex; dy = heroY - ey
    a.ldaAbs(Z.heroX); a.sec(); a.sbcAbsX(0x0802); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.sec(); a.sbcAbsX(0x0803); a.sta(0x51);
    // abs values $52, $54
    a.ldaAbs(0x50); a.bne('ueAxNZ'); a.stz(0x52); a.stz(0x53); a.bra('ueAxDone');
    a.label('ueAxNZ');
    a.cmp8(0x80); a.bcs('ueAxNeg');
    a.sta(0x52); a.lda8(1); a.sta(0x53); a.bra('ueAxDone');
    a.label('ueAxNeg'); a.eor8(0xFF); a.incA(); a.sta(0x52); a.lda8(0xFF); a.sta(0x53);
    a.label('ueAxDone');
    a.ldaAbs(0x51); a.bne('ueAyNZ'); a.stz(0x54); a.stz(0x55); a.bra('ueAyDone');
    a.label('ueAyNZ');
    a.cmp8(0x80); a.bcs('ueAyNeg');
    a.sta(0x54); a.lda8(1); a.sta(0x55); a.bra('ueAyDone');
    a.label('ueAyNeg'); a.eor8(0xFF); a.incA(); a.sta(0x54); a.lda8(0xFF); a.sta(0x55);
    a.label('ueAyDone');
    // aggro if |dx| < 140 and |dy| < 120
    a.ldaAbs(0x52); a.cmp8(140); a.bcs('ueNext');
    a.ldaAbs(0x54); a.cmp8(120); a.bcs('ueNext');
    // contact damage check (overlap)
    a.ldaAbs(0x52); a.cmp8(17); a.bcs('ueNoTouch');
    a.ldaAbs(0x54); a.cmp8(17); a.bcs('ueNoTouch');
    // shield facing?
    a.ldaAbsX(0x0802); a.clc(); a.adc8(8); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(8); a.sta(0x5C);
    a.jsr('checkShieldBlock');
    a.bne('ueNext');
    a.phx(); a.jsr('hurtHero'); a.plx();
    a.label('ueNoTouch');
    // move toward hero along dominant axis
    a.ldaAbs(0x52); a.cmpAbs(0x54); a.bcs('ueMoveX');
    // Y axis
    a.ldaAbs(0x55); a.bmi('ueMoveUp');
    a.ldaAbsX(0x0803); a.clc(); a.adcAbsX(0x080A); a.sta(0x56);
    a.staAbsX(0x0803); a.bra('ueNext');
    a.label('ueMoveUp');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbsX(0x080A); a.staAbsX(0x0803); a.bra('ueNext');
    a.label('ueMoveX');
    a.ldaAbs(0x53); a.bmi('ueMoveLeft');
    a.ldaAbsX(0x0802); a.clc(); a.adcAbsX(0x080A); a.staAbsX(0x0802); a.bra('ueNext');
    a.label('ueMoveLeft');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbsX(0x080A); a.staAbsX(0x0802);
    a.bra('ueNext');
    a.label('ueBoss');
    a.ldaAbsX(0x0804); a.beq('ueNext');
    a.ldaAbsX(0x080E); a.beq('ueBossAi');
    a.jsr('knockMove');
    a.bra('ueNext');
    a.label('ueBossAi');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('ubHeroDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.lda8(1); a.sta(0x53); a.bra('ubDxZero');
    a.label('ubHeroDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52); a.lda8(0xFF); a.sta(0x53);
    a.label('ubDxZero');
    a.ldaAbs(0x52); a.bne('ubDyStart'); a.stz(0x53);
    a.label('ubDyStart');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('ubHeroDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.lda8(1); a.sta(0x55); a.bra('ubDyZero');
    a.label('ubHeroDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54); a.lda8(0xFF); a.sta(0x55);
    a.label('ubDyZero');
    a.ldaAbs(0x54); a.bne('ubDeltaDone'); a.stz(0x55);
    a.label('ubDeltaDone');
    // boss contact
    a.ldaAbs(0x52); a.cmp8(27); a.bcs('ueNoTouchB');
    a.ldaAbs(0x54); a.cmp8(27); a.bcs('ueNoTouchB');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(16); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(16); a.sta(0x5C);
    a.jsr('checkShieldBlock');
    a.bne('ueNext');
    a.phx(); a.jsr('hurtHero'); a.plx();
    a.label('ueNoTouchB');
    a.ldaAbsX(0x0805); a.and8(0x01); a.bne('ueShooter');
    a.ldaAbs(0x52); a.cmpAbs(0x54); a.bcs('ubMoveX');
    a.jsr('checkStepY'); a.bne('ueNext');
    a.ldaAbs(0x55); a.bmi('ubMoveUp');
    a.ldaAbsX(0x0803); a.clc(); a.adcAbsX(0x080A); a.staAbsX(0x0803); a.bra('ueNext');
    a.label('ubMoveUp');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbsX(0x080A); a.staAbsX(0x0803); a.bra('ueNext');
    a.label('ubMoveX');
    a.jsr('checkStepX'); a.bne('ueNext');
    a.ldaAbs(0x53); a.bmi('ubMoveLeft');
    a.ldaAbsX(0x0802); a.clc(); a.adcAbsX(0x080A); a.staAbsX(0x0802); a.bra('ueNext');
    a.label('ubMoveLeft');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbsX(0x080A); a.staAbsX(0x0802);
    a.bra('ueNext');
    a.label('ueShooter');
    a.ldaAbsX(0x080D); a.beq('ueShootIdle');
    a.decAbsX(0x080D); a.bne('ueNext');
    a.bra('ueShootFire');
    a.label('ueShootIdle');
    a.ldaAbsX(0x080B); a.beq('ueShootStart');
    a.decAbsX(0x080B); a.bra('ueNext');
    a.label('ueShootStart');
    a.ldaAbsX(0x080F); a.beq('ueShootDefaultCd');
    a.staAbsX(0x080B); a.bra('ueShootWind');
    a.label('ueShootDefaultCd');
    a.lda8(105); a.staAbsX(0x080B);
    a.label('ueShootWind');
    a.lda8(18); a.staAbsX(0x080D);
    a.bra('ueNext');
    a.label('ueShootFire');
    a.ldaAbs(0x52); a.cmpAbs(0x54); a.bcc('ueShootVert');
    a.ldaAbs(0x53); a.bne('ueShootHx'); a.lda8(1); a.sta(0x53);
    a.label('ueShootHx');
    a.ldaAbs(0x53); a.asl(); a.sta(0x5D); a.stz(0x5E); a.bra('ueShootPos');
    a.label('ueShootVert');
    a.ldaAbs(0x55); a.bne('ueShootVy'); a.lda8(1); a.sta(0x55);
    a.label('ueShootVy');
    a.ldaAbs(0x55); a.asl(); a.sta(0x5E); a.stz(0x5D);
    a.label('ueShootPos');
    a.ldaAbsX(0x0805); a.and8(0x04); a.bne('ueShootBoss');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(8); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(8); a.sta(0x5C); a.bra('ueShootGo');
    a.label('ueShootBoss');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(16); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(16); a.sta(0x5C);
    a.label('ueShootGo');
    a.phx(); a.jsr('spawnShot'); a.plx();
    a.bra('ueNext');
    a.label('ueNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('ueLoop');
    a.label('ueDone'); a.rts();
    a.label('checkStepX');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('csxBoss');
    a.lda8(14); a.bra('csxThSet');
    a.label('csxBoss'); a.lda8(22);
    a.label('csxThSet'); a.sta(0x5D);
    a.ldaAbs(0x54); a.cmpAbs(0x5D); a.bcs('csxFree');
    a.ldaAbs(0x52); a.sec(); a.sbcAbsX(0x080A); a.bcs('csxNewAbs');
    a.lda8(0);
    a.label('csxNewAbs');
    a.cmpAbs(0x5D); a.bcs('csxFree');
    a.lda8(1); a.rts();
    a.label('csxFree'); a.lda8(0); a.rts();
    a.label('checkStepY');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('csyBoss');
    a.lda8(14); a.bra('csyThSet');
    a.label('csyBoss'); a.lda8(22);
    a.label('csyThSet'); a.sta(0x5D);
    a.ldaAbs(0x52); a.cmpAbs(0x5D); a.bcs('csyFree');
    a.ldaAbs(0x54); a.sec(); a.sbcAbsX(0x080A); a.bcs('csyNewAbs');
    a.lda8(0);
    a.label('csyNewAbs');
    a.cmpAbs(0x5D); a.bcs('csyFree');
    a.lda8(1); a.rts();
    a.label('csyFree'); a.lda8(0); a.rts();
    a.label('spawnShot');
    a.phx();
    a.ldx16(0);
    a.label('spawnFind');
    a.ldaAbsX(0x0A00); a.beq('spawnFound');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('spawnFind');
    a.plx(); a.rts();
    a.label('spawnFound');
    a.lda8(1); a.staAbsX(0x0A00);
    a.ldaAbs(0x5B); a.sec(); a.sbc8(4); a.staAbsX(0x0A01);
    a.ldaAbs(0x5C); a.sec(); a.sbc8(4); a.staAbsX(0x0A02);
    a.ldaAbs(0x5D); a.staAbsX(0x0A03);
    a.ldaAbs(0x5E); a.staAbsX(0x0A04);
    a.lda8(sfxCmdFor('enemy_shot')); a.jsr('playSfx');
    a.plx(); a.rts();

    // updateProjectiles: move enemy shots at $0A00.. (8 slots × 16 bytes: active, x, y, vx, vy)
    a.label('updateProjectiles');
    a.ldx16(0);
    a.label('upLoop');
    a.ldaAbsX(0x0A00); a.beq('upNext');
    a.cmp8(2); a.bcs('upNext');
    a.ldaAbsX(0x0A01); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.sta(0x41);
    // move by vx/vy ($0A03/$0A04 signed)
    a.ldaAbsX(0x0A03); a.beq('upNoVx');
    a.bmi('upVxNeg');
    a.ldaAbs(0x40); a.clc(); a.adcAbsX(0x0A03); a.sta(0x40); a.bra('upNoVx');
    a.label('upVxNeg');
    a.ldaAbs(0x40); a.clc(); a.adcAbsX(0x0A03); a.sta(0x40);
    a.label('upNoVx');
    a.ldaAbsX(0x0A04); a.beq('upNoVy');
    a.ldaAbs(0x41); a.clc(); a.adcAbsX(0x0A04); a.sta(0x41);
    a.label('upNoVy');
    a.staAbsX(0x0A02);
    a.ldaAbs(0x40); a.staAbsX(0x0A01);
    // off-screen?
    a.ldaAbs(0x40); a.cmp8(4); a.bcc('upKill');
    a.cmp8(0xFC); a.bcs('upKill');
    a.ldaAbs(0x41); a.cmp8(4); a.bcc('upKill');
    a.cmp8(0xEC); a.bcs('upKill');
    a.ldaAbs(0x40); a.clc(); a.adc8(4); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x56);
    a.ldaAbs(0x41); a.clc(); a.adc8(4); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x57);
    a.ldaAbs(0x57); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x56); a.sta(0x58);
    a.stz(0x59);
    a.ldyAbs(0x58);
    a.ldaAbsY(0x0500); a.and8(0x01);
    a.bne('upKill');
    // hit hero?
    a.ldaAbs(0x40); a.clc(); a.adc8(4); a.sta(0x5B);
    a.ldaAbs(0x41); a.clc(); a.adc8(4); a.sta(0x5C);
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x5B); a.cmpAbs(0x50); a.bcc('upDxNeg');
    a.sec(); a.sbcAbs(0x50); a.sta(0x52); a.bra('upDxDone');
    a.label('upDxNeg');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x5B); a.sta(0x52);
    a.label('upDxDone');
    a.ldaAbs(0x52); a.cmp8(12); a.bcs('upNoHit');
    a.ldaAbs(0x5C); a.cmpAbs(0x51); a.bcc('upDyNeg');
    a.sec(); a.sbcAbs(0x51); a.sta(0x54); a.bra('upDyDone');
    a.label('upDyNeg');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x5C); a.sta(0x54);
    a.label('upDyDone');
    a.ldaAbs(0x54); a.cmp8(12); a.bcs('upNoHit');
    a.jsr('checkShieldBlock');
    a.bne('upKill');
    a.phx(); a.jsr('hurtHero'); a.plx();
    a.label('upKill');
    a.lda8(0x00); a.staAbsX(0x0A00);
    a.bra('upNext');
    a.label('upNoHit');
    a.label('upNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('upLoop');
    a.rts();
  }

  function emitEnemies(c) {
    const a = c.a, Z = c.Z;
    // spawnAreaEnemies: scan entity list from current area descriptor (entities were copied to $0800 by loadSection)
    a.label('spawnAreaEnemies');
    a.rts();
  }

  function emitOamDmaAndNmi(c) {
    const a = c.a, Z = c.Z;
    a.label('nmi_handler');
    a.rti();
    a.label('irq_handler');
    a.rti();
  }

  function buildPlayableCode(assets) {
    const c = makeCodeContext(assets);
    emitBoot(c);
    emitCore(c);
    emitHero(c);
    emitDialogue(c);
    emitEntities(c);
    emitOamDmaAndNmi(c);
    return { code: c.a.resolve(), labels: c.a.labels, size: c.a.b.length, Z: c.Z };
  }

  /* ------------------------------------------------------ scene rendering */
  function renderAreaScene(project, sectionKey) {
    const C = SGB.CONST || { COLS: 16, ROWS: 12, HUD_H: 32 };
    const W = 256, PH = 192;
    const sec = project.sections[sectionKey];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = PH;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    if (sec && Array.isArray(sec.tiles)) {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) {
        const id = sec.tiles[r * 16 + c] || 'grass';
        const img = SGB.Tiles.getImage(id, project, 0);
        g.drawImage(img, c * 16, r * 16);
      }
    } else {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) g.drawImage(SGB.Tiles.getImage('grass', project, 0), c * 16, r * 16);
    }
    return g.getImageData(0, 0, W, PH);
  }

  /* ---------------------------------------------------------- ROM builder */
  function buildRom(project) {
    const plan = planGameAssets(project);
    if (!plan.activeSectionKeys.length) throw new Error('Build at least one area before exporting a ROM');
    return buildPlayableRom(project, plan);
  }

  /* Placeholders replaced by the final buildPlayableRom implementation below. */
  function planGameAssets(project) { return null; }
  function buildPlayableRom(project, plan) { throw new Error('not implemented'); }

  function safeFilename(title) {
    const s = String(title || 'snes-adventure').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
    return s || 'snes-adventure';
  }

  let lastExportUrl = null;
  function exportProject(project) {
    const result = buildRom(project);
    const blob = new Blob([result.rom], { type: 'application/octet-stream' });
    if (lastExportUrl) { try { URL.revokeObjectURL(lastExportUrl); } catch (err) { /* ignore */ } }
    const url = URL.createObjectURL(blob);
    lastExportUrl = url;
    const a = document.createElement('a');
    a.href = url; a.download = result.info.filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 1200);
    result.info.downloadUrl = url;
    return result.info;
  }

  SGB.ROM = { buildRom, exportProject, safeFilename };
  }



  /* ================================================ final ROM implementation */
  function drawSlashFrame(g, dir, phase) {
    const cx = 20, cy = 20;
    const fx = [0, 0, -1, 1][dir] || 0;
    const fy = [1, -1, 0, 0][dir] || 0;
    const mid = phase === 0 ? '#eaf5ff' : '#9ed8ff';
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const r = Math.hypot(dx, dy);
        const u = dx * fx + dy * fy;
        const v = dx * (-fy) + dy * fx;
        const ang = Math.atan2(Math.abs(v), u);
        let col = null;
        if (Math.abs(r - 17) <= 2.5 && ang <= 0.95) col = '#12102a';
        if (Math.abs(r - 17) <= 1.5 && ang <= 0.9) col = mid;
        if (Math.abs(r - 15.5) <= 0.65 && ang <= 0.72) col = '#ffffff';
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
    }
  }
  function drawShotFrame(g) {
    g.fillStyle = '#ff8a3d';
    g.fillRect(1, 2, 6, 4); g.fillRect(2, 1, 4, 6);
    g.fillStyle = '#ffe27a';
    g.fillRect(2, 2, 3, 3);
    g.fillStyle = '#ffffff';
    g.fillRect(2, 2, 1, 1);
  }
  /* 3-frame rain splash: drop impact, spreading ripple, fading ripple (Play Test look). */
  function drawRainSplashFrame(g, f) {
    if (f === 0) {
      g.fillStyle = '#eaf6ff'; g.fillRect(3, 3, 2, 2);
      g.fillStyle = '#bfe4ff'; g.fillRect(2, 6, 4, 1); g.fillRect(1, 4, 1, 1); g.fillRect(6, 4, 1, 1);
      g.fillStyle = '#ffffff'; g.fillRect(3, 2, 1, 1); g.fillRect(3, 5, 2, 1);
    } else if (f === 1) {
      g.fillStyle = '#bfe4ff';
      g.fillRect(1, 6, 6, 1); g.fillRect(0, 5, 1, 1); g.fillRect(7, 5, 1, 1);
      g.fillStyle = '#ffffff'; g.fillRect(3, 5, 2, 1);
    } else {
      g.fillStyle = '#94c6ff'; g.fillRect(2, 6, 4, 1);
    }
  }
  const HEART_PIXEL_ROWS = [
    '..OOO...OOO..',
    '.OLLLO.ORRRO.',
    'OLLLLRRRRRRRO',
    'OLLLRRRRRRRRO',
    'OLRRRRRRRRDDO',
    'ORRRRRRRRRDDO',
    '.ORRRRRRRRDDO',
    '..ORRRRRDDO..',
    '...ORRRDDO...',
    '....ORDDO....',
    '.....ODO.....'
  ];
  function drawHeartFrame(g, full) {
    const pal = full
      ? { O: '#4a1030', L: '#ffe1e6', R: '#ff4d6d', D: '#c92a4d' }
      : { O: '#5b4a7a', L: '#3e2f61', R: '#2a2046', D: '#211938' };
    for (let r = 0; r < HEART_PIXEL_ROWS.length; r++) {
      const row = HEART_PIXEL_ROWS[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row.charAt(c)];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(c, r, 1, 1);
      }
    }
  }
  function drawBeamBody(g) {
    g.fillStyle = '#bfefff'; g.fillRect(-10, -1, 2, 1);
    g.fillStyle = '#ffe080'; g.fillRect(-8, 1, 1, 1);
    g.fillStyle = '#4bb8ff';
    g.fillRect(-7, -2, 4, 4); g.fillRect(-4, -3, 7, 6); g.fillRect(3, -2, 4, 4); g.fillRect(7, -1, 2, 2);
    g.fillStyle = '#a8ecff';
    g.fillRect(-5, -2, 7, 4); g.fillRect(2, -1, 4, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(-3, -1, 7, 2); g.fillRect(1, -2, 2, 4);
    g.fillStyle = '#ffe680';
    g.fillRect(-6, 0, 2, 1); g.fillRect(4, 0, 1, 1);
    g.fillStyle = '#ffffff'; g.fillRect(2, -5, 1, 1);
    g.fillStyle = '#a8ecff'; g.fillRect(-3, 5, 1, 1);
  }
  function drawFireballFrame(g, f) {
    g.save();
    g.translate(8, 8);
    const wob = f ? 1 : 0;
    g.fillStyle = '#3a0f10';
    g.fillRect(-4, -5, 8, 10); g.fillRect(-5, -4, 10, 8);
    g.fillStyle = '#7a1c0c';
    g.fillRect(-3, -4, 6, 8); g.fillRect(-4, -3, 8, 6);
    g.fillStyle = '#ff6d1e';
    g.fillRect(-2, -3, 4, 6); g.fillRect(-3, -2, 6, 4);
    g.fillStyle = '#ffb43a';
    g.fillRect(-1 + wob, -2, 3, 4); g.fillRect(-2 + wob, -1, 5, 2);
    g.fillStyle = '#fff3a8'; g.fillRect(-1 + wob, -1, 2, 2);
    g.fillStyle = '#ffffff'; g.fillRect(-1 + wob, -1, 1, 1);
    g.fillStyle = '#ffcf4a'; g.fillRect(-6, -2, 1, 1); g.fillRect(5, 1, 1, 1);
    g.fillStyle = '#ff7a1e'; g.fillRect(1, -5, 1, 1); g.fillRect(-2, 4, 1, 1);
    g.restore();
  }
  function drawHudFlameFrame(g, active) {
    const rows = [
      '...oo...', '..orro..', '..orro..', '.orrdro.',
      '.orydrro', 'oryyydro', 'orywyydo', '.orrrddo'
    ];
    const pal = active
      ? { o: '#5a1a0a', r: '#ff7a1e', y: '#ffe36b', w: '#fff7c2' }
      : { o: '#2a2440', r: '#3a3355', y: '#4a4268', w: '#5a5278' };
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const col = pal[rows[r].charAt(c)];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(c, r, 1, 1);
      }
    }
  }
  function drawManaPipFrame(g, full) {
    if (full) {
      g.fillStyle = '#7a1c0c'; g.fillRect(0, 0, 4, 7);
      g.fillStyle = '#ff8a2e'; g.fillRect(0, 1, 4, 5);
      g.fillStyle = '#ffe36b'; g.fillRect(0, 1, 4, 2);
    } else {
      g.fillStyle = '#1b1634'; g.fillRect(0, 0, 4, 7);
      g.fillStyle = '#2a2350'; g.fillRect(0, 0, 4, 1);
    }
  }
  function drawSlotBg(g, selected) {
    if (selected) {
      g.fillStyle = '#2a2354'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#ffcf4a';
      g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1);
      g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
      g.fillStyle = '#fff3c2';
      g.fillRect(1, 1, 14, 1); g.fillRect(1, 14, 14, 1);
      g.fillRect(1, 1, 1, 14); g.fillRect(14, 1, 1, 14);
    } else {
      g.fillStyle = '#15112e'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#3d3374';
      g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1);
      g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
      g.fillStyle = '#51449a';
      g.fillRect(1, 1, 14, 1); g.fillRect(1, 1, 1, 14);
      g.fillStyle = '#2b2258';
      g.fillRect(1, 14, 14, 1); g.fillRect(14, 1, 1, 14);
    }
  }
  function drawSlotFrame(g, selected) {
    if (selected) {
      g.fillStyle = '#ffcf4a';
      g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1);
      g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
      g.fillStyle = '#fff3c2';
      g.fillRect(1, 1, 14, 1); g.fillRect(1, 14, 14, 1);
      g.fillRect(1, 1, 1, 14); g.fillRect(14, 1, 1, 14);
      g.fillStyle = '#ffe680';
      g.fillRect(1, 1, 2, 2); g.fillRect(13, 1, 2, 2);
      g.fillRect(1, 13, 2, 2); g.fillRect(13, 13, 2, 2);
      return;
    }
    g.fillStyle = '#3d3374';
    g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
    g.fillStyle = '#51449a';
    g.fillRect(1, 1, 14, 1); g.fillRect(1, 1, 1, 14);
    g.fillStyle = '#2b2258';
    g.fillRect(1, 14, 14, 1); g.fillRect(14, 1, 1, 14);
  }

  function makeAllocator(startBank, skipBank) {
    let bank = startBank, used = 0;
    const blocks = [];
    function alloc(len, align) {
      len = Math.max(1, len | 0);
      const al = align || 2;
      let u = Math.ceil(used / al) * al;
      if (u + len > 0x8000) { bank++; if (bank === skipBank) bank++; u = 0; }
      if (len > 0x8000) throw new Error('A ROM data block is too large');
      if (bank > 63) throw new Error('Project is too large for a LoROM cartridge');
      const addr = 0x8000 + u;
      used = u + len;
      const blk = {
        bank, addr, len,
        place(data) {
          if (data.length !== len) throw new Error('ROM block size mismatch');
          blocks.push({ bank, addr, data });
          return blk;
        }
      };
      return blk;
    }
    return { alloc, blocks, lastBank: () => bank };
  }

  function cleanUpper(s, max) {
    return cleanText(s, max || 0).replace(/\s+/g, ' ').trim();
  }

  function wrapDialoguePages(text) {
    const raw = String(text || '').replace(/\r/g, '\n');
    const paras = raw.split(/\n+/).map((s) => cleanUpper(s, 600)).filter(Boolean);
    const lines = [];
    (paras.length ? paras : ['HELLO, HERO!']).forEach((p) => {
      const words = p.split(' ').filter(Boolean);
      let cur = '';
      for (let w of words) {
        while (w.length > 30) {
          if (cur) { lines.push(cur); cur = ''; }
          lines.push(w.slice(0, 30));
          w = w.slice(30);
        }
        if (!cur) cur = w;
        else if ((cur + ' ' + w).length <= 30) cur += ' ' + w;
        else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
    });
    const pages = [];
    for (let i = 0; i < lines.length; i += 3) {
      pages.push([lines[i] || '', lines[i + 1] || '', lines[i + 2] || '']);
      if (pages.length >= 8) break;
    }
    if (!pages.length) pages.push(['...', '', '']);
    return pages;
  }

  const CONTROLS_TEXT = '';

  function makeTextRow(text, fontMap, bgWord, startCol) {
    const bytes = new Uint8Array(64);
    const col = startCol || 0;
    const s = cleanUpper(text || '', 32 - col);
    for (let i = 0; i < 32; i++) {
      const ch = (i >= col && i - col < s.length) ? s.charAt(i - col) : ' ';
      const code = ch.charCodeAt(0);
      const w = (code >= 33 && code < 127 && fontMap[code]) ? fontMap[code] : bgWord;
      bytes[i * 2] = w & 255;
      bytes[i * 2 + 1] = (w >> 8) & 255;
    }
    return bytes;
  }

  function makeDialogueBlock(name, text, fontMap, uiDark, uiTop, uiBottom, promptBg) {
    const pages = wrapDialoguePages(text);
    const promptOffset = 4 + pages.length * 384;
    const bytes = new Uint8Array(promptOffset + 64);
    bytes[0] = pages.length;
    const cleanName = cleanUpper(name || 'VILLAGER', 30);
    pages.forEach((lines, p) => {
      const tm = new Uint16Array(192);
      tm.fill(uiDark);
      for (let c = 0; c < 32; c++) { tm[c] = uiTop; tm[5 * 32 + c] = uiBottom; }
      const putRow = (row, str) => {
        for (let i = 0; i < 30; i++) {
          const ch = str.charAt(i) || ' ';
          const code = ch.charCodeAt(0);
          const w = (code >= 33 && code < 127 && fontMap[code]) ? fontMap[code] : uiDark;
          tm[row * 32 + 1 + i] = w;
        }
      };
      putRow(1, cleanName);
      putRow(2, lines[0]);
      putRow(3, lines[1]);
      putRow(4, lines[2]);
      const off = 4 + p * 384;
      for (let i = 0; i < 192; i++) {
        bytes[off + i * 2] = tm[i] & 255;
        bytes[off + i * 2 + 1] = (tm[i] >> 8) & 255;
      }
    });
    const prompt = makeTextRow('B/Y TALK: ' + cleanUpper(name || 'VILLAGER', 12), fontMap, promptBg || uiDark, 10);
    bytes.set(prompt, promptOffset);
    return { bytes, promptOffset };
  }

  function makeShopPanelBlock(fontMap, uiDark, uiTop, uiBottom, sel) {
    const rows = 24;
    const tm = new Uint16Array(rows * 32);
    tm.fill(uiDark);
    for (let c = 0; c < 32; c++) { tm[c] = uiTop; tm[(rows - 1) * 32 + c] = uiBottom; }
    const putRow = (row, str) => {
      const s = cleanUpper(str || '', 30);
      for (let i = 0; i < 30; i++) {
        const ch = s.charAt(i) || ' ';
        const code = ch.charCodeAt(0);
        const w = (code >= 33 && code < 127 && fontMap[code]) ? fontMap[code] : uiDark;
        tm[row * 32 + 1 + i] = w;
      }
    };
    const wareRow = (name, price, selected) => {
      const line = new Array(30).fill(' ');
      if (selected) line[1] = '>';
      for (let i = 0; i < name.length && 3 + i < 24; i++) line[3 + i] = name.charAt(i);
      const ps = String(price);
      for (let i = 0; i < ps.length; i++) line[28 - ps.length + i] = ps.charAt(i);
      return line.join('');
    };
    const center = (text) => {
      const s = cleanUpper(text, 30);
      const pad = Math.max(0, Math.floor((30 - s.length) / 2));
      return ' '.repeat(pad) + s;
    };
    putRow(2, center('VILLAGE SHOP'));
    putRow(5, wareRow('HEART', 10, sel === 0));
    putRow(7, wareRow('RED KEY', 20, sel === 1));
    putRow(9, wareRow('MANA POTION', 15, sel === 2));
    putRow(11, wareRow('MAP CHARM', 30, sel === 3));
    putRow(15, center('D-PAD UP/DOWN SELECT'));
    putRow(17, center('B/Y BUY   A/START LEAVE'));
    const bytes = new Uint8Array(rows * 32 * 2);
    for (let i = 0; i < tm.length; i++) { bytes[i * 2] = tm[i] & 255; bytes[i * 2 + 1] = (tm[i] >> 8) & 255; }
    return bytes;
  }

  function makeMapPanelBlock(project, ordered, areaIdx, ui) {
    const rows = 24;
    const tm = new Uint16Array(rows * 32);
    tm.fill(ui.uiDark);
    for (let c = 0; c < 32; c++) { tm[c] = ui.uiTop; tm[(rows - 1) * 32 + c] = ui.uiBottom; }
    const put = (row, text, col) => {
      const s = cleanUpper(text || '', 30);
      for (let i = 0; i < s.length && col + i < 31; i++) {
        const code = s.charCodeAt(i);
        const w = (code >= 33 && code < 127 && ui.fontMap[code]) ? ui.fontMap[code] : ui.uiDark;
        tm[row * 32 + col + i] = w;
      }
    };
    const centered = (row, text) => {
      const s = cleanUpper(text || '', 30);
      const col = 1 + Math.max(0, Math.floor((30 - s.length) / 2));
      put(row, s, col);
    };
    centered(1, 'WORLD MAP');
    for (let c = 0; c < 16; c++) put(3, String.fromCharCode(65 + c), c * 2);
    const sections = project.sections || {};
    const curKey = ordered[areaIdx];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 16; c++) {
        const key = c + ',' + r;
        if (!sections[key]) continue;
        const tiles = key === curKey ? ui.mapCur : ui.mapCell;
        const tr = 4 + r * 2, tc = c * 2;
        tm[tr * 32 + tc] = tiles[0]; tm[tr * 32 + tc + 1] = tiles[1];
        tm[(tr + 1) * 32 + tc] = tiles[2]; tm[(tr + 1) * 32 + tc + 1] = tiles[3];
      }
    }
    centered(20, 'BLUE: ROOM  GOLD: YOU');
    const [cx, cy] = curKey.split(',').map(Number);
    const curName = sections[curKey] && sections[curKey].name ? sections[curKey].name : '';
    centered(21, 'YOU ARE HERE: ' + String.fromCharCode(65 + cx) + (cy + 1) + ' ' + curName);
    centered(22, 'SELECT OR B: CLOSE MAP');
    const bytes = new Uint8Array(rows * 32 * 2);
    for (let i = 0; i < tm.length; i++) { bytes[i * 2] = tm[i] & 255; bytes[i * 2 + 1] = (tm[i] >> 8) & 255; }
    return bytes;
  }

  function makeJournalPanelBlock(project, ordered, ui) {
    const rows = 24;
    const tm = new Uint16Array(rows * 32);
    tm.fill(ui.uiDark);
    for (let c = 0; c < 32; c++) { tm[c] = ui.uiTop; tm[(rows - 1) * 32 + c] = ui.uiBottom; }
    const put = (row, text, col) => {
      const s = cleanUpper(text || '', 30);
      for (let i = 0; i < s.length && col + i < 31; i++) {
        const code = s.charCodeAt(i);
        const w = (code >= 33 && code < 127 && ui.fontMap[code]) ? ui.fontMap[code] : ui.uiDark;
        tm[row * 32 + col + i] = w;
      }
    };
    const centered = (row, text) => {
      const s = cleanUpper(text || '', 30);
      const col = 1 + Math.max(0, Math.floor((30 - s.length) / 2));
      put(row, s, col);
    };
    const hasBoss = ordered.some((k) => ((project.sections[k] && project.sections[k].entities) || []).some((e) => e && e.type === 'boss'));
    centered(1, 'JOURNAL');
    put(3, 'QUEST', 1);
    put(4, hasBoss ? 'DEFEAT THE BOSSES' : 'EXPLORE THE WORLD', 1);
    put(5, 'AREAS VISITED', 1);
    put(5, '/' + String(ordered.length).padStart(2, '0'), 19);
    put(6, 'CLUES HEARD', 1);
    put(7, 'RUPEES', 1);
    put(9, 'ITEMS', 1);
    put(9, 'KEY ITEMS', 16);
    put(12, 'KEYS', 1);
    put(15, 'MATCHING KEYS UNLOCK DOORS', 1);
    put(16, 'BOSS KEY OPENS BOSS DOORS', 1);
    put(17, 'TALK TO VILLAGERS FOR CLUES', 1);
    centered(20, 'B/Y SWORD  X ITEM  A SHIELD');
    centered(21, 'SELECT: MAP  START: CLOSE');
    const bytes = new Uint8Array(rows * 32 * 2);
    for (let i = 0; i < tm.length; i++) { bytes[i * 2] = tm[i] & 255; bytes[i * 2 + 1] = (tm[i] >> 8) & 255; }
    return bytes;
  }

  const ITEM_GET_NAMES = {
    1: 'Watering Can', 2: 'Bow and Arrow', 3: 'Boomerang', 4: 'Axe', 5: 'Pickaxe', 6: 'Bomb',
    7: 'Magic Fireball', 9: 'Lantern', 0x0A: 'Boss Key', 0x0E: 'Magic Compass'
  };

  function makeItemGetPanelBlock(ui, name) {
    const rows = 24;
    const tm = new Uint16Array(rows * 32);
    tm.fill(ui.uiDark);
    const b = ui.itemBorder;
    const drawBox = (r0, r1, c0, c1) => {
      for (let c = c0 + 1; c < c1; c++) { tm[r0 * 32 + c] = b[1]; tm[r1 * 32 + c] = b[6]; }
      for (let r = r0 + 1; r < r1; r++) { tm[r * 32 + c0] = b[3]; tm[r * 32 + c1] = b[4]; }
      tm[r0 * 32 + c0] = b[0]; tm[r0 * 32 + c1] = b[2];
      tm[r1 * 32 + c0] = b[5]; tm[r1 * 32 + c1] = b[7];
    };
    const putRow = (row, text) => {
      const s = cleanUpper(text || '', 28);
      const col = 2 + Math.max(0, Math.floor((28 - s.length) / 2));
      for (let i = 0; i < s.length && col + i < 30; i++) {
        const code = s.charCodeAt(i);
        const w = (code >= 33 && code < 127 && ui.fontMap[code]) ? ui.fontMap[code] : ui.uiDark;
        tm[row * 32 + col + i] = w;
      }
    };
    drawBox(4, 18, 1, 30);
    drawBox(8, 11, 14, 17);
    putRow(6, 'YOU GOT THE ' + name + '!');
    putRow(14, 'PRESS A OR B: CONTINUE');
    const bytes = new Uint8Array(rows * 32 * 2);
    for (let i = 0; i < tm.length; i++) { bytes[i * 2] = tm[i] & 255; bytes[i * 2 + 1] = (tm[i] >> 8) & 255; }
    return bytes;
  }

  function makeAreaTilemap(project, sectionKey, world) {
    const tm = new Uint16Array(1024);
    const hud = world.hudRowWords;
    tm.fill(hud[3]);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 32; c++) tm[r * 32 + c] = hud[r];
    }
    const keys = world.cellKeys && world.cellKeys[sectionKey];
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 16; c++) {
        const key = (keys && keys[r * 16 + c]) || 'grass';
        const e = world.entryMap.get(key) || world.entryMap.get('grass');
        if (!e) continue;
        const br = 4 + r * 2, bc = c * 2;
        tm[br * 32 + bc] = e[0];
        tm[br * 32 + bc + 1] = e[1];
        tm[(br + 1) * 32 + bc] = e[2];
        tm[(br + 1) * 32 + bc + 1] = e[3];
      }
    }
    const bytes = new Uint8Array(2048);
    for (let i = 0; i < 1024; i++) {
      bytes[i * 2] = tm[i] & 255;
      bytes[i * 2 + 1] = (tm[i] >> 8) & 255;
    }
    return bytes;
  }

  /* --------------------------------------------- weather & darkness data */
  function makeWeatherBlob() {
    // 9 4bpp 8x8 tiles: 0 blank, 1-4 rain, 5-8 snow
    function tileFromPoints(points) {
      const px = new Uint8Array(64);
      for (const p of points) {
        if (p[0] >= 0 && p[0] < 8 && p[1] >= 0 && p[1] < 8) px[p[1] * 8 + p[0]] = p[2] || 4;
      }
      return packTile4bpp(px);
    }
    const tiles = [];
    tiles.push(new Uint8Array(32));
    const rainShapes = [
      [[4, 0, 4], [4, 1, 4], [4, 2, 4], [3, 3, 4], [3, 4, 4], [3, 5, 1]],
      [[5, 1, 4], [5, 2, 4], [5, 3, 4], [4, 4, 4], [4, 5, 4], [4, 6, 1]],
      [[3, 0, 4], [3, 1, 4], [2, 2, 4], [2, 3, 4], [2, 4, 4], [2, 5, 1]],
      [[1, 6, 4], [2, 6, 1], [3, 6, 4], [5, 2, 4], [4, 3, 1]]
    ];
    for (const sh of rainShapes) tiles.push(tileFromPoints(sh));
    const snowShapes = [
      [[3, 3, 1], [4, 4, 4]],
      [[4, 2, 1], [3, 3, 4], [2, 4, 1]],
      [[1, 5, 1], [6, 2, 4]],
      [[3, 2, 4], [2, 3, 4], [4, 3, 1], [3, 4, 4]]
    ];
    for (const sh of snowShapes) tiles.push(tileFromPoints(sh));
    function makeMap(kind) {
      const bytes = new Uint8Array(2048);
      let seed = kind === 'rain' ? 0x1234567 : 0x7654321;
      const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const density = kind === 'rain' ? 0.115 : 0.10;
      for (let i = 0; i < 1024; i++) {
        let word = 0;
        if (rnd() < density) {
          const tid = kind === 'rain' ? 1 + Math.floor(rnd() * 4) : 5 + Math.floor(rnd() * 4);
          word = tid | (7 << 10) | 0x2000;
        }
        bytes[i * 2] = word & 255;
        bytes[i * 2 + 1] = (word >> 8) & 255;
      }
      return bytes;
    }
    const blob = new Uint8Array(0x120 + 0x800 + 0x800);
    tiles.forEach((t, i) => blob.set(t, i * 32));
    blob.set(makeMap('rain'), 0x120);
    blob.set(makeMap('snow'), 0x920);
    return blob;
  }
  function makeLightProfile(radius) {
    const arr = new Uint8Array(radius + 1);
    for (let dy = 0; dy <= radius; dy++) arr[dy] = Math.floor(Math.sqrt(radius * radius - dy * dy)) & 255;
    return arr;
  }
  function makeSnowSwayTable() {
    const arr = new Uint8Array(128);
    for (let i = 0; i < 128; i++) arr[i] = Math.round(7.5 + 7.5 * Math.sin((i / 128) * Math.PI * 2));
    return arr;
  }

  function staticSpriteKey(e) {
    if (!e || !e.type) return null;
    const D = SGB.Data || {};
    if (e.type === 'shop') return 'shop';
    if (e.type === 'chest') return 'chest';
    if (e.type === 'warp') return 'warp';
    if (e.type === 'rupee') return 'rupee:' + (D.RUPEE_KINDS && D.RUPEE_KINDS[e.kind] ? e.kind : 'green');
    if (e.type === 'key') return 'key:' + (D.KEYS && D.KEYS[e.kind] ? e.kind : 'yellow');
    if (['heartpiece', 'fireball', 'potion', 'lantern', 'bosskey', 'compass', 'wateringcan', 'bow', 'boomerang',
      'axe', 'pickaxe', 'bomb', 'spring', 'sapling', 'stoneblock'].indexOf(e.type) >= 0) return e.type;
    if (e.type === 'plate') return 'plate:' + (D.KEYS && D.KEYS[e.kind] ? e.kind : 'red');
    if (e.type === 'switch') return 'switch:' + (D.KEYS && D.KEYS[e.kind] ? e.kind : 'red');
    return null;
  }
  function isPickupType(t) {
    return ['rupee', 'key', 'heartpiece', 'fireball', 'potion', 'lantern', 'bosskey', 'compass', 'wateringcan',
      'bow', 'boomerang', 'axe', 'pickaxe', 'bomb'].indexOf(t) >= 0;
  }
  const ITEM_PICKUP_CODE = { wateringcan: 1, bow: 2, boomerang: 3, axe: 4, pickaxe: 5, bomb: 6 };
  const EFFECT_PICKUP_CODE = { fireball: 7, potion: 8, lantern: 9, bosskey: 10, compass: 0x0E };

  /* ------------------------------------------------ SPC700 music + SFX driver */
  const APU_BLOB_LEN = 0x1C00;
  const SFX_SLOTS = [
    'sword_swing', 'sword_hit', 'sword_beam', 'shield_block',
    'hurt', 'enemy_hit', 'enemy_shot', 'enemy_die',
    'boss_hit', 'boss_die', 'talk', 'pickup', 'rupee', 'menu', 'locked', 'warp',
    'mana_refill', 'fireball_cast', 'fireball_hit',
    'bow_shoot', 'arrow_hit', 'boomerang_throw', 'boomerang_hit',
    'chop', 'rock_break', 'bomb_boom', 'chest_open'
  ];
  const sfxCmdFor = (id) => 0x80 + Math.max(0, SFX_SLOTS.indexOf(id));
  const NOISE_CLOCKS = [
    0, 16, 21, 25, 31, 42, 50, 63, 83, 100, 125, 167, 200, 250, 333, 400,
    500, 667, 800, 1000, 1300, 1600, 2000, 2700, 3200, 4000, 5300, 6400, 8000, 10700, 16000, 32000
  ];
  function noiseClockFor(freq) {
    let best = 24, bd = Infinity;
    for (let i = 0; i < NOISE_CLOCKS.length; i++) {
      const d = Math.abs(Math.log((NOISE_CLOCKS[i] + 1) / (freq + 1)));
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function SpcAsm(origin) {
    this.origin = origin; this.b = []; this.labels = {}; this.fix = [];
  }
  SpcAsm.prototype.pc = function () { return this.origin + this.b.length; };
  SpcAsm.prototype.emit = function () { for (let i = 0; i < arguments.length; i++) this.b.push(arguments[i] & 255); };
  SpcAsm.prototype.label = function (n) { this.labels[n] = this.pc(); };
  SpcAsm.prototype.rel = function (op, label) {
    this.emit(op, 0);
    this.fix.push({ rel: true, at: this.b.length - 1, label });
  };
  SpcAsm.prototype.absFix = function (op, label) {
    this.emit(op, 0, 0);
    this.fix.push({ rel: false, at: this.b.length - 2, label });
  };
  SpcAsm.prototype.resolve = function () {
    for (const f of this.fix) {
      const target = this.labels[f.label];
      if (target === undefined) throw new Error('SPC asm: missing label ' + f.label);
      if (f.rel) {
        const off = target - (this.origin + f.at + 1);
        if (off < -128 || off > 127) throw new Error('SPC asm: branch out of range for ' + f.label + ' (' + off + ')');
        this.b[f.at] = off & 255;
      } else {
        this.b[f.at] = target & 255;
        this.b[f.at + 1] = (target >> 8) & 255;
      }
    }
    return new Uint8Array(this.b);
  };
  SpcAsm.prototype.mov_a_imm = function (v) { this.emit(0xE8, v); };
  SpcAsm.prototype.mov_x_imm = function (v) { this.emit(0xCD, v); };
  SpcAsm.prototype.mov_y_imm = function (v) { this.emit(0x8D, v); };
  SpcAsm.prototype.mov_dp_imm = function (dp, v) { this.emit(0x8F, v, dp); };
  SpcAsm.prototype.mov_a_dp = function (dp) { this.emit(0xE4, dp); };
  SpcAsm.prototype.mov_dp_a = function (dp) { this.emit(0xC4, dp); };
  SpcAsm.prototype.mov_x_dp = function (dp) { this.emit(0xF8, dp); };
  SpcAsm.prototype.mov_y_dp = function (dp) { this.emit(0xEB, dp); };
  SpcAsm.prototype.mov_dp_x = function (dp) { this.emit(0xD8, dp); };
  SpcAsm.prototype.mov_x_a = function () { this.emit(0x5D); };
  SpcAsm.prototype.mov_a_x = function () { this.emit(0x7D); };
  SpcAsm.prototype.mov_y_a = function () { this.emit(0xFD); };
  SpcAsm.prototype.mov_a_y = function () { this.emit(0xDD); };
  SpcAsm.prototype.mov_a_absx = function (addr) { this.emit(0xF5, addr & 255, (addr >> 8) & 255); };
  SpcAsm.prototype.mov_a_indy = function (dp) { this.emit(0xF7, dp); };
  SpcAsm.prototype.mov_indx_a = function () { this.emit(0xC6); };
  SpcAsm.prototype.movw_ya_dp = function (dp) { this.emit(0xBA, dp); };
  SpcAsm.prototype.movw_dp_ya = function (dp) { this.emit(0xDA, dp); };
  SpcAsm.prototype.addw_ya_dp = function (dp) { this.emit(0x7A, dp); };
  SpcAsm.prototype.decw_dp = function (dp) { this.emit(0x1A, dp); };
  SpcAsm.prototype.cmp_a_imm = function (v) { this.emit(0x68, v); };
  SpcAsm.prototype.cmp_a_dp = function (dp) { this.emit(0x64, dp); };
  SpcAsm.prototype.or_a_imm = function (v) { this.emit(0x08, v); };
  SpcAsm.prototype.and_a_imm = function (v) { this.emit(0x28, v); };
  SpcAsm.prototype.or_a_dp = function (dp) { this.emit(0x04, dp); };
  SpcAsm.prototype.inc_a = function () { this.emit(0xBC); };
  SpcAsm.prototype.dec_a = function () { this.emit(0x9C); };
  SpcAsm.prototype.inc_x = function () { this.emit(0x3D); };
  SpcAsm.prototype.dec_x = function () { this.emit(0x1D); };
  SpcAsm.prototype.inc_y = function () { this.emit(0xFC); };
  SpcAsm.prototype.dec_y = function () { this.emit(0xDC); };
  SpcAsm.prototype.dec_dp = function (dp) { this.emit(0x8B, dp); };
  SpcAsm.prototype.asl_a = function () { this.emit(0x1C); };
  SpcAsm.prototype.asl_dp = function (dp) { this.emit(0x0B, dp); };
  SpcAsm.prototype.rol_dp = function (dp) { this.emit(0x2B, dp); };
  SpcAsm.prototype.nop = function () { this.emit(0x00); };
  SpcAsm.prototype.clrp = function () { this.emit(0x20); };
  SpcAsm.prototype.di = function () { this.emit(0xC0); };
  SpcAsm.prototype.mov_sp_x = function () { this.emit(0xBD); };
  SpcAsm.prototype.ret = function () { this.emit(0x6F); };
  SpcAsm.prototype.call = function (label) { this.absFix(0x3F, label); };
  SpcAsm.prototype.jmp = function (label) { this.absFix(0x5F, label); };
  SpcAsm.prototype.bra = function (l) { this.rel(0x2F, l); };
  SpcAsm.prototype.beq = function (l) { this.rel(0xF0, l); };
  SpcAsm.prototype.bne = function (l) { this.rel(0xD0, l); };
  SpcAsm.prototype.bcs = function (l) { this.rel(0xB0, l); };
  SpcAsm.prototype.bcc = function (l) { this.rel(0x90, l); };

  function noteToMidi(tok) {
    const m = /^([A-G])([#b]?)([0-7])$/.exec(String(tok || ''));
    if (!m) return -1;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    return base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
  }
  function spcWaveIndex(w) {
    if (w === 'pulse') return 1;
    if (w === 'pulse12') return 2;
    if (w === 'triangle') return 3;
    if (w === 'sawtooth') return 4;
    return 0;
  }
  function spcWaveform(kind) {
    const vals = [];
    for (let i = 0; i < 32; i++) {
      let v = 0;
      if (kind === 'square') v = i < 16 ? 7 : -7;
      else if (kind === 'pulse25') v = i < 8 ? 7 : -7;
      else if (kind === 'pulse12') v = i < 4 ? 7 : -7;
      else if (kind === 'triangle') { const t = i < 16 ? i : 31 - i; v = Math.round((t / 15) * 14 - 7); }
      else if (kind === 'saw') v = Math.round((i / 31) * 14 - 7);
      vals.push(Math.max(-8, Math.min(7, v)));
    }
    return vals;
  }
  function buildSpcDriver() {
    const s = new SpcAsm(0x0200);
    function dw(reg, val) { s.mov_dp_imm(0xF2, reg); s.mov_dp_imm(0xF3, val); }
    s.clrp();
    s.mov_x_imm(0xEF);
    s.mov_sp_x();
    s.di();
    s.mov_a_imm(0);
    s.mov_dp_a(0x00);
    s.mov_x_imm(0x3F);
    s.label('clr');
    s.mov_indx_a();
    s.dec_x();
    s.bne('clr');
    dw(0x6C, 0x20);
    dw(0x0C, 0x60);
    dw(0x1C, 0x60);
    dw(0x2C, 0x00);
    dw(0x3C, 0x00);
    dw(0x0D, 0x00);
    dw(0x4D, 0x00);
    dw(0x2D, 0x00);
    dw(0x3D, 0x04);
    dw(0x5D, 0x0A);
    dw(0x6D, 0x00);
    dw(0x7D, 0x00);
    dw(0x5C, 0x0F);
    dw(0x4C, 0x00);
    for (let v = 0; v < 4; v++) {
      const base = v << 4;
      for (let r = 0; r < 7; r++) dw(base + r, 0x00);
      dw(base + 7, 0x7F);
    }
    dw(0x6C, 0x3C);
    s.mov_dp_imm(0xFA, 0x07);
    s.mov_dp_imm(0xF1, 0x01);
    s.mov_a_dp(0xF4);
    s.mov_dp_a(0x08);
    s.mov_dp_imm(0xF7, 0x5A);
    s.bra('main');

    s.label('main');
    s.mov_a_dp(0xF4);
    s.cmp_a_dp(0x08);
    s.beq('mainNoCmd');
    s.mov_dp_a(0x08);
    s.mov_a_dp(0xF5);
    s.cmp_a_imm(0xFF);
    s.beq('cmdStop');
    s.cmp_a_imm(0x80);
    s.bcs('cmdSfx');
    s.cmp_a_imm(32);
    s.bcs('mainNoCmd');
    s.call('startTune');
    s.bra('mainNoCmd');
    s.label('cmdSfx');
    s.and_a_imm(0x1F);
    s.call('startSfx');
    s.bra('mainNoCmd');
    s.label('cmdStop');
    s.call('stopAll');
    s.label('mainNoCmd');
    s.mov_a_dp(0xFD);
    s.beq('main');
    s.mov_dp_a(0x09);
    s.label('tickLoop');
    s.call('doTick');
    s.dec_dp(0x09);
    s.bne('tickLoop');
    s.jmp('main');

    s.label('startTune');
    s.mov_dp_a(0x20);
    s.mov_a_imm(0);
    s.mov_dp_a(0x21);
    s.mov_x_imm(9);
    s.label('stShift');
    s.asl_dp(0x20);
    s.rol_dp(0x21);
    s.dec_x();
    s.bne('stShift');
    s.mov_a_imm(0x00);
    s.mov_y_imm(0x0C);
    s.addw_ya_dp(0x20);
    s.movw_dp_ya(0x05);
    s.mov_y_imm(0);
    s.mov_a_indy(0x05);
    s.mov_dp_a(0x07);
    s.mov_a_imm(0);
    s.mov_dp_a(0x02);
    s.mov_dp_a(0x10); s.mov_dp_a(0x11);
    s.mov_dp_a(0x12); s.mov_dp_a(0x13);
    s.mov_dp_a(0x14); s.mov_dp_a(0x15);
    s.mov_a_imm(1);
    s.mov_dp_a(0x00);
    dw(0x5C, 0x07);
    dw(0x6C, 0x3C);
    s.call('nextStep');
    s.ret();

    s.label('stopAll');
    s.mov_a_imm(0);
    s.mov_dp_a(0x00);
    s.mov_dp_a(0x03); s.mov_dp_a(0x04);
    s.mov_dp_a(0x10); s.mov_dp_a(0x11);
    s.mov_dp_a(0x12); s.mov_dp_a(0x13);
    s.mov_dp_a(0x14); s.mov_dp_a(0x15);
    dw(0x5C, 0x07);
    s.ret();

    s.label('startSfx');
    s.mov_dp_a(0x20);
    s.mov_a_imm(0); s.mov_dp_a(0x21);
    s.asl_dp(0x20); s.rol_dp(0x21);
    s.asl_dp(0x20); s.rol_dp(0x21);
    s.asl_dp(0x20); s.rol_dp(0x21);
    s.asl_dp(0x20); s.rol_dp(0x21);
    s.mov_a_imm(0); s.mov_y_imm(0x1C);
    s.addw_ya_dp(0x20);
    s.movw_dp_ya(0x0A);
    s.mov_y_imm(0); s.mov_a_indy(0x0A); s.mov_dp_a(0x37);
    s.mov_y_imm(1); s.mov_a_indy(0x0A); s.mov_dp_a(0x38);
    s.mov_y_imm(2); s.mov_a_indy(0x0A); s.mov_dp_a(0x31);
    s.mov_y_imm(3); s.mov_a_indy(0x0A); s.mov_dp_a(0x32);
    s.mov_y_imm(4); s.mov_a_indy(0x0A); s.mov_dp_a(0x35);
    s.mov_y_imm(5); s.mov_a_indy(0x0A); s.mov_dp_a(0x36);
    s.mov_y_imm(6); s.mov_a_indy(0x0A); s.mov_dp_a(0x33);
    s.mov_y_imm(7); s.mov_a_indy(0x0A); s.mov_dp_a(0x34);
    s.mov_y_imm(8); s.mov_a_indy(0x0A); s.mov_dp_a(0x2F);
    s.mov_a_dp(0x37); s.and_a_imm(0x01); s.beq('sfxTone');
    s.mov_dp_imm(0xF2, 0x3D); s.mov_dp_imm(0xF3, 0x0C);
    s.mov_a_dp(0x2F); s.or_a_imm(0x20); s.mov_dp_a(0x2F);
    s.mov_dp_imm(0xF2, 0x6C); s.mov_a_dp(0x2F); s.mov_dp_a(0xF3);
    s.bra('sfxWrite');
    s.label('sfxTone');
    s.mov_dp_imm(0xF2, 0x3D); s.mov_dp_imm(0xF3, 0x04);
    s.label('sfxWrite');
    s.mov_dp_imm(0xF2, 0x30); s.mov_a_dp(0x38); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x31); s.mov_a_dp(0x38); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x32); s.mov_a_dp(0x35); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x33); s.mov_a_dp(0x36); s.and_a_imm(0x3F); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x34); s.mov_a_imm(0); s.mov_dp_a(0xF3);
    dw(0x5C, 0x00);
    dw(0x4C, 0x08);
    s.mov_a_imm(1); s.mov_dp_a(0x30);
    s.ret();

    s.label('doTick');
    s.mov_a_dp(0x00);
    s.beq('musicDone');
    s.decw_dp(0x03);
    s.bne('tickTimers');
    s.call('nextStep');
    s.label('tickTimers');
    s.mov_a_dp(0x10); s.or_a_dp(0x11); s.beq('tm1');
    s.decw_dp(0x10); s.bne('tm1');
    dw(0x5C, 0x01);
    s.label('tm1');
    s.mov_a_dp(0x12); s.or_a_dp(0x13); s.beq('tm2');
    s.decw_dp(0x12); s.bne('tm2');
    dw(0x5C, 0x02);
    s.label('tm2');
    s.mov_a_dp(0x14); s.or_a_dp(0x15); s.beq('musicDone');
    s.decw_dp(0x14); s.bne('musicDone');
    dw(0x5C, 0x04);
    s.label('musicDone');
    s.mov_a_dp(0x30);
    s.beq('tickEnd');
    s.decw_dp(0x31);
    s.bne('sfxAlive');
    dw(0x5C, 0x08);
    s.mov_dp_imm(0xF2, 0x30); s.mov_dp_imm(0xF3, 0x00);
    s.mov_dp_imm(0xF2, 0x31); s.mov_dp_imm(0xF3, 0x00);
    s.mov_a_imm(0); s.mov_dp_a(0x30);
    s.bra('tickEnd');
    s.label('sfxAlive');
    s.mov_a_dp(0x37); s.and_a_imm(0x01); s.bne('tickEnd');
    s.movw_ya_dp(0x35);
    s.addw_ya_dp(0x33);
    s.movw_dp_ya(0x35);
    s.mov_dp_imm(0xF2, 0x32); s.mov_a_dp(0x35); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x33); s.mov_a_dp(0x36); s.and_a_imm(0x3F); s.mov_dp_a(0xF3);
    s.label('tickEnd');
    s.ret();

    s.label('nextStep');
    dw(0x5C, 0x00);
    s.mov_y_imm(1); s.mov_a_indy(0x05); s.mov_dp_a(0x03);
    s.mov_y_imm(2); s.mov_a_indy(0x05); s.mov_dp_a(0x04);
    s.mov_a_imm(0x04); s.mov_dp_a(0x22); s.mov_a_imm(0); s.mov_dp_a(0x23);
    s.mov_a_imm(0); s.mov_dp_a(0x25);
    s.call('trigCh');
    s.mov_a_imm(0x86); s.mov_dp_a(0x22); s.mov_a_imm(0); s.mov_dp_a(0x23);
    s.mov_a_imm(1); s.mov_dp_a(0x25);
    s.call('trigCh');
    s.mov_a_imm(0x08); s.mov_dp_a(0x22); s.mov_a_imm(0x01); s.mov_dp_a(0x23);
    s.mov_a_imm(2); s.mov_dp_a(0x25);
    s.call('trigCh');
    s.mov_a_dp(0x02);
    s.inc_a();
    s.cmp_a_dp(0x07);
    s.bcc('nsOk');
    s.mov_a_imm(0);
    s.label('nsOk');
    s.mov_dp_a(0x02);
    s.ret();

    s.label('trigCh');
    s.movw_ya_dp(0x05);
    s.addw_ya_dp(0x22);
    s.movw_dp_ya(0x0A);
    s.mov_y_dp(0x02);
    s.inc_y();
    s.inc_y();
    s.mov_a_indy(0x0A);
    s.bne('trigHasNote');
    s.ret();
    s.label('trigHasNote');
    s.mov_dp_a(0x28);
    s.mov_y_imm(0);
    s.mov_a_indy(0x0A);
    s.mov_dp_a(0x26);
    s.mov_y_imm(1);
    s.mov_a_indy(0x0A);
    s.mov_dp_a(0x27);
    s.mov_a_dp(0x25);
    s.asl_a(); s.asl_a(); s.asl_a(); s.asl_a();
    s.mov_dp_a(0x29);
    s.mov_a_dp(0x25);
    s.cmp_a_imm(2);
    s.beq('trigDrum');
    s.mov_x_dp(0x28);
    s.mov_a_absx(0x0800);
    s.mov_dp_a(0x2A);
    s.mov_a_absx(0x0900);
    s.mov_dp_a(0x2B);
    s.mov_a_dp(0x29); s.or_a_imm(2); s.mov_dp_a(0xF2);
    s.mov_a_dp(0x2A); s.mov_dp_a(0xF3);
    s.mov_a_dp(0x29); s.or_a_imm(3); s.mov_dp_a(0xF2);
    s.mov_a_dp(0x2B); s.mov_dp_a(0xF3);
    s.mov_a_dp(0x29); s.or_a_imm(4); s.mov_dp_a(0xF2);
    s.mov_a_dp(0x26); s.mov_dp_a(0xF3);
    s.mov_a_dp(0x29); s.or_a_imm(0); s.mov_dp_a(0xF2);
    s.mov_a_dp(0x27); s.mov_dp_a(0xF3);
    s.mov_a_dp(0x29); s.or_a_imm(1); s.mov_dp_a(0xF2);
    s.mov_a_dp(0x27); s.mov_dp_a(0xF3);
    s.mov_a_dp(0x25);
    s.bne('mMask1');
    s.mov_a_imm(1);
    s.bra('mSetMask');
    s.label('mMask1');
    s.mov_a_imm(2);
    s.label('mSetMask');
    s.mov_dp_a(0x2C);
    s.mov_dp_imm(0xF2, 0x4C);
    s.mov_a_dp(0x2C);
    s.mov_dp_a(0xF3);
    s.nop(); s.nop(); s.nop();
    s.mov_a_dp(0x25);
    s.beq('mTimer0');
    s.movw_ya_dp(0x03);
    s.addw_ya_dp(0x03);
    s.movw_dp_ya(0x12);
    s.ret();
    s.label('mTimer0');
    s.movw_ya_dp(0x03);
    s.movw_dp_ya(0x10);
    s.ret();

    s.label('trigDrum');
    s.mov_a_dp(0x28);
    s.cmp_a_imm(1);
    s.beq('dKick');
    s.cmp_a_imm(2);
    s.beq('dSnare');
    s.cmp_a_imm(3);
    s.beq('dHat');
    s.bra('dCrash');
    s.label('dKick');
    s.mov_a_imm(0x34); s.mov_dp_a(0x2D);
    s.mov_a_imm(0x44); s.mov_dp_a(0x27);
    s.mov_a_imm(110); s.mov_dp_a(0x2E);
    s.bra('dSet');
    s.label('dSnare');
    s.mov_a_imm(0x38); s.mov_dp_a(0x2D);
    s.mov_a_imm(0x38); s.mov_dp_a(0x27);
    s.mov_a_imm(70); s.mov_dp_a(0x2E);
    s.bra('dSet');
    s.label('dHat');
    s.mov_a_imm(0x3D); s.mov_dp_a(0x2D);
    s.mov_a_imm(0x28); s.mov_dp_a(0x27);
    s.mov_a_imm(40); s.mov_dp_a(0x2E);
    s.bra('dSet');
    s.label('dCrash');
    s.mov_a_imm(0x3B); s.mov_dp_a(0x2D);
    s.mov_a_imm(0x3C); s.mov_dp_a(0x27);
    s.mov_a_imm(220); s.mov_dp_a(0x2E);
    s.label('dSet');
    s.mov_dp_imm(0xF2, 0x6C);
    s.mov_a_dp(0x2D);
    s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x24); s.mov_a_imm(0); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x22); s.mov_a_imm(0); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x23); s.mov_a_imm(0x10); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x20); s.mov_a_dp(0x27); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x21); s.mov_a_dp(0x27); s.mov_dp_a(0xF3);
    s.mov_dp_imm(0xF2, 0x4C); s.mov_a_imm(4); s.mov_dp_a(0xF3);
    s.nop(); s.nop(); s.nop();
    s.mov_a_dp(0x2E); s.mov_dp_a(0x14);
    s.mov_a_imm(0); s.mov_dp_a(0x15);
    s.ret();

    const code = s.resolve();
    if (code.length > 0x0600) throw new Error('SPC700 driver too large (' + code.length + ' bytes)');
    return code;
  }
  function buildMusicBlob(project) {
    const blob = new Uint8Array(APU_BLOB_LEN);
    const driver = buildSpcDriver();
    blob.set(driver, 0);
    for (let code = 1; code <= 128; code++) {
      const freq = 440 * Math.pow(2, ((code - 1) - 69) / 12);
      let p = Math.round(freq * 4096 / 1000);
      p = Math.max(0, Math.min(0x3FFF, p));
      blob[0x0600 + code] = p & 255;
      blob[0x0700 + code] = (p >> 8) & 255;
    }
    const waves = ['square', 'pulse25', 'pulse12', 'triangle', 'saw'];
    waves.forEach((kind, i) => {
      const vals = spcWaveform(kind);
      const sampleAddr = 0x0B00 + i * 0x20;
      const dirOff = 0x0800 + i * 4;
      blob[dirOff] = sampleAddr & 255;
      blob[dirOff + 1] = (sampleAddr >> 8) & 255;
      blob[dirOff + 2] = sampleAddr & 255;
      blob[dirOff + 3] = (sampleAddr >> 8) & 255;
      const smpOff = 0x0900 + i * 0x20;
      blob[smpOff] = 0xC2;
      for (let k = 0; k < 8; k++) {
        blob[smpOff + 1 + k] = ((vals[k * 2] & 15) << 4) | (vals[k * 2 + 1] & 15);
      }
      blob[smpOff + 9] = 0xC3;
      for (let k = 0; k < 8; k++) {
        blob[smpOff + 10 + k] = ((vals[16 + k * 2] & 15) << 4) | (vals[16 + k * 2 + 1] & 15);
      }
    });
    const tunes = Array.isArray(project.tunes) ? project.tunes.slice(0, 5) : [];
    tunes.forEach((tune, ti) => {
      if (!tune) return;
      const steps = [16, 32, 64, 128].indexOf(tune.steps) >= 0 ? tune.steps : 32;
      const bpm = Math.max(40, tune.bpm || 120);
      const ticks = Math.max(20, Math.min(2000, Math.round(15000 / bpm)));
      const recOff = 0x0A00 + ti * 512;
      blob[recOff] = steps;
      blob[recOff + 1] = ticks & 255;
      blob[recOff + 2] = (ticks >> 8) & 255;
      for (let c = 0; c < 3; c++) {
        const ch = (tune.channels && tune.channels[c]) || {};
        const base = recOff + 4 + c * 130;
        blob[base] = c === 2 ? 0 : spcWaveIndex(ch.wave);
        const vol = Math.max(0, Math.min(1, ch.volume == null ? 0.6 : ch.volume));
        blob[base + 1] = Math.round(vol * 100);
        const notes = Array.isArray(ch.notes) ? ch.notes : [];
        for (let st = 0; st < steps; st++) {
          const tok = notes[st];
          let code = 0;
          if (tok) {
            if (c === 2) {
              const u = String(tok).toUpperCase();
              code = u === 'K' ? 1 : u === 'S' ? 2 : u === 'H' ? 3 : u === 'C' ? 4 : 0;
            } else {
              const midi = noteToMidi(tok);
              code = (midi >= 0 && midi < 127) ? midi + 1 : 0;
            }
          }
          blob[base + 2 + st] = code;
        }
      }
    });
    // Slot 5: built-in item-get fanfare jingle (rising arpeggio landing on C6).
    {
      const recOff = 0x0A00 + 5 * 512;
      const ticks = 100;
      blob[recOff] = 32;
      blob[recOff + 1] = ticks & 255;
      blob[recOff + 2] = (ticks >> 8) & 255;
      const leadNotes = [[0, 'C5'], [1, 'E5'], [2, 'G5'], [3, 'C6'], [5, 'G5'], [6, 'C6'], [7, 'C6'], [8, 'C6'], [9, 'C6']];
      const bassNotes = [[0, 'C3'], [3, 'G2'], [5, 'C3'], [6, 'C3'], [8, 'C3']];
      for (let c = 0; c < 3; c++) {
        const base = recOff + 4 + c * 130;
        let waveIdx = 0, volByte = 0, list = [];
        if (c === 0) { waveIdx = spcWaveIndex('pulse'); volByte = 72; list = leadNotes; }
        else if (c === 1) { waveIdx = spcWaveIndex('triangle'); volByte = 64; list = bassNotes; }
        blob[base] = waveIdx;
        blob[base + 1] = volByte;
        list.forEach(([step, tok]) => {
          const midi = noteToMidi(tok);
          const code = (midi >= 0 && midi < 127) ? midi + 1 : 0;
          if (step < 128) blob[base + 2 + step] = code;
        });
      }
    }
    const sfxList = Array.isArray(project.sfx) ? project.sfx : [];
    const fallbackSfx = (SGB.Data && SGB.Data.defaultSfx) ? SGB.Data.defaultSfx() : [];
    SFX_SLOTS.forEach((id, i) => {
      const def = sfxList.find((s) => s && s.id === id) || fallbackSfx.find((s) => s && s.id === id) || {};
      const off = 0x1A00 + i * 16;
      const wave = String(def.wave || 'square');
      const isNoise = wave === 'noise';
      const f1 = Number(def.f1) || 440;
      const f2 = Number(def.f2) || f1;
      const dur = Math.max(10, Math.min(1000, Math.round(Number(def.dur) || 80)));
      const vol = Math.max(0.02, Math.min(1, Number(def.vol == null ? 0.3 : def.vol)));
      blob[off] = isNoise ? 1 : 0;
      blob[off + 1] = Math.max(12, Math.min(127, Math.round(vol * 180)));
      blob[off + 2] = dur & 255;
      blob[off + 3] = (dur >> 8) & 255;
      if (isNoise) {
        blob[off + 4] = 0x00;
        blob[off + 5] = 0x10;
        blob[off + 6] = 0;
        blob[off + 7] = 0;
        blob[off + 8] = noiseClockFor((f1 + f2) / 2);
      } else {
        let p1 = Math.round(f1 * 4.096);
        let p2 = Math.round(f2 * 4.096);
        p1 = Math.max(1, Math.min(0x3FFF, p1));
        p2 = Math.max(1, Math.min(0x3FFF, p2));
        const delta = Math.max(-32768, Math.min(32767, Math.round((p2 - p1) / dur)));
        blob[off + 4] = p1 & 255;
        blob[off + 5] = (p1 >> 8) & 255;
        blob[off + 6] = delta & 255;
        blob[off + 7] = (delta >> 8) & 255;
        blob[off + 8] = 0;
      }
    });
    return blob;
  }

  function buildPlayableRomFinal(project) {
    return buildPlayableRomFinalImpl(project);
  }
  function buildPlayableRomFinalImpl(project) {
    const D = SGB.Data || {};
    const sections = project.sections || {};
    const keys = Object.keys(sections).filter((k) => sections[k] && Array.isArray(sections[k].tiles));
    if (!keys.length) throw new Error('Build at least one area before exporting a ROM');
    if (keys.length > 32) throw new Error('This export supports up to 32 built areas (the project has ' + keys.length + ')');
    let startKey = project.start && sections[project.start.section] && Array.isArray(sections[project.start.section].tiles)
      ? project.start.section : keys[0];
    const ordered = [startKey].concat(keys.filter((k) => k !== startKey));
    const areaByKey = {};
    ordered.forEach((k, i) => { areaByKey[k] = i; });
    const startCol = project.start && project.start.section === startKey
      ? Math.max(0, Math.min(15, project.start.x | 0)) : 8;
    const startRow = project.start && project.start.section === startKey
      ? Math.max(0, Math.min(11, project.start.y | 0)) : 5;

    // 1. collect sprite kinds and build the 4bpp sprite atlas + object palettes
    const kindList = [];
    const kindMap = new Map();
    function ensureKind(key, w, h, frameCount, getter) {
      if (kindMap.has(key)) return kindMap.get(key);
      const id = kindList.length;
      const frames = [];
      for (let f = 0; f < frameCount; f++) frames.push(getter(f));
      kindList.push({ key, w, h, frameCount, frames, frameStart: 0 });
      kindMap.set(key, id);
      return id;
    }
    const heroKind = ensureKind('hero', 16, 16, 16, (f) => {
      const dirs = ['down', 'up', 'left', 'right'];
      return getFrameImageData('hero:' + dirs[f >> 2], f & 3);
    });
    const staticKinds = [];
    ordered.forEach((k) => {
      (sections[k].entities || []).forEach((e) => {
        if (!e) return;
        if (e.type === 'npc') {
          const style = SGB.Sprites && SGB.Sprites.hasNpc && SGB.Sprites.hasNpc(e.kind) ? e.kind : 'elder';
          ensureKind('npc:' + style, 16, 16, 2, (f) => getFrameImageData('npc:' + style, f));
        } else if (e.type === 'enemy' && D.ENEMIES && D.ENEMIES[e.kind]) {
          const kind = SGB.Sprites && SGB.Sprites.hasEnemy && SGB.Sprites.hasEnemy(e.kind) ? e.kind : 'stalfos';
          ensureKind('enemy:' + kind, 16, 16, 4, (f) => getFrameImageData(kind, f));
        } else if (e.type === 'boss' && D.BOSSES && D.BOSSES[e.kind]) {
          const kind = SGB.Sprites && SGB.Sprites.hasEnemy && SGB.Sprites.hasEnemy(e.kind) ? e.kind : 'stalfos';
          ensureKind('boss:' + kind, 32, 32, 4, (f) => getFrameImageData(kind, f, { scale: 2 }));
        } else {
          const sk = staticSpriteKey(e);
          if (sk && !staticKinds.some((s) => s.key === sk)) {
            staticKinds.push({ key: sk });
            ensureKind('static:' + sk, 16, 16, 1, () => getFrameImageData(sk, 0));
          }
        }
      });
    });
    const shieldKind = ensureKind('shield', 16, 16, 4, (f) => customCanvasFrame(16, 16, (g) => {
      SGB.Sprites.drawShieldRaised(g, ['down', 'up', 'left', 'right'][f]);
    }));
    const hasChest = ordered.some((k) => (sections[k].entities || []).some((e) => e && e.type === 'chest'));
    const chestOpenKind = hasChest
      ? ensureKind('static:chest_open', 16, 16, 1, () => getFrameImageData('chest_open', 0))
      : 0;
    const miniKeyIds = ['red', 'blue', 'green', 'yellow'].map((c) =>
      ensureKind('mini_key:' + c, 16, 16, 1, () => customCanvasFrame(16, 16, (g) => {
        g.drawImage(SGB.Sprites.getMiniKey(c), 0, 0);
      })));
    const miniBossKeyKind = ensureKind('mini_bosskey', 16, 16, 1, () => customCanvasFrame(16, 16, (g) => {
      g.drawImage(SGB.Sprites.getMiniBossKey(), 0, 0);
    }));
    const mapDotKind = ensureKind('map_dot', 8, 8, 1, () => customCanvasFrame(8, 8, (g) => {
      g.fillStyle = '#0b0918'; g.fillRect(1, 1, 6, 6);
      g.fillStyle = '#8fe0ff'; g.fillRect(2, 2, 4, 4);
      g.fillStyle = '#ffffff'; g.fillRect(2, 2, 2, 2);
    }));
    const iconLanternKind = ensureKind('static:lantern', 16, 16, 1, () => getFrameImageData('lantern', 0));
    const iconFireballKind = ensureKind('static:fireball', 16, 16, 1, () => getFrameImageData('fireball', 0));
    const iconCompassKind = ensureKind('static:compass', 16, 16, 1, () => getFrameImageData('compass', 0));
    const iconBossKeyKind = ensureKind('static:bosskey', 16, 16, 1, () => getFrameImageData('bosskey', 0));
    const slashKind = ensureKind('slash', 40, 40, 8, (f) => customCanvasFrame(40, 40, (g) => drawSlashFrame(g, f >> 1, f & 1)));
    const shotKind = ensureKind('shot', 8, 8, 1, () => customCanvasFrame(8, 8, drawShotFrame));
    const beamHKind = ensureKind('beam_h', 24, 16, 1, () => customCanvasFrame(24, 16, (g) => {
      g.translate(12, 8);
      drawBeamBody(g);
    }));
    const beamVKind = ensureKind('beam_v', 16, 24, 1, () => customCanvasFrame(16, 24, (g) => {
      g.translate(8, 12);
      g.rotate(Math.PI / 2);
      drawBeamBody(g);
    }));
    const arrowHKind = ensureKind('arrow_h', 16, 16, 1, () => getFrameImageData('arrow', 0));
    const arrowVKind = ensureKind('arrow_v', 16, 16, 1, () => customCanvasFrame(16, 16, (g) => {
      g.translate(8, 8);
      g.rotate(Math.PI / 2);
      g.drawImage(SGB.Sprites.getFrame('arrow', 0), -8, -8);
    }));
    const heartFullKind = ensureKind('heart_full', 16, 16, 1, () => customCanvasFrame(16, 16, (g) => drawHeartFrame(g, true)));
    const heartEmptyKind = ensureKind('heart_empty', 16, 16, 1, () => customCanvasFrame(16, 16, (g) => drawHeartFrame(g, false)));
    const fireballKind = ensureKind('fireball', 16, 16, 2, (f) => customCanvasFrame(16, 16, (g) => drawFireballFrame(g, f)));
    const hudFlameKind = ensureKind('hud_flame', 8, 8, 2, (f) => customCanvasFrame(8, 8, (g) => drawHudFlameFrame(g, !!f)));
    const manaPipKind = ensureKind('mana_pip', 8, 8, 2, (f) => customCanvasFrame(8, 8, (g) => drawManaPipFrame(g, !!f)));
    const hudRupeeKind = ensureKind('hud_rupee', 16, 16, 1, () => customCanvasFrame(16, 16, (g) => {
      try { const mini = SGB.Sprites.getMiniRupee('green'); if (mini) g.drawImage(mini, 0, 0); } catch (err) { /* ignore */ }
    }));
    const hudDigitKind = ensureKind('hud_digit', 8, 8, 16, (f) => customCanvasFrame(8, 8, (g) => {
      if (f >= 10) return;
      const rows = glyphRows[String(f)];
      if (!rows) return;
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 5; x++) {
          if (rows[y].charAt(x) !== '1') continue;
          g.fillStyle = '#12102a'; g.fillRect(2 + x, y + 1, 1, 1);
          g.fillStyle = '#ffffff'; g.fillRect(1 + x, y + 1, 1, 1);
        }
      }
    }));
    const slotFrameKind = ensureKind('slot_frame', 16, 16, 2, (f) => customCanvasFrame(16, 16, (g) => drawSlotFrame(g, !!f)));
    const slotBgKind = ensureKind('slot_bg', 16, 16, 2, (f) => customCanvasFrame(16, 16, (g) => drawSlotBg(g, !!f)));
    const talkIconKind = ensureKind('talk_icon', 8, 8, 1, () => customCanvasFrame(8, 8, (g) => {
      g.fillStyle = '#12102a';
      g.fillRect(1, 0, 6, 1); g.fillRect(0, 1, 8, 3); g.fillRect(1, 4, 6, 1);
      g.fillRect(2, 5, 2, 1); g.fillRect(1, 6, 1, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(1, 1, 6, 1); g.fillRect(1, 2, 6, 1); g.fillRect(1, 3, 6, 1);
      g.fillStyle = '#12102a';
      g.fillRect(2, 2, 1, 1); g.fillRect(4, 2, 1, 1);
    }));
    const splashKind = ensureKind('rain_splash', 8, 8, 4, (f) => customCanvasFrame(8, 8, (g) => drawRainSplashFrame(g, f)));
    const itemKindIds = ['wateringcan', 'bow', 'boomerang', 'axe', 'pickaxe', 'bomb', 'apple', 'apple', 'apple', 'apple', 'apple'].map((sk) =>
      ensureKind('static:' + sk, 16, 16, sk === 'boomerang' ? 4 : 1, (f) => getFrameImageData(sk, f)));
    const hasSapling = ordered.some((k) => (sections[k].entities || []).some((e) => e && e.type === 'sapling'));
    const appletreeKind = hasSapling
      ? ensureKind('static:appletree', 16, 16, 1, () => getFrameImageData('appletree', 0))
      : 0;
    const dropRupeeGreenKind = ensureKind('static:rupee:green', 16, 16, 1, () => getFrameImageData('rupee:green', 0));
    const dropRupeeBlueKind = ensureKind('static:rupee:blue', 16, 16, 1, () => getFrameImageData('rupee:blue', 0));
    const dropRupeeRedKind = ensureKind('static:rupee:red', 16, 16, 1, () => getFrameImageData('rupee:red', 0));

    const allFrames = [];
    const allFrameKeys = [];
    kindList.forEach((kind) => {
      kind.frameStart = allFrames.length;
      kind.frames.forEach((f) => { allFrames.push(f); allFrameKeys.push(kind.key); });
    });
    const spriteAtlas = quantizeSpriteFrames(allFrames, allFrameKeys);
    if (spriteAtlas.tiles.length > 512) throw new Error('Too many sprite tiles for the SNES (' + spriteAtlas.tiles.length + ')');
    const frameData = [];
    const kindDescBytes = new Uint8Array(kindList.length * 8);
    kindList.forEach((kind, i) => {
      const offset = frameData.length;
      for (let f = 0; f < kind.frameCount; f++) {
        const entries = spriteAtlas.frameEntries[kind.frameStart + f];
        if (!entries) throw new Error('Missing sprite frame data');
        for (let j = 0; j < entries.length; j++) frameData.push(entries[j]);
      }
      const wT = kind.w / 8, hT = kind.h / 8;
      const d = i * 8;
      kindDescBytes[d] = wT;
      kindDescBytes[d + 1] = hT;
      kindDescBytes[d + 2] = kind.frameCount - 1;
      kindDescBytes[d + 3] = 0;
      kindDescBytes[d + 4] = offset & 255;
      kindDescBytes[d + 5] = (offset >> 8) & 255;
    });
    if (frameData.length > 0x1000) throw new Error('Sprite frame table too large for the cartridge');
    if (kindDescBytes.length > 0x1FC0) throw new Error('Too many sprite kinds for the cartridge');

    // 2. background atlas (8bpp, 256 colours) + HUD strip + UI/font tiles
    const worldTileBudget = 512 - countUiFontTiles() - 4;
    const world = renderWorldTileMap(project, ordered, spriteAtlas, worldTileBudget);
    const atlas = world.atlas;
    const ui = addUiAndFontTiles(atlas);
    if (atlas.tiles.length > 512) throw new Error('Too many background tiles for the SNES (' + atlas.tiles.length + ')');

    // 3. allocate banks 3+ for music, tilemaps, dialogue pages, collision and entity lists
    // (bank 4 is reserved for the 65816 game code)
    const alloc = makeAllocator(3, 4);
    const musicBlob = buildMusicBlob(project);
    const musicBlk = alloc.alloc(musicBlob.length, 4);
    musicBlk.place(musicBlob);
    if (musicBlk.bank !== 3 || musicBlk.addr !== 0x8000) throw new Error('Music data must sit at bank 3 $8000');
    const weatherBlob = makeWeatherBlob();
    const weatherBlk = alloc.alloc(weatherBlob.length, 4);
    weatherBlk.place(weatherBlob);
    const areaTilemapPtrs = [];
    const areaCollisionPtrs = [];
    const areaEntityPtrs = [];
    const areaExitPtrs = [];
    const areaDoorPtrs = [];
    const descBytes = new Uint8Array(32 * 32);
    const secTilemaps = ordered.map((k) => makeAreaTilemap(project, k, world));
    const tunes = Array.isArray(project.tunes) ? project.tunes : [];
    const tuneIndexFor = (sec) => {
      if (!tunes.length) return 0xFF;
      const idx = tunes.findIndex((t) => t && t.id === (sec && sec.music));
      return idx >= 0 && idx < 5 ? idx : 0;
    };

    // build and place dialogue blocks first so pointers are known
    const dialoguePtrsByArea = ordered.map(() => []);
    ordered.forEach((k, areaIdx) => {
      const sec = sections[k];
      (sec.entities || []).forEach((e, ei) => {
        if (!e || e.type !== 'npc') return;
        if ((sec.entities || []).length > 32 && ei >= 32) return;
        const dlg = makeDialogueBlock(e.name, e.text, ui.fontMap, ui.uiDark, ui.uiTop, ui.uiBottom, world.hudRowWords[2]);
        const blk = alloc.alloc(dlg.bytes.length, 4);
        blk.place(dlg.bytes);
        const pLo = (blk.addr + dlg.promptOffset) & 255;
        const pHi = ((blk.addr + dlg.promptOffset) >> 8) & 255;
        dialoguePtrsByArea[areaIdx].push({
          ei, bank: blk.bank, lo: blk.addr & 255, hi: (blk.addr >> 8) & 255,
          pBank: blk.bank, pLo, pHi
        });
      });
    });

    ordered.forEach((k, areaIdx) => {
      const sec = sections[k];
      // tilemap
      const tb = alloc.alloc(2048, 0x100);
      tb.place(secTilemaps[areaIdx]);
      areaTilemapPtrs.push(tb);
      // exit prompt rows (left, right, up, down)
      const [cx, cy] = k.split(',').map(Number);
      const exitBytes = new Uint8Array(256);
      const exitDirs = [
        [cx - 1, cy, 'LEFT'], [cx + 1, cy, 'RIGHT'],
        [cx, cy - 1, 'UP'], [cx, cy + 1, 'DOWN']
      ];
      exitDirs.forEach(([nx, ny, label], dir) => {
        const nk = nx + ',' + ny;
        const nsec = sections[nk];
        let text = '';
        if (nsec && areaByKey.hasOwnProperty(nk) && areaByKey[nk] !== areaIdx) {
          text = 'EXIT ' + label;
        }
        exitBytes.set(makeTextRow(text, ui.fontMap, world.hudRowWords[2], 10), dir * 64);
      });
      const xb = alloc.alloc(256, 4);
      xb.place(exitBytes);
      areaExitPtrs.push(xb);
      // collision
      const coll = new Uint8Array(192);
      const doorMap = new Uint8Array(192);
      const doorCode = { red: 1, blue: 2, green: 3, yellow: 4, boss: 5 };
      for (let i = 0; i < 192; i++) {
        const id = sec.tiles[i] || 'grass';
        let def = null;
        try { def = SGB.Tiles.getDef(id, project); } catch (err) { def = null; }
        coll[i] = ((def && def.solid) ? 1 : 0)
          | ((def && def.hazard) ? 2 : 0)
          | ((def && def.liquid) ? 16 : 0)
          | ((id === 'tree' || id === 'pine') ? 4 : 0)
          | (id === 'rock' ? 8 : 0)
          | ((id === 'torch' || id === 'campfire' || id === 'crystal') ? 32 : 0);
        if (def && def.keyColor && doorCode[def.keyColor]) doorMap[i] = doorCode[def.keyColor];
      }
      const cb = alloc.alloc(192, 4);
      cb.place(coll);
      areaCollisionPtrs.push(cb);
      const db = alloc.alloc(192, 4);
      db.place(doorMap);
      areaDoorPtrs.push(db);
      // entity records
      const recs = [];
      const dialogues = dialoguePtrsByArea[areaIdx];
      (sec.entities || []).forEach((e, ei) => {
        if (!e || recs.length >= 32) return;
        const rec = new Uint8Array(16);
        if (e.type === 'npc') {
          const style = SGB.Sprites && SGB.Sprites.hasNpc && SGB.Sprites.hasNpc(e.kind) ? e.kind : 'elder';
          const kindId = kindMap.get('npc:' + style);
          const dp = dialogues.find((d) => d.ei === ei);
          if (kindId === undefined || !dp) return;
          rec[0] = 1;
          rec[1] = kindId;
          rec[2] = Math.max(0, Math.min(15, e.x | 0)) * 16;
          rec[3] = Math.max(0, Math.min(11, e.y | 0)) * 16;
          rec[4] = 0;
          rec[5] = e.kind === 'shopkeeper' ? 4 : 0;
          rec[6] = dp.lo; rec[7] = dp.hi; rec[8] = dp.bank;
          rec[12] = dp.pLo; rec[13] = dp.pHi; rec[14] = dp.pBank;
          recs.push(rec);
          return;
        }
        if (e.type === 'enemy' && D.ENEMIES && D.ENEMIES[e.kind]) {
          const def = D.ENEMIES[e.kind];
          const kind = SGB.Sprites && SGB.Sprites.hasEnemy && SGB.Sprites.hasEnemy(e.kind) ? e.kind : 'stalfos';
          const kindId = kindMap.get('enemy:' + kind);
          if (kindId === undefined) return;
          let hp = def.hpRange ? Math.max(def.hpRange[0], Math.min(def.hpRange[1], (e.hp | 0) || def.hp)) : (def.hp || 2);
          hp = Math.max(1, Math.min(9, hp));
          let flags = 0;
          if (def.category === 'shooter') flags |= 1;
          if (def.category === 'flyer') flags |= 2;
          if (def.frontShield) flags |= 8;
          rec[0] = 2; rec[1] = kindId;
          rec[2] = Math.max(0, Math.min(15, e.x | 0)) * 16;
          rec[3] = Math.max(0, Math.min(11, e.y | 0)) * 16;
          rec[4] = hp; rec[5] = flags;
          rec[10] = 1; rec[11] = 55;
          if (def.category === 'shooter') {
            rec[15] = Math.max(24, Math.min(127, Math.round((Number(def.shootCooldown) || 1.6) * 60)));
          }
          recs.push(rec);
          return;
        }
        if (e.type === 'boss' && D.BOSSES && D.BOSSES[e.kind]) {
          const def = D.BOSSES[e.kind];
          const kind = SGB.Sprites && SGB.Sprites.hasEnemy && SGB.Sprites.hasEnemy(e.kind) ? e.kind : 'stalfos';
          const kindId = kindMap.get('boss:' + kind);
          if (kindId === undefined) return;
          const hp = Math.max(3, Math.min(9, (e.hp | 0) || def.hp || 5));
          let flags = 4;
          if (def.category === 'shooter') flags |= 1;
          rec[0] = 3; rec[1] = kindId;
          rec[2] = Math.max(0, Math.min(224, (e.x | 0) * 16 - 8));
          rec[3] = Math.max(0, Math.min(160, (e.y | 0) * 16 - 8));
          rec[4] = hp; rec[5] = flags;
          rec[10] = 1; rec[11] = 55;
          if (def.category === 'shooter') {
            rec[15] = Math.max(24, Math.min(127, Math.round((Number(def.shootCooldown) || 1.6) * 60)));
          }
          recs.push(rec);
          return;
        }
        const sk = staticSpriteKey(e);
        if (!sk) return;
        const kindId = kindMap.get('static:' + sk);
        if (kindId === undefined) return;
        rec[0] = isPickupType(e.type) ? 4 : 5;
        rec[1] = kindId;
        rec[2] = Math.max(0, Math.min(15, e.x | 0)) * 16;
        rec[3] = Math.max(0, Math.min(11, e.y | 0)) * 16;
        rec[4] = 0;
        rec[5] = (e.type === 'heartpiece' ? 1 : 0) | (e.type === 'rupee' ? 2 : 0);
        if (e.type === 'spring') rec[6] = 1;
        else if (e.type === 'sapling') rec[6] = 2;
        else if (e.type === 'stoneblock') rec[6] = 5;
        else if (e.type === 'chest') rec[6] = 6;
        else if (e.type === 'plate') rec[6] = 7;
        else if (e.type === 'warp') rec[6] = 8;
        else if (e.type === 'shop') { rec[6] = 9; rec[12] = 0xC0; rec[13] = 0xC7; rec[14] = 0x00; }
        let pcode = 0;
        if (ITEM_PICKUP_CODE[e.type]) pcode = ITEM_PICKUP_CODE[e.type];
        else if (EFFECT_PICKUP_CODE[e.type]) pcode = EFFECT_PICKUP_CODE[e.type];
        else if (e.type === 'key') pcode = 0x10 + Math.max(0, ['red', 'blue', 'green', 'yellow'].indexOf(e.kind));
        else if (e.type === 'rupee') {
          const rk = D.RUPEE_KINDS && D.RUPEE_KINDS[e.kind] ? D.RUPEE_KINDS[e.kind] : null;
          const val = rk ? (rk.value | 0) : 1;
          pcode = ((Math.floor(val / 10) % 10) << 4) | (val % 10);
        }
        else if (e.type === 'chest') {
          const rw = D.CHEST_REWARDS && D.CHEST_REWARDS.indexOf(e.reward) >= 0 ? e.reward : 'rupees';
          pcode = rw === 'heart' ? 0x0C : rw === 'mana' ? 0x0D : (ITEM_PICKUP_CODE[rw] || 0);
        }
        rec[9] = pcode;
        rec[10] = 0;
        recs.push(rec);
      });
      const entBytes = new Uint8Array((recs.length + 1) * 16);
      recs.forEach((r, i) => entBytes.set(r, i * 16));
      const eb = alloc.alloc(entBytes.length, 4);
      eb.place(entBytes);
      areaEntityPtrs.push(eb);
    });

    // descriptors (32 bytes per area)
    ordered.forEach((k, areaIdx) => {
      const [cx, cy] = k.split(',').map(Number);
      const d = areaIdx * 32;
      const sec = sections[k];
      const tb = areaTilemapPtrs[areaIdx], cb = areaCollisionPtrs[areaIdx], eb = areaEntityPtrs[areaIdx];
      const xb = areaExitPtrs[areaIdx];
      descBytes[d] = tb.bank; descBytes[d + 1] = tb.addr & 255; descBytes[d + 2] = (tb.addr >> 8) & 255;
      descBytes[d + 3] = cb.bank; descBytes[d + 4] = cb.addr & 255; descBytes[d + 5] = (cb.addr >> 8) & 255;
      descBytes[d + 6] = eb.bank; descBytes[d + 7] = eb.addr & 255; descBytes[d + 8] = (eb.addr >> 8) & 255;
      const nb = (nx, ny) => {
        const key = nx + ',' + ny;
        if (areaByKey.hasOwnProperty(key) && areaByKey[key] !== areaIdx) return areaByKey[key];
        return 0xFF;
      };
      descBytes[d + 9] = nb(cx - 1, cy);
      descBytes[d + 10] = nb(cx + 1, cy);
      descBytes[d + 11] = nb(cx, cy - 1);
      descBytes[d + 12] = nb(cx, cy + 1);
      descBytes[d + 13] = tuneIndexFor(sec);
      descBytes[d + 14] = xb.bank; descBytes[d + 15] = xb.addr & 255; descBytes[d + 16] = (xb.addr >> 8) & 255;
      descBytes[d + 17] = (sec.dark ? 1 : 0) | ((sec.weather === 'rain' ? 1 : sec.weather === 'snow' ? 2 : 0) << 1);
      const db = areaDoorPtrs[areaIdx];
      descBytes[d + 18] = db.bank; descBytes[d + 19] = db.addr & 255; descBytes[d + 20] = (db.addr >> 8) & 255;
    });

    // village shop panels (4 cursor positions) and their pointer table in bank 0
    const shopPtrBytes = new Uint8Array(16);
    for (let sel = 0; sel < 4; sel++) {
      const panel = makeShopPanelBlock(ui.fontMap, ui.uiDark, ui.uiTop, ui.uiBottom, sel);
      const blk = alloc.alloc(panel.length, 4);
      blk.place(panel);
      shopPtrBytes[sel * 4] = blk.addr & 255;
      shopPtrBytes[sel * 4 + 1] = (blk.addr >> 8) & 255;
      shopPtrBytes[sel * 4 + 2] = blk.bank;
    }
    // open-door tile patches (red, blue, green, yellow, boss)
    const doorPatchBytes = new Uint8Array(5 * 8);
    ['red', 'blue', 'green', 'yellow', 'boss'].forEach((c, ci) => {
      const entries = world.entryMap.get('open:door_' + c);
      if (!entries) return;
      for (let j = 0; j < 4; j++) {
        doorPatchBytes[ci * 8 + j * 2] = entries[j] & 255;
        doorPatchBytes[ci * 8 + j * 2 + 1] = (entries[j] >> 8) & 255;
      }
    });
    // world map panel per built area + one shared journal panel
    const mapPtrBytes = new Uint8Array(32 * 4);
    const areaCoordsBytes = new Uint8Array(64);
    ordered.forEach((k, areaIdx) => {
      const panel = makeMapPanelBlock(project, ordered, areaIdx, ui);
      const blk = alloc.alloc(panel.length, 4);
      blk.place(panel);
      mapPtrBytes[areaIdx * 4] = blk.addr & 255;
      mapPtrBytes[areaIdx * 4 + 1] = (blk.addr >> 8) & 255;
      mapPtrBytes[areaIdx * 4 + 2] = blk.bank;
      const [cx, cy] = k.split(',').map(Number);
      areaCoordsBytes[areaIdx * 2] = cx;
      areaCoordsBytes[areaIdx * 2 + 1] = cy;
    });
    const journalPanel = makeJournalPanelBlock(project, ordered, ui);
    const journalBlk = alloc.alloc(journalPanel.length, 4);
    journalBlk.place(journalPanel);
    const journalPtrBytes = new Uint8Array(4);
    journalPtrBytes[0] = journalBlk.addr & 255;
    journalPtrBytes[1] = (journalBlk.addr >> 8) & 255;
    journalPtrBytes[2] = journalBlk.bank;
    // item-get fanfare panels (one per major pickup code) and their pointer table in bank 0
    const itemGetPtrBytes = new Uint8Array(16 * 4);
    for (let code = 0; code < 16; code++) {
      const panel = makeItemGetPanelBlock(ui, ITEM_GET_NAMES[code] || 'Item');
      const blk = alloc.alloc(panel.length, 4);
      blk.place(panel);
      itemGetPtrBytes[code * 4] = blk.addr & 255;
      itemGetPtrBytes[code * 4 + 1] = (blk.addr >> 8) & 255;
      itemGetPtrBytes[code * 4 + 2] = blk.bank;
    }

    // 4. build 65816 code
    const assets = {
      bgTileBank: 1, bgTileLen: atlas.tiles.length * 64,
      spriteTileBank: 2, spriteTileLen: spriteAtlas.tiles.length * 32,
      heroKind, shieldKind, slashKind, shotKind, beamHKind, beamVKind, heartFullKind, heartEmptyKind,
      fireballKind, hudFlameKind, manaPipKind, hudRupeeKind, hudDigitKind, slotFrameKind, slotBgKind, talkIconKind,
      splashKind,
      arrowHKind, arrowVKind, itemKindIds, appletreeKind, chestOpenKind,
      miniKeyIds, miniBossKeyKind, mapDotKind,
      iconLanternKind, iconFireballKind, iconCompassKind, iconBossKeyKind,
      weatherBank: weatherBlk.bank, weatherAddr: weatherBlk.addr,
      dropRupeeGreenKind, dropRupeeBlueKind, dropRupeeRedKind
    };
    const itemGetIconBytes = new Uint8Array(16);
    itemGetIconBytes[1] = itemKindIds[0] || 0;
    itemGetIconBytes[2] = itemKindIds[1] || 0;
    itemGetIconBytes[3] = itemKindIds[2] || 0;
    itemGetIconBytes[4] = itemKindIds[3] || 0;
    itemGetIconBytes[5] = itemKindIds[4] || 0;
    itemGetIconBytes[6] = itemKindIds[5] || 0;
    itemGetIconBytes[7] = iconFireballKind || 0;
    itemGetIconBytes[9] = iconLanternKind || 0;
    itemGetIconBytes[0x0A] = iconBossKeyKind || 0;
    itemGetIconBytes[0x0E] = iconCompassKind || 0;
    const built = buildPlayableCodeFinal(assets);
    if (built.size > 0x8000) throw new Error('ROM game code grew too large (' + built.size + ' bytes)');
    // 5. assemble ROM image
    const banksUsed = Math.max(5, alloc.lastBank() + 1);
    let numBanks = 4, sizeCode = 0x07;
    if (banksUsed <= 4) { numBanks = 4; sizeCode = 0x07; }
    else if (banksUsed <= 8) { numBanks = 8; sizeCode = 0x08; }
    else if (banksUsed <= 16) { numBanks = 16; sizeCode = 0x09; }
    else if (banksUsed <= 32) { numBanks = 32; sizeCode = 0x0A; }
    else if (banksUsed <= 64) { numBanks = 64; sizeCode = 0x0B; }
    else throw new Error('Project is too large for a LoROM cartridge');
    const rom = new Uint8Array(numBanks * 0x8000);
    // bank 0 data tables
    rom.set(world.cgram, 0x4000);
    rom.set(new Uint8Array(ui.fontMap.buffer), 0x4200);
    rom[0x4300] = ui.uiDark & 255; rom[0x4301] = (ui.uiDark >> 8) & 255;
    rom[0x4302] = ui.uiTop & 255; rom[0x4303] = (ui.uiTop >> 8) & 255;
    rom[0x4304] = ui.uiBottom & 255; rom[0x4305] = (ui.uiBottom >> 8) & 255;
    rom.set(descBytes, 0x4320);
    rom[0x4720] = 0; // start area index (ordered starts with startKey)
    rom[0x4721] = startCol;
    rom[0x4722] = startRow;
    itemKindIds.forEach((id, i) => { rom[0x4730 + i] = id & 255; });
    rom.set(makeTextRow('', ui.fontMap, world.hudRowWords[2]), 0x4740);
    rom.set(makeTextRow('B/Y SHOP', ui.fontMap, world.hudRowWords[2], 10), 0x47C0);
    rom.set(shopPtrBytes, 0x4A80);
    rom.set(doorPatchBytes, 0x4A90);
    rom.set(mapPtrBytes, 0x4B00);
    rom.set(journalPtrBytes, 0x4B80);
    rom.set(areaCoordsBytes, 0x4B90);
    rom[0x4BD0] = ordered.length;
    rom.set(itemGetPtrBytes, 0x4C00);
    rom.set(itemGetIconBytes, 0x4C40);
    // grass tile patch (2×2 BG tiles) for chopping trees and breaking boulders
    const grassEntries = world.entryMap.get('grass') || [0, 0, 0, 0];
    const grassPatch = new Uint8Array(8);
    for (let i = 0; i < 4; i++) {
      grassPatch[i * 2] = grassEntries[i] & 255;
      grassPatch[i * 2 + 1] = (grassEntries[i] >> 8) & 255;
    }
    rom.set(grassPatch, 0x4780);
    // light window profiles (half-widths) and snow sway table
    rom.set(makeLightProfile(52), 0x4800);
    rom.set(makeLightProfile(88), 0x4880);
    rom.set(makeLightProfile(38), 0x4900);
    rom.set(makeSnowSwayTable(), 0x4940);
    rom.set(new Uint8Array(frameData), 0x5000);
    rom.set(kindDescBytes, 0x6000);
    // bank 1 BG tiles (8bpp, 64 bytes per 8x8 tile)
    atlas.tiles.forEach((t, i) => rom.set(t, 0x8000 + i * 64));
    // bank 2 sprite tiles
    spriteAtlas.tiles.forEach((t, i) => rom.set(t, 0x10000 + i * 32));
    // allocated blocks
    alloc.blocks.forEach((blk) => {
      const file = blk.bank * 0x8000 + (blk.addr - 0x8000);
      if (file + blk.data.length > rom.length) throw new Error('Data block outside cartridge');
      rom.set(blk.data, file);
    });
    // code lives in bank 4 ($8000-$FFFF); a tiny JML trampoline sits at bank 0 $8000
    rom.set([0x5C, 0x00, 0x80, 0x04, 0x40], 0);
    rom.set(built.code, 4 * 0x8000);
    // header at 0x7FC0
    const H = 0x7FC0;
    const title = cleanText(project.title || 'SNES ADVENTURE', 21);
    for (let i = 0; i < 21; i++) rom[H + i] = i < title.length ? title.charCodeAt(i) : 0x20;
    rom[H + 0x15] = 0x20; // LoROM, slow
    rom[H + 0x16] = 0x00; // ROM only
    rom[H + 0x17] = sizeCode;
    rom[H + 0x18] = 0x00; // no SRAM
    rom[H + 0x19] = 0x01; // North America / NTSC
    rom[H + 0x1A] = 0x00;
    rom[H + 0x1B] = 0x00;
    rom[H + 0x1C] = 0xFF; rom[H + 0x1D] = 0xFF; rom[H + 0x1E] = 0x00; rom[H + 0x1F] = 0x00;
    const putVec = (off, addr) => { rom[off] = addr & 255; rom[off + 1] = (addr >> 8) & 255; };
    const irq = 0x8004;
    putVec(0x7FE4, irq); putVec(0x7FE6, irq); putVec(0x7FE8, irq);
    putVec(0x7FEA, irq); putVec(0x7FEE, irq);
    putVec(0x7FF4, irq); putVec(0x7FF8, irq); putVec(0x7FFA, irq);
    putVec(0x7FFC, 0x8000);
    putVec(0x7FFE, irq);
    let sum = 0;
    for (let i = 0; i < rom.length; i++) sum = (sum + rom[i]) & 0xFFFF;
    putVec(0x7FDC, sum ^ 0xFFFF);
    putVec(0x7FDE, sum);
    return {
      rom,
      info: {
        title: cleanText(project.title || 'SNES Adventure', 21),
        filename: safeFilename(project.title) + '.sfc',
        bytes: rom.length,
        uniqueTiles: atlas.tiles.length,
        spriteTiles: spriteAtlas.tiles.length,
        colors: 0,
        palettes: 8,
        sections: ordered.length,
        section: sections[startKey] ? sections[startKey].name : '',
        music: Math.min(5, tunes.length),
        embedded: true,
        codeSize: built.size,
        checksum: sum,
        playable: true
      }
    };
  }


  function makeCodeContext(assets) {
    const a = new Asm(0x8000);
    const Z = {
      heroX: 0x10, heroY: 0x11, dir: 0x12, frame: 0x13, walkTimer: 0x14,
      pad: 0x15, padExtra: 0x16, prevSword: 0x17,
      attackTimer: 0x18, attackCooldown: 0x19, attackDir: 0x1A, shieldFlag: 0x1B,
      hp: 0x1C, maxHp: 0x1D, invuln: 0x1E, frameCounter: 0x1F,
      section: 0x20, sectionHi: 0x21, dialogueActive: 0x22, dialoguePage: 0x23,
      dialoguePages: 0x24, deathFlag: 0x25, entityCount: 0x26, nearNpc: 0x27, dmaMode: 0x28,
      promptCur: 0x29, promptLo: 0x2A, promptHi: 0x2B, promptBank: 0x2C,
      curTune: 0x2D, apuToken: 0x2E, shieldSfxCd: 0x2F,
      pageLo: 0x38, pageHi: 0x39, pageBank: 0x3A,
      dlgLo: 0x3B, dlgHi: 0x3C, dlgBank: 0x3D,
      oamLo: 0x60, oamHi: 0x61, shieldCd: 0x62,
      shieldHold: 0x3E, shieldHoldHi: 0x3F,
      descLo: 0x70, descHi: 0x71, sprPrio: 0x37
    };
    return { a, Z, assets };
  }

  function dmaSetupFinal(a, srcBank, srcAddr, bReg, len, mode) {
    a.lda8(mode || 0); a.sta(0x4300);
    a.lda8(bReg); a.sta(0x4301);
    a.lda8(srcAddr & 255); a.sta(0x4302);
    a.lda8((srcAddr >> 8) & 255); a.sta(0x4303);
    a.lda8(srcBank & 255); a.sta(0x4304);
    a.lda8(len & 255); a.sta(0x4305);
    a.lda8((len >> 8) & 255); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
  }

  function emitBootFinal(c) {
    const a = c.a, Z = c.Z, assets = c.assets;
    a.emit(0x78, 0x18, 0xFB, 0xD8);
    a.rep(0x30);
    a.lda16(0x1FFF); a.tcs();
    a.lda16(0x0000); a.tcd();
    a.sep(0x20);
    a.lda8(0x00); a.pha(); a.plb();
    a.lda8(0x00);
    [0x4200, 0x4201, 0x420B, 0x420C, 0x420D].forEach((r) => a.sta(r));
    a.lda8(0x80); a.sta(0x2100);
    a.label('vb0'); a.bitAbs(0x4212); a.bpl('vb0');
    a.label('vb0b'); a.bitAbs(0x4212); a.bpl('vb0b');
    a.lda8(0x02); a.sta(0x2101); // OBJSEL: 8x8/16x16, name base word $4000
    a.lda8(0x03); a.sta(0x2105); // BGMODE: mode 3 (BG1 8bpp 256 colours, BG2 4bpp weather)
    a.lda8(0x7C); a.sta(0x2107); // BG1SC tilemap word $7C00 (base 31 * $400 words)
    a.lda8(0x60); a.sta(0x210B); // BG1 tiles word $0000, BG2 weather tiles word $6000
    a.lda8(0x00);
    [0x2102, 0x2103, 0x2106, 0x2108, 0x2109, 0x210A, 0x210C, 0x211A, 0x211B, 0x211C, 0x211D,
      0x211E, 0x211F, 0x2120, 0x2123, 0x2124, 0x2125, 0x2126, 0x2127, 0x2128, 0x2129, 0x212A,
      0x212B, 0x212C, 0x212D, 0x212E, 0x212F, 0x2130, 0x2131, 0x2132, 0x2133].forEach((r) => a.sta(r));
    a.lda8(0x00); a.sta(0x210D); a.sta(0x210D);
    a.lda8(0xFF); a.sta(0x210E); a.sta(0x210E); // BG1VOFS = -1 so tilemap row 0 sits at the top line
    a.lda8(0x80); a.sta(0x2115);
    a.lda8(0x00); a.sta(0x2121);
    dmaSetupFinal(a, 0x00, 0xC000, 0x22, 0x0200, 0x00);
    a.lda8(0x00); a.sta(0x2116); a.sta(0x2117);
    dmaSetupFinal(a, assets.bgTileBank, 0x8000, 0x18, assets.bgTileLen, 0x01);
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x40); a.sta(0x2117);
    dmaSetupFinal(a, assets.spriteTileBank, 0x8000, 0x18, assets.spriteTileLen, 0x01);
    // weather tiles -> VRAM word $6000, rain map -> $6800, snow map -> $6C00
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x60); a.sta(0x2117);
    dmaSetupFinal(a, assets.weatherBank, assets.weatherAddr, 0x18, 0x0120, 0x01);
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x68); a.sta(0x2117);
    dmaSetupFinal(a, assets.weatherBank, (assets.weatherAddr + 0x0120) & 0xFFFF, 0x18, 0x0800, 0x01);
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x6C); a.sta(0x2117);
    dmaSetupFinal(a, assets.weatherBank, (assets.weatherAddr + 0x0920) & 0xFFFF, 0x18, 0x0800, 0x01);
    a.ldx16(0x0000);
    a.label('bootHiClear');
    a.lda8(0x00); a.staAbsX(0x0400); a.inx(); a.cpx16(0x0020); a.bne('bootHiClear');
    a.ldx16(0x0000);
    a.label('bootStateClear');
    a.lda8(0x00); a.staAbsX(0x0D00); a.inx(); a.cpx16(0x0100); a.bne('bootStateClear');
    a.ldx16(0x0000);
    a.label('bootTakenClear');
    a.lda8(0x00); a.staAbsX(0x0E00); a.inx(); a.cpx16(0x0080); a.bne('bootTakenClear');
    a.ldx16(0x0000);
    a.label('bootFxClear');
    a.lda8(0x00); a.staAbsX(0x0F00); a.inx(); a.cpx16(0x0080); a.bne('bootFxClear');
    // opened-door bitsets for all 32 areas live at $1C00-$1EFF for the run
    a.ldx16(0x0000);
    a.label('bootDoorClear');
    a.lda8(0x00); a.staAbsX(0x1C00); a.inx(); a.cpx16(0x0300); a.bne('bootDoorClear');
    // static "no light" HDMA table at $0F80: 128 rows + 96 rows of nowhere
    a.lda8(0x80); a.sta(0x0F80); a.lda8(0x01); a.sta(0x0F81); a.lda8(0x00); a.sta(0x0F82);
    a.lda8(0x60); a.sta(0x0F83); a.lda8(0x01); a.sta(0x0F84); a.lda8(0x00); a.sta(0x0F85);
    a.lda8(0x00); a.sta(0x0F86);
    a.lda8(0x5A); a.sta(0x0D23);
    a.lda8(0x00);
    [Z.dir, Z.frame, Z.walkTimer, Z.pad, Z.padExtra, Z.prevSword, Z.attackTimer, Z.attackCooldown,
      Z.attackDir, Z.shieldFlag, Z.invuln, Z.frameCounter, Z.sectionHi, Z.dialogueActive,
      Z.dialoguePage, Z.dialoguePages, Z.deathFlag, Z.entityCount, Z.dmaMode,
      Z.nearNpc, Z.promptCur, Z.promptLo, Z.promptHi, Z.promptBank, Z.shieldSfxCd,
      Z.shieldHold, Z.shieldHoldHi, Z.shieldCd].forEach((z) => a.sta(z));
    a.lda8(0xFE); a.sta(Z.curTune);
    a.lda8(0x20); a.sta(Z.apuToken);
    a.lda8(0x03); a.sta(Z.hp); a.sta(Z.maxHp);
    a.lda8(0x00); a.sta(Z.section);
    a.ldaAbs(0xC720); a.sta(Z.section);
    a.ldaAbs(0xC721); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroX);
    a.ldaAbs(0xC722); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroY);
    a.jsr('uploadApu');
    a.jsr('loadSection');
    a.jsr('processDmaMode');
    a.lda8(0x11); a.sta(0x212C); // enable BG1 + OBJ on main screen
    a.jsr('buildOam');
    a.jsr('oamDma');
    a.jsr('waitVblank');
    a.lda8(0x0F); a.sta(0x2100);
    a.jmp('mainLoop');
  }

  function emitCoreFinal(c) {
    const a = c.a, Z = c.Z, assets = c.assets;
    const heroKind = assets.heroKind, shieldKind = assets.shieldKind, slashKind = assets.slashKind;
    const shotKind = assets.shotKind, heartFullKind = assets.heartFullKind, heartEmptyKind = assets.heartEmptyKind;
    const beamHKind = assets.beamHKind, beamVKind = assets.beamVKind;
    const fireballKind = assets.fireballKind, hudFlameKind = assets.hudFlameKind, manaPipKind = assets.manaPipKind;
    const hudRupeeKind = assets.hudRupeeKind, hudDigitKind = assets.hudDigitKind, slotFrameKind = assets.slotFrameKind;
    const slotBgKind = assets.slotBgKind || 0;
    const talkIconKind = assets.talkIconKind;
    const splashKind = assets.splashKind || 0;
    const arrowHKind = assets.arrowHKind, arrowVKind = assets.arrowVKind;
    const boomerangKind = (assets.itemKindIds || [])[2];
    const bombKind = (assets.itemKindIds || [])[5];
    const appleItemKind = (assets.itemKindIds || [])[10] || (assets.itemKindIds || [])[6];
    const chestOpenKind = assets.chestOpenKind || 0;
    const miniKeyIds = assets.miniKeyIds || [0, 0, 0, 0];
    const miniBossKeyKind = assets.miniBossKeyKind || 0;

    a.label('mainLoop');
    a.jsr('readPad');
    a.incAbs(Z.frameCounter);
    a.ldaAbs(0x0D30); a.bne('mainSkipPrompt');
    a.ldaAbs(0x0D3D); a.bne('mainSkipPrompt');
    a.ldaAbs(0x0D43); a.bne('mainSkipPrompt');
    a.ldaAbs(Z.dialogueActive); a.bne('mainSkipPrompt');
    a.jsr('updatePrompt');
    a.label('mainSkipPrompt');
    a.ldaAbs(Z.pad); a.and8(0x30); a.sta(0x34);
    a.ldaAbs(0x0D08); a.eor8(0xFF); a.andAbs(0x34); a.sta(0x35);
    a.ldaAbs(0x34); a.sta(0x0D08);
    a.ldaAbs(Z.pad); a.and8(0xC0); a.sta(0x30);
    a.ldaAbs(Z.prevSword); a.eor8(0xFF); a.andAbs(0x30); a.sta(0x31);
    a.ldaAbs(0x30); a.sta(Z.prevSword);
    a.ldaAbs(0x0D43); a.beq('mainNotItemGet');
    a.jsr('updateItemGet');
    a.bra('mainOam');
    a.label('mainNotItemGet');
    a.ldaAbs(0x0D30); a.beq('mainNotShop');
    a.jsr('updateShop');
    a.bra('mainOam');
    a.label('mainNotShop');
    a.ldaAbs(0x0D3D); a.beq('mainNotOverlay');
    a.jsr('updateOverlay');
    a.bra('mainOam');
    a.label('mainNotOverlay');
    a.ldaAbs(Z.dialogueActive); a.bne('mainDialogue');
    // Select opens the world map, Start opens the journal
    a.ldaAbs(0x35); a.and8(0x30); a.beq('mainNoScreenKey');
    a.ldaAbs(0x35); a.and8(0x20); a.beq('mainOpenJournalKey');
    a.lda8(1); a.jsr('openOverlayScreen');
    a.bra('mainOam');
    a.label('mainOpenJournalKey');
    a.lda8(2); a.jsr('openOverlayScreen');
    a.bra('mainOam');
    a.label('mainNoScreenKey');
    a.ldaAbs(0x31); a.beq('noAction');
    // Y casts the fireball once the spell is owned; B (or Y before that) talks / swings
    a.ldaAbs(0x31); a.and8(0x40); a.beq('mainDoTalkAction');
    a.ldaAbs(0x0D03); a.beq('mainDoTalkAction');
    a.jsr('tryCastFireball');
    a.bra('noCast');
    a.label('mainDoTalkAction');
    a.jsr('tryTalkOrAttack');
    a.ldaAbs(Z.dialogueActive); a.bne('mainOam');
    a.ldaAbs(0x0D30); a.bne('mainOam');
    a.label('noAction');
    a.label('noCast');
    // padExtra edges: X uses the highlighted item, L / R cycle the inventory belt
    a.ldaAbs(Z.padExtra); a.and8(0x07); a.sta(0x33);
    a.ldaAbs(0x0D0B); a.eor8(0xFF); a.andAbs(0x33); a.sta(0x34);
    a.ldaAbs(0x33); a.sta(0x0D0B);
    a.ldaAbs(0x34); a.and8(0x01); a.beq('noInvNext');
    a.jsr('cycleInvNext');
    a.label('noInvNext');
    a.ldaAbs(0x34); a.and8(0x02); a.beq('noInvPrev');
    a.jsr('cycleInvPrev');
    a.label('noInvPrev');
    a.ldaAbs(0x34); a.and8(0x04); a.beq('noInvUse');
    a.jsr('tryUseItem');
    a.label('noInvUse');
    // shield button: A only (X is the item action)
    a.ldaAbs(Z.padExtra); a.and8(0x08); a.sta(0x32);
    a.stz(Z.shieldFlag);
    a.ldaAbs(Z.shieldCd); a.beq('shieldCdZero'); a.decAbs(Z.shieldCd);
    a.label('shieldCdZero');
    a.ldaAbs(0x32); a.beq('shieldLower');
    a.ldaAbs(Z.attackTimer); a.bne('shieldLower');
    a.ldaAbs(Z.shieldCd); a.bne('shieldLower');
    a.lda8(0x01); a.sta(Z.shieldFlag);
    a.incAbs(Z.shieldHold); a.bne('shieldHoldOk'); a.incAbs(Z.shieldHoldHi);
    a.label('shieldHoldOk');
    a.ldaAbs(Z.shieldHoldHi); a.cmp8(0x01); a.bcc('shieldDone');
    a.ldaAbs(Z.shieldHold); a.cmp8(0x2C); a.bcc('shieldDone');
    a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.lda8(60); a.sta(Z.shieldCd);
    a.bra('shieldDone');
    a.label('shieldLower');
    a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.label('shieldDone');
    a.ldaAbs(Z.attackTimer); a.beq('atZero'); a.decAbs(Z.attackTimer);
    a.label('atZero');
    a.ldaAbs(Z.attackCooldown); a.beq('acZero'); a.decAbs(Z.attackCooldown);
    a.label('acZero');
    a.ldaAbs(Z.invuln); a.beq('invZero'); a.decAbs(Z.invuln);
    a.label('invZero');
    a.ldaAbs(0x0D3F); a.beq('doorBumpZero'); a.decAbs(0x0D3F);
    a.label('doorBumpZero');
    a.ldaAbs(Z.shieldSfxCd); a.beq('shZero'); a.decAbs(Z.shieldSfxCd);
    a.label('shZero');
    a.ldaAbs(0x0D09); a.beq('castCdZero'); a.decAbs(0x0D09);
    a.label('castCdZero');
    a.ldaAbs(0x0D0C); a.beq('bowCdZero'); a.decAbs(0x0D0C);
    a.label('bowCdZero');
    a.ldaAbs(0x0D16); a.beq('bombCdZero'); a.decAbs(0x0D16);
    a.label('bombCdZero');
    a.ldaAbs(0x0D17); a.beq('blastZero'); a.decAbs(0x0D17);
    a.label('blastZero');
    a.ldaAbs(0x0D12); a.beq('bombTickDone');
    a.decAbs(0x0D15); a.bne('bombTickDone');
    a.jsr('explodeBomb');
    a.label('bombTickDone');
    a.jsr('updateHero');
    a.jsr('checkTileHazard');
    a.jsr('updateEntities');
    a.jsr('updateProjectiles');
    a.jsr('updateBeams');
    a.ldaAbs(Z.deathFlag); a.beq('mainOam');
    a.jsr('respawnRun');
    a.bra('mainOam');
    a.label('mainDialogue');
    a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.ldaAbs(0x31); a.beq('mainOam');
    a.jsr('advanceDialogue');
    a.label('mainOam');
    a.jsr('updateFx');
    a.jsr('serviceDoorRedraw');
    a.jsr('buildOam');
    a.jsr('waitVblank');
    a.jsr('oamDma');
    a.jsr('processDmaMode');
    a.jsr('applyPpu');
    a.jmp('mainLoop');

    a.label('checkTileHazard');
    a.ldaAbs(Z.invuln); a.bne('cthDone');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x54);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr();
    a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x54); a.tay8();
    a.ldaAbsY(0x0500); a.and8(0x02); a.beq('cthDone');
    a.jsr('hurtHero');
    a.label('cthDone'); a.rts();

    // tryPushBlock: walking into a Stone Block pushes it one tile when the tile beyond is free.
    a.label('tryPushBlock');
    a.stz(0x5B);
    a.ldaAbs(Z.entityCount); a.beq('tpbNone');
    a.sta(0x5A);
    a.ldx16(0);
    a.label('tpbScan');
    a.ldaAbsX(0x0800); a.cmp8(5); a.bne('tpbScanNext');
    a.ldaAbsX(0x0806); a.cmp8(5); a.bne('tpbScanNext');
    a.ldaAbs(0x58); a.cmpAbsX(0x0802); a.bcc('tpbDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.bra('tpbDxOk');
    a.label('tpbDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(0x58);
    a.label('tpbDxOk');
    a.cmp8(14); a.bcs('tpbScanNext');
    a.ldaAbs(0x59); a.cmpAbsX(0x0803); a.bcc('tpbDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.bra('tpbDyOk');
    a.label('tpbDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(0x59);
    a.label('tpbDyOk');
    a.cmp8(14); a.bcs('tpbScanNext');
    a.bra('tpbFound');
    a.label('tpbScanNext');
    a.incAbs(0x5B);
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x5A); a.bne('tpbScan');
    a.label('tpbNone');
    a.lda8(0); a.rts();
    a.label('tpbFound');
    a.ldaAbs(Z.dir); a.beq('tpbDirDown'); a.cmp8(1); a.beq('tpbDirUp'); a.cmp8(2); a.beq('tpbDirLeft');
    a.ldaAbsX(0x0802); a.cmpAbs(Z.heroX); a.bcc('tpbNone');
    a.bra('tpbDirOk');
    a.label('tpbDirLeft');
    a.ldaAbsX(0x0802); a.cmpAbs(Z.heroX); a.bcs('tpbNone');
    a.bra('tpbDirOk');
    a.label('tpbDirDown');
    a.ldaAbsX(0x0803); a.cmpAbs(Z.heroY); a.bcc('tpbNone');
    a.bra('tpbDirOk');
    a.label('tpbDirUp');
    a.ldaAbsX(0x0803); a.cmpAbs(Z.heroY); a.bcs('tpbNone');
    a.label('tpbDirOk');
    a.ldaAbsX(0x0802); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x50);
    a.ldaAbsX(0x0803); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x51);
    a.stz(0x56); a.stz(0x57);
    a.ldaAbs(Z.dir); a.beq('tpbDown'); a.cmp8(1); a.beq('tpbUp'); a.cmp8(2); a.beq('tpbLeft');
    a.ldaAbs(0x50); a.cmp8(15); a.bcs('tpbNone');
    a.incAbs(0x50); a.lda8(16); a.sta(0x56); a.bra('tpbDest');
    a.label('tpbLeft');
    a.ldaAbs(0x50); a.beq('tpbNone');
    a.decAbs(0x50); a.lda8(0xF0); a.sta(0x56); a.bra('tpbDest');
    a.label('tpbDown');
    a.ldaAbs(0x51); a.cmp8(11); a.bcs('tpbNone');
    a.incAbs(0x51); a.lda8(16); a.sta(0x57); a.bra('tpbDest');
    a.label('tpbUp');
    a.ldaAbs(0x51); a.beq('tpbNone');
    a.decAbs(0x51); a.lda8(0xF0); a.sta(0x57);
    a.label('tpbDest');
    a.ldaAbs(0x51); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x50);
    a.phx();
    a.tay8();
    a.ldaAbsY(0x0500); a.and8(0x13); a.sta(0x54);
    a.plx();
    a.ldaAbs(0x54); a.bne('tpbNone');
    a.ldaAbs(0x50); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(0x52);
    a.ldaAbs(0x51); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(0x53);
    a.phy();
    a.ldy16(0);
    a.ldaAbs(Z.entityCount); a.sta(0x5A);
    a.label('tpbOccLoop');
    a.ldaAbsY(0x0800); a.beq('tpbOccNext'); a.cmp8(4); a.beq('tpbOccNext');
    a.cmp8(5); a.bne('tpbOccCheck');
    a.ldaAbsY(0x0806); a.cmp8(7); a.beq('tpbOccNext'); a.cmp8(8); a.beq('tpbOccNext');
    a.label('tpbOccCheck');
    a.ldaAbs(0x52); a.cmpAbsY(0x0802); a.bcc('tpbOccDxNeg');
    a.sec(); a.sbcAbsY(0x0802); a.bra('tpbOccDxOk');
    a.label('tpbOccDxNeg');
    a.ldaAbsY(0x0802); a.sec(); a.sbcAbs(0x52);
    a.label('tpbOccDxOk');
    a.cmp8(14); a.bcs('tpbOccNext');
    a.ldaAbs(0x53); a.cmpAbsY(0x0803); a.bcc('tpbOccDyNeg');
    a.sec(); a.sbcAbsY(0x0803); a.bra('tpbOccDyOk');
    a.label('tpbOccDyNeg');
    a.ldaAbsY(0x0803); a.sec(); a.sbcAbs(0x53);
    a.label('tpbOccDyOk');
    a.cmp8(14); a.bcs('tpbOccNext');
    a.ply(); a.lda8(0); a.rts();
    a.label('tpbOccNext');
    for (let i = 0; i < 16; i++) a.iny();
    a.decAbs(0x5A); a.bne('tpbOccLoop');
    a.ply();
    a.ldaAbsX(0x0802); a.clc(); a.adcAbs(0x56); a.staAbsX(0x0802);
    a.ldaAbsX(0x0803); a.clc(); a.adcAbs(0x57); a.staAbsX(0x0803);
    a.lda8(1); a.rts();

    a.label('readPad');
    a.lda8(0x01); a.sta(0x4016);
    a.lda8(0x00); a.sta(0x4016);
    a.stz(Z.pad);
    a.ldx16(0x0008);
    a.label('padLoop1');
    a.ldaAbs(0x4016); a.lsr(); a.rolAbs(Z.pad); a.dex(); a.bne('padLoop1');
    a.stz(Z.padExtra);
    a.ldx16(0x0004);
    a.label('padLoop2');
    a.ldaAbs(0x4016); a.lsr(); a.rolAbs(Z.padExtra); a.dex(); a.bne('padLoop2');
    a.rts();

    a.label('waitVblank');
    a.label('wvClear'); a.bitAbs(0x4212); a.bmi('wvClear');
    a.label('wvSet'); a.bitAbs(0x4212); a.bpl('wvSet');
    a.rts();

    a.label('oamDma');
    a.lda8(0x00); a.sta(0x2102); a.sta(0x2103);
    a.lda8(0x00); a.sta(0x4300); a.lda8(0x04); a.sta(0x4301);
    a.lda8(0x00); a.sta(0x4302); a.lda8(0x02); a.sta(0x4303); a.lda8(0x7E); a.sta(0x4304);
    a.lda8(0x20); a.sta(0x4305); a.lda8(0x02); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.rts();

    a.label('processDmaMode');
    a.ldaAbs(Z.dmaMode); a.beq('pdDone');
    a.cmp8(0x01); a.beq('pdFull');
    a.cmp8(0x02); a.beq('pdPage');
    a.cmp8(0x03); a.beq('pdRestore');
    a.cmp8(0x04); a.beq('pdPrompt');
    a.cmp8(0x05); a.beq('pdControls');
    a.cmp8(0x06); a.beq('pdCell');
    a.cmp8(0x07); a.beq('pdShop');
    a.cmp8(0x08); a.beq('pdShopRestore');
    a.cmp8(0x09); a.beq('pdDoorCell');
    a.cmp8(0x0A); a.beq('pdMapPanel');
    a.cmp8(0x0B); a.beq('pdJournalPanel');
    a.cmp8(0x0C); a.beq('pdItemGetPanel');
    a.label('pdDone');
    a.stz(Z.dmaMode); a.rts();
    a.label('pdPrompt');
    a.lda8(0x40); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(Z.promptLo); a.sta(0x4302);
    a.ldaAbs(Z.promptHi); a.sta(0x4303);
    a.ldaAbs(Z.promptBank); a.sta(0x4304);
    a.lda8(0x40); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdControls');
    a.lda8(0x40); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.lda8(0x40); a.sta(0x4302); a.lda8(0xC7); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x40); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdCell');
    // redraw one 16×16 map cell with the grass tile patch (two 4-byte row DMAs)
    a.lda8(0x80); a.sta(0x2115);
    a.ldaAbs(0x0D10); a.sta(0x2116);
    a.ldaAbs(0x0D11); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.lda8(0x80); a.sta(0x4302); a.lda8(0xC7); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x04); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.ldaAbs(0x0D10); a.clc(); a.adc8(0x20); a.sta(0x2116);
    a.ldaAbs(0x0D11); a.adc8(0x00); a.sta(0x2117);
    a.lda8(0x84); a.sta(0x4302);
    a.lda8(0x04); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdFull');
    a.lda8(0x00); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldy16(1); a.ldaIndY(Z.descLo); a.sta(0x4302);
    a.ldy16(2); a.ldaIndY(Z.descLo); a.sta(0x4303);
    a.ldy16(0); a.ldaIndY(Z.descLo); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x08); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdPage');
    a.lda8(0xC0); a.sta(0x2116); a.lda8(0x7E); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(Z.pageLo); a.sta(0x4302); a.ldaAbs(Z.pageHi); a.sta(0x4303); a.ldaAbs(Z.pageBank); a.sta(0x4304);
    a.lda8(0x80); a.sta(0x4305); a.lda8(0x01); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    // clear the HUD prompt row while the dialogue panel is open
    a.lda8(0x40); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.lda8(0x40); a.sta(0x4302); a.lda8(0xC7); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x40); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdRestore');
    a.lda8(0xC0); a.sta(0x2116); a.lda8(0x7E); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldy16(1); a.ldaIndY(Z.descLo); a.clc(); a.adc8(0x80); a.sta(0x4302);
    a.ldy16(2); a.ldaIndY(Z.descLo); a.adc8(0x05); a.sta(0x4303);
    a.ldy16(0); a.ldaIndY(Z.descLo); a.sta(0x4304);
    a.lda8(0x80); a.sta(0x4305); a.lda8(0x01); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdShop');
    // upload the selected shop panel variant (24 rows at $7C80) and clear the prompt row
    a.lda8(0x80); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(0x0D31); a.asl(); a.asl(); a.tax8();
    a.ldaAbsX(0xCA80); a.sta(0x4302);
    a.ldaAbsX(0xCA81); a.sta(0x4303);
    a.ldaAbsX(0xCA82); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x06); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.lda8(0x40); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.lda8(0x40); a.sta(0x4302); a.lda8(0xC7); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x40); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdShopRestore');
    // restore playfield rows 4..27 from the area tilemap (row 4 is +0x100 bytes)
    a.lda8(0x80); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldy16(1); a.ldaIndY(Z.descLo); a.sta(0x4302);
    a.ldy16(2); a.ldaIndY(Z.descLo); a.clc(); a.adc8(0x01); a.sta(0x4303);
    a.ldy16(0); a.ldaIndY(Z.descLo); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x06); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdDoorCell');
    // redraw opened door cell at 0D10/0D11 using the patch colour in 0D42
    a.ldaAbs(0x0D42); a.decA(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adc8(0x90); a.sta(0x50);
    a.lda8(0xCA); a.adc8(0); a.sta(0x51);
    a.lda8(0x80); a.sta(0x2115);
    a.ldaAbs(0x0D10); a.sta(0x2116);
    a.ldaAbs(0x0D11); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(0x50); a.sta(0x4302); a.ldaAbs(0x51); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x04); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.ldaAbs(0x0D10); a.clc(); a.adc8(0x20); a.sta(0x2116);
    a.ldaAbs(0x0D11); a.adc8(0x00); a.sta(0x2117);
    a.ldaAbs(0x50); a.clc(); a.adc8(0x04); a.sta(0x4302);
    a.ldaAbs(0x51); a.adc8(0x00); a.sta(0x4303);
    a.lda8(0x04); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdMapPanel');
    // upload the current area's world-map panel (24 rows at $7C80) and clear the prompt row
    a.lda8(0x80); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(Z.section); a.asl(); a.asl(); a.tax8();
    a.ldaAbsX(0xCB00); a.sta(0x4302);
    a.ldaAbsX(0xCB01); a.sta(0x4303);
    a.ldaAbsX(0xCB02); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x06); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.bra('pdOverlayClearPrompt');
    a.label('pdJournalPanel');
    a.lda8(0x80); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(0xCB80); a.sta(0x4302);
    a.ldaAbs(0xCB81); a.sta(0x4303);
    a.ldaAbs(0xCB82); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x06); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.label('pdOverlayClearPrompt');
    a.lda8(0x40); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.lda8(0x40); a.sta(0x4302); a.lda8(0xC7); a.sta(0x4303); a.lda8(0x00); a.sta(0x4304);
    a.lda8(0x40); a.sta(0x4305); a.lda8(0x00); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.stz(Z.dmaMode); a.rts();
    a.label('pdItemGetPanel');
    // upload the item-get fanfare panel for the active item code (0D43) and clear the prompt row
    a.lda8(0x80); a.sta(0x2116); a.lda8(0x7C); a.sta(0x2117);
    a.lda8(0x01); a.sta(0x4300); a.lda8(0x18); a.sta(0x4301);
    a.ldaAbs(0x0D43); a.asl(); a.asl(); a.tax8();
    a.ldaAbsX(0xCC00); a.sta(0x4302);
    a.ldaAbsX(0xCC01); a.sta(0x4303);
    a.ldaAbsX(0xCC02); a.sta(0x4304);
    a.lda8(0x00); a.sta(0x4305); a.lda8(0x06); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.bra('pdOverlayClearPrompt');

    a.label('loadSection');
    a.stz(Z.sectionHi);
    a.rep(0x20);
    a.ldaAbs(Z.section);
    a.asl(); a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adc16(0xC320);
    a.staAbs(Z.descLo);
    a.sep(0x20);
    a.ldy16(3); a.ldaIndY(Z.descLo); a.sta(0x46);
    a.ldy16(4); a.ldaIndY(Z.descLo); a.sta(0x44);
    a.ldy16(5); a.ldaIndY(Z.descLo); a.sta(0x45);
    a.ldx16(0); a.ldy16(0);
    a.label('lsCollLoop');
    a.ldaLongIndY(0x44);
    a.staAbsX(0x0500);
    a.inx(); a.iny();
    a.cpx16(0x00C0); a.bne('lsCollLoop');
    // door map (1=red 2=blue 3=green 4=yellow 5=boss per cell)
    a.ldy16(18); a.ldaIndY(Z.descLo); a.sta(0x46);
    a.ldy16(19); a.ldaIndY(Z.descLo); a.sta(0x44);
    a.ldy16(20); a.ldaIndY(Z.descLo); a.sta(0x45);
    a.ldx16(0); a.ldy16(0);
    a.label('lsDoorCopy');
    a.ldaLongIndY(0x44);
    a.staAbsX(0x0B00);
    a.inx(); a.iny();
    a.cpx16(0x00C0); a.bne('lsDoorCopy');
    // re-apply doors already opened this run from the per-area bitset at $1C00
    a.rep(0x20);
    a.ldaAbs(Z.section);
    a.asl(); a.asl(); a.asl(); a.staAbs(0x54);
    a.asl(); a.clc(); a.adcAbs(0x54);
    a.clc(); a.adc16(0x1C00); a.staAbs(0x56);
    a.sep(0x20);
    a.ldx16(0);
    a.label('lsDoorBits');
    a.ldaAbsX(0x0B00); a.beq('lsDoorBitsNext');
    a.txa(); a.sta(0x50);
    a.lsr(); a.lsr(); a.lsr(); a.tay8();
    a.ldaIndY(0x56); a.sta(0x51);
    a.ldaAbs(0x50); a.and8(7); a.sta(0x52); a.lda8(1); a.sta(0x53);
    a.label('lsDoorBitShift');
    a.ldaAbs(0x52); a.beq('lsDoorBitShiftDone');
    a.decAbs(0x52); a.aslAbs(0x53); a.bra('lsDoorBitShift');
    a.label('lsDoorBitShiftDone');
    a.ldaAbs(0x51); a.andAbs(0x53); a.beq('lsDoorBitsNext');
    a.ldaAbsX(0x0B00); a.ora8(0x80); a.staAbsX(0x0B00);
    a.ldaAbsX(0x0500); a.and8(0xFE); a.staAbsX(0x0500);
    a.label('lsDoorBitsNext');
    a.inx(); a.cpx16(0x00C0); a.bne('lsDoorBits');
    a.lda8(1); a.sta(0x0D40); a.stz(0x0D41);
    // mark this area visited for the run (map dots + journal counter)
    a.ldaAbs(Z.section); a.tax8();
    a.ldaAbsX(0x0D80); a.bne('lsVisitedAlready');
    a.lda8(1); a.staAbsX(0x0D80);
    a.incAbs(0x0D3E);
    a.label('lsVisitedAlready');
    // area flags: bit0 dark, bits1-2 weather (0 none, 1 rain, 2 snow)
    a.ldy16(17); a.ldaIndY(Z.descLo); a.sta(0x0F00);
    a.and8(1); a.sta(0x0F01);
    a.ldaAbs(0x0F00); a.lsr(); a.and8(3); a.sta(0x0F06);
    a.lda8(0);
    a.sta(0x0F03); a.sta(0x0F04); a.sta(0x0F05); a.sta(0x0F40); a.sta(0x0F41);
    a.sta(0x0F07); a.sta(0x0F08); a.sta(0x0F0E);
    a.sta(0x0F0F); a.sta(0x0F11);
    a.lda8(0xFF); a.sta(0x0F10);
    // gather glowing light tiles (torch, campfire, crystal) into the light list
    a.ldx16(0);
    a.label('lsLightScan');
    a.ldaAbsX(0x0500); a.and8(0x20); a.beq('lsLightNext');
    a.ldaAbs(0x0F11); a.cmp8(16); a.bcs('lsLightNext');
    a.txa(); a.and8(0x0F); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adc8(8); a.sta(0x55);
    a.txa(); a.and8(0xF0); a.clc(); a.adc8(0x28); a.sta(0x56);
    a.phx();
    a.ldaAbs(0x0F11); a.asl(); a.tay8();
    a.ldaAbs(0x55); a.staAbsY(0x0F12);
    a.ldaAbs(0x56); a.staAbsY(0x0F13);
    a.incAbs(0x0F11);
    a.plx();
    a.label('lsLightNext');
    a.inx(); a.cpx16(0x00C0); a.bne('lsLightScan');
    // rain splash spots: scattered walkable ground tiles of this area (purely visual)
    a.ldaAbs(0x0F06); a.cmp8(1); a.bne('lsSplashDone');
    a.ldx16(0);
    a.label('lsSplashScan');
    a.ldaAbsX(0x0500); a.and8(0x3F); a.bne('lsSplashNext');
    a.txa(); a.sta(0x55);
    a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x56);
    a.asl(); a.asl(); a.clc(); a.adcAbs(0x56); a.clc(); a.adcAbs(0x55);
    a.clc(); a.adcAbs(Z.section); a.and8(7); a.bne('lsSplashNext');
    a.ldaAbs(0x55); a.and8(15); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adc8(8); a.sta(0x56);
    a.ldaAbs(0x55); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adc8(40); a.sta(0x57);
    a.ldaAbs(0x0F41); a.cmp8(16); a.bcs('lsSplashDone');
    a.asl(); a.tay8();
    a.ldaAbs(0x56); a.staAbsY(0x0F42);
    a.ldaAbs(0x57); a.staAbsY(0x0F43);
    a.incAbs(0x0F41);
    a.label('lsSplashNext');
    a.inx(); a.cpx16(0x00C0); a.bne('lsSplashScan');
    a.label('lsSplashDone');
    a.ldy16(6); a.ldaIndY(Z.descLo); a.sta(0x46);
    a.ldy16(7); a.ldaIndY(Z.descLo); a.sta(0x44);
    a.ldy16(8); a.ldaIndY(Z.descLo); a.sta(0x45);
    a.ldx16(0); a.ldy16(0); a.stz(Z.entityCount);
    a.label('lsEntLoop');
    a.ldaLongIndY(0x44);
    a.beq('lsEntDone');
    a.lda8(16); a.sta(0x30);
    a.label('lsEntCopy');
    a.ldaLongIndY(0x44);
    a.staAbsX(0x0800);
    a.iny(); a.inx();
    a.decAbs(0x30); a.bne('lsEntCopy');
    a.incAbs(Z.entityCount);
    a.phy();
    a.ldaAbs(Z.section); a.sta(0x50);
    a.ldaAbs(Z.entityCount); a.decA(); a.sta(0x51);
    a.jsr('pickupBitPrep');
    a.ldaAbs(0x52); a.sta(0x55); a.stz(0x56);
    a.ldyAbs(0x55);
    a.ldaAbsY(0x0E00); a.andAbs(0x53); a.beq('lsEntNotTaken');
    a.ldaAbsX(0x07F0); a.cmp8(4); a.beq('lsEntClearPickup');
    a.cmp8(5); a.bne('lsEntNotTaken');
    a.ldaAbsX(0x07F6); a.cmp8(6); a.bne('lsEntNotTaken');
    a.lda8(1); a.staAbsX(0x07FA);
    a.lda8(chestOpenKind); a.staAbsX(0x07F1);
    a.bra('lsEntNotTaken');
    a.label('lsEntClearPickup');
    a.lda8(0); a.staAbsX(0x07F0);
    a.label('lsEntNotTaken');
    a.ply();
    a.ldaAbs(Z.entityCount); a.cmp8(32); a.bcc('lsEntLoop');
    a.label('lsEntDone');
    // clear per-entity pursuit state (0x0600..0x07FF: aim timer + committed heading)
    a.ldx16(0); a.lda8(0);
    a.label('lsAiClear');
    a.staAbsX(0x0600); a.inx(); a.cpx16(0x0200); a.bne('lsAiClear');
    a.ldx16(0);
    a.label('lsProjLoop');
    a.lda8(0x00); a.staAbsX(0x0A00);
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('lsProjLoop');
    a.stz(Z.dialogueActive);
    a.stz(Z.nearNpc);
    a.stz(Z.promptCur);
    a.ldy16(13); a.ldaIndY(Z.descLo); a.jsr('setMusic');
    a.lda8(0x01); a.sta(Z.dmaMode);
    a.rts();

    a.label('buildOam');
    a.ldx16(0);
    a.lda8(0xF0);
    a.label('boHide');
    a.staAbsX(0x0201);
    for (let i = 0; i < 4; i++) a.inx();
    a.cpx16(0x0200); a.bne('boHide');
    a.lda8(0x00); a.sta(Z.oamLo); a.lda8(0x02); a.sta(Z.oamHi);
    a.lda8(0x30); a.sta(Z.sprPrio);
    // ---- HUD layer (drawn first so every status element stays visible) ----
    // hearts
    a.stz(0x30);
    a.label('boHeartLoop');
    a.ldaAbs(0x30); a.cmp8(0x03); a.bcs('boHeartsDone');
    a.ldaAbs(Z.hp); a.beq('boHeartEmpty');
    a.cmpAbs(0x30); a.beq('boHeartEmpty'); a.bcc('boHeartEmpty');
    a.lda8(heartFullKind); a.bra('boHeartKind');
    a.label('boHeartEmpty');
    a.lda8(heartEmptyKind);
    a.label('boHeartKind');
    a.sta(0x42);
    a.ldaAbs(0x30); a.sta(0x32);
    a.asl(); a.asl(); a.asl(); a.asl();
    a.sec(); a.sbcAbs(0x32); a.clc(); a.adc8(6); a.sta(0x40);
    a.lda8(0x06); a.sta(0x41);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.incAbs(0x30);
    a.bra('boHeartLoop');
    a.label('boHeartsDone');
    // fireball spell icon
    a.ldaAbs(0x0D03); a.beq('boFlameDim');
    a.lda8(0x01); a.bra('boFlameSet');
    a.label('boFlameDim');
    a.lda8(0x00);
    a.label('boFlameSet');
    a.sta(0x43);
    a.lda8(hudFlameKind); a.sta(0x42);
    a.lda8(54); a.sta(0x40);
    a.lda8(0x06); a.sta(0x41);
    a.stz(0x44);
    a.jsr('drawSprite');
    // mana pips
    a.stz(0x30);
    a.label('boManaLoop');
    a.ldaAbs(0x30); a.cmp8(6); a.bcs('boManaDone');
    a.cmpAbs(0x0D02); a.bcc('boManaFull');
    a.lda8(0x00); a.bra('boManaFrame');
    a.label('boManaFull');
    a.lda8(0x01);
    a.label('boManaFrame');
    a.sta(0x43);
    a.lda8(manaPipKind); a.sta(0x42);
    a.ldaAbs(0x30); a.sta(0x31);
    a.asl(); a.asl(); a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(64); a.sta(0x40);
    a.lda8(0x08); a.sta(0x41);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.incAbs(0x30);
    a.bra('boManaLoop');
    a.label('boManaDone');
    // keyring: owned coloured keys and the boss key in the HUD
    const hudKeyDefs = [
      { addr: 0x0D35, kind: miniKeyIds[0], x: 110 },
      { addr: 0x0D37, kind: miniKeyIds[1], x: 128 },
      { addr: 0x0D38, kind: miniKeyIds[2], x: 146 },
      { addr: 0x0D39, kind: miniKeyIds[3], x: 164 }
    ];
    hudKeyDefs.forEach((kd, idx) => {
      const skip = 'boHudKeySkip' + idx;
      const noNum = 'boHudKeyNoNum' + idx;
      a.ldaAbs(kd.addr); a.beq(skip);
      a.sta(0x55);
      a.lda8(kd.kind); a.sta(0x42); a.lda8(kd.x); a.sta(0x40); a.lda8(8); a.sta(0x41);
      a.stz(0x43); a.stz(0x44);
      a.jsr('drawSprite');
      a.ldaAbs(0x55); a.cmp8(2); a.bcc(noNum);
      a.cmp8(10); a.bcc('boHudKeyCnt' + idx); a.lda8(9);
      a.label('boHudKeyCnt' + idx); a.sta(0x43);
      a.lda8(kd.x + 11); a.sta(0x40); a.lda8(12); a.sta(0x41);
      a.lda8(hudDigitKind); a.sta(0x42); a.stz(0x44);
      a.jsr('drawSprite');
      a.label(noNum);
      a.label(skip);
    });
    a.ldaAbs(0x0D3A); a.beq('boHudBossKeyDone');
    a.lda8(miniBossKeyKind); a.sta(0x42); a.lda8(184); a.sta(0x40); a.lda8(8); a.sta(0x41);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boHudBossKeyDone');
    // rupee counter (icon + 3 BCD digits)
    a.lda8(hudRupeeKind); a.sta(0x42);
    a.lda8(206); a.sta(0x40);
    a.lda8(0x06); a.sta(0x41);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.ldaAbs(0x0D01); a.and8(0x0F); a.sta(0x30);
    a.ldaAbs(0x0D00); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.and8(0x0F); a.sta(0x31);
    a.ldaAbs(0x0D00); a.and8(0x0F); a.sta(0x32);
    a.ldaAbs(0x30); a.bne('boDigitH');
    a.lda8(10);
    a.label('boDigitH');
    a.sta(0x43);
    a.lda8(hudDigitKind); a.sta(0x42);
    a.lda8(216); a.sta(0x40);
    a.lda8(0x06); a.sta(0x41);
    a.stz(0x44); a.jsr('drawSprite');
    a.ldaAbs(0x30); a.oraAbs(0x31); a.bne('boDigitTVal');
    a.lda8(10); a.bra('boDigitTSet');
    a.label('boDigitTVal');
    a.ldaAbs(0x31);
    a.label('boDigitTSet');
    a.sta(0x43);
    a.lda8(hudDigitKind); a.sta(0x42);
    a.lda8(222); a.sta(0x40);
    a.lda8(0x06); a.sta(0x41);
    a.stz(0x44); a.jsr('drawSprite');
    a.ldaAbs(0x32); a.sta(0x43);
    a.lda8(hudDigitKind); a.sta(0x42);
    a.lda8(228); a.sta(0x40);
    a.lda8(0x06); a.sta(0x41);
    a.stz(0x44); a.jsr('drawSprite');
    // inventory belt sits at the bottom centre of the playfield like Play Test
    a.lda8(0x20); a.sta(Z.sprPrio);
    // apple stack count badges (drawn before the item icons so they sit in front)
    a.ldx16(0);
    a.label('boSlotCountLoop');
    a.ldaAbsX(0x0D04); a.cmp8(0x0B); a.bne('boSlotCountNext');
    a.ldaAbsX(0x0D1A); a.beq('boSlotCountNext');
    a.sta(0x58);
    a.lda8(0); a.sta(0x59);
    a.label('boSlotCountDiv');
    a.ldaAbs(0x58); a.cmp8(10); a.bcc('boSlotCountDivDone');
    a.sec(); a.sbc8(10); a.sta(0x58);
    a.incAbs(0x59);
    a.bra('boSlotCountDiv');
    a.label('boSlotCountDivDone');
    a.txa(); a.sta(0x30);
    a.asl(); a.sta(0x31);
    a.ldaAbs(0x30); a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(93); a.sta(0x40);
    a.lda8(206); a.sta(0x41);
    a.ldaAbs(0x59); a.beq('boSlotCountOnes');
    a.sta(0x43);
    a.lda8(hudDigitKind); a.sta(0x42);
    a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.label('boSlotCountOnes');
    a.ldaAbs(0x58); a.sta(0x43);
    a.lda8(hudDigitKind); a.sta(0x42);
    a.ldaAbs(0x40); a.clc(); a.adc8(8); a.sta(0x40);
    a.lda8(206); a.sta(0x41);
    a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.label('boSlotCountNext');
    a.inx(); a.cpx16(4); a.bne('boSlotCountLoop');
    // inventory belt item icons
    a.ldx16(0);
    a.label('boSlotItemLoop');
    a.ldaAbsX(0x0D04); a.beq('boSlotItemNext');
    a.sta(0x57);
    a.txa(); a.sta(0x30);
    a.asl(); a.sta(0x31);
    a.ldaAbs(0x30); a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(93); a.sta(0x40);
    a.lda8(200); a.sta(0x41);
    a.ldaAbs(0x57); a.decA(); a.tay8(); a.ldaAbsY(0xC730); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    // full watering can shows a blue water-drop pip on its slot
    a.ldaAbs(0x57); a.cmp8(1); a.bne('boSlotItemNext');
    a.ldaAbs(0x0D0D); a.beq('boSlotItemNext');
    a.ldaAbs(0x30); a.asl(); a.sta(0x31);
    a.ldaAbs(0x30); a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(104); a.sta(0x40);
    a.lda8(208); a.sta(0x41);
    a.lda8(manaPipKind); a.sta(0x42);
    a.lda8(1); a.sta(0x43);
    a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.label('boSlotItemNext');
    a.inx(); a.cpx16(4); a.bne('boSlotItemLoop');
    // slot panel backgrounds (drawn last so icons and frames sit on top of them)
    a.stz(0x30);
    a.label('boSlotBgLoop');
    a.ldaAbs(0x30); a.asl(); a.sta(0x31);
    a.ldaAbs(0x30); a.asl(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(93); a.sta(0x40);
    a.lda8(200); a.sta(0x41);
    a.lda8(slotBgKind); a.sta(0x42);
    a.ldaAbs(0x30); a.cmpAbs(0x0D0A); a.bne('boSlotBgNorm');
    a.lda8(1); a.bra('boSlotBgSet');
    a.label('boSlotBgNorm'); a.lda8(0);
    a.label('boSlotBgSet'); a.sta(0x43);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.incAbs(0x30); a.ldaAbs(0x30); a.cmp8(4); a.bne('boSlotBgLoop');
    // shop panel is open: only the HUD sprites are drawn above it
    a.ldaAbs(0x0D30); a.bne('boDone');
    // item-get fanfare: panel tiles are up, draw only the item icon above them
    a.ldaAbs(0x0D43); a.beq('boNotItemGet');
    a.jsr('buildItemGetOam');
    a.bra('boDone');
    a.label('boNotItemGet');
    // map / journal overlay: panel tiles are up, draw the overlay's own sprites
    a.ldaAbs(0x0D3D); a.beq('boNotOverlay');
    a.jsr('buildOverlayOam');
    a.bra('boDone');
    a.label('boNotOverlay');
    // speech bubble above the nearby NPC
    a.ldaAbs(Z.dialogueActive); a.bne('boNoTalk');
    a.ldaAbs(Z.nearNpc); a.beq('boNoTalk');
    a.decA();
    a.sta(0x58); a.stz(0x59);
    for (let i = 0; i < 4; i++) { a.aslAbs(0x58); a.rolAbs(0x59); }
    a.ldxAbs(0x58);
    a.ldaAbsX(0x0802); a.clc(); a.adc8(8); a.sta(0x40);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(0x20); a.sta(0x41);
    a.lda8(talkIconKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoTalk');
    a.lda8(0x20); a.sta(Z.sprPrio);
    // shield overlay (drawn first so it appears on top of the hero sprite)
    a.ldaAbs(Z.shieldFlag); a.beq('boNoShield');
    a.ldaAbs(Z.heroX); a.sta(0x40);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x20); a.sta(0x41);
    a.lda8(shieldKind); a.sta(0x42);
    a.ldaAbs(Z.dir); a.sta(0x43);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoShield');
    // hero (blinks while invulnerable, like Play Test)
    a.ldaAbs(Z.invuln); a.beq('boHeroDraw');
    a.ldaAbs(Z.frameCounter); a.and8(0x02); a.bne('boHeroSkip');
    a.label('boHeroDraw');
    a.ldaAbs(Z.heroX); a.sta(0x40);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x20); a.sta(0x41);
    a.lda8(heroKind); a.sta(0x42);
    a.ldaAbs(Z.dir); a.asl(); a.asl(); a.oraAbs(Z.frame); a.sta(0x43);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boHeroSkip');
    // entities
    a.ldaAbs(Z.entityCount); a.beq('boNoEnt');
    a.sta(0x30);
    a.ldx16(0);
    a.label('boEntLoop');
    a.ldaAbsX(0x0800); a.beq('boEntNext');
    a.sta(0x45);
    a.ldaAbsX(0x0802); a.sta(0x40);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(0x20); a.sta(0x41);
    a.ldaAbsX(0x0801); a.sta(0x42);
    a.ldaAbs(0x45); a.cmp8(0x01); a.beq('boNpcFrame');
    a.ldaAbs(Z.frameCounter); a.lsr(); a.lsr(); a.lsr(); a.and8(0x03); a.sta(0x43);
    a.ldaAbsX(0x0808); a.and8(0x01); a.sta(0x44);
    a.bra('boEntDraw');
    a.label('boNpcFrame');
    a.ldaAbs(Z.frameCounter); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.and8(0x01); a.sta(0x43);
    a.stz(0x44);
    a.label('boEntDraw');
    a.ldaAbs(0x45); a.cmp8(0x05); a.bne('boEntDrawTree');
    a.ldaAbsX(0x0806); a.cmp8(3); a.bne('boEntDrawTree');
    a.phx();
    a.lda8(appleItemKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.plx();
    a.ldaAbsX(0x0802); a.sta(0x40);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(0x20); a.sta(0x41);
    a.ldaAbsX(0x0801); a.sta(0x42);
    a.ldaAbs(Z.frameCounter); a.lsr(); a.lsr(); a.lsr(); a.and8(0x03); a.sta(0x43);
    a.ldaAbsX(0x0808); a.and8(0x01); a.sta(0x44);
    a.label('boEntDrawTree');
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.label('boEntNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('boEntLoop');
    a.label('boNoEnt');
    // bomb placed at the hero's feet (blinks quickly while the fuse burns)
    a.ldaAbs(0x0D12); a.beq('boNoBomb');
    a.ldaAbs(0x0D15); a.cmp8(16); a.bcs('boBombDraw');
    a.ldaAbs(Z.frameCounter); a.and8(0x02); a.beq('boNoBomb');
    a.label('boBombDraw');
    a.ldaAbs(0x0D13); a.sta(0x40);
    a.ldaAbs(0x0D14); a.clc(); a.adc8(0x24); a.sta(0x41);
    a.lda8(bombKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoBomb');
    // bomb blast flash
    a.ldaAbs(0x0D17); a.beq('boNoBlast');
    a.ldaAbs(0x0D18); a.sta(0x40);
    a.ldaAbs(0x0D19); a.clc(); a.adc8(0x24); a.sta(0x41);
    a.lda8(fireballKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoBlast');
    // projectiles
    a.ldx16(0);
    a.label('boProjLoop');
    a.ldaAbsX(0x0A00); a.beq('boProjNext');
    a.cmp8(2); a.beq('boBeam');
    a.cmp8(3); a.beq('boFireball');
    a.cmp8(4); a.beq('boArrow');
    a.cmp8(5); a.beq('boBoomerang');
    a.ldaAbsX(0x0A01); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x20); a.sta(0x41);
    a.lda8(shotKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.bra('boProjNext');
    a.label('boFireball');
    a.ldaAbsX(0x0A01); a.cmp8(8); a.bcc('boFireXZero');
    a.sec(); a.sbc8(8); a.bra('boFireXSet');
    a.label('boFireXZero'); a.lda8(0);
    a.label('boFireXSet'); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x18); a.sta(0x41);
    a.lda8(fireballKind); a.sta(0x42);
    a.ldaAbs(Z.frameCounter); a.lsr(); a.lsr(); a.and8(0x01); a.sta(0x43);
    a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.bra('boProjNext');
    a.label('boArrow');
    a.ldaAbsX(0x0A01); a.cmp8(8); a.bcc('boArrowXZero');
    a.sec(); a.sbc8(8); a.bra('boArrowXSet');
    a.label('boArrowXZero'); a.lda8(0);
    a.label('boArrowXSet'); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x18); a.sta(0x41);
    a.ldaAbsX(0x0A03); a.beq('boArrowVert');
    a.lda8(arrowHKind); a.sta(0x42);
    a.ldaAbsX(0x0A03); a.bmi('boArrowLeft');
    a.lda8(0); a.bra('boArrowFlipSet');
    a.label('boArrowLeft'); a.lda8(1);
    a.label('boArrowFlipSet'); a.sta(0x44);
    a.stz(0x43);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.bra('boProjNext');
    a.label('boArrowVert');
    a.lda8(arrowVKind); a.sta(0x42);
    a.ldaAbsX(0x0A04); a.bmi('boArrowUp');
    a.lda8(0); a.bra('boArrowVFlipSet');
    a.label('boArrowUp'); a.lda8(2);
    a.label('boArrowVFlipSet'); a.sta(0x44);
    a.stz(0x43);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.bra('boProjNext');
    a.label('boBoomerang');
    a.ldaAbsX(0x0A01); a.cmp8(8); a.bcc('boBmXZero');
    a.sec(); a.sbc8(8); a.bra('boBmXSet');
    a.label('boBmXZero'); a.lda8(0);
    a.label('boBmXSet'); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x18); a.sta(0x41);
    a.lda8(boomerangKind); a.sta(0x42);
    a.ldaAbs(Z.frameCounter); a.lsr(); a.lsr(); a.and8(3); a.sta(0x43);
    a.stz(0x44);
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.bra('boProjNext');
    a.label('boBeam');
    a.ldaAbsX(0x0A05); a.sta(0x45);
    a.cmp8(2); a.bcc('boBeamVert');
    a.ldaAbsX(0x0A01); a.cmp8(12); a.bcc('boBeamHXZero');
    a.sec(); a.sbc8(12); a.bra('boBeamHXSet');
    a.label('boBeamHXZero'); a.lda8(0);
    a.label('boBeamHXSet'); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x18); a.sta(0x41);
    a.lda8(beamHKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.ldaAbs(0x45); a.cmp8(2); a.bne('boBeamDraw');
    a.lda8(1); a.sta(0x44);
    a.bra('boBeamDraw');
    a.label('boBeamVert');
    a.ldaAbsX(0x0A01); a.cmp8(8); a.bcc('boBeamVXZero');
    a.sec(); a.sbc8(8); a.bra('boBeamVXSet');
    a.label('boBeamVXZero'); a.lda8(0);
    a.label('boBeamVXSet'); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.clc(); a.adc8(0x14); a.sta(0x41);
    a.lda8(beamVKind); a.sta(0x42);
    a.stz(0x43); a.stz(0x44);
    a.ldaAbs(0x45); a.beq('boBeamDraw');
    a.lda8(2); a.sta(0x44);
    a.label('boBeamDraw');
    a.phx(); a.jsr('drawSprite'); a.plx();
    a.label('boProjNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('boProjLoop');
    // sword slash arc (drawn last so a crowded room never loses hero or entity sprites)
    a.ldaAbs(Z.attackTimer); a.beq('boNoSlash');
    a.ldaAbs(Z.heroX); a.cmp8(12); a.bcc('slashXZero');
    a.sec(); a.sbc8(12); a.bra('slashXSet');
    a.label('slashXZero'); a.lda8(0);
    a.label('slashXSet'); a.sta(0x40);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x14); a.sta(0x41);
    a.lda8(slashKind); a.sta(0x42);
    a.ldaAbs(Z.attackDir); a.asl(); a.sta(0x43);
    a.ldaAbs(Z.attackTimer); a.cmp8(7); a.bcs('slashFrameSet');
    a.ldaAbs(0x43); a.incA(); a.sta(0x43);
    a.label('slashFrameSet');
    a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boNoSlash');
    // rain splashes on the ground (purely visual, drawn last so they never push out real sprites)
    a.ldaAbs(0x0F06); a.cmp8(1); a.bne('boSplashDone');
    a.stz(0x30);
    a.label('boSplashLoop');
    a.ldaAbs(0x30); a.cmpAbs(0x0F41); a.bcs('boSplashDone');
    // phase = (frameCounter + i*7) & 63; visible for the first 20 frames
    a.ldaAbs(0x30); a.sta(0x31);
    a.asl(); a.asl(); a.asl(); a.clc(); a.sbcAbs(0x31);
    a.clc(); a.adcAbs(Z.frameCounter);
    a.and8(0x3F);
    a.cmp8(20); a.bcs('boSplashNext');
    a.cmp8(5); a.bcc('boSplashF0');
    a.cmp8(12); a.bcc('boSplashF1');
    a.lda8(2); a.bra('boSplashFrame');
    a.label('boSplashF0'); a.lda8(0); a.bra('boSplashFrame');
    a.label('boSplashF1'); a.lda8(1);
    a.label('boSplashFrame'); a.sta(0x43);
    a.ldaAbs(0x30); a.asl(); a.tay8();
    a.ldaAbsY(0x0F42); a.sta(0x40);
    a.ldaAbsY(0x0F43); a.sta(0x41);
    a.lda8(splashKind); a.sta(0x42);
    a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boSplashNext');
    a.incAbs(0x30);
    a.bra('boSplashLoop');
    a.label('boSplashDone');
    a.label('boDone');
    a.rts();

    a.label('drawSprite');
    a.ldaAbs(Z.oamHi); a.cmp8(0x04); a.bcc('dsStart');
    a.jmp('dsDone');
    a.label('dsStart');
    a.ldaAbs(0x42); a.sta(0x52); a.stz(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.ldxAbs(0x52);
    a.ldaAbsX(0xE000); a.sta(0x45);
    a.ldaAbsX(0xE001); a.sta(0x46);
    a.ldaAbsX(0xE002); a.sta(0x48);
    a.ldaAbsX(0xE004); a.sta(0x4A);
    a.ldaAbsX(0xE005); a.sta(0x4B);
    a.ldaAbs(0x43); a.andAbs(0x48); a.sta(0x49);
    a.stz(0x50); a.stz(0x51);
    a.ldaAbs(0x46); a.sta(0x54);
    a.label('dsStride');
    a.ldaAbs(0x54); a.beq('dsStrideDone');
    a.clc(); a.ldaAbs(0x50); a.adcAbs(0x45); a.sta(0x50);
    a.ldaAbs(0x51); a.adc8(0x00); a.sta(0x51);
    a.decAbs(0x54); a.bra('dsStride');
    a.label('dsStrideDone');
    a.aslAbs(0x50); a.rolAbs(0x51);
    a.ldaAbs(0x49); a.beq('dsMulDone');
    a.label('dsMul');
    a.clc(); a.ldaAbs(0x4A); a.adcAbs(0x50); a.sta(0x4A);
    a.ldaAbs(0x4B); a.adcAbs(0x51); a.sta(0x4B);
    a.decAbs(0x49); a.bne('dsMul');
    a.label('dsMulDone');
    a.ldxAbs(0x4A);
    a.ldaAbs(0x41); a.sta(0x4D);
    a.ldaAbs(0x44); a.and8(0x02); a.beq('dsRowYOk');
    a.ldaAbs(0x46); a.decA(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adcAbs(0x4D); a.sta(0x4D);
    a.label('dsRowYOk');
    a.ldaAbs(0x40); a.sta(0x4C);
    a.ldaAbs(0x44); a.and8(0x01); a.beq('dsColXOk');
    a.ldaAbs(0x45); a.decA(); a.asl(); a.asl(); a.asl();
    a.clc(); a.adcAbs(0x4C); a.sta(0x4C);
    a.label('dsColXOk');
    a.stz(0x47);
    a.label('dsRowLoop');
    a.ldaAbs(0x47); a.cmpAbs(0x46); a.bcs('dsDone');
    a.ldaAbs(0x4C); a.sta(0x4E);
    a.stz(0x48);
    a.label('dsColLoop');
    a.ldaAbs(0x48); a.cmpAbs(0x45); a.bcs('dsRowNext');
    a.ldy16(0); a.ldaAbs(0x4E); a.staIndY(0x60);
    a.ldy16(1); a.ldaAbs(0x4D); a.staIndY(0x60);
    a.ldy16(2); a.ldaAbsX(0xD000); a.staIndY(0x60);
    a.ldaAbsX(0xD001); a.oraAbs(Z.sprPrio); a.sta(0x4F);
    a.ldaAbs(0x44); a.and8(0x01); a.beq('dsNoFlip');
    a.ldaAbs(0x4F); a.ora8(0x40); a.sta(0x4F);
    a.label('dsNoFlip');
    a.ldaAbs(0x44); a.and8(0x02); a.beq('dsNoVFlip');
    a.ldaAbs(0x4F); a.ora8(0x80); a.sta(0x4F);
    a.label('dsNoVFlip');
    a.ldy16(3); a.ldaAbs(0x4F); a.staIndY(0x60);
    a.inx(); a.inx();
    a.clc(); a.ldaAbs(0x60); a.adc8(0x04); a.sta(0x60);
    a.ldaAbs(0x61); a.adc8(0x00); a.sta(0x61);
    a.ldaAbs(0x61); a.cmp8(0x04); a.bcs('dsDone');
    a.ldaAbs(0x44); a.and8(0x01); a.beq('dsXRight');
    a.ldaAbs(0x4E); a.sec(); a.sbc8(0x08); a.sta(0x4E);
    a.bra('dsXNext');
    a.label('dsXRight');
    a.ldaAbs(0x4E); a.clc(); a.adc8(0x08); a.sta(0x4E);
    a.label('dsXNext');
    a.incAbs(0x48); a.bra('dsColLoop');
    a.label('dsRowNext');
    a.ldaAbs(0x44); a.and8(0x02); a.beq('dsYDown');
    a.ldaAbs(0x4D); a.sec(); a.sbc8(0x08); a.sta(0x4D);
    a.bra('dsYNext');
    a.label('dsYDown');
    a.ldaAbs(0x4D); a.clc(); a.adc8(0x08); a.sta(0x4D);
    a.label('dsYNext');
    a.incAbs(0x47); a.jmp('dsRowLoop');
    a.label('dsDone');
    a.rts();
  }


  function emitHeroFinal(c) {
    const a = c.a, Z = c.Z;
    const chestOpenKind = (c.assets || {}).chestOpenKind || 0;
    a.label('updateHero');
    a.ldaAbs(Z.pad); a.and8(0x08); a.bne('goUp');
    a.ldaAbs(Z.pad); a.and8(0x04); a.bne('goDown');
    a.ldaAbs(Z.pad); a.and8(0x02); a.bne('goLeft');
    a.ldaAbs(Z.pad); a.and8(0x01); a.bne('goRight');
    a.stz(Z.frame); a.stz(Z.walkTimer);
    a.rts();
    a.label('goUp');
    a.ldaAbs(Z.heroY); a.bne('upMove');
    a.jsr('tryTransUp'); a.rts();
    a.label('upMove');
    a.lda8(0x01); a.sta(Z.dir);
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.cmp8(0x02); a.bcc('upClamp');
    a.sec(); a.sbc8(0x02); a.bra('upSetY');
    a.label('upClamp'); a.lda8(0x00);
    a.label('upSetY'); a.sta(0x59); a.jmp('tryMove');
    a.label('goDown');
    a.ldaAbs(Z.heroY); a.cmp8(0xB0); a.bcs('goDownTrans');
    a.lda8(0x00); a.sta(Z.dir);
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x02); a.sta(0x59); a.jmp('tryMove');
    a.label('goDownTrans'); a.jsr('tryTransDown'); a.rts();
    a.label('goLeft');
    a.ldaAbs(Z.heroX); a.bne('leftMove');
    a.jsr('tryTransLeft'); a.rts();
    a.label('leftMove');
    a.lda8(0x02); a.sta(Z.dir);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.ldaAbs(Z.heroX); a.cmp8(0x02); a.bcc('leftClamp');
    a.sec(); a.sbc8(0x02); a.bra('leftSetX');
    a.label('leftClamp'); a.lda8(0x00);
    a.label('leftSetX'); a.sta(0x58); a.jmp('tryMove');
    a.label('goRight');
    a.ldaAbs(Z.heroX); a.cmp8(0xF0); a.bcs('goRightTrans');
    a.lda8(0x03); a.sta(Z.dir);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(0x02); a.sta(0x58); a.jmp('tryMove');
    a.label('goRightTrans'); a.jsr('tryTransRight'); a.rts();

    a.label('tryMove');
    a.ldaAbs(0x58); a.cmp8(0xF1); a.bcs('moveBlocked');
    a.ldaAbs(0x59); a.cmp8(0xB1); a.bcs('moveBlocked');
    a.jsr('checkPos');
    a.beq('tryMoveGo');
    a.jsr('tryUnlockDoors');
    a.beq('tryBlockPush');
    a.jsr('checkPos');
    a.beq('tryMoveGo');
    a.bra('moveBlocked');
    a.label('tryBlockPush');
    a.jsr('tryPushBlock');
    a.beq('moveBlocked');
    a.jsr('checkPos');
    a.bne('moveBlocked');
    a.label('tryMoveGo');
    a.ldaAbs(0x58); a.sta(Z.heroX);
    a.ldaAbs(0x59); a.sta(Z.heroY);
    a.incAbs(Z.walkTimer);
    a.ldaAbs(Z.walkTimer); a.cmp8(8); a.bcc('moveDone');
    a.stz(Z.walkTimer);
    a.ldaAbs(Z.frame); a.incA(); a.and8(3); a.sta(Z.frame);
    a.label('moveDone'); a.rts();
    a.label('moveBlocked');
    a.stz(Z.frame); a.stz(Z.walkTimer);
    a.rts();

    a.label('checkEntityBlock');
    a.ldaAbs(Z.entityCount); a.beq('cebFree');
    a.sta(0x5A);
    a.ldx16(0);
    a.label('cebLoop');
    a.ldaAbsX(0x0800); a.cmp8(2); a.beq('cebActive');
    a.cmp8(3); a.beq('cebActive');
    a.cmp8(5); a.bne('cebNext');
    a.ldaAbsX(0x0806); a.cmp8(5); a.beq('cebSolid');
    a.cmp8(6); a.bne('cebNext');
    a.label('cebSolid');
    a.lda8(14); a.sta(0x5D); a.bra('cebOverlap');
    a.label('cebActive');
    a.ldaAbsX(0x0804); a.beq('cebNext');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('cebBoss');
    a.lda8(14); a.bra('cebThSet');
    a.label('cebBoss'); a.lda8(22);
    a.label('cebThSet'); a.sta(0x5D);
    a.label('cebOverlap');
    a.ldaAbs(0x58); a.cmpAbsX(0x0802); a.bcc('cebCandXNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x50); a.bra('cebCandXOk');
    a.label('cebCandXNeg'); a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(0x58); a.sta(0x50);
    a.label('cebCandXOk');
    a.ldaAbs(0x50); a.cmpAbs(0x5D); a.bcs('cebNext');
    a.ldaAbs(0x59); a.cmpAbsX(0x0803); a.bcc('cebCandYNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x51); a.bra('cebCandYOk');
    a.label('cebCandYNeg'); a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(0x59); a.sta(0x51);
    a.label('cebCandYOk');
    a.ldaAbs(0x51); a.cmpAbs(0x5D); a.bcs('cebNext');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('cebCurXNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.bra('cebCurXOk');
    a.label('cebCurXNeg'); a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52);
    a.label('cebCurXOk');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('cebCurYNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x53); a.bra('cebCurYOk');
    a.label('cebCurYNeg'); a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x53);
    a.label('cebCurYOk');
    a.ldaAbs(0x52); a.cmpAbs(0x5D); a.bcs('cebBlock');
    a.ldaAbs(0x53); a.cmpAbs(0x5D); a.bcs('cebBlock');
    a.ldaAbs(0x50); a.cmpAbs(0x52); a.bcc('cebBlock');
    a.ldaAbs(0x51); a.cmpAbs(0x53); a.bcc('cebBlock');
    a.ldaAbs(0x50); a.cmpAbs(0x52); a.bne('cebNext');
    a.ldaAbs(0x51); a.cmpAbs(0x53); a.beq('cebBlock');
    a.bra('cebNext');
    a.label('cebBlock'); a.lda8(1); a.rts();
    a.label('cebNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x5A); a.bne('cebLoop');
    a.label('cebFree'); a.lda8(0); a.rts();
    a.label('checkPos');
    a.ldaAbs(0x59); a.clc(); a.adc8(0x02); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x50);
    a.ldaAbs(0x59); a.clc(); a.adc8(0x0D); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x51);
    a.ldaAbs(0x58); a.clc(); a.adc8(0x02); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x52);
    a.ldaAbs(0x58); a.clc(); a.adc8(0x0D); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x53);
    a.jsr('checkCorners'); a.bne('cpBlocked');
    a.jsr('checkEntityBlock'); a.rts();
    a.label('cpBlocked'); a.lda8(0x01); a.rts();
    a.label('checkCorners');
    a.ldaAbs(0x50); a.sta(0x54); a.ldaAbs(0x52); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.ldaAbs(0x50); a.sta(0x54); a.ldaAbs(0x53); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.ldaAbs(0x51); a.sta(0x54); a.ldaAbs(0x52); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.ldaAbs(0x51); a.sta(0x54); a.ldaAbs(0x53); a.sta(0x55); a.jsr('cellSolid'); a.bne('ccBlocked');
    a.lda8(0x00); a.rts();
    a.label('ccBlocked'); a.lda8(0x01); a.rts();
    a.label('cellSolid');
    a.ldaAbs(0x54); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x55); a.sta(0x56);
    a.stz(0x57);
    a.ldyAbs(0x56);
    a.ldaAbsY(0x0500); a.and8(0x01);
    a.rts();

    a.label('tryTransLeft'); a.lda8(0x00); a.sta(0x5E); a.ldy16(9); a.bra('transCommon');
    a.label('tryTransRight'); a.lda8(0x01); a.sta(0x5E); a.ldy16(10); a.bra('transCommon');
    a.label('tryTransUp'); a.lda8(0x02); a.sta(0x5E); a.ldy16(11); a.bra('transCommon');
    a.label('tryTransDown'); a.lda8(0x03); a.sta(0x5E); a.ldy16(12); a.bra('transCommon');
    a.label('transCommon');
    a.ldaIndY(Z.descLo);
    a.cmp8(0xFF); a.bne('transGo'); a.jmp('transNone');
    a.label('transGo');
    a.sta(Z.section); a.stz(Z.sectionHi);
    a.jsr('loadSection');
    a.ldaAbs(0x5E); a.beq('transDoLeft');
    a.cmp8(0x01); a.beq('transDoRight');
    a.cmp8(0x02); a.beq('transDoUp');
    a.lda8(0x00); a.sta(Z.heroY); a.bra('adjX');
    a.label('transDoLeft'); a.lda8(0xF0); a.sta(Z.heroX); a.bra('adjY');
    a.label('transDoRight'); a.lda8(0x00); a.sta(Z.heroX); a.bra('adjY');
    a.label('transDoUp'); a.lda8(0xB0); a.sta(Z.heroY); a.bra('adjX');
    a.label('adjY');
    a.lda8(12); a.sta(0x5F);
    a.label('adjYLoop');
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.jsr('checkPos'); a.beq('transDone');
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(0x10); a.sta(Z.heroY);
    a.cmp8(0xC0); a.bcc('adjYNext');
    a.lda8(0x00); a.sta(Z.heroY);
    a.label('adjYNext');
    a.decAbs(0x5F); a.bne('adjYLoop');
    a.bra('transDone');
    a.label('adjX');
    a.lda8(16); a.sta(0x5F);
    a.label('adjXLoop');
    a.ldaAbs(Z.heroX); a.sta(0x58);
    a.ldaAbs(Z.heroY); a.sta(0x59);
    a.jsr('checkPos'); a.beq('transDone');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(0x10); a.sta(Z.heroX);
    a.decAbs(0x5F); a.bne('adjXLoop');
    a.label('transDone');
    a.stz(Z.attackTimer); a.stz(Z.attackCooldown);
    a.rts();
    a.label('transNone');
    a.rts();

    a.label('tryTalkOrAttack');
    a.jsr('tryOpenChest');
    a.beq('ttaNoChest');
    a.rts();
    a.label('ttaNoChest');
    a.ldaAbs(Z.nearNpc); a.beq('ttaAttack');
    a.decA();
    a.sta(0x50); a.stz(0x51);
    for (let i = 0; i < 4; i++) { a.aslAbs(0x50); a.rolAbs(0x51); }
    a.ldxAbs(0x50);
    // a shop stall or a shopkeeper NPC opens the village shop
    a.ldaAbsX(0x0800); a.cmp8(5); a.beq('ttaShop');
    a.cmp8(1); a.bne('ttaDialogue');
    a.ldaAbsX(0x0805); a.and8(0x04); a.bne('ttaShop');
    a.label('ttaDialogue');
    a.jsr('openDialogueX');
    a.rts();
    a.label('ttaShop');
    a.jsr('openShopRom');
    a.rts();
    a.label('ttaAttack');
    a.ldaAbs(Z.attackCooldown); a.bne('ttaDone');
    a.lda8(12); a.sta(Z.attackTimer);
    a.lda8(22); a.sta(Z.attackCooldown);
    a.ldaAbs(Z.dir); a.sta(Z.attackDir);
    a.lda8(sfxCmdFor('sword_swing')); a.jsr('playSfx');
    a.jsr('trySpawnBeam');
    a.jsr('doSwordHit');
    a.label('ttaDone'); a.rts();

    // findFacingChest: returns A=1 with X at a closed Treasure Chest's record when the
    // hero faces it up close, otherwise A=0.
    a.label('findFacingChest');
    a.ldaAbs(Z.entityCount); a.beq('ffcNone');
    a.sta(0x30);
    a.ldx16(0);
    a.label('ffcLoop');
    a.ldaAbsX(0x0800); a.cmp8(5); a.bne('ffcNext');
    a.ldaAbsX(0x0806); a.cmp8(6); a.bne('ffcNext');
    a.ldaAbsX(0x080A); a.bne('ffcNext');
    a.ldaAbsX(0x0802); a.cmpAbs(Z.heroX); a.bcc('ffcDxNeg');
    a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52); a.stz(0x53); a.bra('ffcDxDone');
    a.label('ffcDxNeg');
    a.ldaAbs(Z.heroX); a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.lda8(1); a.sta(0x53);
    a.label('ffcDxDone');
    a.ldaAbsX(0x0803); a.cmpAbs(Z.heroY); a.bcc('ffcDyNeg');
    a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54); a.stz(0x55); a.bra('ffcDyDone');
    a.label('ffcDyNeg');
    a.ldaAbs(Z.heroY); a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.lda8(1); a.sta(0x55);
    a.label('ffcDyDone');
    a.ldaAbs(Z.dir); a.beq('ffcDown'); a.cmp8(1); a.beq('ffcUp'); a.cmp8(2); a.beq('ffcLeft');
    a.ldaAbs(0x53); a.bne('ffcNext');
    a.ldaAbs(0x52); a.beq('ffcNext'); a.cmp8(29); a.bcs('ffcNext');
    a.ldaAbs(0x54); a.cmp8(16); a.bcs('ffcNext'); a.bra('ffcFound');
    a.label('ffcLeft');
    a.ldaAbs(0x53); a.beq('ffcNext');
    a.ldaAbs(0x52); a.beq('ffcNext'); a.cmp8(29); a.bcs('ffcNext');
    a.ldaAbs(0x54); a.cmp8(16); a.bcs('ffcNext'); a.bra('ffcFound');
    a.label('ffcDown');
    a.ldaAbs(0x55); a.bne('ffcNext');
    a.ldaAbs(0x54); a.beq('ffcNext'); a.cmp8(29); a.bcs('ffcNext');
    a.ldaAbs(0x52); a.cmp8(16); a.bcs('ffcNext'); a.bra('ffcFound');
    a.label('ffcUp');
    a.ldaAbs(0x55); a.beq('ffcNext');
    a.ldaAbs(0x54); a.beq('ffcNext'); a.cmp8(29); a.bcs('ffcNext');
    a.ldaAbs(0x52); a.cmp8(16); a.bcs('ffcNext');
    a.label('ffcFound');
    a.lda8(1); a.rts();
    a.label('ffcNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('ffcLoop');
    a.label('ffcNone');
    a.lda8(0); a.rts();

    a.label('tryOpenChest');
    a.jsr('findFacingChest');
    a.beq('tocNone');
    a.jsr('openChestX');
    a.lda8(1); a.rts();
    a.label('tocNone');
    a.lda8(0); a.rts();

    // openChestX: opens the chest record at X, marks it opened for the run and grants its reward.
    a.label('openChestX');
    a.lda8(1); a.staAbsX(0x080A);
    a.lda8(chestOpenKind); a.staAbsX(0x0801);
    a.rep(0x20); a.txa(); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x51); a.sep(0x20);
    a.ldaAbs(Z.section); a.sta(0x50);
    a.jsr('markPickupTaken');
    a.ldaAbsX(0x0802); a.sta(0x54);
    a.ldaAbsX(0x0803); a.sta(0x55);
    a.ldaAbsX(0x0809); a.beq('ocRupees');
    a.cmp8(0x0C); a.beq('ocHeart');
    a.cmp8(0x0D); a.beq('ocMana');
    a.sta(0x57); a.lda8(1); a.sta(0x5B);
    a.phx(); a.jsr('addItemToInv'); a.plx();
    a.cmp8(0xFF); a.beq('ocInvFull');
    a.lda8(sfxCmdFor('chest_open')); a.jsr('playSfx');
    a.ldaAbs(0x57); a.jsr('startItemGet');
    a.rts();
    a.label('ocInvFull');
    a.ldaAbs(0x57); a.jsr('startItemGet');
    a.phx();
    a.jsr('findOldestSlot');
    a.ldaAbsX(0x0D1A); a.sta(0x5C);
    a.ldaAbs(0x57); a.staAbsX(0x0D04);
    a.lda8(1); a.staAbsX(0x0D1A);
    a.incAbs(0x0D22);
    a.ldaAbs(0x0D22); a.staAbsX(0x0D1E);
    a.plx();
    a.ldaAbs(0x58); a.sta(0x57);
    a.ldaAbs(0x57); a.cmp8(0x0B); a.bne('ocDropOne');
    a.ldaAbs(0x5C); a.sta(0x5B); a.bra('ocDropCount');
    a.label('ocDropOne');
    a.lda8(1); a.sta(0x5B);
    a.label('ocDropCount');
    a.ldaAbs(0x54); a.sta(0x50);
    a.ldaAbs(0x55); a.sta(0x51);
    a.phx(); a.jsr('spawnDroppedPickup'); a.plx();
    a.lda8(sfxCmdFor('chest_open')); a.jsr('playSfx');
    a.rts();
    a.label('ocRupees');
    a.lda8(0x20); a.jsr('addRupeeBCD');
    a.lda8(sfxCmdFor('chest_open')); a.jsr('playSfx');
    a.rts();
    a.label('ocHeart');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.bcs('ocHeartFull');
    a.incAbs(Z.hp);
    a.label('ocHeartFull');
    a.lda8(sfxCmdFor('chest_open')); a.jsr('playSfx');
    a.rts();
    a.label('ocMana');
    a.lda8(6); a.sta(0x0D02);
    a.lda8(sfxCmdFor('chest_open')); a.jsr('playSfx');
    a.rts();

    a.label('doSwordHit');
    a.ldaAbs(Z.entityCount); a.beq('dshDone');
    a.sta(0x30);
    a.ldx16(0);
    a.label('dshLoop');
    a.ldaAbsX(0x0800); a.cmp8(0x02); a.beq('dshCheck');
    a.cmp8(0x03); a.bne('dshNext');
    a.label('dshCheck');
    a.ldaAbsX(0x0804); a.beq('dshNext');
    a.ldaAbsX(0x0800); a.cmp8(0x03); a.beq('dshBossOff');
    a.lda8(8); a.bra('dshOffSet');
    a.label('dshBossOff'); a.lda8(16);
    a.label('dshOffSet'); a.sta(0x5D);
    a.ldaAbsX(0x0802); a.clc(); a.adcAbs(0x5D); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adcAbs(0x5D); a.sta(0x5C);
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x5B); a.cmpAbs(0x50); a.bcc('dshDxNeg');
    a.sec(); a.sbcAbs(0x50); a.sta(0x52); a.lda8(1); a.sta(0x53); a.bra('dshDxOk');
    a.label('dshDxNeg');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x5B); a.sta(0x52); a.stz(0x53);
    a.label('dshDxOk');
    a.ldaAbs(0x5C); a.cmpAbs(0x51); a.bcc('dshDyNeg');
    a.sec(); a.sbcAbs(0x51); a.sta(0x54); a.lda8(1); a.sta(0x55); a.bra('dshDyOk');
    a.label('dshDyNeg');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x5C); a.sta(0x54); a.stz(0x55);
    a.label('dshDyOk');
    a.ldaAbs(Z.attackDir); a.beq('dshDown'); a.cmp8(1); a.beq('dshUp'); a.cmp8(2); a.beq('dshLeft');
    a.ldaAbs(0x52); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x53); a.beq('dshNext');
    a.ldaAbs(0x54); a.cmp8(17); a.bcs('dshNext'); a.bra('dshHit');
    a.label('dshLeft');
    a.ldaAbs(0x52); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x53); a.bne('dshNext');
    a.ldaAbs(0x54); a.cmp8(17); a.bcs('dshNext'); a.bra('dshHit');
    a.label('dshDown');
    a.ldaAbs(0x54); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x55); a.beq('dshNext');
    a.ldaAbs(0x52); a.cmp8(17); a.bcs('dshNext'); a.bra('dshHit');
    a.label('dshUp');
    a.ldaAbs(0x54); a.beq('dshNext'); a.cmp8(25); a.bcs('dshNext');
    a.ldaAbs(0x55); a.bne('dshNext');
    a.ldaAbs(0x52); a.cmp8(17); a.bcs('dshNext');
    a.label('dshHit');
    a.ldaAbs(Z.attackDir); a.staAbsX(0x080C);
    a.lda8(8); a.staAbsX(0x080E);
    a.decAbsX(0x0804);
    a.beq('dshKilled');
    a.ldaAbsX(0x0800); a.cmp8(0x03); a.beq('dshHitBoss');
    a.lda8(sfxCmdFor('enemy_hit')); a.jsr('playSfx');
    a.bra('dshNext');
    a.label('dshHitBoss');
    a.lda8(sfxCmdFor('boss_hit')); a.jsr('playSfx');
    a.bra('dshNext');
    a.label('dshKilled');
    a.jsr('enemyDrop');
    a.ldaAbsX(0x0800); a.cmp8(0x03); a.beq('dshKillBoss');
    a.lda8(sfxCmdFor('enemy_die')); a.jsr('playSfx');
    a.bra('dshRemove');
    a.label('dshKillBoss');
    a.lda8(sfxCmdFor('boss_die')); a.jsr('playSfx');
    a.label('dshRemove');
    a.lda8(0x00); a.staAbsX(0x0800);
    a.label('dshNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('dshLoop');
    a.label('dshDone'); a.rts();

    // checkShieldBlock: source center in $5B/$5C -> A=1 if the shield faces it.
    // Matches Play Test's facingSource: anything not more than 3px behind the hero's
    // centre along the facing axis is blocked (front, sides, and perpendicular shots).
    a.label('checkShieldBlock');
    a.ldaAbs(Z.shieldFlag); a.beq('csbNo');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x5B); a.sec(); a.sbcAbs(0x50); a.sta(0x52);
    a.ldaAbs(0x5C); a.sec(); a.sbcAbs(0x51); a.sta(0x53);
    a.ldaAbs(Z.dir); a.beq('csbDown'); a.cmp8(1); a.beq('csbUp'); a.cmp8(2); a.beq('csbLeft');
    // right: dx >= -3
    a.ldaAbs(0x52); a.bmi('csbRightNeg'); a.bra('csbYes');
    a.label('csbRightNeg'); a.cmp8(0xFD); a.bcs('csbYes'); a.bra('csbNo');
    a.label('csbDown');
    // down: dy >= -3
    a.ldaAbs(0x53); a.bmi('csbDownNeg'); a.bra('csbYes');
    a.label('csbDownNeg'); a.cmp8(0xFD); a.bcs('csbYes'); a.bra('csbNo');
    a.label('csbUp');
    // up: dy <= 3
    a.ldaAbs(0x53); a.bmi('csbYes'); a.cmp8(4); a.bcc('csbYes'); a.bra('csbNo');
    a.label('csbLeft');
    // left: dx <= 3
    a.ldaAbs(0x52); a.bmi('csbYes'); a.cmp8(4); a.bcc('csbYes'); a.bra('csbNo');
    a.label('csbYes');
    a.ldaAbs(Z.shieldSfxCd); a.bne('csbYesDone');
    a.lda8(sfxCmdFor('shield_block')); a.jsr('playSfx');
    a.lda8(20); a.sta(Z.shieldSfxCd);
    a.label('csbYesDone');
    a.lda8(0x01); a.rts();
    a.label('csbNo'); a.lda8(0x00); a.rts();

    a.label('hurtHero');
    a.ldaAbs(Z.invuln); a.bne('hurtDone');
    a.lda8(sfxCmdFor('hurt')); a.jsr('playSfx');
    a.decAbs(Z.hp);
    a.ldaAbs(Z.hp); a.beq('hurtDeath');
    a.bra('hurtSetInv');
    a.label('hurtDeath');
    a.lda8(0x01); a.sta(Z.deathFlag);
    a.label('hurtSetInv');
    a.lda8(57); a.sta(Z.invuln);
    a.label('hurtDone'); a.rts();

    a.label('respawnRun');
    a.lda8(0x00); a.sta(Z.section); a.stz(Z.sectionHi);
    a.ldaAbs(0xC721); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroX);
    a.ldaAbs(0xC722); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(Z.heroY);
    a.lda8(3); a.sta(Z.hp);
    a.lda8(0x4E); a.sta(Z.invuln);
    a.stz(Z.attackTimer); a.stz(Z.attackCooldown); a.stz(Z.shieldFlag);
    a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi); a.stz(Z.shieldCd);
    a.stz(Z.dialogueActive); a.stz(Z.deathFlag); a.stz(Z.frame); a.stz(Z.walkTimer);
    a.stz(0x0D12); a.stz(0x0D17); a.stz(0x0D0C); a.stz(0x0D16); a.stz(0x0D0B);
    a.stz(0x0D43); a.stz(0x0D44); a.stz(0x0D47);
    a.jsr('loadSection');
    a.rts();
  }

  function emitDialogueFinal(c) {
    const a = c.a, Z = c.Z;
    a.label('openDialogueX');
    a.ldaAbsX(0x0806); a.sta(Z.dlgLo);
    a.ldaAbsX(0x0807); a.sta(Z.dlgHi);
    a.ldaAbsX(0x0808); a.sta(Z.dlgBank);
    a.ldaAbs(0x0D3C); a.cmp8(99); a.bcs('odClueMax');
    a.incAbs(0x0D3C);
    a.label('odClueMax');
    a.ldy16(0); a.ldaLongIndY(Z.dlgLo); a.sta(Z.dialoguePages);
    a.stz(Z.dialoguePage);
    a.ldaAbs(Z.dlgLo); a.clc(); a.adc8(4); a.sta(Z.pageLo);
    a.ldaAbs(Z.dlgHi); a.adc8(0); a.sta(Z.pageHi);
    a.ldaAbs(Z.dlgBank); a.sta(Z.pageBank);
    a.lda8(1); a.sta(Z.dialogueActive);
    a.stz(Z.attackTimer); a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.stz(Z.promptCur);
    a.lda8(2); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('talk')); a.jsr('playSfx');
    a.rts();

    a.label('advanceDialogue');
    a.ldaAbs(Z.dialoguePage); a.incA(); a.sta(0x50);
    a.cmpAbs(Z.dialoguePages); a.bcs('dlgClose');
    a.ldaAbs(0x50); a.sta(Z.dialoguePage);
    a.clc();
    a.ldaAbs(Z.pageLo); a.adc8(0x80); a.sta(Z.pageLo);
    a.ldaAbs(Z.pageHi); a.adc8(0x01); a.sta(Z.pageHi);
    a.lda8(2); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('talk')); a.jsr('playSfx');
    a.rts();
    a.label('dlgClose');
    a.stz(Z.dialogueActive);
    a.lda8(3); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.rts();
  }


  function emitEntitiesFinal(c) {
    const a = c.a, Z = c.Z;
    a.label('updateEntities');
    a.ldaAbs(Z.entityCount); a.beq('ueDone');
    a.sta(0x30);
    a.ldx16(0);
    a.label('ueLoop');
    a.ldaAbsX(0x0800); a.cmp8(0x04); a.beq('uePickup');
    a.cmp8(0x02); a.beq('ueEnemy');
    a.cmp8(0x03); a.beq('ueBoss');
    a.cmp8(0x05); a.beq('ueSpecial');
    a.bra('ueNext');
    a.label('uePickup');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('upkDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.bra('upkDxOk');
    a.label('upkDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52);
    a.label('upkDxOk');
    a.ldaAbs(0x52); a.cmp8(14); a.bcs('upkAway');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('upkDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.bra('upkDyOk');
    a.label('upkDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54);
    a.label('upkDyOk');
    a.ldaAbs(0x54); a.cmp8(14); a.bcs('upkAway');
    a.ldaAbsX(0x080A); a.bne('ueNext');
    a.ldaAbsX(0x0805); a.sta(0x56);
    a.and8(0x01); a.beq('upkNotHeart');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.bcs('upkHeartDone');
    a.incAbs(Z.hp);
    a.label('upkHeartDone');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkNotHeart');
    a.ldaAbs(0x56); a.and8(0x02); a.beq('upkSpecial');
    a.ldaAbsX(0x0809); a.jsr('addRupeeBCD');
    a.lda8(sfxCmdFor('rupee')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkSpecial');
    a.ldaAbsX(0x0809); a.beq('upkGeneric');
    a.cmp8(7); a.beq('upkFireball');
    a.cmp8(8); a.beq('upkPotion');
    a.cmp8(9); a.beq('upkLantern');
    a.cmp8(0x0A); a.beq('upkBossKey');
    a.cmp8(0x0B); a.beq('upkInvItem');
    a.cmp8(0x0E); a.beq('upkCompass');
    a.cmp8(0x10); a.bcc('upkNotKeyCode');
    a.cmp8(0x14); a.bcc('upkKeyPickup');
    a.label('upkNotKeyCode');
    a.cmp8(1); a.bcc('upkGeneric');
    a.cmp8(7); a.bcs('upkGeneric');
    a.label('upkInvItem');
    a.sta(0x57);
    a.ldaAbsX(0x080B); a.bne('upkHaveCount');
    a.lda8(1);
    a.label('upkHaveCount');
    a.sta(0x5B);
    a.phx();
    a.jsr('addItemToInv');
    a.plx();
    a.cmp8(0xFF); a.beq('upkInvFull');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('upkNoFan');
    a.jsr('startItemGet');
    a.label('upkNoFan');
    a.bra('upkRemove');
    a.label('upkInvFull');
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('upkFullNoFan');
    a.jsr('startItemGet');
    a.label('upkFullNoFan');
    a.phx();
    a.jsr('findOldestSlot');
    a.ldaAbsX(0x0D1A); a.sta(0x5C);
    a.ldaAbs(0x57); a.staAbsX(0x0D04);
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('upkNewApple');
    a.lda8(1); a.bra('upkNewCountSet');
    a.label('upkNewApple');
    a.ldaAbs(0x5B);
    a.label('upkNewCountSet');
    a.staAbsX(0x0D1A);
    a.incAbs(0x0D22);
    a.ldaAbs(0x0D22); a.staAbsX(0x0D1E);
    a.plx();
    a.ldaAbs(0x58); a.sta(0x57);
    a.ldaAbs(0x57); a.decA(); a.tay8(); a.ldaAbsY(0xC730); a.staAbsX(0x0801);
    a.ldaAbs(0x57); a.staAbsX(0x0809);
    a.lda8(1); a.staAbsX(0x080A);
    a.lda8(0); a.staAbsX(0x080B);
    a.ldaAbs(0x57); a.cmp8(0x0B); a.bne('upkDropDone');
    a.ldaAbs(0x5C); a.staAbsX(0x080B);
    a.label('upkDropDone');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('ueNext');
    a.label('upkFireball');
    a.lda8(0x01); a.sta(0x0D03);
    a.ldaAbs(0x0D02); a.clc(); a.adc8(3); a.cmp8(7); a.bcc('upkManaOk');
    a.lda8(6);
    a.label('upkManaOk');
    a.sta(0x0D02);
    a.lda8(sfxCmdFor('mana_refill')); a.jsr('playSfx');
    a.lda8(7); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkPotion');
    a.lda8(6); a.sta(0x0D02);
    a.lda8(sfxCmdFor('mana_refill')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkLantern');
    a.lda8(1); a.sta(0x0F02);
    a.stz(0x0F0E);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.lda8(9); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkBossKey');
    a.lda8(1); a.sta(0x0D3A);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.lda8(0x0A); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkCompass');
    a.lda8(1); a.sta(0x0D3B);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.lda8(0x0E); a.jsr('startItemGet');
    a.bra('upkRemove');
    a.label('upkKeyPickup');
    a.cmp8(0x10); a.beq('upkKeyRed');
    a.cmp8(0x11); a.beq('upkKeyBlue');
    a.cmp8(0x12); a.beq('upkKeyGreen');
    a.incAbs(0x0D39); a.bra('upkKeyGot');
    a.label('upkKeyRed'); a.incAbs(0x0D35); a.bra('upkKeyGot');
    a.label('upkKeyBlue'); a.incAbs(0x0D37); a.bra('upkKeyGot');
    a.label('upkKeyGreen'); a.incAbs(0x0D38);
    a.label('upkKeyGot');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('upkRemove');
    a.label('upkGeneric');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.label('upkRemove');
    a.rep(0x20); a.txa(); a.sta(0x52); a.sep(0x20);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.lsrAbs(0x53); a.rorAbs(0x52);
    a.ldaAbs(0x52); a.sta(0x51);
    a.ldaAbs(Z.section); a.sta(0x50);
    a.jsr('markPickupTaken');
    a.lda8(0x00); a.staAbsX(0x0800);
    a.bra('ueNext');
    a.label('upkAway');
    a.ldaAbsX(0x080A); a.beq('ueNext');
    a.lda8(0x00); a.staAbsX(0x080A);
    a.bra('ueNext');
    a.label('ueSpecial');
    a.ldaAbsX(0x0806); a.cmp8(3); a.bne('ueNext');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('usDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.bra('usDxOk');
    a.label('usDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52);
    a.label('usDxOk');
    a.ldaAbs(0x52); a.cmp8(14); a.bcs('ueNext');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('usDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.bra('usDyOk');
    a.label('usDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54);
    a.label('usDyOk');
    a.ldaAbs(0x54); a.cmp8(14); a.bcs('ueNext');
    a.lda8(0x0B); a.sta(0x57);
    a.lda8(1); a.sta(0x5B);
    a.phx();
    a.jsr('addItemToInv');
    a.plx();
    a.cmp8(0xFF); a.beq('usTreeFull');
    a.lda8(4); a.staAbsX(0x0806);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('ueNext');
    a.label('usTreeFull');
    a.ldaAbsX(0x0802); a.sta(0x54);
    a.ldaAbsX(0x0803); a.sta(0x55);
    a.phx();
    a.jsr('findOldestSlot');
    a.ldaAbsX(0x0D1A); a.sta(0x5C);
    a.ldaAbs(0x57); a.staAbsX(0x0D04);
    a.lda8(1); a.staAbsX(0x0D1A);
    a.incAbs(0x0D22);
    a.ldaAbs(0x0D22); a.staAbsX(0x0D1E);
    a.plx();
    a.lda8(4); a.staAbsX(0x0806);
    a.ldaAbs(0x58); a.sta(0x57);
    a.ldaAbs(0x58); a.cmp8(0x0B); a.bne('usDropCount1');
    a.ldaAbs(0x5C); a.sta(0x5B); a.bra('usDropCountSet');
    a.label('usDropCount1');
    a.lda8(1); a.sta(0x5B);
    a.label('usDropCountSet');
    a.ldaAbs(0x54); a.sta(0x50);
    a.ldaAbs(0x55); a.sta(0x51);
    a.phx();
    a.jsr('spawnDroppedPickup');
    a.plx();
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.bra('ueNext');
    a.label('ueEnemy');
    a.ldaAbsX(0x0804); a.beq('ueNext');
    a.ldaAbsX(0x080E); a.beq('ueEnemyAi');
    a.jsr('knockMove');
    a.bra('ueNext');
    a.label('ueEnemyAi');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('ueDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.lda8(1); a.sta(0x53); a.bra('ueDxZero');
    a.label('ueDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52); a.lda8(0xFF); a.sta(0x53);
    a.label('ueDxZero');
    a.ldaAbs(0x52); a.bne('ueDyStart'); a.stz(0x53);
    a.label('ueDyStart');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('ueDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.lda8(1); a.sta(0x55); a.bra('ueDyZero');
    a.label('ueDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54); a.lda8(0xFF); a.sta(0x55);
    a.label('ueDyZero');
    a.ldaAbs(0x54); a.bne('ueDeltaDone'); a.stz(0x55);
    a.label('ueDeltaDone');
    a.ldaAbs(0x52); a.cmp8(140); a.bcs('ueNext');
    a.ldaAbs(0x54); a.cmp8(120); a.bcs('ueNext');
    a.ldaAbs(0x52); a.cmp8(17); a.bcs('ueNoTouch');
    a.ldaAbs(0x54); a.cmp8(17); a.bcs('ueNoTouch');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(8); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(8); a.sta(0x5C);
    a.ldaAbs(0x52); a.sta(0x56);
    a.ldaAbs(0x53); a.sta(0x57);
    a.jsr('checkShieldBlock');
    a.bne('ueNext');
    a.ldaAbs(0x56); a.sta(0x52);
    a.ldaAbs(0x57); a.sta(0x53);
    a.phx(); a.jsr('hurtHero'); a.plx();
    a.label('ueNoTouch');
    a.ldaAbsX(0x0805); a.and8(0x01); a.bne('ueShooter');
    a.jsr('chaseMove');
    a.bra('ueNext');
    a.label('ueBoss');
    a.ldaAbsX(0x0804); a.beq('ueNext');
    a.ldaAbsX(0x080E); a.beq('ueBossAi');
    a.jsr('knockMove');
    a.bra('ueNext');
    a.label('ueBossAi');
    a.ldaAbs(Z.heroX); a.cmpAbsX(0x0802); a.bcc('ubHeroDxNeg');
    a.sec(); a.sbcAbsX(0x0802); a.sta(0x52); a.lda8(1); a.sta(0x53); a.bra('ubDxZero');
    a.label('ubHeroDxNeg');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbs(Z.heroX); a.sta(0x52); a.lda8(0xFF); a.sta(0x53);
    a.label('ubDxZero');
    a.ldaAbs(0x52); a.bne('ubDyStart'); a.stz(0x53);
    a.label('ubDyStart');
    a.ldaAbs(Z.heroY); a.cmpAbsX(0x0803); a.bcc('ubHeroDyNeg');
    a.sec(); a.sbcAbsX(0x0803); a.sta(0x54); a.lda8(1); a.sta(0x55); a.bra('ubDyZero');
    a.label('ubHeroDyNeg');
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbs(Z.heroY); a.sta(0x54); a.lda8(0xFF); a.sta(0x55);
    a.label('ubDyZero');
    a.ldaAbs(0x54); a.bne('ubDeltaDone'); a.stz(0x55);
    a.label('ubDeltaDone');
    a.ldaAbs(0x52); a.cmp8(27); a.bcs('ueNoTouchB');
    a.ldaAbs(0x54); a.cmp8(27); a.bcs('ueNoTouchB');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(16); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(16); a.sta(0x5C);
    a.ldaAbs(0x52); a.sta(0x56);
    a.ldaAbs(0x53); a.sta(0x57);
    a.jsr('checkShieldBlock');
    a.bne('ueNext');
    a.ldaAbs(0x56); a.sta(0x52);
    a.ldaAbs(0x57); a.sta(0x53);
    a.phx(); a.jsr('hurtHero'); a.plx();
    a.label('ueNoTouchB');
    a.ldaAbsX(0x0805); a.and8(0x01); a.bne('ueShooter');
    a.jsr('chaseMove');
    a.bra('ueNext');
    a.label('ueShooter');
    a.ldaAbsX(0x080D); a.beq('ueShootIdle');
    a.decAbsX(0x080D); a.bne('ueNext');
    a.bra('ueShootFire');
    a.label('ueShootIdle');
    a.ldaAbsX(0x080B); a.beq('ueShootStart');
    a.decAbsX(0x080B); a.bra('ueNext');
    a.label('ueShootStart');
    a.ldaAbsX(0x080F); a.beq('ueShootDefaultCd');
    a.staAbsX(0x080B); a.bra('ueShootWind');
    a.label('ueShootDefaultCd');
    a.lda8(105); a.staAbsX(0x080B);
    a.label('ueShootWind');
    a.lda8(18); a.staAbsX(0x080D);
    a.bra('ueNext');
    a.label('ueShootFire');
    a.ldaAbs(0x52); a.cmpAbs(0x54); a.bcc('ueShootVert');
    a.ldaAbs(0x53); a.bne('ueShootHx'); a.lda8(1); a.sta(0x53);
    a.label('ueShootHx');
    a.ldaAbs(0x53); a.asl(); a.sta(0x5D); a.stz(0x5E); a.bra('ueShootPos');
    a.label('ueShootVert');
    a.ldaAbs(0x55); a.bne('ueShootVy'); a.lda8(1); a.sta(0x55);
    a.label('ueShootVy');
    a.ldaAbs(0x55); a.asl(); a.sta(0x5E); a.stz(0x5D);
    a.label('ueShootPos');
    a.ldaAbsX(0x0805); a.and8(0x04); a.bne('ueShootBoss');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(8); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(8); a.sta(0x5C); a.bra('ueShootGo');
    a.label('ueShootBoss');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(16); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(16); a.sta(0x5C);
    a.label('ueShootGo');
    a.phx(); a.jsr('spawnShot'); a.plx();
    a.bra('ueNext');
    a.label('ueNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('ueLoop');
    a.label('ueDone'); a.rts();
    a.label('checkStepX');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('csxBoss');
    a.lda8(14); a.bra('csxThSet');
    a.label('csxBoss'); a.lda8(22);
    a.label('csxThSet'); a.sta(0x5D);
    a.ldaAbs(0x54); a.cmpAbs(0x5D); a.bcs('csxFree');
    a.ldaAbs(0x52); a.sec(); a.sbcAbsX(0x080A); a.bcs('csxNewAbs');
    a.lda8(0);
    a.label('csxNewAbs');
    a.cmpAbs(0x5D); a.bcs('csxFree');
    a.lda8(1); a.rts();
    a.label('csxFree'); a.lda8(0); a.rts();
    a.label('checkStepY');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('csyBoss');
    a.lda8(14); a.bra('csyThSet');
    a.label('csyBoss'); a.lda8(22);
    a.label('csyThSet'); a.sta(0x5D);
    a.ldaAbs(0x52); a.cmpAbs(0x5D); a.bcs('csyFree');
    a.ldaAbs(0x54); a.sec(); a.sbcAbsX(0x080A); a.bcs('csyNewAbs');
    a.lda8(0);
    a.label('csyNewAbs');
    a.cmpAbs(0x5D); a.bcs('csyFree');
    a.lda8(1); a.rts();
    a.label('csyFree'); a.lda8(0); a.rts();
    a.label('spawnShot');
    a.phx();
    a.ldx16(0);
    a.label('spawnFind');
    a.ldaAbsX(0x0A00); a.beq('spawnFound');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('spawnFind');
    a.plx(); a.rts();
    a.label('spawnFound');
    a.lda8(1); a.staAbsX(0x0A00);
    a.ldaAbs(0x5B); a.sec(); a.sbc8(4); a.staAbsX(0x0A01);
    a.ldaAbs(0x5C); a.sec(); a.sbc8(4); a.staAbsX(0x0A02);
    a.ldaAbs(0x5D); a.staAbsX(0x0A03);
    a.ldaAbs(0x5E); a.staAbsX(0x0A04);
    a.lda8(sfxCmdFor('enemy_shot')); a.jsr('playSfx');
    a.plx(); a.rts();

    a.label('updateProjectiles');
    a.ldx16(0);
    a.label('upLoop');
    a.ldaAbsX(0x0A00); a.beq('upNext');
    a.cmp8(2); a.bcs('upNext');
    a.ldaAbsX(0x0A01); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.sta(0x41);
    a.ldaAbs(0x40); a.clc(); a.adcAbsX(0x0A03); a.sta(0x40);
    a.ldaAbs(0x41); a.clc(); a.adcAbsX(0x0A04); a.sta(0x41);
    a.ldaAbs(0x40); a.staAbsX(0x0A01);
    a.ldaAbs(0x41); a.staAbsX(0x0A02);
    a.ldaAbs(0x40); a.cmp8(4); a.bcc('upKill');
    a.cmp8(0xFC); a.bcs('upKill');
    a.ldaAbs(0x41); a.cmp8(4); a.bcc('upKill');
    a.cmp8(0xEC); a.bcs('upKill');
    a.ldaAbs(0x40); a.clc(); a.adc8(4); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x56);
    a.ldaAbs(0x41); a.clc(); a.adc8(4); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x57);
    a.ldaAbs(0x57); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x56); a.sta(0x58);
    a.stz(0x59);
    a.ldyAbs(0x58);
    a.ldaAbsY(0x0500); a.and8(0x01);
    a.bne('upKill');
    a.ldaAbs(0x40); a.clc(); a.adc8(4); a.sta(0x5B);
    a.ldaAbs(0x41); a.clc(); a.adc8(4); a.sta(0x5C);
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x5B); a.cmpAbs(0x50); a.bcc('upDxNeg');
    a.sec(); a.sbcAbs(0x50); a.sta(0x52); a.bra('upDxDone');
    a.label('upDxNeg');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x5B); a.sta(0x52);
    a.label('upDxDone');
    a.ldaAbs(0x52); a.cmp8(12); a.bcs('upNoHit');
    a.ldaAbs(0x5C); a.cmpAbs(0x51); a.bcc('upDyNeg');
    a.sec(); a.sbcAbs(0x51); a.sta(0x54); a.bra('upDyDone');
    a.label('upDyNeg');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x5C); a.sta(0x54);
    a.label('upDyDone');
    a.ldaAbs(0x54); a.cmp8(12); a.bcs('upNoHit');
    a.jsr('checkShieldBlock');
    a.bne('upKill');
    a.phx(); a.jsr('hurtHero'); a.plx();
    a.label('upKill');
    a.lda8(0x00); a.staAbsX(0x0A00);
    a.bra('upNext');
    a.label('upNoHit');
    a.label('upNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('upLoop');
    a.rts();

    a.label('knockMove');
    a.ldaAbsX(0x080C);
    a.beq('kmDown');
    a.cmp8(1); a.beq('kmUp');
    a.cmp8(2); a.beq('kmLeft');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(2); a.cmp8(0xF1); a.bcs('kmRightClamp');
    a.staAbsX(0x0802); a.bra('kmTick');
    a.label('kmRightClamp'); a.lda8(0xF0); a.staAbsX(0x0802); a.bra('kmTick');
    a.label('kmLeft');
    a.ldaAbsX(0x0802); a.cmp8(2); a.bcc('kmLeftZero');
    a.sec(); a.sbc8(2); a.staAbsX(0x0802); a.bra('kmTick');
    a.label('kmLeftZero'); a.lda8(0); a.staAbsX(0x0802); a.bra('kmTick');
    a.label('kmDown');
    a.ldaAbsX(0x0803); a.clc(); a.adc8(2); a.cmp8(0xB1); a.bcs('kmDownClamp');
    a.staAbsX(0x0803); a.bra('kmTick');
    a.label('kmDownClamp'); a.lda8(0xB0); a.staAbsX(0x0803); a.bra('kmTick');
    a.label('kmUp');
    a.ldaAbsX(0x0803); a.cmp8(2); a.bcc('kmUpZero');
    a.sec(); a.sbc8(2); a.staAbsX(0x0803); a.bra('kmTick');
    a.label('kmUpZero'); a.lda8(0); a.staAbsX(0x0803);
    a.label('kmTick');
    a.decAbsX(0x080E);
    a.rts();

    a.label('addRupeeBCD');
    a.sta(0x30);
    a.sed();
    a.ldaAbs(0x0D00); a.clc(); a.adcAbs(0x30); a.sta(0x0D00);
    a.ldaAbs(0x0D01); a.adc8(0x00); a.sta(0x0D01);
    a.cld();
    a.ldaAbs(0x0D01); a.cmp8(0x0A); a.bcc('arbDone');
    a.lda8(0x09); a.sta(0x0D01);
    a.lda8(0x99); a.sta(0x0D00);
    a.label('arbDone');
    a.rts();
  }

  function emitBeamsFinal(c) {
    const a = c.a, Z = c.Z;
    a.label('trySpawnBeam');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.beq('tsbFull'); a.rts();
    a.label('tsbFull');
    a.phx();
    a.ldx16(0);
    a.label('tsbFind');
    a.ldaAbsX(0x0A00); a.beq('tsbFound');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('tsbFind');
    a.plx(); a.rts();
    a.label('tsbFound');
    a.lda8(2); a.staAbsX(0x0A00);
    a.lda8(20); a.staAbsX(0x0A06);
    a.ldaAbs(Z.dir); a.staAbsX(0x0A05);
    a.beq('tsbDown');
    a.cmp8(1); a.beq('tsbUp');
    a.cmp8(2); a.beq('tsbLeft');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(12); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(4); a.staAbsX(0x0A02);
    a.lda8(3); a.staAbsX(0x0A03);
    a.lda8(0); a.staAbsX(0x0A04);
    a.bra('tsbDone');
    a.label('tsbLeft');
    a.ldaAbs(Z.heroX); a.cmp8(4); a.bcc('tsbLeftZero');
    a.sec(); a.sbc8(4); a.bra('tsbLeftSet');
    a.label('tsbLeftZero'); a.lda8(0);
    a.label('tsbLeftSet'); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(4); a.staAbsX(0x0A02);
    a.lda8(0xFD); a.staAbsX(0x0A03);
    a.lda8(0); a.staAbsX(0x0A04);
    a.bra('tsbDone');
    a.label('tsbDown');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(4); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(12); a.staAbsX(0x0A02);
    a.lda8(0); a.staAbsX(0x0A03);
    a.lda8(3); a.staAbsX(0x0A04);
    a.bra('tsbDone');
    a.label('tsbUp');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(4); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.cmp8(4); a.bcc('tsbUpZero');
    a.sec(); a.sbc8(4); a.bra('tsbUpSet');
    a.label('tsbUpZero'); a.lda8(0);
    a.label('tsbUpSet'); a.staAbsX(0x0A02);
    a.lda8(0); a.staAbsX(0x0A03);
    a.lda8(0xFD); a.staAbsX(0x0A04);
    a.label('tsbDone');
    a.plx(); a.rts();

    a.label('tryCastFireball');
    a.ldaAbs(0x0D03); a.beq('tcfDone');
    a.ldaAbs(0x0D02); a.bne('tcfMana');
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx');
    a.label('tcfDone'); a.rts();
    a.label('tcfMana');
    a.ldaAbs(0x0D09); a.bne('tcfDone');
    a.phx();
    a.ldx16(0);
    a.label('tcfFind');
    a.ldaAbsX(0x0A00); a.beq('tcfFound');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('tcfFind');
    a.plx(); a.rts();
    a.label('tcfFound');
    a.lda8(3); a.staAbsX(0x0A00);
    a.lda8(60); a.staAbsX(0x0A06);
    a.ldaAbs(Z.dir); a.staAbsX(0x0A05);
    a.beq('tcfDown');
    a.cmp8(1); a.beq('tcfUp');
    a.cmp8(2); a.beq('tcfLeft');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(12); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(6); a.staAbsX(0x0A02);
    a.lda8(3); a.staAbsX(0x0A03);
    a.lda8(0); a.staAbsX(0x0A04);
    a.bra('tcfSpawned');
    a.label('tcfLeft');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(4); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(6); a.staAbsX(0x0A02);
    a.lda8(0xFD); a.staAbsX(0x0A03);
    a.lda8(0); a.staAbsX(0x0A04);
    a.bra('tcfSpawned');
    a.label('tcfDown');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(6); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(12); a.staAbsX(0x0A02);
    a.lda8(0); a.staAbsX(0x0A03);
    a.lda8(3); a.staAbsX(0x0A04);
    a.bra('tcfSpawned');
    a.label('tcfUp');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(6); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(4); a.staAbsX(0x0A02);
    a.lda8(0); a.staAbsX(0x0A03);
    a.lda8(0xFD); a.staAbsX(0x0A04);
    a.label('tcfSpawned');
    a.decAbs(0x0D02);
    a.lda8(14); a.sta(0x0D09);
    a.lda8(sfxCmdFor('fireball_cast')); a.jsr('playSfx');
    a.plx(); a.rts();

    a.label('updateBeams');
    a.ldx16(0);
    a.label('ubLoop');
    a.ldaAbsX(0x0A00); a.cmp8(2); a.bcc('ubNext');
    a.cmp8(6); a.bcs('ubNext');
    a.label('ubActive');
    a.sta(0x5A);
    a.ldaAbsX(0x0A03); a.beq('ubDirVert');
    a.bmi('ubDirLeft');
    a.lda8(3); a.bra('ubDirSet');
    a.label('ubDirLeft'); a.lda8(2); a.bra('ubDirSet');
    a.label('ubDirVert');
    a.ldaAbsX(0x0A04); a.bmi('ubDirUp');
    a.lda8(0); a.bra('ubDirSet');
    a.label('ubDirUp'); a.lda8(1);
    a.label('ubDirSet'); a.sta(0x36);
    a.ldaAbsX(0x0A01); a.sta(0x40);
    a.ldaAbsX(0x0A02); a.sta(0x41);
    a.ldaAbs(0x5A); a.cmp8(5); a.beq('ubBoomMove');
    a.ldaAbs(0x40); a.clc(); a.adcAbsX(0x0A03); a.sta(0x40);
    a.ldaAbs(0x41); a.clc(); a.adcAbsX(0x0A04); a.sta(0x41);
    a.ldaAbs(0x40); a.staAbsX(0x0A01);
    a.ldaAbs(0x41); a.staAbsX(0x0A02);
    a.decAbsX(0x0A06); a.beq('ubKill');
    a.bra('ubAfterTimer');

    // Boomerang: out in a straight line, then homes in on the hero until caught.
    a.label('ubBoomMove');
    a.ldaAbsX(0x0A07); a.bne('ubBoomHome');
    a.ldaAbs(0x40); a.clc(); a.adcAbsX(0x0A03); a.sta(0x40);
    a.ldaAbs(0x41); a.clc(); a.adcAbsX(0x0A04); a.sta(0x41);
    a.ldaAbs(0x40); a.staAbsX(0x0A01);
    a.ldaAbs(0x41); a.staAbsX(0x0A02);
    a.decAbsX(0x0A06); a.beq('ubBoomTurnBack');
    a.bra('ubAfterTimer');

    a.label('ubBoomTurnBack');
    a.lda8(1); a.staAbsX(0x0A07);
    a.lda8(60); a.staAbsX(0x0A06);
    a.bra('ubAfterTimer');

    a.label('ubBoomHome');
    a.decAbsX(0x0A06); a.beq('ubKill');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x40); a.cmpAbs(0x50); a.bcc('ubBmXLess');
    a.sec(); a.sbcAbs(0x50); a.sta(0x55);
    a.lda8(1); a.sta(0x54);
    a.bra('ubBmYDiff');
    a.label('ubBmXLess');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x40); a.sta(0x55);
    a.lda8(2); a.sta(0x54);
    a.label('ubBmYDiff');
    a.ldaAbs(0x41); a.cmpAbs(0x51); a.bcc('ubBmYLess');
    a.sec(); a.sbcAbs(0x51); a.sta(0x57);
    a.lda8(1); a.sta(0x56);
    a.bra('ubBmCatchCheck');
    a.label('ubBmYLess');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x41); a.sta(0x57);
    a.lda8(2); a.sta(0x56);
    a.label('ubBmCatchCheck');
    a.ldaAbs(0x55); a.cmp8(12); a.bcs('ubBmStep');
    a.ldaAbs(0x57); a.cmp8(12); a.bcs('ubBmStep');
    a.lda8(0); a.staAbsX(0x0A00);
    a.bra('ubNext');
    a.label('ubBmStep');
    a.ldaAbs(0x55); a.beq('ubBmStepY');
    a.cmp8(4); a.bcc('ubBmStepXSnap');
    a.ldaAbs(0x54); a.cmp8(1); a.beq('ubBmStepXSub');
    a.ldaAbs(0x40); a.clc(); a.adc8(3); a.sta(0x40); a.bra('ubBmStepY');
    a.label('ubBmStepXSub');
    a.ldaAbs(0x40); a.sec(); a.sbc8(3); a.sta(0x40); a.bra('ubBmStepY');
    a.label('ubBmStepXSnap');
    a.ldaAbs(0x50); a.sta(0x40);
    a.label('ubBmStepY');
    a.ldaAbs(0x57); a.beq('ubBmStepDone');
    a.cmp8(4); a.bcc('ubBmStepYSnap');
    a.ldaAbs(0x56); a.cmp8(1); a.beq('ubBmStepYSub');
    a.ldaAbs(0x41); a.clc(); a.adc8(3); a.sta(0x41); a.bra('ubBmStepDone');
    a.label('ubBmStepYSub');
    a.ldaAbs(0x41); a.sec(); a.sbc8(3); a.sta(0x41); a.bra('ubBmStepDone');
    a.label('ubBmStepYSnap');
    a.ldaAbs(0x51); a.sta(0x41);
    a.label('ubBmStepDone');
    a.ldaAbs(0x55); a.beq('ubBmDirVert');
    a.ldaAbs(0x54); a.cmp8(1); a.beq('ubBmDirLeft');
    a.lda8(3); a.bra('ubBmDirSet');
    a.label('ubBmDirLeft'); a.lda8(2); a.bra('ubBmDirSet');
    a.label('ubBmDirVert');
    a.ldaAbs(0x57); a.beq('ubBmDirDone');
    a.ldaAbs(0x56); a.cmp8(1); a.beq('ubBmDirUp');
    a.lda8(0); a.bra('ubBmDirSet');
    a.label('ubBmDirUp'); a.lda8(1);
    a.label('ubBmDirSet'); a.sta(0x36);
    a.label('ubBmDirDone');
    a.ldaAbs(0x40); a.staAbsX(0x0A01);
    a.ldaAbs(0x41); a.staAbsX(0x0A02);
    a.bra('ubEntStart');

    a.label('ubAfterTimer');
    a.ldaAbs(0x5A); a.cmp8(5); a.beq('ubBoomWallCheck');
    a.ldaAbs(0x40); a.cmp8(4); a.bcc('ubKill');
    a.cmp8(0xFC); a.bcs('ubKill');
    a.ldaAbs(0x41); a.cmp8(4); a.bcc('ubKill');
    a.cmp8(0xEC); a.bcs('ubKill');
    a.bra('ubWallTile');
    a.label('ubBoomWallCheck');
    a.ldaAbsX(0x0A07); a.bne('ubEntStart');
    a.ldaAbs(0x40); a.cmp8(4); a.bcc('ubBoomTurnBack');
    a.cmp8(0xFC); a.bcs('ubBoomTurnBack');
    a.ldaAbs(0x41); a.cmp8(4); a.bcc('ubBoomTurnBack');
    a.cmp8(0xEC); a.bcs('ubBoomTurnBack');
    a.label('ubWallTile');
    a.ldaAbs(0x40); a.clc(); a.adc8(4); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x56);
    a.ldaAbs(0x41); a.clc(); a.adc8(4); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x57);
    a.ldaAbs(0x57); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x56); a.sta(0x58);
    a.stz(0x59);
    a.ldyAbs(0x58);
    a.ldaAbsY(0x0500); a.and8(0x01); a.beq('ubEntStart');
    a.ldaAbs(0x5A); a.cmp8(5); a.beq('ubBoomTurnBack');
    a.bra('ubKill');
    a.label('ubEntStart');
    a.ldaAbs(Z.entityCount); a.beq('ubNext');
    a.sta(0x30);
    a.phx();
    a.ldx16(0);
    a.label('ubEntLoop');
    a.ldaAbsX(0x0800); a.cmp8(2); a.beq('ubEntCheck');
    a.cmp8(3); a.bne('ubEntNext');
    a.label('ubEntCheck');
    a.ldaAbsX(0x0804); a.beq('ubEntNext');
    a.ldaAbs(0x5A); a.cmp8(5); a.bne('ubNoStunSkip');
    a.ldaAbsX(0x080E); a.bne('ubEntNext');
    a.label('ubNoStunSkip');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('ubBossOff');
    a.lda8(8); a.bra('ubOffSet');
    a.label('ubBossOff'); a.lda8(16);
    a.label('ubOffSet'); a.sta(0x5D);
    a.ldaAbsX(0x0802); a.clc(); a.adcAbs(0x5D); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adcAbs(0x5D); a.sta(0x5C);
    a.ldaAbs(0x40); a.clc(); a.adc8(4); a.sta(0x50);
    a.ldaAbs(0x41); a.clc(); a.adc8(4); a.sta(0x51);
    a.ldaAbs(0x5B); a.cmpAbs(0x50); a.bcc('ubDxNeg');
    a.sec(); a.sbcAbs(0x50); a.sta(0x52); a.bra('ubDxOk');
    a.label('ubDxNeg');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x5B); a.sta(0x52);
    a.label('ubDxOk');
    a.ldaAbs(0x52); a.cmp8(14); a.bcs('ubEntNext');
    a.ldaAbs(0x5C); a.cmpAbs(0x51); a.bcc('ubDyNeg');
    a.sec(); a.sbcAbs(0x51); a.sta(0x54); a.bra('ubDyOk');
    a.label('ubDyNeg');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x5C); a.sta(0x54);
    a.label('ubDyOk');
    a.ldaAbs(0x54); a.cmp8(14); a.bcs('ubEntNext');
    a.ldaAbs(0x5A); a.cmp8(3); a.beq('ubDmgFire');
    a.cmp8(4); a.beq('ubDmgFire');
    a.decAbsX(0x0804);
    a.bra('ubDmgCheck');
    a.label('ubDmgFire');
    a.ldaAbsX(0x0804); a.cmp8(2); a.bcc('ubDmgZero');
    a.sec(); a.sbc8(2); a.staAbsX(0x0804);
    a.bra('ubDmgCheck');
    a.label('ubDmgZero');
    a.lda8(0); a.staAbsX(0x0804);
    a.label('ubDmgCheck');
    a.ldaAbs(0x36); a.staAbsX(0x080C);
    a.lda8(8); a.staAbsX(0x080E);
    a.ldaAbsX(0x0804); a.beq('ubEntKilled');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('ubHitBoss');
    a.lda8(sfxCmdFor('enemy_hit')); a.jsr('playSfx'); a.bra('ubHitDone');
    a.label('ubHitBoss');
    a.lda8(sfxCmdFor('boss_hit')); a.jsr('playSfx'); a.bra('ubHitDone');
    a.label('ubEntKilled');
    a.jsr('enemyDrop');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('ubKillBoss');
    a.lda8(sfxCmdFor('enemy_die')); a.jsr('playSfx'); a.bra('ubRemove');
    a.label('ubKillBoss');
    a.lda8(sfxCmdFor('boss_die')); a.jsr('playSfx');
    a.label('ubRemove');
    a.lda8(0); a.staAbsX(0x0800);
    a.label('ubHitDone');
    a.ldaAbs(0x5A); a.cmp8(5); a.beq('ubEntNext');
    a.plx();
    a.lda8(0); a.staAbsX(0x0A00);
    a.bra('ubNext');
    a.label('ubEntNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('ubEntLoop');
    a.plx();
    a.bra('ubNext');
    a.label('ubKill');
    a.ldaAbs(0x5A); a.cmp8(3); a.beq('ubKillFire');
    a.cmp8(4); a.beq('ubKillArrow');
    a.bra('ubKillSilent');
    a.label('ubKillFire');
    a.lda8(sfxCmdFor('fireball_hit')); a.jsr('playSfx');
    a.bra('ubKillSilent');
    a.label('ubKillArrow');
    a.lda8(sfxCmdFor('arrow_hit')); a.jsr('playSfx');
    a.label('ubKillSilent');
    a.lda8(0); a.staAbsX(0x0A00);
    a.label('ubNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('ubLoop');
    a.rts();

    // chaseMove: sloppy pursuit. Enemies pick a heading toward the hero and hold
    // it for a while before re-aiming, and sometimes pause, so they can be dodged.
    a.label('chaseMove');
    a.ldaAbsX(0x0600); a.bne('cmTick');
    a.txa(); a.eorAbs(Z.frameCounter); a.and8(0x1F); a.sta(0x56);
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('cmBossTimer');
    a.ldaAbs(0x56); a.and8(0x1F); a.clc(); a.adc8(10); a.staAbsX(0x0600); a.bra('cmPick');
    a.label('cmBossTimer');
    a.ldaAbs(0x56); a.and8(0x07); a.clc(); a.adc8(5); a.staAbsX(0x0600);
    a.label('cmPick');
    // regular enemies sometimes hesitate instead of stepping
    a.ldaAbs(0x56); a.and8(0x03); a.bne('cmPickDir');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('cmPickDir');
    a.lda8(4); a.staAbsX(0x0601); a.bra('cmAct');
    a.label('cmPickDir');
    a.ldaAbs(0x52); a.cmpAbs(0x54); a.bcs('cmPickX');
    a.ldaAbs(0x55); a.bmi('cmPickUp');
    a.lda8(1); a.staAbsX(0x0601); a.bra('cmAct');
    a.label('cmPickUp'); a.lda8(0); a.staAbsX(0x0601); a.bra('cmAct');
    a.label('cmPickX');
    a.ldaAbs(0x53); a.bmi('cmPickLeft');
    a.lda8(3); a.staAbsX(0x0601); a.bra('cmAct');
    a.label('cmPickLeft'); a.lda8(2); a.staAbsX(0x0601);
    a.bra('cmAct');
    a.label('cmTick'); a.decAbsX(0x0600);
    a.label('cmAct');
    a.ldaAbsX(0x0800); a.cmp8(2); a.bne('cmFlipSkip');
    a.ldaAbsX(0x0601); a.cmp8(2); a.beq('cmFlipOn');
    a.lda8(0); a.bra('cmFlipSet');
    a.label('cmFlipOn'); a.lda8(1);
    a.label('cmFlipSet'); a.staAbsX(0x0808);
    a.label('cmFlipSkip');
    a.ldaAbsX(0x0601); a.cmp8(4); a.beq('cmDone');
    a.cmp8(0); a.beq('cmUp');
    a.cmp8(1); a.beq('cmDown');
    a.cmp8(2); a.beq('cmLeft');
    a.jsr('checkStepX'); a.bne('cmDone');
    a.ldaAbsX(0x0802); a.clc(); a.adcAbsX(0x080A); a.sta(0x50);
    a.ldaAbsX(0x0803); a.sta(0x51);
    a.jsr('enemyStepBlocked'); a.bne('cmDone');
    a.ldaAbs(0x50); a.staAbsX(0x0802); a.rts();
    a.label('cmLeft');
    a.jsr('checkStepX'); a.bne('cmDone');
    a.ldaAbsX(0x0802); a.sec(); a.sbcAbsX(0x080A); a.sta(0x50);
    a.ldaAbsX(0x0803); a.sta(0x51);
    a.jsr('enemyStepBlocked'); a.bne('cmDone');
    a.ldaAbs(0x50); a.staAbsX(0x0802); a.rts();
    a.label('cmUp');
    a.jsr('checkStepY'); a.bne('cmDone');
    a.ldaAbsX(0x0802); a.sta(0x50);
    a.ldaAbsX(0x0803); a.sec(); a.sbcAbsX(0x080A); a.sta(0x51);
    a.jsr('enemyStepBlocked'); a.bne('cmDone');
    a.ldaAbs(0x51); a.staAbsX(0x0803); a.rts();
    a.label('cmDown');
    a.jsr('checkStepY'); a.bne('cmDone');
    a.ldaAbsX(0x0802); a.sta(0x50);
    a.ldaAbsX(0x0803); a.clc(); a.adcAbsX(0x080A); a.sta(0x51);
    a.jsr('enemyStepBlocked'); a.bne('cmDone');
    a.ldaAbs(0x51); a.staAbsX(0x0803);
    a.label('cmDone'); a.rts();

    // pointSolid: A=1 when the pixel point in 0x30/0x31 lies in a solid or out-of-bounds tile.
    a.label('pointSolid');
    a.ldaAbs(0x30); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x32);
    a.cmp8(16); a.bcs('psBlocked');
    a.ldaAbs(0x31); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x33);
    a.cmp8(12); a.bcs('psBlocked');
    a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x32); a.tay8();
    a.ldaAbsY(0x0500); a.and8(0x01);
    a.rts();
    a.label('psBlocked');
    a.lda8(1); a.rts();

    // enemyStepBlocked: A=1 when the candidate box in 0x50/0x51 overlaps a solid tile or edge.
    a.label('enemyStepBlocked');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('esbBoss');
    a.lda8(2); a.sta(0x5D);
    a.lda8(13); a.sta(0x5E);
    a.bra('esbOffsets');
    a.label('esbBoss');
    a.lda8(4); a.sta(0x5D);
    a.lda8(27); a.sta(0x5E);
    a.label('esbOffsets');
    a.ldaAbs(0x50); a.clc(); a.adcAbs(0x5D); a.sta(0x30);
    a.ldaAbs(0x51); a.clc(); a.adcAbs(0x5D); a.sta(0x31);
    a.jsr('pointSolid'); a.bne('esbYes');
    a.ldaAbs(0x50); a.clc(); a.adcAbs(0x5E); a.sta(0x30);
    a.ldaAbs(0x51); a.clc(); a.adcAbs(0x5D); a.sta(0x31);
    a.jsr('pointSolid'); a.bne('esbYes');
    a.ldaAbs(0x50); a.clc(); a.adcAbs(0x5D); a.sta(0x30);
    a.ldaAbs(0x51); a.clc(); a.adcAbs(0x5E); a.sta(0x31);
    a.jsr('pointSolid'); a.bne('esbYes');
    a.ldaAbs(0x50); a.clc(); a.adcAbs(0x5E); a.sta(0x30);
    a.ldaAbs(0x51); a.clc(); a.adcAbs(0x5E); a.sta(0x31);
    a.jsr('pointSolid'); a.bne('esbYes');
    a.lda8(0); a.rts();
    a.label('esbYes');
    a.lda8(1); a.rts();
  }

  /* ---------------------------------------- inventory belt & item actions (pad X / L / R) */
  function emitItemsFinal(c) {
    const a = c.a, Z = c.Z, assets = c.assets || {};
    const appleKind = assets.appletreeKind || 0;
    const heartDropKind = assets.heartFullKind || 0;
    const rupeeGreenKind = assets.dropRupeeGreenKind || 0;
    const rupeeBlueKind = assets.dropRupeeBlueKind || 0;
    const rupeeRedKind = assets.dropRupeeRedKind || 0;

    a.label('cycleInvNext');
    a.ldaAbs(0x0D0A); a.incA(); a.and8(0x03); a.sta(0x0D0A);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.rts();

    a.label('cycleInvPrev');
    a.ldaAbs(0x0D0A); a.decA(); a.and8(0x03); a.sta(0x0D0A);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.rts();

    // addItemToInv: 0x57 = item code (1-6, 0x0B apple), 0x5B = stack count.
    // Holds one of each item; apples stack; returns A = slot (0-3) or 0xFF when full.
    a.label('pickupBitPrep');
    a.ldaAbs(0x50); a.asl(); a.asl(); a.sta(0x52);
    a.ldaAbs(0x51); a.lsr(); a.lsr(); a.lsr();
    a.clc(); a.adcAbs(0x52); a.sta(0x52);
    a.ldaAbs(0x51); a.and8(0x07); a.sta(0x54);
    a.lda8(1); a.sta(0x53);
    a.label('pbpLoop');
    a.ldaAbs(0x54); a.beq('pbpDone');
    a.decAbs(0x54);
    a.aslAbs(0x53);
    a.bra('pbpLoop');
    a.label('pbpDone');
    a.ldaAbs(0x53);
    a.rts();

    a.label('markPickupTaken');
    a.phx(); a.phy();
    a.jsr('pickupBitPrep');
    a.ldaAbs(0x52); a.sta(0x55); a.stz(0x56);
    a.ldyAbs(0x55);
    a.ldaAbsY(0x0E00); a.oraAbs(0x53); a.staAbsY(0x0E00);
    a.ply(); a.plx();
    a.rts();

    a.label('addItemToInv');
    a.ldaAbs(0x57); a.cmp8(0x0B); a.beq('aivApple');
    a.lda8(1); a.sta(0x5B);
    a.ldx16(0);
    a.label('aivDupLoop');
    a.ldaAbsX(0x0D04); a.cmpAbs(0x57); a.beq('aivHave');
    a.inx(); a.cpx16(4); a.bne('aivDupLoop');
    a.bra('aivFreeScan');
    a.label('aivApple');
    a.ldx16(0);
    a.label('aivAppleLoop');
    a.ldaAbsX(0x0D04); a.cmp8(0x0B); a.beq('aivAppleStack');
    a.inx(); a.cpx16(4); a.bne('aivAppleLoop');
    a.bra('aivFreeScan');
    a.label('aivAppleStack');
    a.ldaAbsX(0x0D1A); a.clc(); a.adcAbs(0x5B); a.cmp8(100); a.bcc('aivAppleStore');
    a.lda8(99);
    a.label('aivAppleStore');
    a.staAbsX(0x0D1A);
    a.label('aivHave');
    a.txa(); a.rts();
    a.label('aivFreeScan');
    a.ldx16(0);
    a.label('aivFreeLoop');
    a.ldaAbsX(0x0D04); a.beq('aivStore');
    a.inx(); a.cpx16(4); a.bne('aivFreeLoop');
    a.lda8(0xFF); a.rts();
    a.label('aivStore');
    a.ldaAbs(0x57); a.staAbsX(0x0D04);
    a.ldaAbs(0x5B); a.staAbsX(0x0D1A);
    a.incAbs(0x0D22);
    a.ldaAbs(0x0D22); a.staAbsX(0x0D1E);
    a.txa(); a.rts();

    // findOldestSlot: X = slot of the first-collected item, 0x58 = its item code.
    a.label('findOldestSlot');
    a.lda8(0); a.sta(0x59);
    a.ldaAbs(0x0D1E); a.sta(0x50);
    a.ldaAbs(0x0D04); a.sta(0x58);
    a.ldy16(1);
    a.label('fosLoop');
    a.ldaAbsY(0x0D1E); a.cmpAbs(0x50); a.bcs('fosNext');
    a.sta(0x50);
    a.tya(); a.sta(0x59);
    a.ldaAbsY(0x0D04); a.sta(0x58);
    a.label('fosNext');
    a.iny(); a.cpy16(4); a.bne('fosLoop');
    a.ldaAbs(0x59); a.tax8();
    a.ldaAbs(0x58);
    a.rts();

    // spawnDroppedPickup: 0x57 = code, 0x5B = stack count, 0x50/0x51 = x/y.
    a.label('spawnDroppedPickup');
    a.phx();
    a.ldaAbs(Z.entityCount); a.cmp8(32); a.bcs('sgDone');
    a.sta(0x52); a.stz(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.aslAbs(0x52); a.rolAbs(0x53);
    a.ldyAbs(0x52);
    a.lda8(0);
    for (let i = 0; i < 16; i++) { a.staAbsY(0x0800); a.iny(); }
    a.ldxAbs(0x52);
    a.lda8(4); a.staAbsX(0x0800);
    a.ldaAbs(0x57); a.decA(); a.tay8(); a.ldaAbsY(0xC730); a.staAbsX(0x0801);
    a.ldaAbs(0x50); a.staAbsX(0x0802);
    a.ldaAbs(0x51); a.staAbsX(0x0803);
    a.lda8(0); a.staAbsX(0x0804); a.staAbsX(0x0805);
    a.ldaAbs(0x57); a.staAbsX(0x0809);
    a.lda8(1); a.staAbsX(0x080A);
    a.ldaAbs(0x5B); a.staAbsX(0x080B);
    a.incAbs(Z.entityCount);
    a.label('sgDone');
    a.plx();
    a.rts();

    // edropRand: 8-bit LFSR for drop counts and kinds.
    a.label('edropRand');
    a.ldaAbs(0x0D23);
    a.asl();
    a.bcc('edropRandOk');
    a.eor8(0x1D);
    a.label('edropRandOk');
    a.bne('edropRandStore');
    a.lda8(0x5A);
    a.label('edropRandStore');
    a.sta(0x0D23);
    a.rts();

    // enemyDrop: X points at the defeated enemy or boss record (0x0800 + index * 16).
    // Scatters rupees and, when the hero is hurt, sometimes a heart (like Play Test).
    a.label('enemyDrop');
    a.phx(); a.phy(); a.pha();
    a.ldaAbsX(0x0802); a.sta(0x0D24);
    a.ldaAbsX(0x0803); a.sta(0x0D25);
    a.stz(0x0D2B);
    a.ldaAbsX(0x0800); a.cmp8(0x03); a.bne('edropNormal');
    a.lda8(0x01); a.sta(0x0D2B);
    a.ldaAbs(0x0D24); a.clc(); a.adc8(0x08); a.sta(0x0D24);
    a.ldaAbs(0x0D25); a.clc(); a.adc8(0x08); a.sta(0x0D25);
    a.jsr('edropRand');
    a.and8(0x03);
    a.cmp8(0x03);
    a.bcc('edropBossCnt');
    a.lda8(0x00);
    a.label('edropBossCnt');
    a.clc(); a.adc8(0x03); a.sta(0x0D29);
    a.bra('edropRupeeLoop');
    a.label('edropNormal');
    a.jsr('edropRand');
    a.and8(0x01);
    a.clc(); a.adc8(0x01); a.sta(0x0D29);
    a.label('edropRupeeLoop');
    a.ldaAbs(0x0D29); a.beq('edropRupeeDone');
    a.jsr('edropPickRupee');
    a.jsr('edropSpawn');
    a.decAbs(0x0D29);
    a.bra('edropRupeeLoop');
    a.label('edropRupeeDone');
    a.ldaAbs(0x0D2B); a.bne('edropEnd');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.bcs('edropEnd');
    a.jsr('edropRand');
    a.cmp8(36); a.bcs('edropEnd');
    a.lda8(heartDropKind); a.sta(0x0D26);
    a.lda8(0x01); a.sta(0x0D27);
    a.stz(0x0D28);
    a.jsr('edropSpawn');
    a.label('edropEnd');
    a.pla(); a.ply(); a.plx();
    a.rts();

    a.label('edropPickRupee');
    a.lda8(0x02); a.sta(0x0D27);
    a.jsr('edropRand');
    a.sta(0x0D2C);
    a.ldaAbs(0x0D2B); a.bne('edropRupeeBoss');
    a.ldaAbs(0x0D2C); a.cmp8(174); a.bcc('edropRupeeGreen');
    a.cmp8(240); a.bcc('edropRupeeBlue');
    a.bra('edropRupeeRed');
    a.label('edropRupeeBoss');
    a.ldaAbs(0x0D2C); a.cmp8(76); a.bcc('edropRupeeGreen');
    a.cmp8(192); a.bcc('edropRupeeBlue');
    a.bra('edropRupeeRed');
    a.label('edropRupeeGreen');
    a.lda8(rupeeGreenKind); a.sta(0x0D26);
    a.lda8(0x01); a.sta(0x0D28);
    a.rts();
    a.label('edropRupeeBlue');
    a.lda8(rupeeBlueKind); a.sta(0x0D26);
    a.lda8(0x05); a.sta(0x0D28);
    a.rts();
    a.label('edropRupeeRed');
    a.lda8(rupeeRedKind); a.sta(0x0D26);
    a.lda8(0x20); a.sta(0x0D28);
    a.rts();

    // edropSpawn: append a pickup entity using 0x0D24 x, 0x0D25 y, 0x0D26 sprite kind,
    // 0x0D27 flags (1 heart, 2 rupee) and 0x0D28 rupee BCD value.
    a.label('edropSpawn');
    a.phx(); a.phy(); a.pha();
    a.ldaAbs(Z.entityCount); a.cmp8(32); a.bcs('edropSpawnDone');
    a.sta(0x0D2D); a.stz(0x0D2E);
    for (let i = 0; i < 4; i++) { a.aslAbs(0x0D2D); a.rolAbs(0x0D2E); }
    a.ldxAbs(0x0D2D);
    a.lda8(0x00);
    for (let i = 0; i < 16; i++) { a.staAbsX(0x0800); a.inx(); }
    a.ldxAbs(0x0D2D);
    a.lda8(0x04); a.staAbsX(0x0800);
    a.ldaAbs(0x0D26); a.staAbsX(0x0801);
    a.ldaAbs(0x0D24); a.staAbsX(0x0802);
    a.ldaAbs(0x0D25); a.staAbsX(0x0803);
    a.ldaAbs(0x0D27); a.staAbsX(0x0805);
    a.ldaAbs(0x0D28); a.staAbsX(0x0809);
    a.lda8(0x00); a.staAbsX(0x080A); a.staAbsX(0x080B);
    a.incAbs(Z.entityCount);
    a.label('edropSpawnDone');
    a.pla(); a.ply(); a.plx();
    a.rts();

    a.label('tryUseItem');
    a.ldaAbs(0x0D0A); a.tay8();
    a.ldaAbsY(0x0D04);
    a.beq('iuiEmpty');
    a.cmp8(1); a.beq('iuiWater');
    a.cmp8(2); a.beq('iuiBow');
    a.cmp8(3); a.beq('iuiBoom');
    a.cmp8(4); a.beq('iuiAxe');
    a.cmp8(5); a.beq('iuiPick');
    a.cmp8(6); a.beq('iuiBomb');
    a.cmp8(0x0B); a.beq('iuiApple');
    a.rts();
    a.label('iuiEmpty');
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx'); a.rts();
    a.label('iuiWater'); a.jsr('useWateringCan'); a.rts();
    a.label('iuiBow'); a.jsr('useBow'); a.rts();
    a.label('iuiBoom'); a.jsr('useBoomerang'); a.rts();
    a.label('iuiAxe'); a.jsr('useAxe'); a.rts();
    a.label('iuiPick'); a.jsr('usePickaxe'); a.rts();
    a.label('iuiBomb'); a.jsr('useBomb'); a.rts();
    a.label('iuiApple'); a.jsr('useApple'); a.rts();

    a.label('useApple');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.bcc('uaHeal');
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx');
    a.rts();
    a.label('uaHeal');
    a.incAbs(Z.hp);
    a.ldaAbs(0x0D0A); a.tax8();
    a.ldaAbsX(0x0D1A); a.decA(); a.staAbsX(0x0D1A); a.bne('uaDone');
    a.stzAbsX(0x0D04);
    a.stzAbsX(0x0D1E);
    a.label('uaDone');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.rts();

    // spawnHeroShot: put a projectile in the first free slot in front of the hero.
    // 0x30 = type (4 arrow, 5 boomerang), 0x31 = speed, 0x32 = life.
    a.label('spawnHeroShot');
    a.phx();
    a.ldx16(0);
    a.label('shsFind');
    a.ldaAbsX(0x0A00); a.beq('shsFound');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('shsFind');
    a.plx(); a.rts();
    a.label('shsFound');
    a.ldaAbs(0x30); a.staAbsX(0x0A00);
    a.ldaAbs(0x32); a.staAbsX(0x0A06);
    a.stzAbsX(0x0A07);
    a.ldaAbs(Z.dir); a.staAbsX(0x0A05);
    a.ldaAbs(Z.dir); a.beq('shsDown');
    a.cmp8(1); a.beq('shsUp');
    a.cmp8(2); a.beq('shsLeft');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(12); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(6); a.staAbsX(0x0A02);
    a.ldaAbs(0x31); a.staAbsX(0x0A03);
    a.lda8(0); a.staAbsX(0x0A04);
    a.bra('shsDone');
    a.label('shsLeft');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(4); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(6); a.staAbsX(0x0A02);
    a.lda8(0); a.sec(); a.sbcAbs(0x31); a.staAbsX(0x0A03);
    a.lda8(0); a.staAbsX(0x0A04);
    a.bra('shsDone');
    a.label('shsDown');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(6); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(12); a.staAbsX(0x0A02);
    a.lda8(0); a.staAbsX(0x0A03);
    a.ldaAbs(0x31); a.staAbsX(0x0A04);
    a.bra('shsDone');
    a.label('shsUp');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(6); a.staAbsX(0x0A01);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(2); a.staAbsX(0x0A02);
    a.lda8(0); a.staAbsX(0x0A03);
    a.lda8(0); a.sec(); a.sbcAbs(0x31); a.staAbsX(0x0A04);
    a.label('shsDone');
    a.plx(); a.rts();

    a.label('useBow');
    a.ldaAbs(0x0D0C); a.bne('useBowDone');
    a.lda8(4); a.sta(0x30);
    a.lda8(4); a.sta(0x31);
    a.lda8(42); a.sta(0x32);
    a.jsr('spawnHeroShot');
    a.lda8(20); a.sta(0x0D0C);
    a.lda8(sfxCmdFor('bow_shoot')); a.jsr('playSfx');
    a.label('useBowDone'); a.rts();

    a.label('useBoomerang');
    a.phx();
    a.ldx16(0);
    a.label('bmScan');
    a.ldaAbsX(0x0A00); a.cmp8(5); a.beq('bmBusy');
    for (let i = 0; i < 16; i++) a.inx();
    a.cpx16(0x0080); a.bne('bmScan');
    a.plx();
    a.lda8(5); a.sta(0x30);
    a.lda8(3); a.sta(0x31);
    a.lda8(18); a.sta(0x32);
    a.jsr('spawnHeroShot');
    a.lda8(sfxCmdFor('boomerang_throw')); a.jsr('playSfx');
    a.rts();
    a.label('bmBusy'); a.plx(); a.rts();

    a.label('useBomb');
    a.ldaAbs(0x0D12); a.bne('bombUseDone');
    a.ldaAbs(0x0D16); a.bne('bombUseDone');
    a.lda8(1); a.sta(0x0D12);
    a.ldaAbs(Z.heroX); a.sta(0x0D13);
    a.ldaAbs(Z.heroY); a.sta(0x0D14);
    a.lda8(45); a.sta(0x0D15);
    a.lda8(90); a.sta(0x0D16);
    a.label('bombUseDone'); a.rts();

    a.label('explodeBomb');
    a.stz(0x0D12);
    a.lda8(sfxCmdFor('bomb_boom')); a.jsr('playSfx');
    a.lda8(8); a.sta(0x0D17);
    a.ldaAbs(0x0D13); a.sta(0x0D18);
    a.ldaAbs(0x0D14); a.sta(0x0D19);
    a.phx();
    a.ldaAbs(Z.entityCount); a.beq('exbDone');
    a.sta(0x30);
    a.ldx16(0);
    a.label('exbLoop');
    a.ldaAbsX(0x0800); a.cmp8(2); a.beq('exbTarget');
    a.cmp8(3); a.bne('exbNext');
    a.label('exbTarget');
    a.ldaAbsX(0x0804); a.beq('exbNext');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('exbBoss');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(8); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(8); a.sta(0x5C);
    a.bra('exbCenter');
    a.label('exbBoss');
    a.ldaAbsX(0x0802); a.clc(); a.adc8(16); a.sta(0x5B);
    a.ldaAbsX(0x0803); a.clc(); a.adc8(16); a.sta(0x5C);
    a.label('exbCenter');
    a.ldaAbs(0x0D13); a.clc(); a.adc8(8); a.sta(0x50);
    a.ldaAbs(0x0D14); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(0x5B); a.cmpAbs(0x50); a.bcc('exbDxNeg');
    a.sec(); a.sbcAbs(0x50); a.sta(0x52); a.bra('exbDxOk');
    a.label('exbDxNeg');
    a.ldaAbs(0x50); a.sec(); a.sbcAbs(0x5B); a.sta(0x52);
    a.label('exbDxOk');
    a.ldaAbs(0x52); a.cmp8(28); a.bcs('exbNext');
    a.ldaAbs(0x5C); a.cmpAbs(0x51); a.bcc('exbDyNeg');
    a.sec(); a.sbcAbs(0x51); a.sta(0x54); a.bra('exbDyOk');
    a.label('exbDyNeg');
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x5C); a.sta(0x54);
    a.label('exbDyOk');
    a.ldaAbs(0x54); a.cmp8(28); a.bcs('exbNext');
    a.lda8(0); a.staAbsX(0x080C);
    a.lda8(8); a.staAbsX(0x080E);
    a.ldaAbsX(0x0804); a.cmp8(2); a.bcc('exbZero');
    a.sec(); a.sbc8(2); a.staAbsX(0x0804); a.bra('exbCheck');
    a.label('exbZero');
    a.lda8(0); a.staAbsX(0x0804);
    a.label('exbCheck');
    a.ldaAbsX(0x0804); a.beq('exbKilled');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('exbHitBoss');
    a.lda8(sfxCmdFor('enemy_hit')); a.jsr('playSfx'); a.bra('exbNext');
    a.label('exbHitBoss');
    a.lda8(sfxCmdFor('boss_hit')); a.jsr('playSfx'); a.bra('exbNext');
    a.label('exbKilled');
    a.jsr('enemyDrop');
    a.ldaAbsX(0x0800); a.cmp8(3); a.beq('exbKillBoss');
    a.lda8(sfxCmdFor('enemy_die')); a.jsr('playSfx'); a.bra('exbRemove');
    a.label('exbKillBoss');
    a.lda8(sfxCmdFor('boss_die')); a.jsr('playSfx');
    a.label('exbRemove');
    a.lda8(0); a.staAbsX(0x0800);
    a.label('exbNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x30); a.bne('exbLoop');
    a.label('exbDone');
    a.plx(); a.rts();

    a.label('useAxe');
    a.lda8(0x04); a.sta(0x30);
    a.lda8(sfxCmdFor('chop')); a.sta(0x31);
    a.bra('useTool');
    a.label('usePickaxe');
    a.lda8(0x08); a.sta(0x30);
    a.lda8(sfxCmdFor('rock_break')); a.sta(0x31);
    a.label('useTool');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x50);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x51);
    a.ldaAbs(Z.dir); a.beq('toolDown');
    a.cmp8(1); a.beq('toolUp');
    a.cmp8(2); a.beq('toolLeft');
    a.incAbs(0x50); a.bra('toolBounds');
    a.label('toolLeft'); a.decAbs(0x50); a.bra('toolBounds');
    a.label('toolUp'); a.decAbs(0x51); a.bra('toolBounds');
    a.label('toolDown'); a.incAbs(0x51);
    a.label('toolBounds');
    a.ldaAbs(0x50); a.cmp8(16); a.bcs('toolFail');
    a.ldaAbs(0x51); a.cmp8(12); a.bcs('toolFail');
    a.ldaAbs(0x51); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adcAbs(0x50); a.sta(0x53); a.tay8();
    a.ldaAbsY(0x0500); a.andAbs(0x30); a.beq('toolFail');
    a.lda8(0); a.staAbsY(0x0500);
    a.stz(0x0D11);
    a.ldaAbs(0x51); a.sta(0x0D10);
    a.lda8(6); a.sta(0x54);
    a.label('toolShift');
    a.aslAbs(0x0D10); a.rolAbs(0x0D11); a.decAbs(0x54); a.bne('toolShift');
    a.ldaAbs(0x50); a.asl(); a.clc(); a.adcAbs(0x0D10); a.sta(0x0D10);
    a.ldaAbs(0x0D11); a.adc8(0); a.sta(0x0D11);
    a.ldaAbs(0x0D10); a.clc(); a.adc8(0x80); a.sta(0x0D10);
    a.ldaAbs(0x0D11); a.adc8(0x7C); a.sta(0x0D11);
    a.lda8(6); a.sta(Z.dmaMode);
    a.ldaAbs(0x31); a.jsr('playSfx');
    a.rts();
    a.label('toolFail');
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx');
    a.rts();

    a.label('findNearSpecial');
    a.stz(0x55); a.stz(0x56);
    a.ldaAbs(Z.entityCount); a.beq('fnsDone');
    a.sta(0x57);
    a.phx();
    a.ldx16(0);
    a.label('fnsLoop');
    a.ldaAbsX(0x0800); a.cmp8(5); a.bne('fnsNext');
    a.ldaAbsX(0x0806); a.cmpAbs(0x30); a.bne('fnsNext');
    a.ldaAbsX(0x0802); a.cmpAbs(Z.heroX); a.bcc('fnsDxNeg');
    a.sec(); a.sbcAbs(Z.heroX); a.sta(0x50); a.bra('fnsDxOk');
    a.label('fnsDxNeg'); a.ldaAbs(Z.heroX); a.sec(); a.sbcAbsX(0x0802); a.sta(0x50);
    a.label('fnsDxOk'); a.ldaAbs(0x50); a.cmp8(24); a.bcs('fnsNext');
    a.ldaAbsX(0x0803); a.cmpAbs(Z.heroY); a.bcc('fnsDyNeg');
    a.sec(); a.sbcAbs(Z.heroY); a.sta(0x52); a.bra('fnsDyOk');
    a.label('fnsDyNeg'); a.ldaAbs(Z.heroY); a.sec(); a.sbcAbsX(0x0803); a.sta(0x52);
    a.label('fnsDyOk'); a.ldaAbs(0x52); a.cmp8(24); a.bcs('fnsNext');
    a.rep(0x20); a.txa(); a.sta(0x56); a.sep(0x20);
    a.lda8(1); a.sta(0x55);
    a.plx(); a.rts();
    a.label('fnsNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.decAbs(0x57); a.bne('fnsLoop');
    a.plx();
    a.label('fnsDone'); a.rts();

    a.label('useWateringCan');
    a.ldaAbs(0x0D0D); a.bne('wcFull');
    a.lda8(1); a.sta(0x30);
    a.jsr('findNearSpecial');
    a.ldaAbs(0x55); a.beq('wcLocked');
    a.lda8(1); a.sta(0x0D0D);
    a.lda8(sfxCmdFor('mana_refill')); a.jsr('playSfx');
    a.rts();
    a.label('wcFull');
    a.lda8(2); a.sta(0x30);
    a.jsr('findNearSpecial');
    a.ldaAbs(0x55); a.beq('wcLocked');
    a.ldxAbs(0x56);
    a.lda8(appleKind); a.staAbsX(0x0801);
    a.lda8(3); a.staAbsX(0x0806);
    a.stz(0x0D0D);
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx');
    a.rts();
    a.label('wcLocked');
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx');
    a.rts();
  }

  function emitPromptFinal(c) {
    const a = c.a, Z = c.Z;
    a.label('updatePrompt');
    a.stz(Z.nearNpc);
    a.lda8(0); a.sta(0x33);
    a.ldaAbs(Z.entityCount); a.beq('upEdgeStart');
    a.sta(0x30);
    a.lda8(1); a.sta(0x31);
    a.ldx16(0);
    a.label('upNpcLoop');
    a.ldaAbsX(0x0800); a.cmp8(1); a.beq('upNpcEligible');
    a.cmp8(5); a.bne('upNpcNext');
    a.ldaAbsX(0x0806); a.cmp8(9); a.bne('upNpcNext');
    a.label('upNpcEligible');
    a.ldaAbsX(0x0802); a.cmpAbs(Z.heroX); a.bcc('upPromptDxNeg');
    a.sec(); a.sbcAbs(Z.heroX); a.bra('upDxSet');
    a.label('upPromptDxNeg');
    a.ldaAbs(Z.heroX); a.sec(); a.sbcAbsX(0x0802);
    a.label('upDxSet');
    a.cmp8(23); a.bcs('upNpcNext');
    a.ldaAbsX(0x0803); a.cmpAbs(Z.heroY); a.bcc('upPromptDyNeg');
    a.sec(); a.sbcAbs(Z.heroY); a.bra('upDySet');
    a.label('upPromptDyNeg');
    a.ldaAbs(Z.heroY); a.sec(); a.sbcAbsX(0x0803);
    a.label('upDySet');
    a.cmp8(23); a.bcs('upNpcNext');
    a.ldaAbs(0x31); a.sta(Z.nearNpc); a.sta(0x33);
    a.bra('upApply');
    a.label('upNpcNext');
    for (let i = 0; i < 16; i++) a.inx();
    a.incAbs(0x31); a.decAbs(0x30); a.bne('upNpcLoop');

    a.label('upEdgeStart');
    a.ldaAbs(0x33); a.bne('upApply');
    a.jsr('findFacingChest');
    a.beq('upNoChestBubble');
    a.rep(0x20); a.txa(); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.incA(); a.sta(0x31); a.sep(0x20);
    a.ldaAbs(0x31); a.sta(Z.nearNpc);
    a.bra('upApply');
    a.label('upNoChestBubble');
    a.ldaAbs(Z.heroX); a.cmp8(17); a.bcs('upTryRight');
    a.ldy16(9); a.ldaIndY(Z.descLo); a.cmp8(0xFF); a.beq('upTryRight');
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr();
    a.asl(); a.asl(); a.asl(); a.asl();
    a.tay8(); a.ldaAbsY(0x0500); a.and8(0x01); a.bne('upTryRight');
    a.lda8(0x40); a.sta(0x33); a.bra('upApply');

    a.label('upTryRight');
    a.ldaAbs(0x33); a.bne('upApply');
    a.ldaAbs(Z.heroX); a.cmp8(0xE0); a.bcc('upTryUp');
    a.ldy16(10); a.ldaIndY(Z.descLo); a.cmp8(0xFF); a.beq('upTryUp');
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr();
    a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adc8(15);
    a.tay8(); a.ldaAbsY(0x0500); a.and8(0x01); a.bne('upTryUp');
    a.lda8(0x41); a.sta(0x33); a.bra('upApply');

    a.label('upTryUp');
    a.ldaAbs(0x33); a.bne('upApply');
    a.ldaAbs(Z.heroY); a.cmp8(17); a.bcs('upTryDown');
    a.ldy16(11); a.ldaIndY(Z.descLo); a.cmp8(0xFF); a.beq('upTryDown');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr();
    a.tay8(); a.ldaAbsY(0x0500); a.and8(0x01); a.bne('upTryDown');
    a.lda8(0x42); a.sta(0x33); a.bra('upApply');

    a.label('upTryDown');
    a.ldaAbs(0x33); a.bne('upApply');
    a.ldaAbs(Z.heroY); a.cmp8(0xA0); a.bcc('upApply');
    a.ldy16(12); a.ldaIndY(Z.descLo); a.cmp8(0xFF); a.beq('upApply');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.lsr(); a.lsr(); a.lsr(); a.lsr();
    a.clc(); a.adc8(0xB0);
    a.tay8(); a.ldaAbsY(0x0500); a.and8(0x01); a.bne('upApply');
    a.lda8(0x43); a.sta(0x33);

    a.label('upApply');
    a.ldaAbs(0x33); a.cmpAbs(Z.promptCur); a.beq('upDone');
    a.sta(Z.promptCur);
    a.ldaAbs(0x33); a.beq('upRestore');
    a.cmp8(33); a.bcs('upExitPrompt');
    a.decA(); a.asl(); a.asl(); a.asl(); a.asl();
    a.tax8();
    a.ldaAbsX(0x080C); a.sta(Z.promptLo);
    a.ldaAbsX(0x080D); a.sta(Z.promptHi);
    a.ldaAbsX(0x080E); a.sta(Z.promptBank);
    a.lda8(4); a.sta(Z.dmaMode);
    a.rts();
    a.label('upRestore');
    a.lda8(5); a.sta(Z.dmaMode);
    a.rts();
    a.label('upExitPrompt');
    a.and8(0x03);
    for (let i = 0; i < 6; i++) a.asl();
    a.sta(0x35);
    a.ldy16(14); a.ldaIndY(Z.descLo); a.sta(Z.promptBank);
    a.ldy16(15); a.ldaIndY(Z.descLo); a.sta(Z.promptLo);
    a.ldy16(16); a.ldaIndY(Z.descLo); a.sta(Z.promptHi);
    a.ldaAbs(Z.promptLo); a.clc(); a.adcAbs(0x35); a.sta(Z.promptLo);
    a.ldaAbs(Z.promptHi); a.adc8(0); a.sta(Z.promptHi);
    a.lda8(4); a.sta(Z.dmaMode);
    a.label('upDone');
    a.rts();
  }

  function emitAudioFinal(c) {
    const a = c.a, Z = c.Z;
    const endToken = (() => {
      const t = ((APU_BLOB_LEN - 1) + 2) & 255;
      return t === 0 ? 1 : t;
    })();
    a.label('uploadApu');
    a.ldx16(0xFFFF);
    a.label('apuWaitReady');
    a.ldaAbs(0x2140); a.cmp8(0xAA); a.bne('apuWaitNext');
    a.ldaAbs(0x2141); a.cmp8(0xBB); a.beq('apuReady');
    a.label('apuWaitNext');
    a.dex(); a.bne('apuWaitReady');
    a.rts();
    a.label('apuReady');
    a.lda8(0x01); a.sta(0x2141);
    a.lda8(0x00); a.sta(0x2142);
    a.lda8(0x02); a.sta(0x2143);
    a.lda8(0xCC); a.sta(0x2140);
    a.label('apuWaitCC');
    a.ldaAbs(0x2140); a.cmp8(0xCC); a.beq('apuCCok');
    a.dex(); a.bne('apuWaitCC');
    a.rts();
    a.label('apuCCok');
    a.ldx16(0);
    a.label('apuSend');
    a.ldaLongX(0x038000);
    a.sta(0x2141);
    a.txa();
    a.sta(0x003E);
    a.sta(0x2140);
    a.label('apuSendWait');
    a.ldaAbs(0x2140); a.cmpAbs(0x003E); a.bne('apuSendWait');
    a.inx(); a.cpx16(APU_BLOB_LEN); a.bne('apuSend');
    a.lda8(0x00); a.sta(0x2141);
    a.lda8(0x00); a.sta(0x2142);
    a.lda8(0x02); a.sta(0x2143);
    a.lda8(endToken); a.sta(0x2140);
    a.ldx16(0xFFFF);
    a.label('apuWaitRun');
    a.ldaAbs(0x2143); a.cmp8(0x5A); a.beq('apuRunOk');
    a.dex(); a.bne('apuWaitRun');
    a.label('apuRunOk');
    a.rts();

    a.label('setMusic');
    a.cmpAbs(Z.curTune); a.beq('smDone');
    a.sta(Z.curTune);
    a.sta(0x2141);
    a.ldaAbs(Z.apuToken); a.incA(); a.sta(Z.apuToken); a.sta(0x2140);
    a.label('smDone');
    a.rts();

    a.label('playSfx');
    a.sta(0x2141);
    a.ldaAbs(Z.apuToken); a.incA(); a.sta(Z.apuToken); a.sta(0x2140);
    a.rts();
  }

  /* ---------------------------------------- weather, darkness & HDMA light pools */
  function emitFxFinal(c) {
    const a = c.a, Z = c.Z;
    let putSeq = 0, noneSeq = 0;
    function putA() {
      const skip = 'fxPutSkip' + (putSeq++);
      a.staIndY(0x66);
      a.incAbs(0x66);
      a.bne(skip);
      a.incAbs(0x67);
      a.label(skip);
    }
    function emitNoneRun() {
      const id = 'N' + (noneSeq++);
      a.label('fxNoneLoop' + id);
      a.ldaAbs(0x56); a.beq('fxNoneDone' + id);
      a.cmp8(128); a.bcc('fxNoneSmall' + id);
      a.lda8(0x80);
      a.label('fxNoneSmall' + id);
      a.sta(0x5A);
      putA();
      a.lda8(1); putA();
      a.lda8(0); putA();
      a.ldaAbs(0x56); a.sec(); a.sbcAbs(0x5A); a.sta(0x56);
      a.bra('fxNoneLoop' + id);
      a.label('fxNoneDone' + id);
    }

    a.label('updateFx');
    // animate weather scroll offsets
    a.ldaAbs(0x0F06); a.beq('ufxDarkStart');
    a.cmp8(1); a.beq('ufxRain');
    // decrement the vertical scroll so snowflakes drift down the screen
    a.ldaAbs(Z.frameCounter); a.and8(1); a.beq('ufxSnowX');
    a.decAbs(0x0F04);
    a.label('ufxSnowX');
    a.ldaAbs(Z.frameCounter); a.and8(0x7F); a.tay8();
    a.ldaAbsY(0xC940); a.sta(0x0F05);
    a.bra('ufxDarkStart');
    a.label('ufxRain');
    // decrement the vertical scroll so rain streaks fall down the screen
    a.ldaAbs(0x0F03); a.sec(); a.sbc8(4); a.sta(0x0F03);
    a.ldaAbs(0x0F40); a.clc(); a.adc8(1); a.sta(0x0F40);
    a.label('ufxDarkStart');
    a.ldaAbs(0x0F01); a.beq('ufxDone');
    // rebuild the hero light window table when position or lamp changed
    a.ldaAbs(0x0F0E); a.beq('ufxHeroRebuild');
    a.ldaAbs(Z.heroX); a.cmpAbs(0x0F0B); a.bne('ufxHeroRebuild');
    a.ldaAbs(Z.heroY); a.cmpAbs(0x0F0C); a.bne('ufxHeroRebuild');
    a.ldaAbs(0x0F02); a.cmpAbs(0x0F0D); a.bne('ufxHeroRebuild');
    a.bra('ufxPickLight');
    a.label('ufxHeroRebuild');
    a.ldaAbs(Z.heroX); a.sta(0x0F0B);
    a.ldaAbs(Z.heroY); a.sta(0x0F0C);
    a.ldaAbs(0x0F02); a.sta(0x0F0D);
    a.lda8(1); a.sta(0x0F0E);
    a.ldaAbs(0x0F02); a.beq('ufxHeroSmall');
    a.lda8(88); a.sta(0x53);
    a.lda8(0x80); a.sta(0x68); a.lda8(0xC8); a.sta(0x69);
    a.bra('ufxHeroBuild');
    a.label('ufxHeroSmall');
    a.lda8(52); a.sta(0x53);
    a.lda8(0x00); a.sta(0x68); a.lda8(0xC8); a.sta(0x69);
    a.label('ufxHeroBuild');
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(40); a.sta(0x52);
    a.ldaAbs(0x0F09); a.bne('ufxHeroBufB');
    a.lda8(0x00); a.sta(0x66); a.lda8(0x13); a.sta(0x67); a.bra('ufxHeroGo');
    a.label('ufxHeroBufB');
    a.lda8(0x00); a.sta(0x66); a.lda8(0x10); a.sta(0x67);
    a.label('ufxHeroGo');
    a.jsr('buildWindowTable');
    a.lda8(1); a.sta(0x0F07);
    // pick the nearest glowing tile for the second light pool
    a.label('ufxPickLight');
    a.lda8(0); a.sta(0x5A); a.sta(0x5C);
    a.lda8(0xFF); a.sta(0x5B); a.sta(0x5D); a.sta(0x5E);
    a.ldaAbs(Z.heroX); a.clc(); a.adc8(8); a.sta(0x51);
    a.ldaAbs(Z.heroY); a.clc(); a.adc8(40); a.sta(0x52);
    a.ldaAbs(0x0F11); a.beq('ufxLightDone');
    a.label('ufxLightLoop');
    a.ldaAbs(0x5C); a.cmpAbs(0x0F11); a.bcs('ufxLightDone');
    a.asl(); a.tay8();
    a.ldaAbs(0x51); a.cmpAbsY(0x0F12); a.bcc('ufxDxNeg');
    a.sec(); a.sbcAbsY(0x0F12); a.bra('ufxDxSet');
    a.label('ufxDxNeg');
    a.ldaAbsY(0x0F12); a.sec(); a.sbcAbs(0x51);
    a.label('ufxDxSet');
    a.sta(0x55); a.cmp8(110); a.bcs('ufxLightNext');
    a.ldaAbs(0x52); a.cmpAbsY(0x0F13); a.bcc('ufxDyNeg');
    a.sec(); a.sbcAbsY(0x0F13); a.bra('ufxDySet');
    a.label('ufxDyNeg');
    a.ldaAbsY(0x0F13); a.sec(); a.sbcAbs(0x52);
    a.label('ufxDySet');
    a.sta(0x57); a.cmp8(110); a.bcs('ufxLightNext');
    a.ldaAbs(0x55); a.cmpAbs(0x57); a.bcs('ufxDistDx');
    a.ldaAbs(0x57); a.sta(0x56); a.bra('ufxDistSet');
    a.label('ufxDistDx');
    a.ldaAbs(0x55); a.sta(0x56);
    a.label('ufxDistSet');
    a.ldaAbs(0x56); a.cmpAbs(0x5B); a.bcs('ufxLightNext');
    a.sta(0x5B);
    a.ldaAbsY(0x0F12); a.sta(0x5D);
    a.ldaAbsY(0x0F13); a.sta(0x5E);
    a.lda8(1); a.sta(0x5A);
    a.label('ufxLightNext');
    a.incAbs(0x5C);
    a.bra('ufxLightLoop');
    a.label('ufxLightDone');
    a.ldaAbs(0x5A); a.bne('ufxLightChosen');
    a.lda8(0xFF); a.sta(0x5D); a.sta(0x5E);
    a.label('ufxLightChosen');
    a.ldaAbs(0x5D); a.cmpAbs(0x0F0F); a.bne('ufxLightRebuild');
    a.ldaAbs(0x5E); a.cmpAbs(0x0F10); a.beq('ufxDone');
    a.label('ufxLightRebuild');
    a.ldaAbs(0x5D); a.sta(0x0F0F);
    a.ldaAbs(0x5E); a.sta(0x0F10);
    a.cmp8(0xFF); a.beq('ufxDone');
    a.ldaAbs(0x5D); a.sta(0x51);
    a.ldaAbs(0x5E); a.sta(0x52);
    a.lda8(38); a.sta(0x53);
    a.lda8(0x00); a.sta(0x68); a.lda8(0xC9); a.sta(0x69);
    a.ldaAbs(0x0F0A); a.bne('ufxLightBufB');
    a.lda8(0x00); a.sta(0x66); a.lda8(0x19); a.sta(0x67); a.bra('ufxLightGo');
    a.label('ufxLightBufB');
    a.lda8(0x00); a.sta(0x66); a.lda8(0x16); a.sta(0x67);
    a.label('ufxLightGo');
    a.jsr('buildWindowTable');
    a.lda8(1); a.sta(0x0F08);
    a.label('ufxDone');
    a.rts();

    // buildWindowTable: writes a compressed HDMA window table for a round light pool.
    // Inputs: 0x51 centerX, 0x52 centerY, 0x53 radius, 0x66/0x67 destination buffer,
    // 0x68/0x69 light-width profile table.
    a.label('buildWindowTable');
    a.ldy16(0);
    a.lda8(32); putA();
    a.lda8(0); putA();
    a.lda8(255); putA();
    a.ldaAbs(0x52); a.cmpAbs(0x53); a.bcc('bwtStartMin');
    a.sec(); a.sbcAbs(0x53); a.cmp8(32); a.bcs('bwtStartOk');
    a.label('bwtStartMin');
    a.lda8(32);
    a.label('bwtStartOk');
    a.sta(0x54);
    a.ldaAbs(0x52); a.clc(); a.adcAbs(0x53); a.bcs('bwtEndMax');
    a.cmp8(224); a.bcc('bwtEndOk');
    a.label('bwtEndMax');
    a.lda8(223);
    a.label('bwtEndOk');
    a.sta(0x55);
    a.ldaAbs(0x54); a.sec(); a.sbc8(32); a.beq('bwtBeforeSkip');
    a.sta(0x56);
    emitNoneRun();
    a.label('bwtBeforeSkip');
    a.ldaAbs(0x54); a.sta(0x50);
    a.label('bwtRowLoop');
    a.ldaAbs(0x50); a.cmpAbs(0x52); a.bcc('bwtRowAbove');
    a.sec(); a.sbcAbs(0x52); a.bra('bwtRowDy');
    a.label('bwtRowAbove');
    a.ldaAbs(0x52); a.sec(); a.sbcAbs(0x50);
    a.label('bwtRowDy');
    a.sta(0x59);
    a.tay8();
    a.ldaIndY(0x68);
    a.sta(0x56);
    a.ldaAbs(0x51); a.sec(); a.sbcAbs(0x56); a.bcs('bwtLeftOk');
    a.lda8(0);
    a.label('bwtLeftOk');
    a.sta(0x57);
    a.ldaAbs(0x51); a.clc(); a.adcAbs(0x56); a.bcc('bwtRightOk');
    a.lda8(255);
    a.label('bwtRightOk');
    a.sta(0x58);
    a.ldy16(0);
    a.lda8(1); putA();
    a.ldaAbs(0x57); putA();
    a.ldaAbs(0x58); putA();
    a.incAbs(0x50);
    a.ldaAbs(0x50); a.cmpAbs(0x55); a.bcc('bwtRowLoop');
    a.beq('bwtRowLoop');
    a.lda8(223); a.sec(); a.sbcAbs(0x55); a.beq('bwtTailSkip');
    a.sta(0x56);
    emitNoneRun();
    a.label('bwtTailSkip');
    a.ldy16(0);
    a.lda8(0); putA();
    a.rts();

    // applyPpu: vblank-safe PPU state for weather scroll and dark-room windows.
    a.label('applyPpu');
    a.ldaAbs(0x0F07); a.beq('apSwap2');
    a.stz(0x0F07);
    a.ldaAbs(0x0F09); a.eor8(1); a.sta(0x0F09);
    a.label('apSwap2');
    a.ldaAbs(0x0F08); a.beq('apWeather');
    a.stz(0x0F08);
    a.ldaAbs(0x0F0A); a.eor8(1); a.sta(0x0F0A);
    a.label('apWeather');
    a.ldaAbs(0x0F06); a.beq('apWeatherOff');
    a.cmp8(1); a.beq('apRainSc');
    a.lda8(0x6C); a.bra('apSetSc');
    a.label('apRainSc');
    a.lda8(0x68);
    a.label('apSetSc');
    a.sta(0x2108);
    a.lda8(0x13); a.sta(0x212C);
    a.ldaAbs(0x0F06); a.cmp8(1); a.beq('apRainX');
    a.ldaAbs(0x0F05); a.bra('apSetX');
    a.label('apRainX');
    a.ldaAbs(0x0F40);
    a.label('apSetX');
    a.sta(0x210F); a.lda8(0); a.sta(0x210F);
    a.ldaAbs(0x0F06); a.cmp8(1); a.beq('apRainY');
    a.ldaAbs(0x0F04); a.bra('apSetY');
    a.label('apRainY');
    a.ldaAbs(0x0F03);
    a.label('apSetY');
    a.sta(0x2110); a.lda8(0); a.sta(0x2110);
    a.bra('apDark');
    a.label('apWeatherOff');
    a.lda8(0x11); a.sta(0x212C);
    a.label('apDark');
    a.ldaAbs(0x0F01); a.beq('apDarkOff');
    a.lda8(0xA0); a.sta(0x2125);
    a.lda8(0x00); a.sta(0x212B);
    a.lda8(0x20); a.sta(0x2130);
    a.lda8(0xA1); a.sta(0x2131);
    a.lda8(0x88); a.sta(0x2132);
    a.lda8(0x50); a.sta(0x2132);
    a.lda8(0x30); a.sta(0x2132);
    a.lda8(1); a.sta(0x4300);
    a.lda8(0x26); a.sta(0x4301);
    a.ldaAbs(0x0F09); a.bne('apWin1B');
    a.lda8(0x00); a.sta(0x4302); a.lda8(0x10); a.sta(0x4303); a.bra('apWin1Set');
    a.label('apWin1B');
    a.lda8(0x00); a.sta(0x4302); a.lda8(0x13); a.sta(0x4303);
    a.label('apWin1Set');
    a.lda8(0x00); a.sta(0x4304);
    a.lda8(1); a.sta(0x4310);
    a.lda8(0x28); a.sta(0x4311);
    a.ldaAbs(0x0F0F); a.cmp8(0xFF); a.beq('apWin2None');
    a.ldaAbs(0x0F0A); a.bne('apWin2B');
    a.lda8(0x00); a.sta(0x4312); a.lda8(0x16); a.sta(0x4313); a.bra('apWin2Bank');
    a.label('apWin2B');
    a.lda8(0x00); a.sta(0x4312); a.lda8(0x19); a.sta(0x4313); a.bra('apWin2Bank');
    a.label('apWin2None');
    a.lda8(0x80); a.sta(0x4312); a.lda8(0x0F); a.sta(0x4313);
    a.label('apWin2Bank');
    a.lda8(0x00); a.sta(0x4314);
    a.lda8(0x03); a.sta(0x420C);
    a.rts();
    a.label('apDarkOff');
    a.lda8(0); a.sta(0x2125); a.sta(0x212B); a.sta(0x2130); a.sta(0x2131);
    a.lda8(0xE0); a.sta(0x2132);
    a.lda8(0); a.sta(0x420C);
    a.rts();
  }

  /* -------------------------------------------------- village shop (ROM) */
  function emitShopFinal(c) {
    const a = c.a, Z = c.Z;
    a.label('openShopRom');
    a.lda8(1); a.sta(0x0D30);
    a.stz(0x0D31);
    a.stz(Z.attackTimer); a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.stz(Z.promptCur);
    a.ldaAbs(Z.pad); a.and8(0x0C); a.sta(0x0D32);
    a.ldaAbs(Z.pad); a.and8(0xC0); a.sta(0x0D33);
    a.ldaAbs(Z.pad); a.and8(0x30); a.sta(0x50);
    a.ldaAbs(Z.padExtra); a.and8(0x08); a.beq('osShopNoA');
    a.ldaAbs(0x50); a.ora8(0x80); a.sta(0x50);
    a.label('osShopNoA');
    a.ldaAbs(0x50); a.sta(0x0D34);
    a.lda8(7); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.rts();

    a.label('updateShop');
    a.ldaAbs(Z.pad); a.and8(0x0C); a.sta(0x50);
    a.ldaAbs(0x0D32); a.eor8(0xFF); a.andAbs(0x50); a.sta(0x51);
    a.ldaAbs(0x51); a.and8(0x08); a.beq('usShopNoUp');
    a.ldaAbs(0x0D31); a.beq('usShopUpWrap'); a.decA(); a.bra('usShopUpSet');
    a.label('usShopUpWrap'); a.lda8(3);
    a.label('usShopUpSet'); a.sta(0x0D31); a.lda8(7); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx'); a.bra('usShopDownCheck');
    a.label('usShopNoUp');
    a.ldaAbs(0x51); a.and8(0x04); a.beq('usShopDownCheck');
    a.ldaAbs(0x0D31); a.cmp8(3); a.beq('usShopDownWrap'); a.incA(); a.bra('usShopDownSet');
    a.label('usShopDownWrap'); a.lda8(0);
    a.label('usShopDownSet'); a.sta(0x0D31); a.lda8(7); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.label('usShopDownCheck');
    a.ldaAbs(0x50); a.sta(0x0D32);
    a.ldaAbs(Z.pad); a.and8(0xC0); a.sta(0x50);
    a.ldaAbs(0x0D33); a.eor8(0xFF); a.andAbs(0x50); a.beq('usShopNoBuy');
    a.jsr('shopBuy');
    a.label('usShopNoBuy');
    a.ldaAbs(0x50); a.sta(0x0D33);
    a.ldaAbs(Z.pad); a.and8(0x30); a.sta(0x50);
    a.ldaAbs(Z.padExtra); a.and8(0x08); a.beq('usShopNoA');
    a.ldaAbs(0x50); a.ora8(0x80); a.sta(0x50);
    a.label('usShopNoA');
    a.ldaAbs(0x0D34); a.eor8(0xFF); a.andAbs(0x50); a.beq('usShopNoLeave');
    a.stz(0x0D30);
    a.lda8(8); a.sta(Z.dmaMode);
    a.stz(Z.promptCur);
    a.lda8(1); a.sta(0x0D40); a.stz(0x0D41);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.label('usShopNoLeave');
    a.ldaAbs(0x50); a.sta(0x0D34);
    a.rts();

    a.label('shopBuy');
    a.ldaAbs(0x0D31); a.sta(0x55);
    a.beq('sbHeart');
    a.cmp8(1); a.beq('sbKey');
    a.cmp8(2); a.beq('sbMana');
    a.ldaAbs(0x0D36); a.bne('sbDeny');
    a.lda8(0x30); a.sta(0x54); a.bra('sbPay');
    a.label('sbHeart');
    a.ldaAbs(Z.hp); a.cmpAbs(Z.maxHp); a.bcs('sbDeny');
    a.lda8(0x10); a.sta(0x54); a.bra('sbPay');
    a.label('sbKey');
    a.lda8(0x20); a.sta(0x54); a.bra('sbPay');
    a.label('sbMana');
    a.ldaAbs(0x0D02); a.cmp8(6); a.bcs('sbDeny');
    a.lda8(0x15); a.sta(0x54);
    a.label('sbPay');
    a.sed();
    a.ldaAbs(0x0D00); a.sec(); a.sbcAbs(0x54); a.sta(0x52);
    a.ldaAbs(0x0D01); a.sbc8(0); a.sta(0x53);
    a.cld();
    a.bcc('sbDeny');
    a.ldaAbs(0x52); a.sta(0x0D00);
    a.ldaAbs(0x53); a.sta(0x0D01);
    a.ldaAbs(0x55); a.beq('sbGotHeart');
    a.cmp8(1); a.beq('sbGotKey');
    a.cmp8(2); a.beq('sbGotMana');
    a.lda8(1); a.sta(0x0D36); a.bra('sbBought');
    a.label('sbGotHeart');
    a.ldaAbs(Z.hp); a.clc(); a.adc8(1); a.sta(Z.hp); a.bra('sbBought');
    a.label('sbGotKey');
    a.ldaAbs(0x0D35); a.clc(); a.adc8(1); a.sta(0x0D35); a.bra('sbBought');
    a.label('sbGotMana');
    a.lda8(6); a.sta(0x0D02);
    a.label('sbBought');
    a.lda8(sfxCmdFor('pickup')); a.jsr('playSfx'); a.rts();
    a.label('sbDeny');
    a.cld();
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx'); a.rts();
  }

  /* ------------------------------------------- item-get fanfare (ROM) */
  function emitItemGetFinal(c) {
    const a = c.a, Z = c.Z;

    // startItemGet: A = major item code. Opens the fanfare panel (or queues it if one is up).
    a.label('startItemGet');
    a.phx(); a.phy(); a.pha();
    a.ldaAbs(0x0D43); a.beq('sigStore');
    a.ldaAbs(0x0D44); a.bne('sigDone');
    a.pla(); a.pha(); a.sta(0x0D44); a.bra('sigDone');
    a.label('sigStore');
    a.pla(); a.pha(); a.sta(0x0D43);
    a.lda8(1); a.sta(0x0D47);
    a.lda8(0x0C); a.sta(Z.dmaMode);
    a.stz(Z.attackTimer); a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.stz(Z.promptCur);
    a.ldaAbs(Z.pad); a.and8(0xF0); a.sta(0x0D45);
    a.ldaAbs(Z.padExtra); a.and8(0x08); a.sta(0x0D46);
    a.label('sigDone');
    a.pla(); a.ply(); a.plx();
    a.rts();

    a.label('updateItemGet');
    // play the fanfare jingle on the first frame the panel is up
    a.ldaAbs(0x0D47); a.beq('uigInput');
    a.stz(0x0D47);
    a.lda8(5); a.sta(Z.curTune); a.sta(0x2141);
    a.ldaAbs(Z.apuToken); a.incA(); a.sta(Z.apuToken); a.sta(0x2140);
    a.label('uigInput');
    // dismiss on a fresh press of A, B, Y, Select or Start
    a.ldaAbs(Z.padExtra); a.and8(0x08); a.sta(0x50);
    a.ldaAbs(0x0D46); a.eor8(0xFF); a.andAbs(0x50); a.sta(0x51);
    a.ldaAbs(0x50); a.sta(0x0D46);
    a.ldaAbs(Z.pad); a.and8(0xF0); a.sta(0x50);
    a.ldaAbs(0x0D45); a.eor8(0xFF); a.andAbs(0x50); a.oraAbs(0x51); a.sta(0x52);
    a.ldaAbs(0x50); a.sta(0x0D45);
    a.ldaAbs(0x52); a.beq('uigDone');
    a.stz(0x0D43);
    a.stz(Z.promptCur);
    a.lda8(8); a.sta(Z.dmaMode);
    a.lda8(0xFE); a.sta(Z.curTune);
    a.ldy16(13); a.ldaIndY(Z.descLo); a.jsr('setMusic');
    a.ldaAbs(0x0D44); a.beq('uigDone');
    a.stz(0x0D44);
    a.jsr('startItemGet');
    a.label('uigDone');
    a.rts();

    a.label('buildItemGetOam');
    a.lda8(0x30); a.sta(Z.sprPrio);
    a.ldaAbs(0x0D43); a.tax8();
    a.ldaAbsX(0xCC40); a.sta(0x42);
    a.lda8(120); a.sta(0x40);
    a.lda8(104); a.sta(0x41);
    a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.rts();
  }

  /* --------------------------------------- map, journal & locked doors (ROM) */
  function emitOverlayFinal(c) {
    const a = c.a, Z = c.Z, assets = c.assets || {};
    const itemKindIds = assets.itemKindIds || [];
    const miniKeyIds = assets.miniKeyIds || [0, 0, 0, 0];
    const miniBossKeyKind = assets.miniBossKeyKind || 0;
    const mapDotKind = assets.mapDotKind || 0;
    const iconLanternKind = assets.iconLanternKind || 0;
    const iconFireballKind = assets.iconFireballKind || 0;
    const iconCompassKind = assets.iconCompassKind || 0;
    const iconBossKeyKind = assets.iconBossKeyKind || 0;
    const slotBgKind = assets.slotBgKind || 0;
    const hudDigitKind = assets.hudDigitKind || 0;
    const heroKind = assets.heroKind || 0;

    a.label('tryUnlockDoors');
    a.ldaAbs(0x59); a.clc(); a.adc8(0x02); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x50);
    a.ldaAbs(0x59); a.clc(); a.adc8(0x0D); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x51);
    a.ldaAbs(0x58); a.clc(); a.adc8(0x02); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x52);
    a.ldaAbs(0x58); a.clc(); a.adc8(0x0D); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x53);
    a.ldaAbs(0x50); a.sta(0x54); a.ldaAbs(0x52); a.sta(0x55); a.jsr('tryUnlockCell'); a.bne('tudYes');
    a.ldaAbs(0x50); a.sta(0x54); a.ldaAbs(0x53); a.sta(0x55); a.jsr('tryUnlockCell'); a.bne('tudYes');
    a.ldaAbs(0x51); a.sta(0x54); a.ldaAbs(0x52); a.sta(0x55); a.jsr('tryUnlockCell'); a.bne('tudYes');
    a.ldaAbs(0x51); a.sta(0x54); a.ldaAbs(0x53); a.sta(0x55); a.jsr('tryUnlockCell'); a.bne('tudYes');
    a.lda8(0); a.rts();
    a.label('tudYes');
    a.lda8(1); a.rts();

    a.label('tryUnlockCell');
    a.ldaAbs(0x54); a.asl(); a.asl(); a.asl(); a.asl(); a.oraAbs(0x55); a.sta(0x56);
    a.tay8();
    a.ldaAbsY(0x0B00); a.beq('tucNone');
    a.and8(0x80); a.bne('tucNone');
    a.ldaAbs(0x56); a.tay8();
    a.ldaAbsY(0x0B00); a.and8(0x0F); a.sta(0x57);
    a.cmp8(1); a.beq('tucRed');
    a.cmp8(2); a.beq('tucBlue');
    a.cmp8(3); a.beq('tucGreen');
    a.cmp8(4); a.beq('tucYellow');
    a.ldaAbs(0x0D3A); a.beq('tucLocked'); a.bra('tucOpen');
    a.label('tucRed'); a.ldaAbs(0x0D35); a.beq('tucLocked'); a.decAbs(0x0D35); a.bra('tucOpen');
    a.label('tucBlue'); a.ldaAbs(0x0D37); a.beq('tucLocked'); a.decAbs(0x0D37); a.bra('tucOpen');
    a.label('tucGreen'); a.ldaAbs(0x0D38); a.beq('tucLocked'); a.decAbs(0x0D38); a.bra('tucOpen');
    a.label('tucYellow'); a.ldaAbs(0x0D39); a.beq('tucLocked'); a.decAbs(0x0D39);
    a.label('tucOpen');
    a.ldaAbs(0x56); a.tay8();
    a.ldaAbsY(0x0B00); a.ora8(0x80); a.staAbsY(0x0B00);
    a.ldaAbs(0x56); a.tax8();
    a.ldaAbsX(0x0500); a.and8(0xFE); a.staAbsX(0x0500);
    a.rep(0x20);
    a.ldaAbs(Z.section);
    a.asl(); a.asl(); a.asl(); a.staAbs(0x60);
    a.asl(); a.clc(); a.adcAbs(0x60);
    a.clc(); a.adc16(0x1C00); a.staAbs(0x62);
    a.sep(0x20);
    a.ldaAbs(0x56); a.lsr(); a.lsr(); a.lsr(); a.tay8();
    a.ldaIndY(0x62); a.sta(0x64);
    a.ldaAbs(0x56); a.and8(7); a.sta(0x65); a.lda8(1); a.sta(0x66);
    a.label('tucBitShift');
    a.ldaAbs(0x65); a.beq('tucBitDone');
    a.decAbs(0x65); a.aslAbs(0x66); a.bra('tucBitShift');
    a.label('tucBitDone');
    a.ldaAbs(0x64); a.oraAbs(0x66); a.sta(0x64);
    a.ldaAbs(0x56); a.lsr(); a.lsr(); a.lsr(); a.tay8();
    a.ldaAbs(0x64); a.staIndY(0x62);
    a.lda8(1); a.sta(0x0D40);
    a.ldaAbs(0x56); a.sta(0x0D41);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.lda8(1); a.rts();
    a.label('tucLocked');
    a.ldaAbs(0x0D3F); a.bne('tucLockedDone');
    a.lda8(30); a.sta(0x0D3F);
    a.lda8(sfxCmdFor('locked')); a.jsr('playSfx');
    a.label('tucLockedDone');
    a.label('tucNone');
    a.lda8(0); a.rts();

    a.label('serviceDoorRedraw');
    a.ldaAbs(0x0D40); a.beq('sdrDone');
    a.label('sdrScan');
    a.ldaAbs(0x0D41); a.cmp8(0xC0); a.bcs('sdrFinish');
    a.tay8();
    a.ldaAbsY(0x0B00); a.and8(0x80); a.bne('sdrFound');
    a.incAbs(0x0D41);
    a.bra('sdrScan');
    a.label('sdrFound');
    a.ldaAbs(Z.dmaMode); a.bne('sdrDone');
    a.stz(0x0D11);
    a.ldaAbs(0x0D41); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.sta(0x0D10);
    a.lda8(6); a.sta(0x50);
    a.label('sdrShift');
    a.aslAbs(0x0D10); a.rolAbs(0x0D11); a.decAbs(0x50); a.bne('sdrShift');
    a.ldaAbs(0x0D41); a.and8(15); a.asl(); a.clc(); a.adcAbs(0x0D10); a.sta(0x0D10);
    a.ldaAbs(0x0D11); a.adc8(0); a.sta(0x0D11);
    a.ldaAbs(0x0D10); a.clc(); a.adc8(0x80); a.sta(0x0D10);
    a.ldaAbs(0x0D11); a.adc8(0x7C); a.sta(0x0D11);
    a.ldaAbs(0x0D41); a.tay8();
    a.ldaAbsY(0x0B00); a.and8(0x0F); a.sta(0x0D42);
    a.lda8(9); a.sta(Z.dmaMode);
    a.incAbs(0x0D41);
    a.rts();
    a.label('sdrFinish');
    a.stz(0x0D40);
    a.label('sdrDone');
    a.rts();

    a.label('openOverlayScreen');
    a.sta(0x0D3D);
    a.stz(Z.promptCur);
    a.stz(Z.attackTimer); a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.ldaAbs(0x0D3D); a.cmp8(1); a.bne('oosJournal');
    a.lda8(0x0A); a.bra('oosDmaSet');
    a.label('oosJournal'); a.lda8(0x0B);
    a.label('oosDmaSet'); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.rts();

    a.label('updateOverlay');
    a.ldaAbs(0x35); a.and8(0x30); a.bne('uoClose');
    a.ldaAbs(0x31); a.and8(0xC0); a.bne('uoClose');
    a.rts();
    a.label('uoClose');
    a.stz(0x0D3D);
    a.stz(Z.promptCur);
    a.stz(Z.attackTimer); a.stz(Z.shieldFlag); a.stz(Z.shieldHold); a.stz(Z.shieldHoldHi);
    a.lda8(1); a.sta(0x0D40); a.stz(0x0D41);
    a.lda8(8); a.sta(Z.dmaMode);
    a.lda8(sfxCmdFor('menu')); a.jsr('playSfx');
    a.rts();

    a.label('binToBcd2');
    a.cmp8(100); a.bcc('b2ok'); a.lda8(99);
    a.label('b2ok');
    a.stz(0x55); a.stz(0x56);
    a.label('b2loop');
    a.cmp8(10); a.bcc('b2done');
    a.sec(); a.sbc8(10); a.incAbs(0x55); a.bra('b2loop');
    a.label('b2done');
    a.sta(0x56);
    a.rts();

    a.label('drawDigitAt');
    a.lda8(hudDigitKind); a.sta(0x42); a.stz(0x44); a.jsr('drawSprite');
    a.rts();

    a.label('buildOverlayOam');
    a.lda8(0x30); a.sta(Z.sprPrio);
    a.ldaAbs(0x0D3D); a.cmp8(2); a.beq('boOvJournal');
    // world map: hero marker on the current area + visited dots on other explored areas
    a.ldaAbs(Z.section); a.asl(); a.tax8();
    a.ldaAbsX(0xCB90); a.asl(); a.asl(); a.asl(); a.asl(); a.sta(0x40);
    a.ldaAbsX(0xCB91); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adc8(0x40); a.sta(0x41);
    a.lda8(heroKind); a.sta(0x42); a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.stz(0x30);
    a.label('boOvMapLoop');
    a.ldaAbs(0x30); a.tay8();
    a.ldaAbsY(0x0D80); a.beq('boOvMapNext');
    a.ldaAbs(0x30); a.cmpAbs(Z.section); a.beq('boOvMapNext');
    a.ldaAbs(0x30); a.asl(); a.tay8();
    a.ldaAbsY(0xCB90); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adc8(4); a.sta(0x40);
    a.ldaAbsY(0xCB91); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adc8(0x44); a.sta(0x41);
    a.lda8(mapDotKind); a.sta(0x42); a.stz(0x43); a.stz(0x44);
    a.jsr('drawSprite');
    a.label('boOvMapNext');
    a.incAbs(0x30);
    a.ldaAbs(0x30); a.cmpAbs(0xCBD0); a.bcc('boOvMapLoop');
    a.rts();

    a.label('boOvJournal');
    // inventory boxes + held item icons (icons are drawn first so they sit in front of their boxes)
    a.stz(0x30);
    a.label('boOvItemLoop');
    a.ldaAbs(0x30); a.asl(); a.asl(); a.sta(0x31);
    a.ldaAbs(0x30); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(16); a.sta(0x55);
    a.lda8(112); a.sta(0x56);
    a.ldaAbs(0x30); a.tax8();
    a.ldaAbsX(0x0D04); a.beq('boOvItemBoxOnly');
    for (let code = 1; code <= 6; code++) {
      a.cmp8(code); a.beq('boOvIconK' + code);
    }
    a.cmp8(0x0B); a.beq('boOvIconApple');
    a.bra('boOvItemBoxOnly');
    for (let code = 1; code <= 6; code++) {
      a.label('boOvIconK' + code);
      a.lda8(itemKindIds[code - 1] || 0);
      a.bra('boOvIconDraw');
    }
    a.label('boOvIconApple');
    a.lda8(itemKindIds[6] !== undefined ? itemKindIds[6] : (itemKindIds[0] || 0));
    a.label('boOvIconDraw');
    a.sta(0x42);
    a.ldaAbs(0x55); a.sta(0x40); a.ldaAbs(0x56); a.sta(0x41);
    a.stz(0x43); a.stz(0x44); a.jsr('drawSprite');
    a.label('boOvItemBoxOnly');
    a.ldaAbs(0x55); a.sta(0x40); a.ldaAbs(0x56); a.sta(0x41);
    a.lda8(slotBgKind); a.sta(0x42); a.stz(0x43); a.stz(0x44); a.jsr('drawSprite');
    a.label('boOvItemNext');
    a.incAbs(0x30); a.ldaAbs(0x30); a.cmp8(4); a.bcc('boOvItemLoop');
    // key item boxes + owned icons
    a.stz(0x30);
    a.label('boOvKeyItemLoop');
    a.ldaAbs(0x30); a.asl(); a.asl(); a.sta(0x31);
    a.ldaAbs(0x30); a.asl(); a.asl(); a.asl(); a.asl(); a.clc(); a.adcAbs(0x31); a.clc(); a.adc8(128); a.sta(0x55);
    a.lda8(112); a.sta(0x56);
    a.ldaAbs(0x30); a.beq('boOvKI0');
    a.cmp8(1); a.beq('boOvKI1');
    a.cmp8(2); a.beq('boOvKI2');
    a.ldaAbs(0x0D3A); a.beq('boOvKeyItemBoxOnly');
    a.lda8(iconBossKeyKind); a.bra('boOvKIDraw');
    a.label('boOvKI0'); a.ldaAbs(0x0F02); a.beq('boOvKeyItemBoxOnly'); a.lda8(iconLanternKind); a.bra('boOvKIDraw');
    a.label('boOvKI1'); a.ldaAbs(0x0D03); a.beq('boOvKeyItemBoxOnly'); a.lda8(iconFireballKind); a.bra('boOvKIDraw');
    a.label('boOvKI2'); a.ldaAbs(0x0D3B); a.beq('boOvKeyItemBoxOnly'); a.lda8(iconCompassKind);
    a.label('boOvKIDraw');
    a.sta(0x42);
    a.ldaAbs(0x55); a.sta(0x40); a.ldaAbs(0x56); a.sta(0x41);
    a.stz(0x43); a.stz(0x44); a.jsr('drawSprite');
    a.label('boOvKeyItemBoxOnly');
    a.ldaAbs(0x55); a.sta(0x40); a.ldaAbs(0x56); a.sta(0x41);
    a.lda8(slotBgKind); a.sta(0x42); a.stz(0x43); a.stz(0x44); a.jsr('drawSprite');
    a.label('boOvKeyItemNext');
    a.incAbs(0x30); a.ldaAbs(0x30); a.cmp8(4); a.bcc('boOvKeyItemLoop');
    // coloured key boxes, mini keys and stack counts (icon and count first, box behind)
    const keyDefs = [
      { addr: 0x0D35, kind: miniKeyIds[0], x: 16 },
      { addr: 0x0D37, kind: miniKeyIds[1], x: 40 },
      { addr: 0x0D38, kind: miniKeyIds[2], x: 64 },
      { addr: 0x0D39, kind: miniKeyIds[3], x: 88 }
    ];
    keyDefs.forEach((kd, idx) => {
      const noKey = 'boOvKeySkip' + idx;
      const noNum = 'boOvKeyNoNum' + idx;
      a.ldaAbs(kd.addr); a.beq(noKey); a.sta(0x57);
      a.lda8(kd.kind); a.sta(0x42); a.lda8(kd.x + 2); a.sta(0x40); a.lda8(138); a.sta(0x41);
      a.stz(0x43); a.stz(0x44); a.jsr('drawSprite');
      a.ldaAbs(0x57); a.cmp8(2); a.bcc(noNum);
      a.cmp8(10); a.bcc('boOvKeyCnt' + idx); a.lda8(9);
      a.label('boOvKeyCnt' + idx); a.sta(0x43);
      a.lda8(kd.x + 16); a.sta(0x40); a.lda8(140); a.sta(0x41);
      a.jsr('drawDigitAt');
      a.label(noNum);
      a.label(noKey);
      a.lda8(slotBgKind); a.sta(0x42); a.lda8(kd.x); a.sta(0x40); a.lda8(136); a.sta(0x41);
      a.stz(0x43); a.stz(0x44); a.jsr('drawSprite');
    });
    // dynamic counters: visited areas, clues heard, rupees
    a.ldaAbs(0x0D3E); a.jsr('binToBcd2');
    a.ldaAbs(0x56); a.sta(0x43);
    a.lda8(136); a.sta(0x40); a.lda8(72); a.sta(0x41); a.jsr('drawDigitAt');
    a.ldaAbs(0x55); a.beq('boOvVisitedDone'); a.sta(0x43);
    a.lda8(128); a.sta(0x40); a.lda8(72); a.sta(0x41); a.jsr('drawDigitAt');
    a.label('boOvVisitedDone');
    a.ldaAbs(0x0D3C); a.jsr('binToBcd2');
    a.ldaAbs(0x56); a.sta(0x43);
    a.lda8(136); a.sta(0x40); a.lda8(80); a.sta(0x41); a.jsr('drawDigitAt');
    a.ldaAbs(0x55); a.beq('boOvCluesDone'); a.sta(0x43);
    a.lda8(128); a.sta(0x40); a.lda8(80); a.sta(0x41); a.jsr('drawDigitAt');
    a.label('boOvCluesDone');
    a.ldaAbs(0x0D00); a.and8(0x0F); a.sta(0x43);
    a.lda8(144); a.sta(0x40); a.lda8(88); a.sta(0x41); a.jsr('drawDigitAt');
    a.ldaAbs(0x0D00); a.lsr(); a.lsr(); a.lsr(); a.lsr(); a.and8(0x0F); a.sta(0x56);
    a.ldaAbs(0x0D01); a.and8(0x0F); a.sta(0x55);
    a.ldaAbs(0x55); a.oraAbs(0x56); a.beq('boOvRupeeDone');
    a.ldaAbs(0x56); a.sta(0x43);
    a.lda8(136); a.sta(0x40); a.lda8(88); a.sta(0x41); a.jsr('drawDigitAt');
    a.ldaAbs(0x55); a.beq('boOvRupeeDone'); a.sta(0x43);
    a.lda8(128); a.sta(0x40); a.lda8(88); a.sta(0x41); a.jsr('drawDigitAt');
    a.label('boOvRupeeDone');
    a.rts();
  }

  function buildPlayableCodeFinal(assets) {
    const c = makeCodeContext(assets);
    emitBootFinal(c);
    emitCoreFinal(c);
    emitHeroFinal(c);
    emitDialogueFinal(c);
    emitEntitiesFinal(c);
    emitBeamsFinal(c);
    emitItemsFinal(c);
    emitPromptFinal(c);
    emitAudioFinal(c);
    emitFxFinal(c);
    emitShopFinal(c);
    emitItemGetFinal(c);
    emitOverlayFinal(c);
    const a = c.a;
    a.label('irq_handler'); a.rti();
    return { code: a.resolve(), labels: a.labels, size: a.b.length };
  }

  function buildFinalRom(project) {
    return buildPlayableRomFinal(project);
  }

  function buildRom(project) {
    return buildFinalRom(project);
  }

  function safeFilename(title) {
    const s = String(title || 'snes-adventure').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
    return s || 'snes-adventure';
  }

  let lastExportUrl = null;
  function exportProject(project) {
    const result = buildRom(project);
    const blob = new Blob([result.rom], { type: 'application/octet-stream' });
    if (lastExportUrl) { try { URL.revokeObjectURL(lastExportUrl); } catch (err) { /* ignore */ } }
    const url = URL.createObjectURL(blob);
    lastExportUrl = url;
    const a = document.createElement('a');
    a.href = url; a.download = result.info.filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 1200);
    result.info.downloadUrl = url;
    return result.info;
  }

  SGB.ROM = { buildRom, exportProject, safeFilename };
})();

/* SNES Game Builder — SNES ROM export
   Builds a real 128 KB LoROM .sfc cartridge image (valid header, checksum, 65816 boot code)
   that boots on SNES hardware/emulators and displays a static 256x224 attract screen of the
   project's starting area, rendered from the project's blocks and sprites. The project JSON
   is embedded in banks 2-3 of the cartridge when it fits (<= 64 KB). */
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
    '·': '00000,00000,00000,01110,01110,00000,00000', '×': '00000,10001,01010,00100,01010,10001,00000'
  };
  const glyphRows = {};
  Object.keys(FONT).forEach((k) => { glyphRows[k] = FONT[k].split(','); });

  /* Shared crisp 5x7 bitmap text for the in-game HUD and maps. Text is cached as
     pixel-exact canvases so it stays sharp when the 256x224 game canvas is scaled. */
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
    const out = String(s || '').toUpperCase().replace(/[^A-Z0-9 .,:!?'/+\-]/g, ' ').replace(/\s+/g, ' ').trim();
    return out.slice(0, maxLen);
  }
  function pixelText(g, text, x, y, color, shadow) {
    const t = cleanText(text, 80);
    if (shadow) drawRaw(g, t, x + 1, y + 1, shadow, 2);
    drawRaw(g, t, x, y, color, 1);
  }
  function drawRaw(g, t, x, y, color, scale) {
    g.fillStyle = color;
    let cx = x;
    for (let i = 0; i < t.length; i++) {
      const rows = glyphRows[t.charAt(i)] || glyphRows[' '];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        if (rows[r].charAt(c) === '1') g.fillRect(cx + c * scale, y + r * scale, scale, scale);
      }
      cx += 6 * scale;
    }
  }

  /* --------------------------------------------------------- attract scene */
  function renderScene(project) {
    const W = 256, H = 224;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#0d0a1c'; g.fillRect(0, 0, W, H);
    // HUD panel
    g.fillStyle = '#17122f'; g.fillRect(0, 0, W, 30);
    g.fillStyle = '#241c4a'; g.fillRect(0, 0, W, 2);
    g.fillStyle = '#ffcf4a'; g.fillRect(0, 30, W, 2);
    g.fillStyle = '#7a5a14'; g.fillRect(0, 29, W, 1);

    let start = project.start && project.sections && project.sections[project.start.section] ? project.start : null;
    if (!start && project.sections) {
      const keys = Object.keys(project.sections);
      if (keys.length) start = { section: keys[0], x: 8, y: 6 };
    }
    const sec = start ? project.sections[start.section] : null;
    const title = cleanText(project.title || 'SNES Adventure', 30);
    pixelText(g, title, 8, 5, '#ffe27a', '#5a3a00');
    pixelText(g, 'AREA: ' + cleanText(sec ? sec.name : 'NO AREA', 24), 8, 17, '#8fe0ff', '#102a3a');
    // little hearts on the HUD
    const heart = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
    for (let h = 0; h < 3; h++) {
      for (let ry = 0; ry < 6; ry++) for (let rx = 0; rx < 7; rx++) {
        if (heart[ry].charAt(rx) === '1') { g.fillStyle = '#22182e'; g.fillRect(221 + h * 10 + rx, 17 + ry, 1, 1); }
      }
      for (let ry = 0; ry < 6; ry++) for (let rx = 0; rx < 7; rx++) {
        if (heart[ry].charAt(rx) === '1') {
          g.fillStyle = (rx === 1 && ry === 1) ? '#ffd0d8' : '#ff4d6d';
          g.fillRect(220 + h * 10 + rx, 17 + ry, 1, 1);
        }
      }
    }

    g.save();
    g.translate(0, 32);
    g.beginPath(); g.rect(0, 0, 256, 192); g.clip();
    if (sec && Array.isArray(sec.tiles)) {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) {
        const id = sec.tiles[r * 16 + c] || 'grass';
        const img = SGB.Tiles.getImage(id, project, 0);
        g.drawImage(img, c * 16, r * 16);
      }
      (sec.entities || []).forEach((e) => {
        try {
          if (e.type === 'npc') {
            g.drawImage(SGB.Sprites.getFrame('npc:' + e.kind, 0), e.x * 16, e.y * 16);
          } else if (e.type === 'enemy') {
            g.drawImage(SGB.Sprites.getFrame(e.kind, 0), e.x * 16, e.y * 16);
          } else if (e.type === 'boss') {
            const img = SGB.Sprites.getFrame(e.kind, 0, { scale: 2 });
            const dx = Math.max(0, Math.min(224, e.x * 16 + 8 - 16));
            const dy = Math.max(0, Math.min(160, e.y * 16 + 8 - 16));
            g.drawImage(img, dx, dy);
          }
        } catch (err) { /* skip bad entity */ }
      });
      if (start && project.start && project.start.section === start.section) {
        g.drawImage(SGB.Sprites.getFrame('hero:down', 0), start.x * 16, start.y * 16);
      }
    } else {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) g.drawImage(SGB.Tiles.getImage(r < 2 || r > 9 || c < 2 || c > 13 ? 'tree' : 'grass', project, 0), c * 16, r * 16);
      pixelText(g, 'NO AREA TO SHOW', 76, 80, '#ffe27a', '#3a2a00');
      pixelText(g, 'BUILD A SECTION FIRST', 62, 96, '#ffffff', '#102a3a');
    }
    g.restore();
    return { imageData: g.getImageData(0, 0, W, H), width: W, height: H, start, secName: sec ? sec.name : null };
  }

  /* ---------------------------------------------------- palette + tiles */
  function quantize(imageData) {
    const data = imageData.data;
    const W = imageData.width, H = imageData.height;
    const bins = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let e = bins.get(key);
      if (!e) { e = { key, n: 0, r: 0, g: 0, b: 0 }; bins.set(key, e); }
      e.n++; e.r += r; e.g += g; e.b += b;
    }
    function boxStats(box) {
      let n = 0, sr = 0, sg = 0, sb = 0, minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (const e of box) {
        const r = e.r / e.n, g = e.g / e.n, b = e.b / e.n;
        n += e.n; sr += e.r; sg += e.g; sb += e.b;
        if (r < minR) minR = r; if (r > maxR) maxR = r;
        if (g < minG) minG = g; if (g > maxG) maxG = g;
        if (b < minB) minB = b; if (b > maxB) maxB = b;
      }
      return { n, r: sr / n, g: sg / n, b: sb / n, minR, maxR, minG, maxG, minB, maxB };
    }
    let boxes = [{ bins: Array.from(bins.values()), st: null }];
    boxes[0].st = boxStats(boxes[0].bins);
    let guard = 0;
    while (boxes.length < 16 && guard++ < 64) {
      let bi = -1, best = -1;
      for (let i = 0; i < boxes.length; i++) {
        const bx = boxes[i]; if (bx.bins.length < 2) continue;
        const st = bx.st;
        const range = Math.max(st.maxR - st.minR, st.maxG - st.minG, st.maxB - st.minB);
        const score = (st.n + 1) * (range + 8);
        if (score > best) { best = score; bi = i; }
      }
      if (bi < 0) break;
      const box = boxes[bi].bins, st = boxes[bi].st;
      const channel = (st.maxR - st.minR >= st.maxG - st.minG && st.maxR - st.minR >= st.maxB - st.minB) ? 'r'
        : (st.maxG - st.minG >= st.maxB - st.minB ? 'g' : 'b');
      const ch = channel === 'r' ? 0 : channel === 'g' ? 1 : 2;
      box.sort((a, b) => (a[channel] / a.n) - (b[channel] / b.n));
      let total = 0; for (const e of box) total += e.n;
      let acc = 0, split = 1;
      for (let i = 0; i < box.length - 1; i++) { acc += box[i].n; if (acc >= total / 2) { split = i + 1; break; } }
      split = Math.max(1, Math.min(box.length - 1, split));
      const left = box.slice(0, split), right = box.slice(split);
      if (!left.length || !right.length) break;
      boxes.splice(bi, 1, { bins: left, st: boxStats(left) }, { bins: right, st: boxStats(right) });
    }
    let palette = boxes.map((bx) => [Math.round(bx.st.r), Math.round(bx.st.g), Math.round(bx.st.b)]);
    while (palette.length < 16) palette.push([0, 0, 0]);
    palette.sort((a, b) => (a[0] * 0.299 + a[1] * 0.587 + a[2] * 0.114) - (b[0] * 0.299 + b[1] * 0.587 + b[2] * 0.114));
    palette = palette.slice(0, 16);
    // map every 15-bit colour bin to nearest palette entry
    const map = new Int16Array(32768).fill(-1);
    const rep = new Uint8Array(32768 * 3);
    for (const [key, e] of bins) {
      rep[key * 3] = Math.round(e.r / e.n); rep[key * 3 + 1] = Math.round(e.g / e.n); rep[key * 3 + 2] = Math.round(e.b / e.n);
    }
    const pixels = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let idx = map[key];
      if (idx < 0) {
        const rr = rep[key * 3], gg = rep[key * 3 + 1], bb = rep[key * 3 + 2];
        let bd = Infinity;
        for (let k = 0; k < 16; k++) {
          const pr = palette[k][0], pg = palette[k][1], pb = palette[k][2];
          const d = (pr - rr) * (pr - rr) * 0.3 + (pg - gg) * (pg - gg) * 0.59 + (pb - bb) * (pb - bb) * 0.11;
          if (d < bd) { bd = d; idx = k; }
        }
        map[key] = idx;
      }
      pixels[p] = idx;
    }
    return { palette, pixels, W, H };
  }

  function packTiles(q) {
    const W = q.W, H = q.H, pix = q.pixels;
    const tiles = [], index = new Map();
    const cols = Math.ceil(W / 8), rows = Math.ceil(H / 8);
    const tilemap = new Uint8Array(2048);
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const b = new Uint8Array(32);
        for (let y = 0; y < 8; y++) {
          let p0 = 0, p1 = 0, p2 = 0, p3 = 0;
          for (let x = 0; x < 8; x++) {
            const sx = tx * 8 + x, sy = ty * 8 + y;
            const c = (sx < W && sy < H) ? pix[sy * W + sx] : 0;
            const bit = 7 - x;
            if (c & 1) p0 |= 1 << bit;
            if (c & 2) p1 |= 1 << bit;
            if (c & 4) p2 |= 1 << bit;
            if (c & 8) p3 |= 1 << bit;
          }
          // SNES 4bpp: planes 0/1 interleaved per row (16 bytes), then planes 2/3 (16 bytes)
          b[y * 2] = p0; b[y * 2 + 1] = p1;
          b[16 + y * 2] = p2; b[16 + y * 2 + 1] = p3;
        }
        const key = Array.from(b).join(',');
        let ti = index.get(key);
        if (ti === undefined) { ti = tiles.length; tiles.push(b); index.set(key, ti); }
        const off = (ty * 32 + tx) * 2;
        tilemap[off] = ti & 255; tilemap[off + 1] = (ti >> 8) & 255;
      }
    }
    return { tiles, tilemap };
  }

  /* --------------------------------------------------------- 65816 builder */
  function Asm(origin) {
    this.origin = origin; this.b = []; this.labels = {}; this.fix = [];
  }
  Asm.prototype.pc = function () { return this.origin + this.b.length; };
  Asm.prototype.emit = function () { for (let i = 0; i < arguments.length; i++) this.b.push(arguments[i] & 255); };
  Asm.prototype.label = function (n) { this.labels[n] = this.pc(); };
  Asm.prototype.lda8 = function (v) { this.emit(0xA9, v); };
  Asm.prototype.lda16 = function (v) { this.emit(0xA9, v & 255, (v >> 8) & 255); };
  Asm.prototype.sta = function (addr) { this.emit(0x8D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldx16 = function (v) { this.emit(0xA2, v & 255, (v >> 8) & 255); };
  Asm.prototype.cpx16 = function (v) { this.emit(0xE0, v & 255, (v >> 8) & 255); };
  Asm.prototype.ldaAbsX = function (addr) { this.emit(0xBD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldaLongX = function (addr) { this.emit(0xBF, addr & 255, (addr >> 8) & 255, (addr >> 16) & 255); };
  Asm.prototype.inx = function () { this.emit(0xE8); };
  Asm.prototype.branch = function (op, label) { this.emit(op, 0); this.fix.push({ rel: true, at: this.b.length - 1, label, base: this.pc() }); };
  Asm.prototype.jmp = function (label) { this.emit(0x4C, 0, 0); this.fix.push({ rel: false, at: this.b.length - 2, label }); };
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

  function buildCode(tilesBytes) {
    const a = new Asm(0x8000);
    // native mode, clean 16-bit registers while setting stack/direct page, then 16-bit X/Y + 8-bit A
    a.emit(0x78, 0x18, 0xFB);       // SEI; CLC; XCE
    a.emit(0xC2, 0x30);             // REP #$30
    a.lda16(0x1FFF); a.emit(0x1B);  // TCS
    a.lda16(0x0000); a.emit(0x5B);  // TCD
    a.emit(0xE2, 0x20);             // SEP #$20 (8-bit A, 16-bit X/Y)
    a.lda8(0x00); a.emit(0x48, 0xAB); // PHA; PLB -> data bank 0
    // interrupts off, forced blank
    a.lda8(0x00); a.sta(0x4200); a.sta(0x420C);
    a.lda8(0x80); a.sta(0x2100);
    // PPU warm-up: wait for two vblanks
    a.label('vb1'); a.emit(0x2C, 0x12, 0x42); a.branch(0x10, 'vb1');
    a.label('vb2'); a.emit(0x2C, 0x12, 0x42); a.branch(0x10, 'vb2');
    // PPU configuration: mode 1, BG1 tilemap at VRAM $0000, BG1 tiles at VRAM $1000 words
    a.lda8(0x01); a.sta(0x2105);
    a.lda8(0x00); a.sta(0x2107);
    a.lda8(0x01); a.sta(0x210B);
    a.lda8(0x00);
    [0x2101, 0x2133, 0x212D, 0x212E, 0x212F, 0x2123, 0x2124, 0x2125, 0x2130, 0x2131, 0x210D, 0x210D, 0x210E, 0x210E].forEach((r) => a.sta(r));
    // DMA upload helper on channel 0: A-bus -> B-bus, 16-bit length
    const dma = (srcBank, srcAddr, bReg, len, mode) => {
      a.lda8(mode || 0); a.sta(0x4300);                 // direction A->B, transfer mode
      a.lda8(bReg); a.sta(0x4301);                      // B-bus register
      a.lda8(srcAddr & 255); a.sta(0x4302);             // source address low
      a.lda8((srcAddr >> 8) & 255); a.sta(0x4303);      // source address high
      a.lda8(srcBank & 255); a.sta(0x4304);             // source bank
      a.lda8(len & 255); a.sta(0x4305);                 // length low
      a.lda8((len >> 8) & 255); a.sta(0x4306);          // length high
      a.lda8(0x01); a.sta(0x420B);                      // trigger DMA channel 0
    };
    // CGRAM palette from $00:A000 (32 bytes)
    a.lda8(0x00); a.sta(0x2121);
    dma(0x00, 0xA000, 0x22, 0x20);
    // VRAM tilemap from $00:A100 (2048 bytes) at word $0000
    a.lda8(0x80); a.sta(0x2115);
    a.lda8(0x00); a.sta(0x2116); a.sta(0x2117);
    dma(0x00, 0xA100, 0x18, 0x0800, 0x01);
    // VRAM tiles from bank 1 ($01:8000) at word $1000
    a.lda8(0x00); a.sta(0x2116);
    a.lda8(0x10); a.sta(0x2117);
    dma(0x01, 0x8000, 0x18, tilesBytes, 0x01);
    // BG1 on main screen, reset scroll, full brightness (all data is uploaded, so no vblank wait is needed)
    a.lda8(0x01); a.sta(0x212C);
    a.lda8(0x00); a.sta(0x210D); a.sta(0x210D); a.sta(0x210E); a.sta(0x210E);
    a.lda8(0x0F); a.sta(0x2100);
    a.label('forever'); a.jmp('forever');
    a.label('irq_handler'); a.emit(0x40); // RTI
    return { code: a.resolve(), labels: a.labels, size: a.b.length };
  }

  /* ------------------------------------------------------------ ROM build */
  function buildRom(project) {
    const scene = renderScene(project);
    const q = quantize(scene.imageData);
    const packed = packTiles(q);
    const tilesBytes = packed.tiles.length * 32;
    if (tilesBytes > 0x8000) throw new Error('Too many unique tiles for the preview cartridge (' + packed.tiles.length + ')');
    const asm = buildCode(tilesBytes);
    if (asm.size > 0x2000) throw new Error('ROM boot code grew too large');

    const ROM = new Uint8Array(128 * 1024);
    // bank 0: boot code, palette ($A000), tilemap ($A100)
    ROM.set(asm.code, 0x0000);
    // palette (32 bytes) at $00:A000
    for (let i = 0; i < 16; i++) {
      const r = q.palette[i][0], g = q.palette[i][1], b = q.palette[i][2];
      const bgr = (((b >> 3) & 31) << 10) | (((g >> 3) & 31) << 5) | ((r >> 3) & 31);
      ROM[0x2000 + i * 2] = bgr & 255;
      ROM[0x2000 + i * 2 + 1] = (bgr >> 8) & 255;
    }
    ROM.set(packed.tilemap, 0x2100);
    // tiles in bank 1 at $8000
    packed.tiles.forEach((t, i) => ROM.set(t, 0x8000 + i * 32));
    // optional embedded project JSON in banks 2-3 ($02:8000 = file 0x10000, up to 64 KB)
    let embedded = false;
    try {
      const json = new TextEncoder().encode(JSON.stringify(project));
      const room = 0x10000 - 8; // 64 KB of banks 2-3 minus the 8-byte header
      if (json.length <= room) {
        const tag = [0x53, 0x47, 0x42, 0x31]; // "SGB1"
        ROM.set(tag, 0x10000);
        ROM[0x10004] = json.length & 255; ROM[0x10005] = (json.length >> 8) & 255;
        ROM[0x10006] = (json.length >> 16) & 255; ROM[0x10007] = (json.length >> 24) & 255;
        ROM.set(json, 0x10008);
        embedded = true;
      }
    } catch (err) { embedded = false; }

    // Header at $00:FFC0 (file 0x7FC0)
    const H = 0x7FC0;
    const title = cleanText(project.title || 'SNES ADVENTURE', 21);
    for (let i = 0; i < 21; i++) ROM[H + i] = i < title.length ? title.charCodeAt(i) : 0x20;
    ROM[H + 0x15] = 0x20; // LoROM, slow
    ROM[H + 0x16] = 0x00; // ROM only
    ROM[H + 0x17] = 0x07; // 128 KB
    ROM[H + 0x18] = 0x00; // no SRAM
    ROM[H + 0x19] = 0x01; // North America / NTSC
    ROM[H + 0x1A] = 0x00; // developer id
    ROM[H + 0x1B] = 0x00; // version
    ROM[H + 0x1C] = 0xFF; ROM[H + 0x1D] = 0xFF; ROM[H + 0x1E] = 0x00; ROM[H + 0x1F] = 0x00;

    // Vectors (native + emulation)
    const putVec = (off, addr) => { ROM[off] = addr & 255; ROM[off + 1] = (addr >> 8) & 255; };
    const handler = asm.labels.irq_handler;
    putVec(0x7FE4, handler); putVec(0x7FE6, handler); putVec(0x7FE8, handler);
    putVec(0x7FEA, handler); putVec(0x7FEE, handler);
    putVec(0x7FF4, handler); putVec(0x7FF8, handler); putVec(0x7FFA, handler);
    putVec(0x7FFC, 0x8000); putVec(0x7FFE, handler);

    // checksum over the full 128 KB with complement=$FFFF, checksum=$0000
    let sum = 0;
    for (let i = 0; i < ROM.length; i++) sum = (sum + ROM[i]) & 0xFFFF;
    putVec(0x7FDC, sum ^ 0xFFFF);
    putVec(0x7FDE, sum);

    return {
      rom: ROM,
      info: {
        title: cleanText(project.title || 'SNES Adventure', 21),
        filename: safeFilename(project.title) + '.sfc',
        bytes: ROM.length,
        uniqueTiles: packed.tiles.length,
        colors: q.palette.length,
        section: scene.secName,
        embedded,
        codeSize: asm.size,
        checksum: sum
      }
    };
  }

  function safeFilename(title) {
    const s = String(title || 'snes-adventure').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
    return s || 'snes-adventure';
  }

  function exportProject(project) {
    const result = buildRom(project);
    const blob = new Blob([result.rom], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = result.info.filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1200);
    return result.info;
  }

  SGB.ROM = { buildRom, exportProject, renderScene, safeFilename };
})();

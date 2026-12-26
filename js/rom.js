/* SNES Game Builder — SNES ROM export
   Builds a real 128 KB LoROM .sfc cartridge image (valid header, checksum, 65816 game code)
   that boots on SNES hardware/emulators and displays the project's starting area as a playable
   room: the hero sprite walks around with the D-pad / arrow keys, blocked by solid blocks from
   the project. The project JSON is embedded in banks 2-3 of the cartridge when it fits (<= 64 KB). */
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
    if (shadow) drawRaw(g, t, x + 1, y + 1, shadow, 1);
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
  function renderScene(project, opts) {
    opts = opts || {};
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
    pixelText(g, title, 8, 4, '#ffe27a', '#5a3a00');
    pixelText(g, 'AREA: ' + cleanText(sec ? sec.name : 'NO AREA', 24), 8, 14, '#8fe0ff', '#102a3a');
    pixelText(g, 'D-PAD MOVE  START RESET', 8, 23, '#8fe0ff', '#102a3a');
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
      if (!opts.hideHero && start && project.start && project.start.section === start.section) {
        g.drawImage(SGB.Sprites.getFrame('hero:down', 0), start.x * 16, start.y * 16);
      }
    } else {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) g.drawImage(SGB.Tiles.getImage(r < 2 || r > 9 || c < 2 || c > 13 ? 'tree' : 'grass', project, 0), c * 16, r * 16);
      pixelText(g, 'NO AREA TO SHOW', 76, 80, '#ffe27a', '#3a2a00');
      pixelText(g, 'BUILD A SECTION FIRST', 62, 96, '#ffffff', '#102a3a');
    }
    g.restore();
    return { imageData: g.getImageData(0, 0, W, H), width: W, height: H, start, sec, secName: sec ? sec.name : null };
  }

  /* ------------------------------------------- palettes + tiles (8 x 16) */
  function quantizeScene(imageData) {
    const data = imageData.data;
    const W = imageData.width, H = imageData.height;
    // Count exact colours; the rendered pixel-art scenes keep this small.
    const counts = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const all = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const K = Math.min(128, all.length);
    const cols = all.slice(0, K).map(([key, w]) => ({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, w }));
    const backdrop = { r: cols[0].r, g: cols[0].g, b: cols[0].b };
    // Map every pixel to its nearest source colour (colour 0 is the backdrop).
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
    // Group the non-backdrop colours into 8 SNES background palettes of 15
    // colours each (index 0 of every palette is the shared backdrop colour).
    // The two most common contrasting colours (usually the path and dark ink)
    // are repeated in every palette so mixed text, HUD and sprite tiles keep them.
    const NP = 8, MAXC = 15;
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
    // Build the palettes, merging near colours when a cluster is over capacity.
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
    // Nearest colour inside each palette for every source colour.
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
    // Choose the palette for each 8x8 tile that reproduces its pixels closest.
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
        const bgr = (((c.b >> 3) & 31) << 10) | (((c.g >> 3) & 31) << 5) | ((c.r >> 3) & 31);
        const at = (p * 16 + q) * 2;
        paletteBytes[at] = bgr & 255;
        paletteBytes[at + 1] = (bgr >> 8) & 255;
      }
    }
    return { palettes: paletteBytes, paletteIdx, colorIdx, W, H, paletteCount: NP, colorCount: K };
  }

  function packTiles(q) {
    const W = q.W, H = q.H, pidx = q.paletteIdx, pix = q.colorIdx;
    const tiles = [], index = new Map();
    const cols = Math.ceil(W / 8), rows = Math.ceil(H / 8);
    const tilemap = new Uint8Array(2048);
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const pal = pidx[(ty * 8) * W + tx * 8] & 7;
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
        tilemap[off] = ti & 255;
        tilemap[off + 1] = ((ti >> 8) & 3) | ((pal & 7) << 2);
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
  Asm.prototype.ldaAbs = function (addr) { this.emit(0xAD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.sta = function (addr) { this.emit(0x8D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.stz = function (addr) { this.emit(0x9C, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldx16 = function (v) { this.emit(0xA2, v & 255, (v >> 8) & 255); };
  Asm.prototype.ldxAbs = function (addr) { this.emit(0xAE, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldaAbsX = function (addr) { this.emit(0xBD, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.staAbsX = function (addr) { this.emit(0x9D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.ldaLongX = function (addr) { this.emit(0xBF, addr & 255, (addr >> 8) & 255, (addr >> 16) & 255); };
  Asm.prototype.bitAbs = function (addr) { this.emit(0x2C, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.oraAbs = function (addr) { this.emit(0x0D, addr & 255, (addr >> 8) & 255); };
  Asm.prototype.cmp8 = function (v) { this.emit(0xC9, v & 255); };
  Asm.prototype.cmp16 = function (v) { this.emit(0xC9, v & 255, (v >> 8) & 255); };
  Asm.prototype.cpx16 = function (v) { this.emit(0xE0, v & 255, (v >> 8) & 255); };
  Asm.prototype.cpy16 = function (v) { this.emit(0xC0, v & 255, (v >> 8) & 255); };
  Asm.prototype.and8 = function (v) { this.emit(0x29, v & 255); };
  Asm.prototype.ora8 = function (v) { this.emit(0x09, v & 255); };
  Asm.prototype.adc8 = function (v) { this.emit(0x69, v & 255); };
  Asm.prototype.sbc8 = function (v) { this.emit(0xE9, v & 255); };
  Asm.prototype.inx = function () { this.emit(0xE8); };
  Asm.prototype.dex = function () { this.emit(0xCA); };
  Asm.prototype.clc = function () { this.emit(0x18); };
  Asm.prototype.sec = function () { this.emit(0x38); };
  Asm.prototype.lsr = function () { this.emit(0x4A); };
  Asm.prototype.asl = function () { this.emit(0x0A); };
  Asm.prototype.branch = function (op, label) { this.emit(op, 0); this.fix.push({ rel: true, at: this.b.length - 1, label, base: this.pc() }); };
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

  /* -------------------------------------------------- playable hero sprite */
  function buildHeroSprite() {
    const dirs = ['down', 'up', 'left', 'right'];
    const frames = [];
    const colorCounts = new Map();
    for (let d = 0; d < 4; d++) {
      frames[d] = [];
      for (let f = 0; f < 4; f++) {
        const cv = SGB.Sprites.getFrame('hero:' + dirs[d], f);
        const img = cv.getContext('2d').getImageData(0, 0, 16, 16);
        frames[d][f] = img;
        const data = img.data;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
          colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
        }
      }
    }
    let entries = Array.from(colorCounts.entries()).map(([key, w]) => ({
      r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, w
    }));
    if (!entries.length) entries = [{ r: 255, g: 255, b: 255, w: 1 }];
    while (entries.length > 15) {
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
    entries.sort((a, b) => (a.r * 0.299 + a.g * 0.587 + a.b * 0.114) - (b.r * 0.299 + b.g * 0.587 + b.b * 0.114));
    const pal = entries.map((c) => [c.r, c.g, c.b]);
    const palette = new Uint8Array(32);
    for (let i = 0; i < 16; i++) {
      const c = i === 0 || i > pal.length ? [0, 0, 0] : pal[i - 1];
      const bgr = (((c[2] >> 3) & 31) << 10) | (((c[1] >> 3) & 31) << 5) | ((c[0] >> 3) & 31);
      palette[i * 2] = bgr & 255;
      palette[i * 2 + 1] = (bgr >> 8) & 255;
    }
    const tiles = [];
    const sub = [[0, 0], [8, 0], [0, 8], [8, 8]];
    for (let d = 0; d < 4; d++) {
      for (let f = 0; f < 4; f++) {
        const data = frames[d][f].data;
        const idx = new Uint8Array(256);
        for (let p = 0; p < 256; p++) {
          if (data[p * 4 + 3] < 128) { idx[p] = 0; continue; }
          const r = data[p * 4], gg = data[p * 4 + 1], b = data[p * 4 + 2];
          let best = 1, bd = Infinity;
          for (let k = 0; k < pal.length; k++) {
            const dr = pal[k][0] - r, dg = pal[k][1] - gg, db = pal[k][2] - b;
            const dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (dist < bd) { bd = dist; best = k + 1; }
          }
          idx[p] = best;
        }
        for (const [ox, oy] of sub) {
          const tile = new Uint8Array(32);
          for (let y = 0; y < 8; y++) {
            let p0 = 0, p1 = 0, p2 = 0, p3 = 0;
            for (let x = 0; x < 8; x++) {
              const c = idx[(oy + y) * 16 + (ox + x)];
              const bit = 7 - x;
              if (c & 1) p0 |= 1 << bit;
              if (c & 2) p1 |= 1 << bit;
              if (c & 4) p2 |= 1 << bit;
              if (c & 8) p3 |= 1 << bit;
            }
            tile[y * 2] = p0; tile[y * 2 + 1] = p1;
            tile[16 + y * 2] = p2; tile[16 + y * 2 + 1] = p3;
          }
          tiles.push(tile);
        }
      }
    }
    return { palette, tiles };
  }

  function buildCode(opts) {
    const tilesBytes = opts.tilesBytes;
    const heroTilesBytes = opts.heroTilesBytes;
    const startX = opts.startX | 0;
    const startY = opts.startY | 0;
    const a = new Asm(0x8000);
    // native mode, clean 16-bit registers while setting stack/direct page, then 16-bit X/Y + 8-bit A
    a.emit(0x78, 0x18, 0xFB, 0xD8); // SEI; CLC; XCE; CLD
    a.emit(0xC2, 0x30);             // REP #$30
    a.lda16(0x1FFF); a.emit(0x1B);  // TCS
    a.lda16(0x0000); a.emit(0x5B);  // TCD
    a.emit(0xE2, 0x20);             // SEP #$20 (8-bit A, 16-bit X/Y)
    a.lda8(0x00); a.emit(0x48, 0xAB); // PHA; PLB -> data bank 0
    // reset CPU I/O: interrupts off, no DMA/HDMA, slow ROM, standard controller port
    a.lda8(0x00);
    [0x4200, 0x4201, 0x420B, 0x420C, 0x420D].forEach((r) => a.sta(r));
    // PPU warm-up: forced blank, then wait for two vblanks
    a.lda8(0x80); a.sta(0x2100);
    a.label('vb1'); a.bitAbs(0x4212); a.branch(0x10, 'vb1');
    a.label('vb2'); a.bitAbs(0x4212); a.branch(0x10, 'vb2');
    // full PPU register initialization while forced blank
    a.lda8(0x01);
    a.sta(0x2101);                  // OBJSEL: OBJ tiles at VRAM word $2000, 8x8 / 16x16
    a.sta(0x2105);                  // BGMODE: mode 1, 8x8 tiles
    a.sta(0x210B);                  // BG12NBA: BG1 tiles at VRAM word $1000
    a.lda8(0x00);
    [0x2102, 0x2103, 0x2106, 0x2107, 0x2108, 0x2109, 0x210A, 0x210C,
     0x2116, 0x2117, 0x211A, 0x2121, 0x2122, 0x2123, 0x2124, 0x2125,
     0x2126, 0x2127, 0x2128, 0x2129, 0x212A, 0x212B, 0x212C, 0x212D,
     0x212E, 0x212F, 0x2130, 0x2131, 0x2132, 0x2133].forEach((r) => a.sta(r));
    // clear scroll latches ($210D-$2114) and mode 7 registers ($211B-$2120)
    for (let r = 0x210D; r <= 0x2120; r++) { a.sta(r); a.sta(r); }
    a.lda8(0x80); a.sta(0x2115);    // VMAIN: increment word address after high byte write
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
    // CGRAM: 8 background palettes ($00:A000, 256 bytes) and sprite palette 0 ($00:AC20)
    a.lda8(0x00); a.sta(0x2121);
    dma(0x00, 0xA000, 0x22, 0x0100);
    a.lda8(0x80); a.sta(0x2121);
    dma(0x00, 0xAC20, 0x22, 0x20);
    // VRAM tilemap from $00:A100 (2048 bytes) at word $0000
    a.lda8(0x00); a.sta(0x2116); a.sta(0x2117);
    dma(0x00, 0xA100, 0x18, 0x0800, 0x01);
    // VRAM background tiles from bank 1 ($01:8000) at word $1000
    a.lda8(0x00); a.sta(0x2116);
    a.lda8(0x10); a.sta(0x2117);
    dma(0x01, 0x8000, 0x18, tilesBytes, 0x01);
    // VRAM hero sprite tiles from $00:B000 at word $2000
    a.lda8(0x00); a.sta(0x2116);
    a.lda8(0x20); a.sta(0x2117);
    dma(0x00, 0xB000, 0x18, heroTilesBytes, 0x01);
    // copy the 544-byte OAM template from $00:AA00 into WRAM $0200
    a.ldx16(0x0000);
    a.label('oamCopy');
    a.ldaAbsX(0xAA00); a.staAbsX(0x0200); a.inx();
    a.cpx16(0x0220); a.branch(0xD0, 'oamCopy');
    // hero starting position and state (zero-page WRAM $10-$27)
    a.lda8(startX); a.sta(0x10); a.sta(0x25); // hero X and Start-reset X
    a.lda8(startY); a.sta(0x11); a.sta(0x26); // hero Y and Start-reset Y
    a.lda8(0x00); a.sta(0x12); a.sta(0x13); a.sta(0x14); a.sta(0x27);
    // first OAM copy, then enable BG1 + OBJ and turn the display on in vblank
    a.jsr('updateOam');
    a.jsr('oamDma');
    a.lda8(0x11); a.sta(0x212C);
    // horizontal scroll 0, vertical scroll -1 so source row 0 shows on screen row 0
    a.lda8(0x00); a.sta(0x210D); a.sta(0x210D);
    a.lda8(0xFF); a.sta(0x210E); a.sta(0x210E);
    a.jsr('waitVblank');
    a.lda8(0x0F); a.sta(0x2100);
    // main loop: one input/move/OAM update per frame
    a.label('mainLoop');
    a.jsr('readPad');
    a.jsr('checkStart');
    a.jsr('updateHero');
    a.jsr('updateOam');
    a.jsr('waitVblank');
    a.jsr('oamDma');
    a.jmp('mainLoop');
    // checkStart: pressing Start returns the hero to the starting tile (on press edge)
    a.label('checkStart');
    a.ldaAbs(0x15); a.and8(0x10); a.branch(0xF0, 'csNo');
    a.ldaAbs(0x27); a.and8(0x10); a.branch(0xD0, 'csNo');
    a.ldaAbs(0x25); a.sta(0x10);
    a.ldaAbs(0x26); a.sta(0x11);
    a.stz(0x12); a.stz(0x13); a.stz(0x14); a.stz(0x16);
    a.label('csNo');
    a.ldaAbs(0x15); a.sta(0x27);
    a.rts();
    // readPad: latch controller port 1 and read the first 8 button bits
    // (B Y Select Start Up Down Left Right -> $15 bits 7..0)
    a.label('readPad');
    a.lda8(0x01); a.sta(0x4016);
    a.lda8(0x00); a.sta(0x4016);
    a.stz(0x15);
    a.ldx16(0x0008);
    a.label('padLoop');
    a.ldaAbs(0x4016);
    a.lsr();
    a.emit(0x2E, 0x15, 0x00);       // ROL $0015
    a.dex();
    a.branch(0xD0, 'padLoop');
    a.rts();
    // updateHero: D-pad movement (2 px/frame) with solid-block collision and 4-frame walk cycle
    a.label('updateHero');
    a.ldaAbs(0x15); a.and8(0x08); a.branch(0xD0, 'goUp');
    a.ldaAbs(0x15); a.and8(0x04); a.branch(0xD0, 'goDown');
    a.ldaAbs(0x15); a.and8(0x02); a.branch(0xD0, 'goLeft');
    a.ldaAbs(0x15); a.and8(0x01); a.branch(0xD0, 'goRight');
    a.stz(0x13); a.stz(0x14);
    a.rts();
    a.label('goUp');
    a.lda8(0x01); a.sta(0x12);
    a.ldaAbs(0x10); a.sta(0x17);
    a.ldaAbs(0x11); a.cmp8(0x02); a.branch(0x90, 'upClamp');
    a.sec(); a.sbc8(0x02); a.jmp('setUpY');
    a.label('upClamp'); a.lda8(0x00);
    a.label('setUpY'); a.sta(0x18); a.jmp('tryMove');
    a.label('goDown');
    a.lda8(0x00); a.sta(0x12);
    a.ldaAbs(0x10); a.sta(0x17);
    a.ldaAbs(0x11); a.clc(); a.adc8(0x02); a.sta(0x18); a.jmp('tryMove');
    a.label('goLeft');
    a.lda8(0x02); a.sta(0x12);
    a.ldaAbs(0x11); a.sta(0x18);
    a.ldaAbs(0x10); a.cmp8(0x02); a.branch(0x90, 'leftClamp');
    a.sec(); a.sbc8(0x02); a.jmp('setLeftX');
    a.label('leftClamp'); a.lda8(0x00);
    a.label('setLeftX'); a.sta(0x17); a.jmp('tryMove');
    a.label('goRight');
    a.lda8(0x03); a.sta(0x12);
    a.ldaAbs(0x11); a.sta(0x18);
    a.ldaAbs(0x10); a.clc(); a.adc8(0x02); a.sta(0x17); a.jmp('tryMove');
    // tryMove: validate the candidate position in $17 (X) / $18 (Y)
    a.label('tryMove');
    a.ldaAbs(0x17); a.cmp8(0xF1); a.branch(0xB0, 'moveBlocked');
    a.ldaAbs(0x18); a.cmp8(0xB1); a.branch(0xB0, 'moveBlocked');
    a.ldaAbs(0x18); a.clc(); a.adc8(0x02);
    for (let i = 0; i < 4; i++) a.lsr();
    a.sta(0x1A);                    // row top
    a.ldaAbs(0x18); a.clc(); a.adc8(0x0D);
    for (let i = 0; i < 4; i++) a.lsr();
    a.sta(0x1B);                    // row bottom
    a.ldaAbs(0x17); a.clc(); a.adc8(0x02);
    for (let i = 0; i < 4; i++) a.lsr();
    a.sta(0x1C);                    // column left
    a.ldaAbs(0x17); a.clc(); a.adc8(0x0D);
    for (let i = 0; i < 4; i++) a.lsr();
    a.sta(0x1D);                    // column right
    a.jsr('checkCorners');
    a.branch(0xD0, 'moveBlocked');
    a.ldaAbs(0x17); a.sta(0x10);
    a.ldaAbs(0x18); a.sta(0x11);
    a.lda8(0x01); a.sta(0x16);
    a.ldaAbs(0x14); a.clc(); a.adc8(0x01); a.sta(0x14);
    a.cmp8(0x08); a.branch(0x90, 'moveDone');
    a.stz(0x14);
    a.ldaAbs(0x13); a.clc(); a.adc8(0x01); a.and8(0x03); a.sta(0x13);
    a.label('moveDone'); a.rts();
    a.label('moveBlocked'); a.stz(0x13); a.stz(0x14); a.rts();
    // checkCorners: returns A=1 if any of the four hitbox corners hits a solid block
    a.label('checkCorners');
    a.ldaAbs(0x1A); a.sta(0x1E); a.ldaAbs(0x1C); a.sta(0x1F); a.jsr('cellSolid');
    a.branch(0xF0, 'cc1'); a.rts();
    a.label('cc1');
    a.ldaAbs(0x1A); a.sta(0x1E); a.ldaAbs(0x1D); a.sta(0x1F); a.jsr('cellSolid');
    a.branch(0xF0, 'cc2'); a.rts();
    a.label('cc2');
    a.ldaAbs(0x1B); a.sta(0x1E); a.ldaAbs(0x1C); a.sta(0x1F); a.jsr('cellSolid');
    a.branch(0xF0, 'cc3'); a.rts();
    a.label('cc3');
    a.ldaAbs(0x1B); a.sta(0x1E); a.ldaAbs(0x1D); a.sta(0x1F); a.jsr('cellSolid');
    a.rts();
    // cellSolid: look up the 12x16 collision map at $00:A900 using row $1E and column $1F
    a.label('cellSolid');
    a.ldaAbs(0x1E);
    for (let i = 0; i < 4; i++) a.asl();
    a.oraAbs(0x1F);
    a.sta(0x20); a.stz(0x21);
    a.ldxAbs(0x20);
    a.ldaAbsX(0xA900);
    a.rts();
    // updateOam: place the four 8x8 hero sprites (2x2 grid) into the OAM shadow at WRAM $0200
    a.label('updateOam');
    a.ldaAbs(0x12);
    for (let i = 0; i < 4; i++) a.asl();
    a.sta(0x22);                    // direction * 16
    a.ldaAbs(0x13); a.asl(); a.asl(); // frame * 4
    a.oraAbs(0x22);
    a.sta(0x23);                    // tile base
    a.ldaAbs(0x11); a.clc(); a.adc8(0x1F); a.sta(0x24); // screen Y = HUD 32 + hero Y (sprite offset)
    // sprite 0 (top-left)
    a.ldaAbs(0x10); a.sta(0x0200);
    a.ldaAbs(0x24); a.sta(0x0201);
    a.ldaAbs(0x23); a.sta(0x0202);
    a.lda8(0x30); a.sta(0x0203);
    // sprite 1 (top-right)
    a.ldaAbs(0x10); a.clc(); a.adc8(0x08); a.sta(0x0204);
    a.ldaAbs(0x24); a.sta(0x0205);
    a.ldaAbs(0x23); a.clc(); a.adc8(0x01); a.sta(0x0206);
    a.lda8(0x30); a.sta(0x0207);
    // sprite 2 (bottom-left)
    a.ldaAbs(0x10); a.sta(0x0208);
    a.ldaAbs(0x24); a.clc(); a.adc8(0x08); a.sta(0x0209);
    a.ldaAbs(0x23); a.clc(); a.adc8(0x02); a.sta(0x020A);
    a.lda8(0x30); a.sta(0x020B);
    // sprite 3 (bottom-right)
    a.ldaAbs(0x10); a.clc(); a.adc8(0x08); a.sta(0x020C);
    a.ldaAbs(0x24); a.clc(); a.adc8(0x08); a.sta(0x020D);
    a.ldaAbs(0x23); a.clc(); a.adc8(0x03); a.sta(0x020E);
    a.lda8(0x30); a.sta(0x020F);
    a.rts();
    // oamDma: copy all 544 bytes of the OAM shadow (WRAM $7E:0200) to OAM
    a.label('oamDma');
    a.lda8(0x00); a.sta(0x2102); a.sta(0x2103);
    a.lda8(0x02); a.sta(0x4300);
    a.lda8(0x04); a.sta(0x4301);
    a.lda8(0x00); a.sta(0x4302);
    a.lda8(0x02); a.sta(0x4303);
    a.lda8(0x7E); a.sta(0x4304);
    a.lda8(0x20); a.sta(0x4305);
    a.lda8(0x02); a.sta(0x4306);
    a.lda8(0x01); a.sta(0x420B);
    a.rts();
    // waitVblank: wait for the current vblank to end, then for the next one to start
    a.label('waitVblank');
    a.label('waitVblankClear');
    a.bitAbs(0x4212); a.branch(0x30, 'waitVblankClear');
    a.label('waitVblankSet');
    a.bitAbs(0x4212); a.branch(0x10, 'waitVblankSet');
    a.rts();
    a.label('irq_handler'); a.rti();
    return { code: a.resolve(), labels: a.labels, size: a.b.length };
  }

  /* ------------------------------------------------------------ ROM build */
  function buildRom(project) {
    const scene = renderScene(project, { hideHero: true });
    const q = quantizeScene(scene.imageData);
    const packed = packTiles(q);
    const tilesBytes = packed.tiles.length * 32;
    if (tilesBytes > 0x8000) throw new Error('Too many unique tiles for the preview cartridge (' + packed.tiles.length + ')');
    const hero = buildHeroSprite();
    const heroTilesBytes = hero.tiles.length * 32;
    // 16 x 12 collision map for the starting area (1 = solid/liquid, cannot walk)
    const solid = new Uint8Array(192);
    if (scene.sec && Array.isArray(scene.sec.tiles)) {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) {
        let def = null;
        try { def = SGB.Tiles.getDef(scene.sec.tiles[r * 16 + c] || 'grass', project); } catch (err) { def = null; }
        solid[r * 16 + c] = def && (def.solid || def.liquid) ? 1 : 0;
      }
    }
    let startCol = scene.start ? (scene.start.x | 0) : 8;
    let startRow = scene.start ? (scene.start.y | 0) : 6;
    startCol = Math.max(0, Math.min(15, startCol));
    startRow = Math.max(0, Math.min(11, startRow));
    if (solid[startRow * 16 + startCol]) {
      let found = false;
      for (let d = 1; d < 16 && !found; d++) {
        for (let dy = -d; dy <= d && !found; dy++) for (let dx = -d; dx <= d && !found; dx++) {
          if (Math.abs(dx) !== d && Math.abs(dy) !== d) continue;
          const cc = startCol + dx, rr = startRow + dy;
          if (cc < 0 || cc > 15 || rr < 0 || rr > 11) continue;
          if (!solid[rr * 16 + cc]) { startCol = cc; startRow = rr; found = true; }
        }
      }
      if (!found) solid[startRow * 16 + startCol] = 0;
    }
    const asm = buildCode({
      tilesBytes,
      heroTilesBytes,
      startX: startCol * 16,
      startY: startRow * 16
    });
    if (asm.size > 0x2000) throw new Error('ROM boot code grew too large');

    const ROM = new Uint8Array(128 * 1024);
    // bank 0: game code, 8 BG palettes, tilemap, collision map, OAM template, sprite palette, hero tiles
    ROM.set(asm.code, 0x0000);
    // 8 background palettes (256 bytes) at $00:A000
    ROM.set(q.palettes, 0x2000);
    // tilemap at $00:A100 (2048 bytes)
    ROM.set(packed.tilemap, 0x2100);
    // 12x16 collision map at $00:A900 (192 bytes)
    ROM.set(solid, 0x2900);
    // 544-byte OAM template at $00:AA00: all 128 sprites offscreen, high table zero
    const oam = new Uint8Array(544);
    for (let i = 0; i < 128; i++) { oam[i * 4] = 0; oam[i * 4 + 1] = 0xE0; oam[i * 4 + 2] = 0; oam[i * 4 + 3] = 0; }
    ROM.set(oam, 0x2A00);
    // hero sprite palette at $00:AC20 (32 bytes)
    ROM.set(hero.palette, 0x2C20);
    // hero sprite tiles at $00:B000 (file 0x3000)
    hero.tiles.forEach((t, i) => ROM.set(t, 0x3000 + i * 32));
    // background tiles in bank 1 at $8000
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
        colors: q.colorCount,
        palettes: q.paletteCount,
        section: scene.secName,
        embedded,
        codeSize: asm.size,
        checksum: sum,
        playable: true
      }
    };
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

  SGB.ROM = { buildRom, exportProject, renderScene, safeFilename };
})();

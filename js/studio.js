/* SNES Game Builder — Block Studio, Sprite gallery, SFX Studio and Music tracker */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};
  const C = SGB.CONST, D = SGB.Data, T = SGB.Tiles, Sp = SGB.Sprites, Au = SGB.Audio;
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function App() { return SGB.App; }
  function toast(msg, ms) { if (SGB.App && SGB.App.toast) SGB.App.toast(msg, ms); }
  function markDirty() { if (SGB.App) SGB.App.markDirty(); }

  const Studio = SGB.Studio = {
    customSlot: null,
    ceDraft: null,
    ceSelectedColor: 1,
    ceTool: 'brush',
    ceDirty: false,
    _cePointer: null,
    _ceLast: null,
    tuneId: null,
    trackerSel: { ch: 0, step: 0 },
    trackerPlayingStep: -1,
    _spriteBuilt: false,
    _spriteRaf: false,
    _sfxBuilt: false
  };

  /* ======================================================================
     CUSTOM BLOCK STUDIO
     ====================================================================== */
  function defaultCustomDraft(idx) {
    return {
      name: 'Custom Block ' + (idx + 1),
      solid: true, hazard: false, liquid: false, animated: false,
      colors: ['#ffcf4a', '#c2703c', '#2c66b4', '#f3f0ff'],
      pixels: new Uint8Array(256)
    };
  }

  function renderCustomSlots() {
    const app = App();
    const grid = $('customSlotGrid');
    if (!grid) return;
    let defined = 0;
    const parts = [];
    for (let i = 0; i < C.SLOT_COUNT; i++) {
      const slot = app.project.customBlocks[i];
      if (slot) defined++;
      const active = Studio.customSlot === i;
      parts.push(`<button class="slot-card ${slot ? '' : 'empty'} ${active ? 'active' : ''}" data-slot="${i}" title="${slot ? esc(slot.name) : 'Empty slot — tap to design'}">
        <canvas width="16" height="16" data-slot-tile="${i}"></canvas>
        <span class="slot-num">SLOT ${i + 1}</span>
        <span class="slot-name">${slot ? esc(slot.name) : 'Empty'}</span>
      </button>`);
    }
    grid.innerHTML = parts.join('');
    $('customSlotsCount').textContent = `${defined} / ${C.SLOT_COUNT}`;
    grid.querySelectorAll('canvas[data-slot-tile]').forEach((cv) => {
      const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      g.drawImage(T.getImage('c' + cv.dataset.slotTile, app.project, 0), 0, 0);
    });
  }

  function buildCePalette() {
    const wrap = $('cePalette');
    if (!wrap) return;
    wrap.innerHTML = '';
    const trans = document.createElement('div');
    trans.className = 'ce-swatch-wrap';
    trans.innerHTML = '<button class="ce-swatch transparent" data-ce-color="0" title="Transparent / eraser"><span>0</span></button>';
    wrap.appendChild(trans);
    for (let i = 1; i <= 4; i++) {
      const item = document.createElement('div');
      item.className = 'ce-swatch-wrap';
      item.innerHTML = `<button class="ce-swatch" data-ce-color="${i}" title="Paint with colour ${i}"><span>${i}</span></button><input class="ce-color-edit" type="color" data-ce-color-input="${i}" aria-label="Edit colour ${i}">`;
      wrap.appendChild(item);
    }
  }

  function updateCePalette() {
    const d = Studio.ceDraft; if (!d) return;
    document.querySelectorAll('#cePalette [data-ce-color]').forEach((sw) => {
      const i = +sw.dataset.ceColor;
      sw.classList.toggle('active', i === Studio.ceSelectedColor);
      if (i > 0) sw.style.backgroundColor = d.colors[i - 1];
    });
    document.querySelectorAll('#cePalette [data-ce-color-input]').forEach((inp) => {
      inp.value = d.colors[(+inp.dataset.ceColorInput) - 1];
    });
  }
  function updateCeToolUI() {
    document.querySelectorAll('[data-ce-tool]').forEach((b) => {
      if (b.dataset.ceTool === 'mirror') b.classList.remove('active');
      else b.classList.toggle('active', b.dataset.ceTool === Studio.ceTool);
    });
  }
  function updateCeStatus() {
    const pill = $('ceStatus'); if (!pill) return;
    const app = App();
    if (Studio.customSlot == null) { pill.textContent = ''; return; }
    const saved = !!app.project.customBlocks[Studio.customSlot];
    if (Studio.ceDirty) pill.textContent = saved ? 'Unsaved edits' : 'Not saved yet';
    else pill.textContent = saved ? 'Saved block' : 'Empty slot';
  }
  function updateCeSummary() {
    const d = Studio.ceDraft; const box = $('ceBehaviorSummary'); if (!d || !box) return;
    const bits = [];
    if (d.solid) bits.push('<strong>Solid:</strong> stops the hero, enemies and shots.');
    else bits.push('<strong>Walkable:</strong> the hero can stand on it.');
    if (d.liquid) bits.push('<strong>Liquid:</strong> water-like surface — walk over it unless Solid is also ticked.');
    if (d.hazard) bits.push('<strong>Hazard:</strong> costs the hero a heart when walked on.');
    if (d.animated) bits.push('<strong>Animated:</strong> 4-frame shimmer in play.');
    box.innerHTML = `<div style="font-weight:800;color:#fff;margin-bottom:4px">${esc(d.name || 'Custom Block')}</div>${bits.map((b) => `<div>${b}</div>`).join('')}<div class="muted small" style="margin-top:5px">Saved blocks appear in Build → Blocks → Custom.</div>`;
  }

  function syncCeInputs() {
    const d = Studio.ceDraft; if (!d) return;
    $('ceName').value = d.name;
    $('ceSolid').checked = !!d.solid;
    $('ceHazard').checked = !!d.hazard;
    $('ceLiquid').checked = !!d.liquid;
    $('ceAnimated').checked = !!d.animated;
    $('ceSlotLabel').textContent = 'CUSTOM BLOCK SLOT ' + (Studio.customSlot + 1);
    $('ceTitle').textContent = d.name || 'Custom Block';
    updateCePalette();
    updateCeToolUI();
    updateCeStatus();
    updateCeSummary();
    drawCeCanvas();
    drawCePreview();
  }

  function openCustomSlot(index) {
    const app = App();
    Studio.customSlot = index;
    const slot = app.project.customBlocks[index];
    if (slot) {
      Studio.ceDraft = {
        name: slot.name, solid: !!slot.solid, hazard: !!slot.hazard, liquid: !!slot.liquid, animated: !!slot.animated,
        colors: slot.colors.slice(0, 4), pixels: slot.pixels ? new Uint8Array(slot.pixels) : new Uint8Array(256)
      };
    } else {
      Studio.ceDraft = defaultCustomDraft(index);
    }
    Studio.ceSelectedColor = 1;
    Studio.ceTool = 'brush';
    Studio.ceDirty = false;
    $('customEditorEmpty').classList.add('hidden');
    $('customEditorBody').classList.remove('hidden');
    renderCustomSlots();
    syncCeInputs();
    if (window.innerWidth <= 950) {
      setTimeout(() => { const el = $('customEditorBody'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 70);
    }
  }
  Studio.openCustomSlot = openCustomSlot;

  function ceChanged(mark) {
    if (mark !== false) Studio.ceDirty = true;
    updateCeStatus();
    drawCeCanvas();
    drawCePreview();
  }

  function drawCeCanvas() {
    const cv = $('ceCanvas'); const d = Studio.ceDraft;
    if (!cv || !d) return;
    const g = cv.getContext('2d'); const size = cv.width; const cell = size / 16;
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      g.fillStyle = ((x + y) % 2 === 0) ? '#1b1736' : '#141027';
      g.fillRect(x * cell, y * cell, cell, cell);
    }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = d.pixels[y * 16 + x] | 0;
      if (v > 0 && v <= 4) { g.fillStyle = d.colors[v - 1]; g.fillRect(x * cell, y * cell, cell, cell); }
    }
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
    g.beginPath();
    for (let k = 1; k < 16; k++) {
      g.moveTo(k * cell + 0.5, 0); g.lineTo(k * cell + 0.5, size);
      g.moveTo(0, k * cell + 0.5); g.lineTo(size, k * cell + 0.5);
    }
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.strokeRect(0.5, 0.5, size - 1, size - 1);
  }

  function draftTileCanvas() {
    const d = Studio.ceDraft;
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const hasPaint = d.pixels.some((v) => v > 0);
    if (hasPaint) {
      T.renderCustom(g, { colors: d.colors, pixels: Array.from(d.pixels), animated: d.animated }, 0);
    } else {
      g.drawImage(T.getImage('c0', { customBlocks: [] }, 0), 0, 0);
    }
    return c;
  }

  function drawCePreview() {
    const cv = $('cePreview'); const d = Studio.ceDraft;
    if (!cv || !d) return;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const app = App();
    const tile = draftTileCanvas();
    const get = (id) => T.getImage(id, app.project, 0);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 12; c++) {
      let img = get((c + r) % 7 === 0 ? 'grass_flowers' : 'grass');
      if (c === 1 || c === 10 || r === 1 || r === 7) img = get('stone_path');
      g.drawImage(img, c * 16, r * 16);
    }
    // patch of the custom block: a small structure with a doorway
    const blocks = [[3, 2], [4, 2], [5, 2], [3, 3], [5, 3], [3, 4], [4, 4], [5, 4], [8, 2], [8, 3]];
    blocks.forEach(([c, r]) => g.drawImage(tile, c * 16, r * 16));
    // hero and enemy for scale
    g.drawImage(Sp.getFrame('hero:down', 0), 5 * 16, 5 * 16);
    g.drawImage(Sp.getFrame('stalfos', 0), 8 * 16, 4 * 16);
    g.drawImage(Sp.getFrame('npc:elder', 0), 2 * 16, 6 * 16);
  }

  function ceCellFromEvent(ev) {
    const cv = $('ceCanvas'); const rect = cv.getBoundingClientRect();
    const x = Math.floor((ev.clientX - rect.left) / rect.width * 16);
    const y = Math.floor((ev.clientY - rect.top) / rect.height * 16);
    return { x: D.clamp(x, 0, 15), y: D.clamp(y, 0, 15) };
  }
  function cePaintPixel(x, y) {
    const d = Studio.ceDraft; if (!d) return false;
    const v = Studio.ceTool === 'eraser' ? 0 : Studio.ceSelectedColor;
    const i = y * 16 + x;
    if (d.pixels[i] === v) return false;
    d.pixels[i] = v;
    return true;
  }
  function ceFloodFill(x, y) {
    const d = Studio.ceDraft; if (!d) return;
    const target = d.pixels[y * 16 + x];
    const v = Studio.ceTool === 'eraser' ? 0 : Studio.ceSelectedColor;
    if (target === v) return;
    const stack = [y * 16 + x]; const seen = new Set();
    while (stack.length) {
      const i = stack.pop(); if (seen.has(i)) continue; seen.add(i);
      if (d.pixels[i] !== target) continue;
      d.pixels[i] = v;
      const px = i % 16, py = Math.floor(i / 16);
      if (px > 0) stack.push(i - 1);
      if (px < 15) stack.push(i + 1);
      if (py > 0) stack.push(i - 16);
      if (py < 15) stack.push(i + 16);
    }
  }
  function applyCeCell(x, y, first) {
    if (Studio.ceTool === 'fill') {
      if (first) { ceFloodFill(x, y); ceChanged(true); }
      return;
    }
    const changed = cePaintPixel(x, y);
    if (changed) ceChanged(true);
  }

  function hash(x, y, s) {
    let n = (x + 1) * 374761393 + (y + 1) * 668265263 + (s + 7) * 144665;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function makeCeTemplate(kind) {
    const p = new Uint8Array(256);
    const set = (x, y, v) => { if (x >= 0 && x < 16 && y >= 0 && y < 16) p[y * 16 + x] = v; };
    if (kind === 'brick') {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const row = Math.floor(y / 4), off = row % 2 ? 4 : 0, bx = (x + off) % 8, by = y % 4;
        let v = 1;
        if (by === 3 || bx === 0) v = 3;
        else if (by === 0) v = 4;
        else if (by === 2) v = 2;
        if (by === 1 && bx === 2) v = 4;
        set(x, y, v);
      }
    } else if (kind === 'stone') {
      for (let i = 0; i < 256; i++) p[i] = 3;
      const stones = [[1, 1, 6, 4], [9, 1, 5, 5], [2, 7, 5, 5], [9, 8, 6, 4], [2, 13, 5, 2], [9, 13, 5, 2]];
      stones.forEach((s) => {
        for (let y = s[1]; y < s[1] + s[3]; y++) for (let x = s[0]; x < s[0] + s[2]; x++) {
          if (x === s[0] && y === s[1]) continue;
          if (x === s[0] + s[2] - 1 && y === s[1] + s[3] - 1) continue;
          let v = 1;
          if (y === s[1]) v = 4;
          else if (y === s[1] + s[3] - 1) v = 2;
          set(x, y, v);
        }
      });
    } else if (kind === 'grass') {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p[y * 16 + x] = 1;
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(hash(i, 3, 7) * 16), y = Math.floor(hash(i, 9, 4) * 14);
        const v = i % 3 === 0 ? 4 : 2;
        set(x, y, v); set(x, y + 1, v);
        if (i % 5 === 0) set((x + 1) % 16, y + 1, 4);
      }
      set(4, 4, 4); set(5, 5, 4); set(11, 10, 3); set(3, 12, 3);
    } else if (kind === 'water') {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p[y * 16 + x] = 3;
      for (let r = 0; r < 4; r++) {
        const y = r * 4 + 1;
        for (let k = 0; k < 6; k++) { set((r * 5 + k + 1) % 16, y, 4); set((r * 5 + k + 8) % 16, y + 1, 2); }
        set((r * 3 + 2) % 16, y + 1, 4);
      }
    } else if (kind === 'crystal') {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5);
        const d = dx * 0.85 + dy;
        let v = 0;
        if (d < 6.6) v = 1;
        if (d < 6.6 && d > 5.2) v = 3;
        if (d < 3.2) v = 4;
        if (dx < 1 && dy < 5) v = 4;
        if (dx >= 6.2 || dy >= 6.4) v = (x + y) % 5 === 0 ? 2 : 0;
        p[y * 16 + x] = v;
      }
    }
    return p;
  }

  function mirrorCeDraft() {
    const d = Studio.ceDraft; if (!d) return;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) d.pixels[y * 16 + (15 - x)] = d.pixels[y * 16 + x];
    ceChanged(true);
    toast('Mirrored the left half onto the right');
  }

  function ceSave(silent) {
    const d = Studio.ceDraft; const app = App();
    if (!d || Studio.customSlot == null) return false;
    if (!d.name.trim()) { toast('Give your custom block a name first'); return false; }
    if (!d.pixels.some((v) => v > 0)) { toast('Paint some pixels first — or tap a template to get started'); return false; }
    const idx = Studio.customSlot;
    app.project.customBlocks[idx] = {
      name: d.name.trim().slice(0, 28), solid: !!d.solid, hazard: !!d.hazard, liquid: !!d.liquid, animated: !!d.animated,
      colors: d.colors.slice(0, 4), pixels: Array.from(d.pixels), updatedAt: Date.now()
    };
    Studio.ceDirty = false;
    Studio.ceDraft.name = app.project.customBlocks[idx].name;
    markDirty();
    $('ceTitle').textContent = Studio.ceDraft.name;
    updateCeStatus();
    renderCustomSlots();
    app.renderPalette();
    drawCePreview();
    if (!silent) toast(`Custom block “${Studio.ceDraft.name}” saved to the palette`);
    return true;
  }

  function bindCeEditor() {
    const wrap = $('cePalette');
    wrap.addEventListener('click', (ev) => {
      const sw = ev.target.closest('[data-ce-color]');
      if (!sw || !Studio.ceDraft) return;
      Studio.ceSelectedColor = +sw.dataset.ceColor;
      if (Studio.ceTool === 'eraser') Studio.ceTool = 'brush';
      updateCePalette(); updateCeToolUI();
    });
    wrap.addEventListener('input', (ev) => {
      const inp = ev.target.closest('[data-ce-color-input]');
      if (!inp || !Studio.ceDraft) return;
      const idx = +inp.dataset.ceColorInput;
      Studio.ceDraft.colors[idx - 1] = inp.value;
      Studio.ceSelectedColor = idx;
      if (Studio.ceTool === 'eraser') Studio.ceTool = 'brush';
      updateCePalette(); updateCeToolUI(); ceChanged(true);
    });

    const cv = $('ceCanvas');
    cv.addEventListener('pointerdown', (ev) => {
      if (!Studio.ceDraft) return;
      ev.preventDefault();
      try { cv.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
      Studio._cePointer = ev.pointerId;
      const { x, y } = ceCellFromEvent(ev);
      Studio._ceLast = { x, y };
      applyCeCell(x, y, true);
    });
    cv.addEventListener('pointermove', (ev) => {
      if (Studio._cePointer !== ev.pointerId || Studio.ceTool === 'fill') return;
      const { x, y } = ceCellFromEvent(ev);
      if (Studio._ceLast && Studio._ceLast.x === x && Studio._ceLast.y === y) return;
      Studio._ceLast = { x, y };
      applyCeCell(x, y, false);
    });
    const end = (ev) => { if (Studio._cePointer === ev.pointerId) { Studio._cePointer = null; Studio._ceLast = null; } };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    document.querySelectorAll('[data-ce-tool]').forEach((b) => {
      b.addEventListener('click', () => {
        const tool = b.dataset.ceTool;
        if (tool === 'mirror') { mirrorCeDraft(); return; }
        Studio.ceTool = tool;
        if (tool === 'eraser') Studio.ceSelectedColor = 0;
        else if (Studio.ceSelectedColor === 0) Studio.ceSelectedColor = 1;
        updateCePalette(); updateCeToolUI();
      });
    });

    $('ceName').addEventListener('input', (ev) => {
      if (!Studio.ceDraft) return;
      Studio.ceDraft.name = ev.target.value;
      $('ceTitle').textContent = ev.target.value || 'Custom Block';
      updateCeSummary(); updateCeStatus();
      Studio.ceDirty = true; updateCeStatus();
    });
    [['ceSolid', 'solid'], ['ceHazard', 'hazard'], ['ceLiquid', 'liquid'], ['ceAnimated', 'animated']].forEach(([id, prop]) => {
      $(id).addEventListener('change', (ev) => {
        if (!Studio.ceDraft) return;
        Studio.ceDraft[prop] = !!ev.target.checked;
        ceChanged(true);
        updateCeSummary();
      });
    });

    document.querySelectorAll('[data-ce-template]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!Studio.ceDraft) return;
        const kind = b.dataset.ceTemplate;
        Studio.ceDraft.pixels = kind === 'clear' ? new Uint8Array(256) : makeCeTemplate(kind);
        ceChanged(true);
        toast(kind === 'clear' ? 'Canvas cleared' : `“${kind}” template applied — tweak it with the brush or colours`);
      });
    });

    $('ceSaveBtn').addEventListener('click', () => ceSave(false));
    $('ceUseBtn').addEventListener('click', () => {
      if (ceSave(true)) App().useBlockAndReturn('c' + Studio.customSlot);
    });
    $('ceClearSlotBtn').addEventListener('click', () => {
      const app = App();
      if (Studio.customSlot == null) return;
      if (!app.project.customBlocks[Studio.customSlot] && !Studio.ceDirty) { toast('Slot is already empty'); return; }
      app.project.customBlocks[Studio.customSlot] = null;
      Studio.ceDraft = defaultCustomDraft(Studio.customSlot);
      Studio.ceDirty = false;
      markDirty();
      renderCustomSlots();
      app.renderPalette();
      syncCeInputs();
      toast(`Slot ${Studio.customSlot + 1} emptied`);
    });

    $('customSlotGrid').addEventListener('click', (ev) => {
      const card = ev.target.closest('[data-slot]');
      if (card) openCustomSlot(+card.dataset.slot);
    });
  }

  /* ======================================================================
     SPRITE GALLERY
     ====================================================================== */
  function statsHtml(tags) {
    return '<div class="sprite-stats">' + tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('') + '</div>';
  }
  function framesHtml(kind, scale, labels) {
    let html = '<div class="frames-row">';
    const count = labels ? labels.length : 4;
    for (let i = 0; i < count; i++) {
      const label = labels ? labels[i] : 'FRAME ' + (i + 1);
      html += `<div class="frame-cell"><canvas width="${16 * scale}" height="${16 * scale}" data-static-sprite="${esc(kind)}" data-frame="${i}" data-scale="${scale}"></canvas>${esc(label)}</div>`;
    }
    html += '</div>';
    return html;
  }
  function animHtml(kind, scale) {
    return `<canvas class="sprite-anim" width="${16 * scale}" height="${16 * scale}" data-anim-sprite="${esc(kind)}" data-scale="${scale}"></canvas>`;
  }

  function buildSpriteGallery() {
    if (Studio._spriteBuilt) return;
    const wrap = $('spriteGallery');
    if (!wrap) return;
    let html = '';
    // Hero
    html += `<div class="sprite-card hero">
      <div class="sprite-top">${animHtml('hero:down', 1)}
        <div class="sprite-title"><div class="sprite-role">HERO · 4 FRAMES · 16×16 PIXEL GRID</div><h3>The Hero</h3><div class="sprite-sub">Green-hooded adventurer with sword & shield</div></div>
      </div>
      <p class="sprite-desc">The hero moves in four directions and has a hand-made 4-frame walk cycle. Press Z / A to swing the sword or talk to nearby NPCs, and hold X / B to raise the shield. Each direction (down, up, left, right) has its own 16×16 art and 4-frame animation.</p>
      ${statsHtml(['4 animation frames', '16×16 grid', 'Sword attack', 'Raised shield', '4 directions', 'Heart health'])}
      ${framesHtml('hero:down', 1)}
      <div class="sprite-footer"><span class="muted small">Animated preview runs at the top. Up, left and right directions reuse this 4-frame cycle with dedicated art.</span></div>
    </div>`;
    // Enemies
    Object.keys(D.ENEMIES).forEach((kind) => {
      const d = D.ENEMIES[kind];
      const sword = d.category === 'sword';
      const flyer = d.category === 'flyer';
      const shielded = !!d.frontShield;
      const role = flyer ? 'FLYING ENEMY · NO SHIELD' : shielded ? 'SWORD ENEMY · RAISED SHIELD' : sword ? 'SWORD ENEMY · NO SHIELD' : 'SHOOTING ENEMY · NO SHIELD';
      const sub = flyer ? 'Darts in erratic zig-zags and ignores hazards' : shielded ? 'Blocks sword hits from the front' : sword ? 'Attacks with sword swings' : 'Attacks with projectiles';
      const hpText = d.hpRange ? d.hpRange[0] + '–' + d.hpRange[1] + ' sword hits' : d.hp + ' sword hit' + (d.hp > 1 ? 's' : '');
      const behaviourStat = flyer ? 'Erratic flight' : shielded ? 'Weak from behind' : sword ? 'Melee range ' + d.attackRange : 'Keeps distance ' + d.keepDist;
      html += `<div class="sprite-card">
        <div class="sprite-top">${animHtml(kind, 1)}
          <div class="sprite-title"><div class="sprite-role">${role}</div><h3>${esc(d.name)}</h3><div class="sprite-sub">${sub}</div></div>
        </div>
        <p class="sprite-desc">${esc(d.desc)}</p>
        ${statsHtml(['4 animation frames', '16×16 grid', flyer ? 'Flight' : sword ? 'Sword' : 'Shots', shielded ? 'Shield' : 'No shield', hpText, behaviourStat])}
        ${framesHtml(kind, 1)}
        <div class="sprite-footer"><span class="muted small">${shielded ? '4-frame cycle: ready · wind-up · strike · recover. The raised shield turns with the knight.' : flyer ? '4-frame cycle: wing beats as it darts toward the hero.' : '4-frame cycle: ready · wind-up · strike · recover'}</span></div>
      </div>`;
    });
    // Bosses
    Object.keys(D.BOSSES).forEach((kind) => {
      const d = D.BOSSES[kind];
      const sword = d.category === 'sword';
      html += `<div class="sprite-card boss">
        <div class="sprite-top">${animHtml(kind, 2)}
          <div class="sprite-title"><div class="sprite-role">BOSS · 2× SPRITE · 16×16 PIXEL GRID · NO SHIELD</div><h3>${esc(d.name)}</h3><div class="sprite-sub">${sword ? 'Greatsword boss' : 'Fireball boss'}</div></div>
        </div>
        <p class="sprite-desc">${esc(d.desc)}</p>
        ${statsHtml(['4 animation frames', '16×16 grid @ 2×', d.hp + '+ sword hits to defeat', sword ? 'Greatsword sweeps' : d.fan + '-way fireball fans', 'Boss health bar', 'No shield'])}
        ${framesHtml(kind, 2)}
        <div class="sprite-footer"><span class="muted small">Bosses are drawn at 2× size from their 16×16 grids and stay defeated once beaten in a play session.</span></div>
      </div>`;
    });
    // NPCs
    html += `<div class="sprite-card npc-card">
      <div class="sprite-top">${animHtml('npc:elder', 1)}
        <div class="sprite-title"><div class="sprite-role">NPC · CLUE GIVERS · 16×16 PIXEL GRID</div><h3>Villagers & Clue-Givers</h3><div class="sprite-sub">Talk with Z / A to read their clues</div></div>
      </div>
      <p class="sprite-desc">Five villager styles — elder, kid, scholar, guard and shopkeeper. Place them in any area, write their clue or hint dialogue in the Inspector, and the hero can talk to them with the sword/talk button. A “Z Talk” prompt appears whenever the hero is close. Shopkeepers open the village shop when talked to.</p>
      ${statsHtml(['Dialogue clues', '5 villager styles', '16×16 grid', 'Talk prompt', 'Shopkeeper', 'No shield'])}
      ${framesHtml('npc:elder', 1, ['ELDER', 'KID', 'SCHOLAR', 'GUARD', 'SHOPKEEPER'])}
      <div class="sprite-footer"><span class="muted small">The five cells above show each villager style. NPCs bob gently while talking.</span></div>
    </div>`;
    wrap.innerHTML = html;

    wrap.querySelectorAll('canvas[data-static-sprite]').forEach((cv) => {
      const kind = cv.dataset.staticSprite, frame = +cv.dataset.frame, scale = +cv.dataset.scale;
      if (kind.indexOf('npc:') === 0) {
        // NPC strip: each cell is a different style, not a frame of one sprite
        Sp.drawToCanvas(cv, kind, 0, { scale });
      } else {
        Sp.drawToCanvas(cv, kind, frame, { scale });
      }
    });
    // NPC strip override with labels Elder, Kid, Scholar, Guard
    const npcCard = wrap.querySelector('.npc-card');
    if (npcCard) {
      const cells = npcCard.querySelectorAll('.frame-cell');
      const npcKinds = ['npc:elder', 'npc:child', 'npc:scholar', 'npc:guard', 'npc:shopkeeper'];
      cells.forEach((cell, i) => {
        const cv = cell.querySelector('canvas');
        cv.dataset.staticSprite = npcKinds[i];
        Sp.drawToCanvas(cv, npcKinds[i], 0, { scale: 1 });
      });
    }
    Studio._spriteBuilt = true;
    startSpriteLoop();
  }

  function startSpriteLoop() {
    if (Studio._spriteRaf) return;
    Studio._spriteRaf = true;
    const tick = () => {
      const app = App();
      if (app && app.activeTab === 'sprites') {
        const frame = Math.floor(performance.now() / 185) % 4;
        document.querySelectorAll('#spriteGallery canvas[data-anim-sprite]').forEach((cv) => {
          Sp.drawToCanvas(cv, cv.dataset.animSprite, frame, { scale: +cv.dataset.scale });
        });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ======================================================================
     SFX STUDIO
     ====================================================================== */
  const WAVE_LABEL = { square: 'Square 50%', sawtooth: 'Sawtooth', triangle: 'Triangle', sine: 'Sine', noise: 'Filtered Noise' };
  const WAVE_DESC = {
    square: 'Hollow 8-bit pulse — classic arcade bite.',
    sawtooth: 'Bright and buzzy — great for hits and roars.',
    triangle: 'Soft and round — good for blocks and shots.',
    sine: 'Pure tone — smooth and gentle.',
    noise: 'Filtered static sweeping between the pitches — hits, slashes and impacts.'
  };

  function renderSfxList() {
    const wrap = $('sfxList'); if (!wrap) return;
    const app = App();
    let html = '';
    app.project.sfx.forEach((s) => {
      html += `<div class="sfx-card" data-sfx-id="${esc(s.id)}">
        <div class="sfx-head"><h3>${esc(s.name)}</h3><span class="sfx-key">${esc(s.id)}</span></div>
        <div class="sfx-controls">
          <label class="field"><span>Waveform</span><select data-sfx-prop="wave">${D.SFX_WAVES.map((w) => `<option value="${w}" ${s.wave === w ? 'selected' : ''}>${WAVE_LABEL[w]}</option>`).join('')}</select></label>
          <label class="field"><span>Start pitch: <b data-sfx-lab="f1">${s.f1}</b> Hz</span><input type="range" data-sfx-prop="f1" min="40" max="4000" step="5" value="${s.f1}"></label>
          <label class="field"><span>End pitch: <b data-sfx-lab="f2">${s.f2}</b> Hz</span><input type="range" data-sfx-prop="f2" min="30" max="4000" step="5" value="${s.f2}"></label>
          <label class="field"><span>Length: <b data-sfx-lab="dur">${s.dur}</b> ms</span><input type="range" data-sfx-prop="dur" min="20" max="1200" step="10" value="${s.dur}"></label>
          <label class="field"><span>Volume: <b data-sfx-lab="vol">${Math.round(s.vol * 100)}</b>%</span><input type="range" data-sfx-prop="vol" min="0" max="100" step="1" value="${Math.round(s.vol * 100)}"></label>
        </div>
        <div class="sfx-foot"><span class="sfx-wave-desc">${WAVE_DESC[s.wave] || ''}</span><button class="btn btn-small btn-play" data-sfx-test="${esc(s.id)}">▶ Test Sound</button></div>
      </div>`;
    });
    wrap.innerHTML = html;
    Studio._sfxBuilt = true;
  }

  function bindSfx() {
    const wrap = $('sfxList');
    wrap.addEventListener('input', (ev) => {
      const inp = ev.target.closest('[data-sfx-prop]');
      if (!inp) return;
      const card = inp.closest('[data-sfx-id]'); if (!card) return;
      const app = App();
      const s = app.project.sfx.find((x) => x.id === card.dataset.sfxId); if (!s) return;
      const prop = inp.dataset.sfxProp;
      if (prop === 'wave') {
        s.wave = inp.value;
        const desc = card.querySelector('.sfx-wave-desc'); if (desc) desc.textContent = WAVE_DESC[s.wave] || '';
      } else if (prop === 'vol') {
        s.vol = D.clamp(+inp.value / 100, 0, 1);
      } else {
        const v = parseInt(inp.value, 10) || 0;
        s[prop] = D.clamp(v, prop === 'dur' ? 20 : 30, prop === 'dur' ? 2000 : 8000);
      }
      const lab = card.querySelector(`[data-sfx-lab="${prop}"]`);
      if (lab) lab.textContent = prop === 'vol' ? Math.round(s.vol * 100) : s[prop];
      markDirty();
    });
    wrap.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-sfx-test]');
      if (!btn) return;
      const s = App().project.sfx.find((x) => x.id === btn.dataset.sfxTest);
      if (s) Au.playSfxObject(s);
    });
  }

  /* ======================================================================
     MUSIC STUDIO — multi-channel tracker
     ====================================================================== */
  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function midiName(m) { return SHARP_NAMES[m % 12] + (Math.floor(m / 12) - 1); }
  function noteRange(startMidi, count) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(midiName(startMidi + i));
    return out;
  }
  const LEAD_NOTES = noteRange(60, 25); // C4..C6
  const BASS_NOTES = noteRange(36, 25); // C2..C4
  const ROLE_NAMES = ['Lead', 'Bass', 'Drums'];
  const DRUM_BUTTONS = [
    { token: 'K', name: 'Kick', cls: 'kick', sub: 'Boom' },
    { token: 'S', name: 'Snare', cls: 'snare', sub: 'Crack' },
    { token: 'H', name: 'Hat', cls: 'hat', sub: 'Tick' },
    { token: 'C', name: 'Crash', cls: 'crash', sub: 'Tsss' }
  ];

  function getTune() {
    const app = App();
    let t = app.project.tunes.find((x) => x.id === Studio.tuneId);
    if (!t) {
      t = app.project.tunes[0];
      Studio.tuneId = t ? t.id : null;
    }
    return t || null;
  }
  function tuneAssignments(tuneId) {
    const app = App();
    const keys = Object.keys(app.project.sections).filter((k) => app.project.sections[k].music === tuneId);
    return keys;
  }
  function makeTuneId() {
    const app = App();
    let id;
    do { id = 'tune_' + Date.now().toString(36) + Math.floor(Math.random() * 999).toString(36); }
    while (app.project.tunes.some((t) => t.id === id));
    return id;
  }

  function onTuneStep(step) {
    Studio.trackerPlayingStep = step;
    highlightTrackerPlayhead();
  }
  function highlightTrackerPlayhead() {
    const grid = $('trackerGrid'); if (!grid) return;
    grid.querySelectorAll('.tr-step.playing').forEach((el) => el.classList.remove('playing'));
    if (Studio.trackerPlayingStep >= 0) {
      grid.querySelectorAll(`.tr-step[data-step="${Studio.trackerPlayingStep}"]`).forEach((el) => el.classList.add('playing'));
    }
  }

  function renderTuneList() {
    const app = App();
    const wrap = $('tuneList'); if (!wrap) return;
    const current = getTune();
    let html = '';
    app.project.tunes.forEach((t) => {
      const used = tuneAssignments(t.id).length;
      html += `<button class="tune-item ${current && t.id === current.id ? 'active' : ''}" data-tune="${esc(t.id)}">
        <span>${esc(t.name)}</span>
        <small>${t.bpm} BPM · ${t.steps} steps · ${used} section${used === 1 ? '' : 's'}</small>
      </button>`;
    });
    wrap.innerHTML = html;
  }

  function updateTuneAssignments() {
    const tune = getTune(); const el = $('tuneAssignments'); if (!el || !tune) return;
    const keys = tuneAssignments(tune.id);
    if (!keys.length) {
      el.innerHTML = `Not assigned to a room yet. Tick rooms below to play “${esc(tune.name)}” there, or use <strong>Build → Inspector → Music tune for this section</strong>.`;
    } else {
      const parts = keys.slice(0, 8).map((k) => {
        const [cx, cy] = k.split(',').map(Number);
        return `<strong>${D.coordLabel(cx, cy)}</strong> ${esc(App().project.sections[k].name)}`;
      });
      el.innerHTML = `Assigned to ${keys.length} room${keys.length === 1 ? '' : 's'}: ${parts.join(' · ')}${keys.length > 8 ? ' …' : ''}`;
    }
    const roomsEl = $('tuneRooms');
    if (!roomsEl) return;
    const app = App();
    const secKeys = Object.keys(app.project.sections);
    if (!secKeys.length) {
      roomsEl.innerHTML = '<p class="muted small">Build a room first, then apply this tune to it here.</p>';
      return;
    }
    secKeys.sort((a, b) => {
      const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number);
      return ay - by || ax - bx;
    });
    let html = '<div class="tune-rooms-head"><span>Apply to rooms</span><small class="muted">Tick every room that should play this tune</small></div><div class="tune-rooms-grid">';
    secKeys.forEach((key) => {
      const sec = app.project.sections[key];
      const checked = sec.music === tune.id;
      const [cx, cy] = key.split(',').map(Number);
      html += `<label class="tune-room ${checked ? 'on' : ''}"><input type="checkbox" data-room="${esc(key)}" ${checked ? 'checked' : ''}><span>${D.coordLabel(cx, cy)} ${esc(sec.name || 'Area')}</span></label>`;
    });
    html += '</div>';
    roomsEl.innerHTML = html;
  }

  function updateChannelControls() {
    const tune = getTune(); if (!tune) return;
    const chIdx = Studio.trackerSel.ch;
    const ch = tune.channels[chIdx];
    const waveSel = $('tuneWave');
    const role = ROLE_NAMES[chIdx];
    const wf = waveSel.closest('.field');
    if (wf) wf.querySelector('span').textContent = role + ' waveform';
    waveSel.value = chIdx === 2 ? 'noise' : ch.wave;
    waveSel.disabled = chIdx === 2;
    const vf = $('tuneVol').closest('.field');
    const volPct = Math.round((ch.volume == null ? 0.6 : ch.volume) * 100);
    if (vf) vf.querySelector('span').innerHTML = role + ' volume <b id="tuneVolLabel">' + volPct + '</b>%';
    $('tuneVol').value = volPct;
    $('tuneHint').textContent = `Selected row: ${role}. Waveform and volume edit ${role.toLowerCase()}. Pick a tracker cell, then tap a note or Rest — the cursor advances automatically.` +
      (chIdx === 2 ? ' Drums use noise hits: Kick, Snare, Hat and Crash.' : '');
  }

  function noteButtonHtml(token, label, extraCls, sub) {
    return `<button class="note-btn ${extraCls || ''}" data-token="${token === null ? '' : esc(token)}">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
  }
  function renderNotePalette() {
    const tune = getTune(); if (!tune) return;
    const chIdx = Studio.trackerSel.ch;
    const wrap = $('notePalette');
    let html = '';
    if (chIdx === 2) {
      $('notePaletteTitle').textContent = 'Drum Hits';
      html += noteButtonHtml(null, 'Rest', 'rest', 'silence');
      html += DRUM_BUTTONS.map((d) => noteButtonHtml(d.token, d.name, 'drum ' + d.cls, d.sub)).join('');
    } else {
      const notes = chIdx === 0 ? LEAD_NOTES : BASS_NOTES;
      $('notePaletteTitle').textContent = chIdx === 0 ? 'Lead Notes · C4 – C6' : 'Bass Notes · C2 – C4';
      html += noteButtonHtml(null, 'Rest', 'rest', 'silence');
      html += notes.map((n) => noteButtonHtml(n, n, '', '')).join('');
    }
    wrap.innerHTML = html;
  }

  function renderTracker() {
    const tune = getTune(); if (!tune) return;
    const grid = $('trackerGrid'); if (!grid) return;
    const scroll = grid.scrollLeft;
    const steps = [16, 32, 64, 128].indexOf(+tune.steps) >= 0 ? +tune.steps : 32;
    if (Studio.trackerSel.step >= steps) Studio.trackerSel.step = 0;
    let html = '';
    // column-number header
    html += '<div class="tracker-row"><div class="tracker-label" aria-hidden="true" style="width:52px;flex-shrink:0"></div>';
    for (let s = 0; s < steps; s++) html += `<span class="tr-head">${s + 1}</span>`;
    html += '</div>';
    for (let chIdx = 0; chIdx < 3; chIdx++) {
      const ch = tune.channels[chIdx];
      html += `<div class="tracker-row"><div class="tracker-label ${Studio.trackerSel.ch === chIdx ? 'active' : ''}">${ROLE_NAMES[chIdx]}</div>`;
      for (let s = 0; s < steps; s++) {
        const token = ch.notes && ch.notes[s];
        const cls = ['tr-step'];
        if (chIdx === 1) cls.push('bass');
        if (chIdx === 2) cls.push('drums');
        if (token) cls.push('has-note');
        if (s % 4 === 0) cls.push('beat-start');
        if (Studio.trackerSel.ch === chIdx && Studio.trackerSel.step === s) cls.push('current');
        if (Studio.trackerPlayingStep === s) cls.push('playing');
        html += `<button class="${cls.join(' ')}" data-ch="${chIdx}" data-step="${s}" aria-label="${ROLE_NAMES[chIdx]} step ${s + 1}">${token ? esc(token) : (s % 4 === 0 ? '·' : '')}</button>`;
      }
      html += '</div>';
    }
    grid.innerHTML = html;
    grid.scrollLeft = scroll;
    // keep selected cell in view horizontally
    const cur = grid.querySelector('.tr-step.current');
    if (cur) {
      const gr = grid.getBoundingClientRect(), cr = cur.getBoundingClientRect();
      if (cr.left < gr.left + 58) grid.scrollLeft += cr.left - (gr.left + 58);
      else if (cr.right > gr.right - 8) grid.scrollLeft += cr.right - (gr.right - 8);
    }
  }

  function updateTuneHeaderFields(tune) {
    $('tuneName').value = tune.name;
    $('tuneBpm').value = tune.bpm;
    $('tuneBpmLabel').textContent = tune.bpm;
    $('tuneSteps').value = String(tune.steps);
    $('tunePlayBtn').textContent = Au.isTunePlaying(tune.id) ? '■ Stop Tune' : '▶ Play Tune';
    updateTuneAssignments();
  }
  function renderTuneEditor() {
    const tune = getTune(); if (!tune) return;
    updateTuneHeaderFields(tune);
    updateChannelControls();
    renderTracker();
    renderNotePalette();
  }
  function stopTunePlayback() {
    if (Au.playingTune) Au.stopTune();
    Studio.trackerPlayingStep = -1;
    const grid = $('trackerGrid');
    if (grid) grid.querySelectorAll('.tr-step.playing').forEach((el) => el.classList.remove('playing'));
    const btn = $('tunePlayBtn');
    if (btn) btn.textContent = '▶ Play Tune';
  }
  Studio.stopTunePlayback = stopTunePlayback;

  function selectTune(id) {
    if (Studio.tuneId === id) return;
    stopTunePlayback();
    Studio.tuneId = id;
    Studio.trackerSel = { ch: 0, step: 0 };
    renderTuneList();
    renderTuneEditor();
  }
  function restartIfPlaying() {
    const tune = getTune();
    if (tune && Au.isTunePlaying(tune.id)) {
      Au.onStep = onTuneStep;
      Au.playTune(tune);
      Studio.trackerPlayingStep = -1;
    }
  }

  function bindMusic() {
    $('tuneList').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-tune]');
      if (b) selectTune(b.dataset.tune);
    });
    $('newTuneBtn').addEventListener('click', () => {
      const app = App();
      if (app.project.tunes.length >= 5) { toast('Up to 5 tunes — delete one before adding another'); return; }
      const id = makeTuneId();
      const n = app.project.tunes.length + 1;
      const t = {
        id, name: 'New Tune ' + n, bpm: 120, steps: 16,
        channels: [
          { wave: 'pulse', volume: 0.7, notes: new Array(16).fill(null) },
          { wave: 'triangle', volume: 0.75, notes: new Array(16).fill(null) },
          { wave: 'noise', volume: 0.45, notes: new Array(16).fill(null) }
        ]
      };
      app.project.tunes.push(t);
      markDirty();
      stopTunePlayback();
      Studio.tuneId = id;
      Studio.trackerSel = { ch: 0, step: 0 };
      renderTuneList(); renderTuneEditor(); app.onTunesChanged();
      toast('New tune created — assign it to a section from Build → Inspector');
    });
    $('tuneName').addEventListener('input', (ev) => {
      const tune = getTune(); if (!tune) return;
      tune.name = ev.target.value || 'Untitled Tune';
      markDirty(); renderTuneList(); updateTuneAssignments();
    });
    $('tuneBpm').addEventListener('input', (ev) => {
      const tune = getTune(); if (!tune) return;
      tune.bpm = D.clamp(parseInt(ev.target.value, 10) || 120, 60, 200);
      $('tuneBpmLabel').textContent = tune.bpm;
      markDirty(); renderTuneList();
    });
    $('tuneBpm').addEventListener('change', () => { restartIfPlaying(); });
    $('tuneSteps').addEventListener('change', (ev) => {
      const tune = getTune(); if (!tune) return;
      const steps = [16, 32, 64, 128].indexOf(+ev.target.value) >= 0 ? +ev.target.value : 32;
      tune.steps = steps;
      tune.channels.forEach((ch) => {
        while (ch.notes.length < steps) ch.notes.push(null);
        ch.notes.length = steps;
      });
      if (Studio.trackerSel.step >= steps) Studio.trackerSel.step = 0;
      markDirty();
      renderTuneEditor(); renderTuneList();
      restartIfPlaying();
    });
    $('tuneWave').addEventListener('change', (ev) => {
      const tune = getTune(); if (!tune) return;
      const chIdx = Studio.trackerSel.ch; if (chIdx === 2) return;
      tune.channels[chIdx].wave = ev.target.value;
      markDirty();
      restartIfPlaying();
    });
    $('tuneVol').addEventListener('input', (ev) => {
      const tune = getTune(); if (!tune) return;
      const ch = tune.channels[Studio.trackerSel.ch];
      ch.volume = D.clamp(+ev.target.value / 100, 0, 1);
      const lab = $('tuneVolLabel'); if (lab) lab.textContent = ev.target.value;
      markDirty();
    });
    $('tunePlayBtn').addEventListener('click', () => {
      const tune = getTune(); if (!tune) return;
      if (Au.isTunePlaying(tune.id)) {
        stopTunePlayback();
      } else {
        Au.onStep = onTuneStep;
        Studio.trackerPlayingStep = -1;
        Au.playTune(tune);
        $('tunePlayBtn').textContent = '■ Stop Tune';
        toast(`Playing “${tune.name}” — ${tune.bpm} BPM, ${tune.steps} steps`);
      }
    });
    $('tuneDuplicateBtn').addEventListener('click', () => {
      const app = App(); const tune = getTune(); if (!tune) return;
      if (app.project.tunes.length >= 5) { toast('Up to 5 tunes — delete one before duplicating'); return; }
      const id = makeTuneId();
      const copy = {
        id, name: (tune.name + ' Copy').slice(0, 32), bpm: tune.bpm, steps: tune.steps,
        channels: tune.channels.map((ch) => ({ wave: ch.wave, volume: ch.volume, notes: ch.notes.slice() }))
      };
      app.project.tunes.push(copy);
      markDirty(); stopTunePlayback();
      Studio.tuneId = id; Studio.trackerSel = { ch: 0, step: 0 };
      renderTuneList(); renderTuneEditor();
      toast(`Duplicated as “${copy.name}”`);
    });
    $('tuneDeleteBtn').addEventListener('click', () => {
      const app = App(); const tune = getTune(); if (!tune) return;
      if (app.project.tunes.length <= 1) { toast('Keep at least one tune in the project'); return; }
      const idx = app.project.tunes.findIndex((t) => t.id === tune.id);
      app.project.tunes.splice(idx, 1);
      const fallback = app.project.tunes[0].id;
      let reassigned = 0;
      Object.keys(app.project.sections).forEach((k) => {
        if (app.project.sections[k].music === tune.id) { app.project.sections[k].music = fallback; reassigned++; }
      });
      markDirty(); stopTunePlayback();
      Studio.tuneId = null; Studio.trackerSel = { ch: 0, step: 0 };
      renderTuneList(); renderTuneEditor(); app.onTunesChanged();
      toast(reassigned ? `Tune deleted — ${reassigned} section(s) reassigned` : 'Tune deleted');
    });
    $('tuneClearBtn').addEventListener('click', () => {
      const tune = getTune(); if (!tune) return;
      const ch = tune.channels[Studio.trackerSel.ch];
      ch.notes = new Array(tune.steps).fill(null);
      markDirty(); renderTracker();
      toast(ROLE_NAMES[Studio.trackerSel.ch] + ' channel cleared');
    });
    $('trackerGrid').addEventListener('click', (ev) => {
      const b = ev.target.closest('.tr-step');
      if (!b) return;
      Studio.trackerSel = { ch: +b.dataset.ch, step: +b.dataset.step };
      renderTracker();
      updateChannelControls();
      renderNotePalette();
    });
    $('notePalette').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-token]');
      if (!b) return;
      const tune = getTune(); if (!tune) return;
      const sel = Studio.trackerSel;
      const ch = tune.channels[sel.ch];
      const raw = b.dataset.token;
      const token = raw === '' ? null : raw;
      ch.notes[sel.step] = token;
      // audible feedback
      if (sel.ch === 2) {
        if (token) { Au.unlock(); if (Au._drum && Au.ctx) Au._drum(token, 0, 0.35); }
      } else if (token) {
        Au.previewNote(token, ch.wave, ch.volume);
      }
      // advance tracker cursor
      sel.step++;
      if (sel.step >= tune.steps) { sel.step = 0; sel.ch = (sel.ch + 1) % 3; }
      markDirty();
      renderTracker();
      updateChannelControls();
      renderNotePalette();
    });
    const roomsEl = $('tuneRooms');
    if (roomsEl) roomsEl.addEventListener('change', (ev) => {
      const box = ev.target.closest('input[data-room]');
      if (!box) return;
      const app = App(); const tune = getTune(); if (!tune) return;
      const sec = app.project.sections[box.dataset.room];
      if (!sec) return;
      if (box.checked) {
        sec.music = tune.id;
      } else if (sec.music === tune.id) {
        const fallback = app.project.tunes.find((t) => t.id !== tune.id);
        sec.music = fallback ? fallback.id : tune.id;
      }
      markDirty();
      updateTuneAssignments();
      renderTuneList();
      if (app.onTunesChanged) app.onTunesChanged();
    });
  }

  function renderMusicIfNeeded() {
    const tune = getTune();
    if (!tune) return;
    renderTuneList();
    renderTuneEditor();
  }

  /* ======================================================================
     LIFECYCLE
     ====================================================================== */
  Studio.init = function () {
    buildCePalette();
    bindCeEditor();
    bindSfx();
    bindMusic();
    renderCustomSlots();
    renderSfxList();
    renderTuneList();
    renderTuneEditor();
    // Pre-render static sprite assets once so the tab is instant when opened.
    buildSpriteGallery();
  };

  Studio.onShow = function (tab) {
    const app = App();
    if (tab === 'blocks') {
      renderCustomSlots();
      if (Studio.customSlot != null && Studio.ceDraft) syncCeInputs();
    } else if (tab === 'sprites') {
      buildSpriteGallery();
    } else if (tab === 'sfx') {
      if (!Studio._sfxBuilt) renderSfxList();
    } else if (tab === 'music') {
      Au.onStep = onTuneStep;
      renderMusicIfNeeded();
    } else if (tab === 'build') {
      if (app) app.renderPalette();
    }
  };

  Studio.onProjectReplaced = function () {
    const app = App();
    Studio.customSlot = null;
    Studio.ceDraft = null;
    Studio.ceDirty = false;
    Studio._cePointer = null;
    $('customEditorEmpty').classList.remove('hidden');
    $('customEditorBody').classList.add('hidden');
    renderCustomSlots();
    Studio.tuneId = null;
    Studio.trackerSel = { ch: 0, step: 0 };
    stopTunePlayback();
    Studio._sfxBuilt = false;
    renderSfxList();
    renderTuneList();
    renderTuneEditor();
    renderCustomSlots();
  };
})();

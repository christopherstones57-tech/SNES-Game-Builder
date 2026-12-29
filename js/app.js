/* SNES Game Builder — application shell, project saving, and the level editor */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};
  const C = SGB.CONST, D = SGB.Data, T = SGB.Tiles, Sp = SGB.Sprites, Au = SGB.Audio;
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'sgb_project_v1';

  const App = SGB.App = {
    project: null,
    currentSection: null,
    tool: 'inspect',
    entityType: 'npc',
    selectedEntityId: null,
    currentBlock: 'grass',
    paletteCat: 'all',
    paletteSearch: '',
    gridOn: true,
    dirty: false,
    activeTab: 'build',
    hoverCell: null,
    _drag: null,
    _toastTimer: null,
    _animTimer: null
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function nowTime() { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 9999).toString(36); }

  function toast(msg, ms) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(App._toastTimer);
    App._toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2400);
  }
  App.toast = toast;

  /* --------------------------------------------------------------- modals */
  let modalCloseCb = null;
  function closeModal() {
    $('modalRoot').innerHTML = '';
    modalCloseCb = null;
  }
  function showModal(opts) {
    const root = $('modalRoot');
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    const modal = document.createElement('div');
    modal.className = 'modal' + (opts.wide ? ' modal-wide' : '');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `<div class="modal-head"><h3>${esc(opts.title || '')}</h3><button class="modal-x" aria-label="Close">✕</button></div><div class="modal-body">${opts.html || ''}</div>`;
    const actions = document.createElement('div');
    actions.className = 'modal-actions';
    (opts.buttons || []).forEach((b) => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || '');
      btn.textContent = b.label;
      btn.addEventListener('click', () => {
        let keep = false;
        if (b.onClick) keep = b.onClick(closeModal) === true;
        if (!keep && !b.keepOpen) closeModal();
      });
      actions.appendChild(btn);
    });
    if ((opts.buttons || []).length) modal.appendChild(actions);
    wrap.appendChild(modal);
    wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) closeModal(); });
    modal.querySelector('.modal-x').addEventListener('click', closeModal);
    root.innerHTML = '';
    root.appendChild(wrap);
    modalCloseCb = closeModal;
  }
  function confirmDialog(title, text, confirmLabel, onConfirm, danger) {
    showModal({
      title,
      html: `<p class="modal-text">${esc(text)}</p>`,
      buttons: [
        { label: 'Cancel', cls: 'btn-small' },
        { label: confirmLabel || 'Confirm', cls: 'btn-small ' + (danger ? 'btn-danger' : 'btn-save'), onClick: () => { onConfirm(); } }
      ]
    });
  }

  /* ------------------------------------------------------------- saving */
  function setSaveState(text, cls) {
    const el = $('saveState');
    el.textContent = text;
    el.className = 'save-state' + (cls ? ' ' + cls : '');
  }
  function markDirty() {
    App.dirty = true;
    setSaveState('Unsaved changes', 'dirty');
  }
  App.markDirty = markDirty;

  function persistProject() {
    if (!App.project) return false;
    App.project.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(App.project));
    } catch (err) {
      toast('Could not save — device storage may be full');
      return false;
    }
    App.dirty = false;
    App._saveTime = nowTime();
    setSaveState('Saved on this device · ' + App._saveTime, 'saved');
    return true;
  }
  App.persistProject = persistProject;
  function saveManual() {
    if (persistProject()) toast('Project saved on this device');
  }

  /* ------------------------------------------------------- data helpers */
  function secKey(cx, cy) { return cx + ',' + cy; }
  function getSec() { return App.currentSection ? App.project.sections[App.currentSection] : null; }
  function coordsOfKey(key) { const p = key.split(','); return [+p[0], +p[1]]; }
  function entityAtCell(sec, c, r) {
    if (!sec) return null;
    for (const e of sec.entities) if (e.x === c && e.y === r) return e;
    return null;
  }
  function enemyOf(e) { return D.ENEMIES[e.kind] || null; }
  function bossOf(e) { return D.BOSSES[e.kind] || null; }
  function entityTypeClass(e) {
    if (e.type === 'npc') return e.kind === 'shopkeeper' ? 'shop' : 'npc';
    if (e.type === 'boss') return 'boss';
    if (e.type === 'key') return 'key';
    if (e.type === 'bosskey') return 'bosskey';
    if (e.type === 'rupee') return 'rupee';
    if (e.type === 'shop') return 'shop';
    if (e.type === 'fireball') return 'fireball';
    if (e.type === 'potion') return 'potion';
    if (e.type === 'lantern') return 'lantern';
    if (e.type === 'compass') return 'lantern';
    if (e.type === 'wateringcan') return 'wateringcan';
    if (e.type === 'spring') return 'spring';
    if (e.type === 'sapling') return 'sapling';
    if (e.type === 'bow') return 'bow';
    if (e.type === 'boomerang') return 'boomerang';
    if (e.type === 'axe') return 'axe';
    if (e.type === 'pickaxe') return 'pickaxe';
    if (e.type === 'bomb') return 'bomb';
    if (e.type === 'switch') return 'switch';
    if (e.type === 'stoneblock') return 'stoneblock';
    if (e.type === 'plate') return 'plate';
    if (e.type === 'chest') return 'chest';
    if (e.type === 'warp') return 'warp';
    if (e.type === 'heartpiece') return 'heartpiece';
    const d = enemyOf(e);
    if (!d) return 'sword';
    if (d.category === 'shooter') return 'shooter';
    if (d.category === 'flyer') return 'bat';
    if (d.frontShield) return 'knight';
    return 'sword';
  }
  function entityTypeLabel(e) {
    if (e.type === 'npc') return e.kind === 'shopkeeper' ? 'Shop' : 'NPC';
    if (e.type === 'boss') return 'Boss';
    if (e.type === 'key') return 'Key';
    if (e.type === 'bosskey') return 'Boss Key';
    if (e.type === 'rupee') return 'Rupee';
    if (e.type === 'shop') return 'Shop';
    if (e.type === 'fireball') return 'Fireball';
    if (e.type === 'potion') return 'Potion';
    if (e.type === 'lantern') return 'Lantern';
    if (e.type === 'compass') return 'Compass';
    if (e.type === 'wateringcan') return 'Item';
    if (e.type === 'spring') return 'Spring';
    if (e.type === 'sapling') return 'Sapling';
    if (e.type === 'bow') return 'Bow';
    if (e.type === 'boomerang') return 'Boomerang';
    if (e.type === 'axe') return 'Axe';
    if (e.type === 'pickaxe') return 'Pickaxe';
    if (e.type === 'bomb') return 'Bomb';
    if (e.type === 'switch') return 'Switch';
    if (e.type === 'stoneblock') return 'Block';
    if (e.type === 'plate') return 'Plate';
    if (e.type === 'chest') return 'Chest';
    if (e.type === 'warp') return 'Warp';
    if (e.type === 'heartpiece') return 'Heart';
    const d = enemyOf(e);
    if (!d) return 'Sword';
    if (d.category === 'shooter') return 'Shot';
    if (d.category === 'flyer') return 'Bat';
    if (d.frontShield) return 'Knight';
    return 'Sword';
  }
  function entityLabel(e) {
    if (e.type === 'npc') return e.name || 'Villager';
    if (e.type === 'boss') { const d = bossOf(e); return e.name || (d ? d.name : 'Boss'); }
    if (e.type === 'key') { const k = D.KEYS[e.kind]; return k ? k.name : 'Key'; }
    if (e.type === 'bosskey') return 'Boss Key';
    if (e.type === 'rupee') { const r = D.RUPEE_KINDS[e.kind] || D.RUPEE_KINDS.green; return r.name; }
    if (e.type === 'shop') return 'Village Shop';
    if (e.type === 'fireball') return 'Magic Fireball';
    if (e.type === 'potion') return 'Mana Potion';
    if (e.type === 'lantern') return 'Lantern';
    if (e.type === 'compass') return 'Magic Compass';
    if (e.type === 'wateringcan') return 'Watering Can';
    if (e.type === 'spring') return 'Water Spring';
    if (e.type === 'sapling') return 'Apple Sapling';
    if (e.type === 'bow') return 'Bow & Arrow';
    if (e.type === 'boomerang') return 'Boomerang';
    if (e.type === 'axe') return 'Axe';
    if (e.type === 'pickaxe') return 'Pickaxe';
    if (e.type === 'bomb') return 'Bomb';
    if (e.type === 'switch') { const k = D.KEYS[e.kind]; return (k ? k.name.replace(/ Key$/, '') : 'Red') + ' Switch'; }
    if (e.type === 'stoneblock') return 'Stone Block';
    if (e.type === 'plate') { const k = D.KEYS[e.kind]; return (k ? k.name.replace(/ Key$/, '') : 'Red') + ' Pressure Plate'; }
    if (e.type === 'chest') return 'Treasure Chest';
    if (e.type === 'warp') {
      const d = e.dest && App.project.sections[e.dest];
      if (d) { const [dx, dy] = coordsOfKey(e.dest); return `Warp Stairs → ${D.coordLabel(dx, dy)} ${d.name || 'Area'}`; }
      return 'Warp Stairs';
    }
    if (e.type === 'heartpiece') return 'Heart Piece';
    const d = enemyOf(e); return d ? d.name : 'Enemy';
  }
  function tileDef(id) { return T.getDef(id, App.project); }
  function blockName(id) { return T.getDef(id, App.project).name; }
  function tuneName(id) { const t = App.project.tunes.find((x) => x.id === id); return t ? t.name : 'No music'; }
  const CHEST_REWARD_LABELS = { rupees: 'Rupees (20)', heart: 'Heart (restore 1)', mana: 'Mana refill', wateringcan: 'Watering Can', bow: 'Bow & Arrow', boomerang: 'Boomerang', axe: 'Axe', pickaxe: 'Pickaxe', bomb: 'Bomb' };
  function chestRewardLabel(v) { return CHEST_REWARD_LABELS[v] || CHEST_REWARD_LABELS.rupees; }

  function tuneOptions(selected) {
    return App.project.tunes.map((t) => `<option value="${esc(t.id)}" ${t.id === selected ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  }
  function sectionOptions(selected) {
    const keys = Object.keys(App.project.sections).sort((a, b) => {
      const A = a.split(',').map(Number), B = b.split(',').map(Number);
      return A[1] - B[1] || A[0] - B[0];
    });
    return keys.map((k) => {
      const [cx, cy] = coordsOfKey(k);
      const sec = App.project.sections[k];
      return `<option value="${esc(k)}" ${k === selected ? 'selected' : ''}>${esc(D.coordLabel(cx, cy))} · ${esc(sec.name || 'Area')}</option>`;
    }).join('');
  }
  function enemyOptions(selected) {
    return Object.keys(D.ENEMIES).map((k) => {
      const d = D.ENEMIES[k];
      const style = d.category === 'sword' ? (d.frontShield ? 'shielded sword' : 'sword') : d.category === 'flyer' ? 'flying' : 'shots';
      const hpText = d.hpRange ? `${d.hpRange[0]}–${d.hpRange[1]} HP` : `${d.hp} HP`;
      return `<option value="${k}" ${k === selected ? 'selected' : ''}>${esc(d.name)} — ${style}, ${hpText}</option>`;
    }).join('');
  }
  function bossOptions(selected) {
    return Object.keys(D.BOSSES).map((k) => {
      const d = D.BOSSES[k];
      return `<option value="${k}" ${k === selected ? 'selected' : ''}>${esc(d.name)} — ${d.category === 'sword' ? 'greatsword' : 'fire shots'}, ${d.hp} hits</option>`;
    }).join('');
  }

  /* --------------------------------------------------------- world grid */
  function renderWorldGrid() {
    const grid = $('worldGrid');
    if (!grid) return;
    const parts = [];
    let built = 0;
    for (let r = 0; r < C.WORLD_ROWS; r++) {
      for (let c = 0; c < C.WORLD_COLS; c++) {
        const key = secKey(c, r);
        const sec = App.project.sections[key];
        const label = D.coordLabel(c, r);
        const cls = ['world-cell', sec ? 'built' : 'empty'];
        if (sec) built++;
        if (key === App.currentSection) cls.push('current');
        if (App.project.start && App.project.start.section === key) cls.push('has-start');
        if (sec && sec.entities.some((e) => e.type === 'boss')) cls.push('has-boss');
        const tip = sec ? `${label}: ${sec.name}` : `${label}: empty — tap to create an area`;
        parts.push(`<button class="${cls.join(' ')}" data-sec="${key}" title="${esc(tip)}" aria-label="${esc(tip)}">${label}</button>`);
      }
    }
    grid.innerHTML = parts.join('');
    const total = C.WORLD_COLS * C.WORLD_ROWS;
    $('worldStats').textContent = `${built} / ${total} built`;
    const wb = $('worldBadge');
    if (wb) wb.textContent = built + ' of ' + total + ' areas';
  }

  /* ------------------------------------------------------------- toolbar */
  const TOOL_HINTS = {
    inspect: 'Tap an entity marker to edit it. Pick Paint to draw blocks.',
    paint: 'Tap or drag on the map to paint the selected block.',
    fill: 'Tap the map to flood-fill a connected area with the selected block.',
    erase: 'Tap or drag on the map to erase blocks back to grass.',
    pick: 'Tap any block on the map to pick it up for painting.'
  };
  const ENTITY_HINTS = {
    start: 'Tap a walkable cell to place the hero start position.',
    npc: 'Tap a cell to place a clue-giving NPC. Edit their dialogue in the inspector.',
    shopkeeper: 'Tap a cell to place a shopkeeper NPC. Talking to them opens the village shop in Play Test.',
    shop: 'Tap a cell to place a shop stall. Talk to it in Play Test to open the village shop.',
    rupee: 'Tap a cell to place a rupee pickup. Choose green, blue or red in the inspector.',
    key: 'Tap a cell to place a key pickup. Choose red, blue, green or yellow in the inspector.',
    bosskey: 'Tap a cell to place a Boss Key pickup. Collect it in Play Test to open the ornate Boss Door blocks.',
    fireball: 'Tap a cell to place a Magic Fireball pickup. It grants the fireball spell and adds charges to the mana bar.',
    potion: 'Tap a cell to place a Mana Potion pickup. It refills the mana bar to maximum.',
    lantern: 'Tap a cell to place a Lantern pickup. Collect it to widen the hero\'s light radius in dark rooms for the rest of the run.',
    compass: 'Tap a cell to place a Magic Compass pickup. Collect it in Play Test to mark unopened chests, remaining Heart Pieces and boss rooms on the maps for the rest of the run.',
    wateringcan: 'Tap a cell to place a Watering Can pickup. It fills an empty inventory slot when collected.',
    spring: 'Tap a cell to place a water spring. Use a watering can on it to fill the can.',
    sapling: 'Tap a cell to place an apple sapling. Water it with a full watering can to grow an apple tree.',
    bow: 'Tap a cell to place a Bow & Arrow pickup. It occupies an inventory slot and fires arrows with the item action.',
    boomerang: 'Tap a cell to place a Boomerang pickup. It occupies an inventory slot and is thrown with the item action.',
    axe: 'Tap a cell to place an Axe pickup. Use it while facing a tree or pine tile to chop it down to grass.',
    pickaxe: 'Tap a cell to place a Pickaxe pickup. Use it while facing a boulder tile to break it into ground.',
    bomb: 'Tap a cell to place a Bomb pickup. It occupies an inventory slot and is set down with the item action to blast enemies, bosses, pots and cracked walls.',
    switch: 'Tap a cell to place a switch. Choose its colour channel in the inspector; matching drawbridges open and close when it is hit.',
    stoneblock: 'Tap a cell to place a pushable Stone Block. In Play Test walk into it to push it one tile at a time when the next tile is free.',
    plate: 'Tap a cell to place a Pressure Plate. Choose its colour channel in the inspector; it opens matching drawbridges while a Stone Block rests on it.',
    chest: 'Tap a cell to place a Treasure Chest. Choose its reward in the inspector; in Play Test face it and press the sword/talk action to open it.',
    warp: 'Tap a cell to place Warp Stairs. Choose a destination area in the inspector; stepping onto the stairs in Play Test warps the hero there.',
    heartpiece: 'Tap a cell to place a Heart Piece. Collect four in Play Test to form a Heart Container and gain an extra heart.',
    sword: 'Tap a cell to place a sword enemy (Stalfos by default — switch to Moblin in the inspector).',
    shooter: 'Tap a cell to place a shooting enemy (Octorok by default — switch to Wizzrobe in the inspector).',
    bat: 'Tap a cell to place a Cave Bat. It flies in erratic zig-zag patterns and ignores floor hazards.',
    armoredknight: 'Tap a cell to place an Armored Knight. Its shield blocks sword hits from the front — strike from behind or use fireballs, arrows or the boomerang. Set 3 or 4 hits in the inspector.',
    boss: 'Tap a cell to place a boss. Set its type and hits to defeat in the inspector.'
  };
  function toolHintText() {
    if (App.tool === 'entity') return ENTITY_HINTS[App.entityType] || 'Tap the map to place.';
    if (App.tool === 'paint') return `Painting: ${blockName(App.currentBlock)}. Drag to paint several blocks.`;
    return TOOL_HINTS[App.tool] || '';
  }
  function updateToolUI() {
    document.querySelectorAll('#toolbar [data-tool]').forEach((b) => b.classList.toggle('active', App.tool === b.dataset.tool));
    document.querySelectorAll('#toolbar [data-entity]').forEach((b) => b.classList.toggle('active', App.tool === 'entity' && App.entityType === b.dataset.entity));
    const hint = $('toolHint');
    if (hint) hint.textContent = toolHintText();
    const g = $('gridToggle');
    if (g) g.checked = App.gridOn;
    updateHoverInfo(App.hoverCell);
  }

  /* ------------------------------------------------------------- palette */
  function renderPaletteChips() {
    const wrap = $('paletteCats');
    if (!wrap) return;
    const cats = [{ id: 'all', name: 'All' }].concat(T.CATEGORIES);
    wrap.innerHTML = cats.map((c) => {
      const definedCustom = (App.project.customBlocks || []).filter(Boolean).length;
      const count = c.id === 'custom' ? C.SLOT_COUNT : (c.id === 'all' ? T.countBuiltIn() + definedCustom : T.paletteEntries(App.project, c.id, '').length);
      return `<button class="chip ${App.paletteCat === c.id ? 'active' : ''}" data-cat="${c.id}">${esc(c.name)} ${count}</button>`;
    }).join('');
  }
  function renderPalette() {
    renderPaletteChips();
    const grid = $('paletteGrid');
    if (!grid) return;
    const entries = T.paletteEntries(App.project, App.paletteCat, App.paletteSearch);
    if (!entries.length) {
      grid.innerHTML = `<div class="insp-note" style="grid-column:1/-1">No blocks match “${esc(App.paletteSearch)}”.</div>`;
    } else {
      grid.innerHTML = entries.map((d) => {
        const empty = d.custom && !d.defined;
        return `<button class="pal-item ${empty ? 'is-empty' : ''} ${d.id === App.currentBlock ? 'active' : ''}" data-block="${d.id}" title="${esc(d.name)}">
          <canvas width="16" height="16" data-tile="${d.id}"></canvas>
          <span class="pal-name">${esc(empty ? 'Empty ' + (d.slot + 1) : d.name)}</span>
          ${empty ? '<span class="pal-flag">+</span>' : ''}
        </button>`;
      }).join('');
      grid.querySelectorAll('canvas[data-tile]').forEach((cv) => {
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(T.getImage(cv.dataset.tile, App.project, 0), 0, 0);
      });
    }
    $('blockCount').textContent = `${T.countBuiltIn()} + ${C.SLOT_COUNT} custom`;
    updateBlockInfo();
  }
  function updateBlockInfo() {
    const box = $('blockInfo');
    if (!box) return;
    const id = App.currentBlock;
    const def = T.getDef(id, App.project);
    const tags = [];
    if (def.custom) tags.push('<span class="tag custom">Custom</span>');
    if (def.solid) tags.push('<span class="tag solid">Solid</span>');
    if (def.liquid) tags.push('<span class="tag liquid">Liquid</span>');
    if (def.hazard) tags.push('<span class="tag hazard">Hazard</span>');
    if (!def.solid) tags.push('<span class="tag walk">Walkable</span>');
    if (def.animated) tags.push('<span class="tag animated">Animated</span>');
    let desc = '';
    if (def.custom) {
      desc = def.defined
        ? 'Your custom block. Edit its 16×16 art, colours or behaviour in the Block Studio.'
        : `Slot ${def.slot + 1} is still empty. Open the Block Studio to design its art and behaviour, or stamp the placeholder now.`;
    } else if (def.hazard && !def.solid) desc = 'Dangerous to walk on — the hero loses a heart and is knocked back.';
    else if (def.hazard) desc = 'Hazardous block the hero cannot walk onto. Use bridges and paths to cross it.';
    else if (def.solid && def.liquid) desc = 'Impassable liquid tile. Use bridges and paths to cross it.';
    else if (def.liquid) desc = 'Shallow liquid the hero can wade across.';
    else if (def.solid) desc = 'Solid block. Stops the hero, enemies and enemy shots.';
    else desc = 'Walkable decorative ground block. Mix and match to design your areas.';
    box.innerHTML = `<h3>${esc(def.name)}</h3>
      <div class="mini-id">${def.custom ? 'CUSTOM SLOT ' + (def.slot + 1) : 'BLOCK ID: ' + esc(def.id)}</div>
      <div class="tags">${tags.join('')}</div>
      <div>${esc(desc)}</div>
      ${def.custom ? `<button class="btn btn-small" id="editCustomFromPalette">🎨 ${def.defined ? 'Edit in Block Studio' : 'Design this block'}</button>` : ''}`;
    const b = $('editCustomFromPalette');
    if (b) b.addEventListener('click', () => { App.openCustomSlot(def.slot); });
  }

  /* ----------------------------------------------------------- inspector */
  function renderInspector() {
    const box = $('inspector');
    if (!box) return;
    const sec = getSec();
    const tag = $('inspectorTag');
    if (!sec) {
      tag.textContent = 'None';
      box.innerHTML = `<div class="insp-note">No area is selected. Pick a square on the World Map to create or edit a section.</div>`;
      return;
    }
    const ent = sec.entities.find((e) => e.id === App.selectedEntityId);
    if (ent) {
      tag.textContent = ent.type === 'enemy' ? 'Enemy' : entityTypeLabel(ent);
      renderEntityInspector(box, sec, ent);
    } else {
      tag.textContent = 'Section';
      renderSectionInspector(box, sec);
    }
  }

  function renderSectionInspector(box, sec) {
    const key = App.currentSection;
    const [cx, cy] = coordsOfKey(key);
    const isStart = App.project.start && App.project.start.section === key;
    let html = `<div class="insp-note">Editing area <strong>${D.coordLabel(cx, cy)}</strong>${isStart ? ' · <span style="color:var(--gold)">★ Hero start</span>' : ''}</div>`;
    html += `<label class="field"><span>Area name</span><input id="secNameInput" type="text" maxlength="32" value="${esc(sec.name)}"></label>`;
    html += `<label class="field"><span>Music tune for this section</span><select id="secMusicSelect">${tuneOptions(sec.music)}</select></label>`;
    html += `<div class="insp-note">This tune plays while the hero explores this area. Create or edit tunes in the Music tab and apply them to rooms there.</div>`;
    html += `<label class="switch-row"><input type="checkbox" id="secDark" ${sec.dark ? 'checked' : ''}><span>Darkness<br><small>Dim the room and light the area around the hero</small></span></label>`;
    html += `<div class="insp-note">Dark rooms stay navigable with a soft pool of light around the hero. Torches, campfires and crystals glow with small pools of light, and a collected Lantern widens the hero's light for the rest of the run.</div>`;
    const weather = sec.weather === 'rain' || sec.weather === 'snow' ? sec.weather : 'none';
    html += `<label class="field"><span>Weather</span><select id="secWeather"><option value="none" ${weather === 'none' ? 'selected' : ''}>None</option><option value="rain" ${weather === 'rain' ? 'selected' : ''}>Rain</option><option value="snow" ${weather === 'snow' ? 'selected' : ''}>Snow</option></select></label>`;
    html += `<div class="insp-note">Rain adds falling streaks and ground splashes; Snow adds drifting snowflakes. Weather is purely visual and plays in this area whenever the hero enters it, including dark rooms.</div>`;
    const hasBoss = sec.entities.some((e) => e.type === 'boss');
    if (hasBoss) {
      html += `<label class="switch-row"><input type="checkbox" id="secSealArena" ${sec.sealArena !== false ? 'checked' : ''}><span>Seal arena<br><small>Lock the room's open edges while the boss lives</small></span></label>`;
      html += `<div class="insp-note">When on, entering this area lowers gate barriers with a lock sound until every boss here is defeated. Turn off to let the hero come and go freely.</div>`;
    }
    html += `<div class="insp-section-title">Area tools</div>
      <div class="insp-actions">
        <button class="btn btn-small" data-insp-act="place-start">📍 Place hero start</button>
        <button class="btn btn-small" data-insp-act="fill">Fill with “${esc(blockName(App.currentBlock))}”</button>
        <button class="btn btn-small" data-insp-act="clear-ents">Clear entities</button>
        <button class="btn btn-small btn-danger" data-insp-act="delete-sec">Delete area</button>
      </div>`;
    html += `<div class="insp-section-title">Entities here (${sec.entities.length})</div>`;
    if (sec.entities.length) {
      html += '<div class="mini-list">' + sec.entities.map((e) =>
        `<button class="mini-entity" data-pick-entity="${esc(e.id)}"><span>${esc(entityLabel(e))} <small class="muted">${D.coordLabel(e.x, e.y)}</small></span><span class="entity-type ${entityTypeClass(e)}">${entityTypeLabel(e)}</span></button>`
      ).join('') + '</div>';
    } else {
      html += '<div class="insp-note">No NPCs, enemies or bosses here yet. Use the Place buttons above the map.</div>';
    }
    if (App.project.start) {
      const [sx, sy] = coordsOfKey(App.project.start.section);
      const ssec = App.project.sections[App.project.start.section];
      html += `<div class="insp-note">Hero start: <strong>${D.coordLabel(sx, sy)}</strong> ${esc(ssec ? ssec.name : '')}</div>`;
    } else {
      html += `<div class="insp-note">Hero start is not set. Tap <strong>📍 Place hero start</strong> in Area tools, then tap the map (or use the <strong>📍 Hero Start</strong> button above the map).</div>`;
    }
    box.innerHTML = html;

    $('secNameInput').addEventListener('input', (e) => {
      sec.name = e.target.value || 'Untitled Area';
      markDirty();
      renderWorldGrid();
    });
    $('secMusicSelect').addEventListener('change', (e) => {
      sec.music = e.target.value;
      markDirty();
      if (AU()) Au.playSfxById(App.project, 'menu');
    });
    const sealEl = $('secSealArena');
    if (sealEl) sealEl.addEventListener('change', (e) => {
      sec.sealArena = e.target.checked;
      markDirty();
    });
    const darkEl = $('secDark');
    if (darkEl) darkEl.addEventListener('change', (e) => {
      sec.dark = e.target.checked;
      markDirty();
    });
    const weatherEl = $('secWeather');
    if (weatherEl) weatherEl.addEventListener('change', (e) => {
      sec.weather = (e.target.value === 'rain' || e.target.value === 'snow') ? e.target.value : 'none';
      markDirty();
      if (AU()) Au.playSfxById(App.project, 'menu');
    });
    box.querySelectorAll('[data-insp-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.inspAct;
        if (act === 'place-start') {
          App.tool = 'entity';
          App.entityType = 'start';
          App.selectedEntityId = null;
          updateToolUI(); renderInspector(); drawEditorCanvas();
          toast('Tap a walkable cell on the map to place the hero start');
          const shell = $('canvasShell');
          if (shell && window.innerWidth <= 1060) {
            setTimeout(() => shell.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
          }
        } else if (act === 'fill') {
          const id = App.currentBlock;
          for (let i = 0; i < sec.tiles.length; i++) sec.tiles[i] = id;
          markDirty(); drawEditorCanvas();
          toast(`Area filled with ${blockName(id)}`);
        } else if (act === 'clear-ents') {
          if (!sec.entities.length) { toast('No entities to clear in this area'); return; }
          sec.entities = [];
          markDirty(); renderInspector(); renderWorldGrid(); drawEditorCanvas();
          toast('Entities cleared from this area');
        } else if (act === 'delete-sec') {
          confirmDialog('Delete this area?', `“${sec.name}” (${D.coordLabel(cx, cy)}) and everything in it will be removed from the world map.`, 'Delete area', () => {
            if (App.project.start && App.project.start.section === key) App.project.start = null;
            delete App.project.sections[key];
            const keys = Object.keys(App.project.sections);
            App.currentSection = keys[0] || null;
            App.selectedEntityId = null;
            markDirty(); renderAll();
            toast('Area deleted');
          }, true);
        }
      });
    });
    box.querySelectorAll('[data-pick-entity]').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.selectedEntityId = btn.dataset.pickEntity;
        renderInspector(); drawEditorCanvas();
      });
    });
  }

  function renderEntityInspector(box, sec, ent) {
    const [ex, ey] = [ent.x, ent.y];
    let html = `<div class="entity-kind-line"><span class="entity-type ${entityTypeClass(ent)}">${entityTypeLabel(ent)}</span><span class="muted small">${D.coordLabel(ex, ey)}</span></div>`;
    if (ent.type === 'npc') {
      html += `<label class="field"><span>NPC name</span><input id="entName" type="text" maxlength="24" value="${esc(ent.name)}"></label>`;
      html += `<label class="field"><span>Sprite style</span><select id="entNpcKind">${D.NPC_STYLES.map((s) => `<option value="${s.id}" ${s.id === ent.kind ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`;
      if (ent.kind === 'shopkeeper') {
        html += `<div class="insp-note">A <strong>Shopkeeper</strong> NPC. A “Z Talk” prompt appears when the hero is next to them; pressing Z / A opens the village shop instead of dialogue.</div>`;
      } else {
        html += `<label class="field"><span>Clue / dialogue</span><textarea id="entText" maxlength="600">${esc(ent.text)}</textarea></label>`;
        html += `<div class="insp-note">A “Z Talk” prompt appears when the hero is next to this NPC. Pressing Z / A opens the dialogue box in-game. Use a blank line to split long clues into pages.</div>`;
      }
    } else if (ent.type === 'rupee') {
      html += `<label class="field"><span>Rupee value</span><select id="entRupeeKind">${D.RUPEE_ORDER.map((k) => `<option value="${k}" ${k === ent.kind ? 'selected' : ''}>${esc(D.RUPEE_KINDS[k].name)} — ${D.RUPEE_KINDS[k].value} rupee${D.RUPEE_KINDS[k].value > 1 ? 's' : ''}</option>`).join('')}</select></label>`;
      html += `<div class="insp-note">Collectible <strong>rupee</strong>. Walk over it in Play Test to add its value to the rupee purse shown in the HUD. Defeated enemies and broken pots scatter rupees too; spend them at shops.</div>`;
    } else if (ent.type === 'shop') {
      html += `<div class="insp-note"><strong>Village Shop</strong>. Talk to the shop stall in Play Test to open the shop panel and spend rupees on hearts, keys, potions and a map charm. Purchases and money reset on a new Play Test.</div>`;
    } else if (ent.type === 'key') {
      html += `<label class="field"><span>Key colour</span><select id="entKeyKind">${D.KEY_ORDER.map((k) => `<option value="${k}" ${k === ent.kind ? 'selected' : ''}>${esc(D.KEYS[k].name)}</option>`).join('')}</select></label>`;
      html += `<div class="insp-note">Walk over this key in Play Test to add it to the hero's keyring. Walking into the matching coloured locked door unlocks it for the rest of the run; keys do not use inventory slots.</div>`;
    } else if (ent.type === 'bosskey') {
      html += `<div class="insp-note">Collectible <strong>Boss Key</strong>. Walk over it in Play Test to add it to the HUD keyring. Carrying it opens matching <strong>Boss Door</strong> blocks with an unlock sound; the key stays on the keyring and opened Boss Doors remain open across rooms for the run until a new Play Test.</div>`;
    } else if (ent.type === 'fireball') {
      html += `<div class="insp-note">Collectible <strong>Magic Fireball</strong>. Walk over it in Play Test to learn the fireball spell and add ${D.FIREBALL_CHARGES} charges to the mana bar (maximum ${D.MANA_MAX}). Press <strong>F</strong>, gamepad <strong>Y</strong> or the <strong>FIRE</strong> button to cast in the direction the hero faces. Casting uses one charge and the fireball damages enemies and bosses until it hits a solid wall.</div>`;
    } else if (ent.type === 'potion') {
      html += `<div class="insp-note">Collectible <strong>Mana Potion</strong>. Walk over it in Play Test to refill the fireball mana bar to its maximum of ${D.MANA_MAX} charges.</div>`;
    } else if (ent.type === 'lantern') {
      html += `<div class="insp-note">Collectible <strong>Lantern</strong>. Walk over it in Play Test to widen the hero's light radius in dark rooms for the rest of the run. It does not use an inventory slot and resets on a new Play Test.</div>`;
    } else if (ent.type === 'compass') {
      html += `<div class="insp-note">Collectible <strong>Magic Compass</strong>. Walk over it in Play Test to show a brief “Secrets found!” message and mark every unopened Treasure Chest, remaining Heart Piece and boss room on the HUD mini-map and world map for the rest of the run. It does not use an inventory slot and resets on a new Play Test.</div>`;
    } else if (ent.type === 'wateringcan') {
      html += `<div class="insp-note">Collectible <strong>Watering Can</strong>. It fills an empty slot in the hero's ${D.INV_SLOTS}-slot inventory. Select the slot, then use the item on a water spring to fill the can and on an apple sapling to grow an apple tree.</div>`;
    } else if (ent.type === 'spring') {
      html += `<div class="insp-note"><strong>Water Spring</strong>. Face it with an empty watering can selected and press the item button to fill the can.</div>`;
    } else if (ent.type === 'sapling') {
      html += `<div class="insp-note"><strong>Apple Sapling</strong>. Water it with a full watering can to grow an apple tree. Collect the apple from the grown tree to store it in an inventory slot; using the apple restores one heart.</div>`;
    } else if (ent.type === 'bow') {
      html += `<div class="insp-note">Collectible <strong>Bow &amp; Arrow</strong>. It fills an empty inventory slot. Select its slot and use the item to fire an arrow in the facing direction with a short cooldown; arrows damage enemies and bosses and stop at solid walls.</div>`;
    } else if (ent.type === 'boomerang') {
      html += `<div class="insp-note">Collectible <strong>Boomerang</strong>. It fills an empty inventory slot. Select its slot and use the item to throw it in the facing direction; it damages and briefly stuns enemies on the way out and back, then returns so it can be thrown again.</div>`;
    } else if (ent.type === 'axe') {
      html += `<div class="insp-note">Collectible <strong>Axe</strong>. It fills an empty inventory slot and is not consumed. Select its slot and use the item while facing a tree or pine tile to chop it down to grass, opening the way.</div>`;
    } else if (ent.type === 'pickaxe') {
      html += `<div class="insp-note">Collectible <strong>Pickaxe</strong>. It fills an empty inventory slot and is not consumed. Select its slot and use the item while facing a boulder tile to shatter it into ground, opening the way.</div>`;
    } else if (ent.type === 'bomb') {
      html += `<div class="insp-note">Collectible <strong>Bomb</strong>. It fills an empty inventory slot and is not consumed. Select its slot and use the item to set a bomb at the hero's feet: it flashes during a short fuse, then bursts with an expanding blast that damages enemies and bosses (including armored knights from any side), smashes pots and shatters <strong>Cracked Wall</strong> blocks into open ground. Broken walls stay open across rooms for the run. Bombs recharge on a short cooldown.</div>`;
    } else if (ent.type === 'switch') {
      html += `<label class="field"><span>Switch colour channel</span><select id="entSwitchColor">${D.KEY_ORDER.map((k) => `<option value="${k}" ${k === ent.kind ? 'selected' : ''}>${esc(D.KEYS[k].name.replace(/ Key$/, ''))}</option>`).join('')}</select></label>`;
      html += `<div class="insp-note">Hit this switch with the <strong>sword</strong>, <strong>arrows</strong> or <strong>fireballs</strong> to toggle it and its click sound. It opens or closes every matching coloured <strong>Drawbridge</strong> block placed from the Structures palette; open bridges stay open across rooms for the run.</div>`;
    } else if (ent.type === 'stoneblock') {
      html += `<div class="insp-note"><strong>Pushable Stone Block</strong>. In Play Test walk into it to push it one tile at a time when the destination tile is free. It blocks the hero, enemies and shots like a solid block. Push it onto a matching coloured <strong>Pressure Plate</strong> to open drawbridges and gates; blocks return to their original positions when a room is exited and returned to, and every block resets on a new Play Test.</div>`;
    } else if (ent.type === 'plate') {
      html += `<label class="field"><span>Plate colour channel</span><select id="entPlateColor">${D.KEY_ORDER.map((k) => `<option value="${k}" ${k === ent.kind ? 'selected' : ''}>${esc(D.KEYS[k].name.replace(/ Key$/, ''))}</option>`).join('')}</select></label>`;
      html += `<div class="insp-note">A coloured <strong>Pressure Plate</strong>. It opens every matching coloured <strong>Drawbridge</strong> block while a <strong>Stone Block</strong> rests on it, and closes them when the block is pushed off. Plate states reset with the room's blocks when a room is exited and returned to, and on a new Play Test.</div>`;
    } else if (ent.type === 'chest') {
      const rw = D.CHEST_REWARDS.indexOf(ent.reward) >= 0 ? ent.reward : 'rupees';
      html += `<label class="field"><span>Chest reward</span><select id="entChestReward">${D.CHEST_REWARDS.map((r) => `<option value="${r}" ${r === rw ? 'selected' : ''}>${esc(chestRewardLabel(r))}</option>`).join('')}</select></label>`;
      html += `<div class="insp-note">A <strong>Treasure Chest</strong>. In Play Test face it and press the sword/talk action to open it with an animation and sound, claiming its reward. Open chests stay open across rooms for the run and reset on a new Play Test.</div>`;
    } else if (ent.type === 'warp') {
      const dest = ent.dest && App.project.sections[ent.dest] ? ent.dest : '';
      html += `<label class="field"><span>Destination area</span><select id="entWarpDest"><option value="" ${dest === '' ? 'selected' : ''}>— Choose an area —</option>${sectionOptions(dest)}</select></label>`;
      html += `<div class="insp-note">A <strong>Warp Stairs</strong> stairway. In Play Test, stepping onto it plays a warp sound, fades out and moves the hero to a free walkable tile near the centre of the chosen area. Warps update visited areas, respect defeated bosses and arena seals, and have a short cooldown so the hero cannot warp straight back.</div>`;
    } else if (ent.type === 'heartpiece') {
      html += `<div class="insp-note">Collectible <strong>Heart Piece</strong>. Collect four of them in Play Test to combine them into a <strong>Heart Container</strong>, permanently adding one extra heart to the hero's maximum health for the run. Collected pieces stay collected across rooms and reset on a new Play Test.</div>`;
    } else if (ent.type === 'enemy') {
      const def = enemyOf(ent) || { category: 'projectile', frontShield: false, ignoresHazards: false, hp: ent.hp || 1, name: 'Unknown enemy', desc: 'Enemy type not recognised — pick a type above to restore it.', speed: 'normal' };
      html += `<label class="field"><span>Enemy type</span><select id="entKind">${enemyOptions(ent.kind)}</select></label>`;
      if (def && def.hpRange) {
        const lo = def.hpRange[0], hi = def.hpRange[1];
        const hpVal = Math.max(lo, Math.min(hi, ent.hp || def.hp));
        const opts = [];
        for (let n = lo; n <= hi; n++) opts.push(`<option value="${n}" ${n === hpVal ? 'selected' : ''}>${n} sword hits</option>`);
        html += `<label class="field"><span>Armor health</span><select id="entEnemyHp">${opts.join('')}</select></label>`;
      }
      const style = def.category === 'flyer' ? 'erratic flying zig-zag' : def.category === 'sword' ? (def.frontShield ? 'sword swings with a front shield' : 'sword swings') : 'projectile shots';
      const defence = def.frontShield ? 'Shield blocks sword hits from the front — flank it or use fireballs, arrows or the boomerang' : (def.ignoresHazards ? 'Ignores floor hazards' : 'No shield');
      const hpText = def.hpRange ? `${def.hpRange[0]}–${def.hpRange[1]} sword hits` : `${def.hp} sword hits`;
      html += `<div class="insp-note"><strong>${esc(def.name)}</strong><br>${esc(def.desc)}<br><br>Attack style: ${style} · ${defence}<br>Health: ${hpText} · Speed: ${def.speed}</div>`;
    } else {
      const def = bossOf(ent) || { name: ent.name || 'Unknown boss', desc: 'Boss type not recognised — pick a type above to restore it.' };
      html += `<label class="field"><span>Boss type</span><select id="entKind">${bossOptions(ent.kind)}</select></label>`;
      html += `<label class="field"><span>Boss name</span><input id="entName" type="text" maxlength="28" value="${esc(ent.name)}"></label>`;
      html += `<label class="field"><span>Sword hits to defeat: <b id="entHpLabel">${ent.hp}</b></span><input id="entHp" type="range" min="3" max="9" step="1" value="${ent.hp}"></label>`;
      html += `<div class="insp-note"><strong>${esc(def.name)}</strong><br>${esc(def.desc)}<br><br>Boss sprites use the same 16×16 pixel grid drawn at 2× size. No shield. A boss stays defeated for the rest of the play session.</div>`;
    }
    html += `<div class="insp-actions"><button class="btn btn-small btn-danger" id="entRemove">Remove ${entityTypeLabel(ent)}</button><button class="btn btn-small" id="entDeselect">Done</button></div>`;
    html += `<div class="insp-section-title">All entities here (${sec.entities.length})</div>`;
    html += '<div class="mini-list">' + sec.entities.map((e) =>
      `<button class="mini-entity ${e.id === ent.id ? 'active' : ''}" data-pick-entity="${esc(e.id)}"><span>${esc(entityLabel(e))} <small class="muted">${D.coordLabel(e.x, e.y)}</small></span><span class="entity-type ${entityTypeClass(e)}">${entityTypeLabel(e)}</span></button>`
    ).join('') + '</div>';
    box.innerHTML = html;

    const syncListLabel = () => {
      const row = box.querySelector(`.mini-entity[data-pick-entity="${ent.id}"] span:first-child`);
      if (row) row.innerHTML = `${esc(entityLabel(ent))} <small class="muted">${D.coordLabel(ent.x, ent.y)}</small>`;
    };

    if (ent.type === 'npc') {
      $('entName').addEventListener('input', (e) => { ent.name = e.target.value || 'Villager'; markDirty(); syncListLabel(); });
      $('entNpcKind').addEventListener('change', (e) => { ent.kind = e.target.value; markDirty(); renderInspector(); drawEditorCanvas(); });
      const textEl = $('entText');
      if (textEl) textEl.addEventListener('input', (e) => { ent.text = e.target.value; markDirty(); });
    } else if (ent.type === 'rupee') {
      $('entRupeeKind').addEventListener('change', (e) => { ent.kind = e.target.value; markDirty(); renderInspector(); drawEditorCanvas(); });
    } else if (ent.type === 'shop') {
      /* Shop stall has no editable fields; behaviour is described above. */
    } else if (ent.type === 'key') {
      $('entKeyKind').addEventListener('change', (e) => { ent.kind = e.target.value; markDirty(); renderInspector(); drawEditorCanvas(); });
    } else if (ent.type === 'switch') {
      $('entSwitchColor').addEventListener('change', (e) => { ent.kind = e.target.value; markDirty(); renderInspector(); drawEditorCanvas(); });
    } else if (ent.type === 'plate') {
      $('entPlateColor').addEventListener('change', (e) => { ent.kind = e.target.value; markDirty(); renderInspector(); drawEditorCanvas(); });
    } else if (ent.type === 'chest') {
      $('entChestReward').addEventListener('change', (e) => {
        ent.reward = D.CHEST_REWARDS.indexOf(e.target.value) >= 0 ? e.target.value : 'rupees';
        markDirty(); renderInspector(); drawEditorCanvas();
      });
    } else if (ent.type === 'warp') {
      $('entWarpDest').addEventListener('change', (e) => {
        const v = e.target.value;
        ent.dest = App.project.sections[v] ? v : '';
        markDirty(); renderInspector(); drawEditorCanvas(); syncListLabel();
      });
    } else if (ent.type === 'fireball' || ent.type === 'potion' || ent.type === 'lantern' || ent.type === 'bosskey' || ent.type === 'compass' || ent.type === 'stoneblock' || ent.type === 'wateringcan' || ent.type === 'spring' || ent.type === 'sapling' || ent.type === 'bow' || ent.type === 'boomerang' || ent.type === 'axe' || ent.type === 'pickaxe' || ent.type === 'bomb' || ent.type === 'heartpiece') {
      /* Object has no editable fields; behaviour is described above. */
    } else if (ent.type === 'enemy') {
      $('entKind').addEventListener('change', (e) => {
        ent.kind = e.target.value;
        const nd = D.ENEMIES[ent.kind];
        if (nd && nd.hpRange) ent.hp = Math.max(nd.hpRange[0], Math.min(nd.hpRange[1], ent.hp || nd.hp));
        else delete ent.hp;
        markDirty(); renderInspector(); drawEditorCanvas();
      });
      const hpSel = $('entEnemyHp');
      if (hpSel) hpSel.addEventListener('change', (e) => {
        const nd = D.ENEMIES[ent.kind];
        if (nd && nd.hpRange) ent.hp = Math.max(nd.hpRange[0], Math.min(nd.hpRange[1], parseInt(e.target.value, 10) || nd.hp));
        markDirty(); drawEditorCanvas();
      });
    } else {
      $('entKind').addEventListener('change', (e) => {
        const oldName = (bossOf(ent) || {}).name;
        ent.kind = e.target.value;
        const nd = D.BOSSES[ent.kind];
        if (!ent.name || ent.name === oldName) ent.name = nd.name;
        ent.hp = nd.hp;
        markDirty(); renderInspector(); drawEditorCanvas();
      });
      $('entName').addEventListener('input', (e) => { ent.name = e.target.value || (bossOf(ent) || {}).name || 'Boss'; markDirty(); syncListLabel(); });
      $('entHp').addEventListener('input', (e) => {
        ent.hp = Math.max(3, Math.min(9, parseInt(e.target.value, 10) || 5));
        $('entHpLabel').textContent = ent.hp;
        markDirty();
      });
    }
    $('entRemove').addEventListener('click', () => {
      sec.entities = sec.entities.filter((x) => x.id !== ent.id);
      App.selectedEntityId = null;
      markDirty(); renderInspector(); renderWorldGrid(); drawEditorCanvas();
      toast(`${entityTypeLabel(ent)} removed`);
    });
    $('entDeselect').addEventListener('click', () => {
      App.selectedEntityId = null;
      renderInspector(); drawEditorCanvas();
    });
    box.querySelectorAll('[data-pick-entity]').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.selectedEntityId = btn.dataset.pickEntity;
        renderInspector(); drawEditorCanvas();
      });
    });
  }

  /* ------------------------------------------------------- editor canvas */
  function drawNoSection(g) {
    g.fillStyle = '#171331'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#1c1740';
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) if ((x + y) % 2 === 0) g.fillRect(x * 16, y * 16, 16, 16);
    g.fillStyle = '#ffe27a';
    g.font = 'bold 12px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('NO AREA SELECTED', 128, 84);
    g.fillStyle = '#cfc6f5'; g.font = 'bold 9px monospace';
    g.fillText('PICK A SQUARE ON THE WORLD MAP', 128, 104);
    g.fillStyle = '#8f83c9'; g.font = '8px monospace';
    g.fillText('TO CREATE OR EDIT A SECTION', 128, 118);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }
  function corners(g, x, y, color, len) {
    len = len || 5;
    g.strokeStyle = color; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 0.5, y + len); g.lineTo(x + 0.5, y + 0.5); g.lineTo(x + len, y + 0.5);
    g.moveTo(x + 15.5 - len, y + 0.5); g.lineTo(x + 15.5, y + 0.5); g.lineTo(x + 15.5, y + len);
    g.moveTo(x + 0.5, y + 15.5 - len); g.lineTo(x + 0.5, y + 15.5); g.lineTo(x + len, y + 15.5);
    g.moveTo(x + 15.5 - len, y + 15.5); g.lineTo(x + 15.5, y + 15.5); g.lineTo(x + 15.5, y + 15.5 - len);
    g.stroke();
  }
  function drawEntityMarker(g, e, frame) {
    let img;
    try {
      if (e.type === 'npc') img = Sp.getFrame('npc:' + e.kind, frame % 2);
      else if (e.type === 'key') img = Sp.getFrame('key:' + e.kind, frame % 2);
      else if (e.type === 'rupee') img = Sp.getFrame('rupee:' + e.kind, frame % 2);
      else if (e.type === 'shop') img = Sp.getFrame('shop', frame % 2);
      else if (e.type === 'fireball' || e.type === 'potion' || e.type === 'lantern' || e.type === 'bosskey' || e.type === 'compass') img = Sp.getFrame(e.type, frame % 2);
      else if (e.type === 'wateringcan' || e.type === 'spring' || e.type === 'sapling' || e.type === 'bow' || e.type === 'boomerang' || e.type === 'axe' || e.type === 'pickaxe' || e.type === 'bomb') img = Sp.getFrame(e.type, frame % 4);
      else if (e.type === 'switch') img = Sp.getFrame('switch:' + e.kind, 0);
      else if (e.type === 'stoneblock') img = Sp.getFrame('stoneblock', 0);
      else if (e.type === 'plate') img = Sp.getFrame('plate:' + (D.KEYS[e.kind] ? e.kind : 'red'), 0);
      else if (e.type === 'chest') img = Sp.getFrame('chest', frame % 2);
      else if (e.type === 'warp') img = Sp.getFrame('warp', frame % 2);
      else if (e.type === 'heartpiece') img = Sp.getFrame('heartpiece', frame % 2);
      else img = Sp.getFrame(e.kind, frame, { scale: 1 });
    } catch (err) { return; }
    g.drawImage(img, e.x * 16, e.y * 16);
  }
  function drawEditorCanvas() {
    const cv = $('editorCanvas');
    if (!cv) return;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 256, 192);
    const sec = getSec();
    if (!sec) { drawNoSection(g); return; }
    const t = Date.now();
    const frame = Math.floor(t / 190) % 4;
    for (let r = 0; r < C.ROWS; r++) {
      for (let c = 0; c < C.COLS; c++) {
        const id = sec.tiles[r * C.COLS + c] || 'grass';
        g.drawImage(T.getImage(id, App.project, frame), c * 16, r * 16);
      }
    }
    T.drawTileShadows(g, App.project, sec.tiles, C.COLS, C.ROWS, frame);
    if (App.gridOn) {
      g.strokeStyle = 'rgba(255,255,255,0.10)';
      g.lineWidth = 1;
      g.beginPath();
      for (let c = 1; c < C.COLS; c++) { g.moveTo(c * 16 + 0.5, 0); g.lineTo(c * 16 + 0.5, 192); }
      for (let r = 1; r < C.ROWS; r++) { g.moveTo(0, r * 16 + 0.5); g.lineTo(256, r * 16 + 0.5); }
      g.stroke();
    }
    // hero start marker
    if (App.project.start && App.project.start.section === App.currentSection) {
      const s = App.project.start;
      g.drawImage(Sp.getFrame('hero:down', frame), s.x * 16, s.y * 16);
      corners(g, s.x * 16, s.y * 16, '#ffcf4a', 5);
      g.fillStyle = '#ffcf4a'; g.fillRect(s.x * 16 + 12, s.y * 16 + 1, 3, 3);
      g.fillStyle = '#2a1a00'; g.fillRect(s.x * 16 + 13, s.y * 16 + 2, 1, 1);
    }
    // entities
    sec.entities.forEach((e) => {
      drawEntityMarker(g, e, frame);
      if (e.type === 'boss') {
        g.strokeStyle = 'rgba(255,92,110,0.8)'; g.lineWidth = 1;
        g.strokeRect(e.x * 16 + 0.5, e.y * 16 + 0.5, 15, 15);
        g.fillStyle = '#ff5c6e'; g.fillRect(e.x * 16 + 11, e.y * 16 + 1, 4, 3);
        g.fillStyle = '#ffd0d6'; g.fillRect(e.x * 16 + 11, e.y * 16 + 1, 1, 1); g.fillRect(e.x * 16 + 14, e.y * 16 + 1, 1, 1);
      }
    });
    const sel = sec.entities.find((e) => e.id === App.selectedEntityId);
    if (sel) {
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(sel.x * 16, sel.y * 16, 16, 16);
      corners(g, sel.x * 16, sel.y * 16, '#ffffff', 5);
    }
    if (App.hoverCell) {
      const hc = App.hoverCell;
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1;
      g.strokeRect(hc.c * 16 + 0.5, hc.r * 16 + 0.5, 15, 15);
    }
  }
  function refreshEditorAnimation() {
    if (App.activeTab === 'build') {
      const overlay = $('gameOverlay');
      if (!overlay || overlay.classList.contains('hidden')) drawEditorCanvas();
    }
  }

  /* -------------------------------------------------------- hover status */
  function updateHoverInfo(cell) {
    const el = $('hoverInfo');
    if (!el) return;
    const sec = getSec();
    if (!sec) { el.textContent = 'No section selected'; return; }
    const [cx, cy] = coordsOfKey(App.currentSection);
    if (!cell) { el.textContent = `Editing ${D.coordLabel(cx, cy)} · ${sec.name}`; return; }
    const id = sec.tiles[cell.r * C.COLS + cell.c];
    const def = T.getDef(id, App.project);
    const ent = entityAtCell(sec, cell.c, cell.r);
    const bits = [`${D.coordLabel(cell.c, cell.r)} · ${def.name}`];
    if (def.solid) bits.push('solid'); else bits.push('walkable');
    if (def.liquid) bits.push('liquid');
    if (def.hazard) bits.push('hazard');
    if (ent) bits.push(`${entityTypeLabel(ent)}: ${entityLabel(ent)}`);
    if (App.project.start && App.project.start.section === App.currentSection && App.project.start.x === cell.c && App.project.start.y === cell.r) bits.push('Hero start');
    el.textContent = bits.join(' · ');
  }

  /* ------------------------------------------------------ canvas pointer */
  function cellFromEvent(ev) {
    const cv = $('editorCanvas');
    const rect = cv.getBoundingClientRect();
    let x = (ev.clientX - rect.left) / rect.width * 256;
    let y = (ev.clientY - rect.top) / rect.height * 192;
    let c = Math.floor(x / 16), r = Math.floor(y / 16);
    return { c: D.clamp(c, 0, C.COLS - 1), r: D.clamp(r, 0, C.ROWS - 1) };
  }
  function ensureWalkableForEntity(sec, c, r, prefer) {
    const id = sec.tiles[r * C.COLS + c];
    const def = T.getDef(id, App.project);
    if (def.solid || def.hazard) {
      sec.tiles[r * C.COLS + c] = prefer || 'grass';
      return true;
    }
    return false;
  }
  function floodFill(sec, c, r, target, replacement) {
    if (target === replacement) return;
    const idx0 = r * C.COLS + c;
    if (sec.tiles[idx0] !== target) return;
    const stack = [idx0];
    const seen = new Set();
    while (stack.length) {
      const i = stack.pop();
      if (seen.has(i)) continue;
      seen.add(i);
      if (sec.tiles[i] !== target) continue;
      sec.tiles[i] = replacement;
      const cx = i % C.COLS, cy = Math.floor(i / C.COLS);
      if (cx > 0) stack.push(i - 1);
      if (cx < C.COLS - 1) stack.push(i + 1);
      if (cy > 0) stack.push(i - C.COLS);
      if (cy < C.ROWS - 1) stack.push(i + C.COLS);
    }
  }
  function placeEntityAt(c, r) {
    const sec = getSec();
    if (!sec) return;
    const type = App.entityType;
    if (type === 'start') {
      const cleared = ensureWalkableForEntity(sec, c, r, 'path');
      App.project.start = { section: App.currentSection, x: c, y: r };
      App.tool = 'inspect';
      App.selectedEntityId = null;
      markDirty(); updateToolUI(); renderWorldGrid(); renderInspector(); drawEditorCanvas();
      toast(cleared ? 'Hero start set (cleared a solid block underneath)' : 'Hero start moved to ' + D.coordLabel(c, r));
      return;
    }
    const existing = entityAtCell(sec, c, r);
    if (existing) {
      App.selectedEntityId = existing.id;
      App.tool = 'inspect';
      updateToolUI(); renderInspector(); drawEditorCanvas();
      toast('Selected the entity already on this cell');
      return;
    }
    const cleared = ensureWalkableForEntity(sec, c, r, 'grass');
    let ent;
    if (type === 'key') {
      ent = { id: uid('e'), type: 'key', x: c, y: r, kind: 'red' };
    } else if (type === 'bosskey') {
      ent = { id: uid('e'), type: 'bosskey', x: c, y: r };
    } else if (type === 'rupee') {
      ent = { id: uid('e'), type: 'rupee', x: c, y: r, kind: 'green' };
    } else if (type === 'shop') {
      ent = { id: uid('e'), type: 'shop', x: c, y: r };
    } else if (type === 'shopkeeper') {
      ent = { id: uid('e'), type: 'npc', x: c, y: r, kind: 'shopkeeper', name: 'Shopkeeper', text: 'Welcome to my shop!' };
    } else if (type === 'fireball') {
      ent = { id: uid('e'), type: 'fireball', x: c, y: r };
    } else if (type === 'potion') {
      ent = { id: uid('e'), type: 'potion', x: c, y: r };
    } else if (type === 'lantern') {
      ent = { id: uid('e'), type: 'lantern', x: c, y: r };
    } else if (type === 'compass') {
      ent = { id: uid('e'), type: 'compass', x: c, y: r };
    } else if (type === 'wateringcan') {
      ent = { id: uid('e'), type: 'wateringcan', x: c, y: r };
    } else if (type === 'spring') {
      ent = { id: uid('e'), type: 'spring', x: c, y: r };
    } else if (type === 'sapling') {
      ent = { id: uid('e'), type: 'sapling', x: c, y: r };
    } else if (type === 'bow') {
      ent = { id: uid('e'), type: 'bow', x: c, y: r };
    } else if (type === 'boomerang') {
      ent = { id: uid('e'), type: 'boomerang', x: c, y: r };
    } else if (type === 'axe') {
      ent = { id: uid('e'), type: 'axe', x: c, y: r };
    } else if (type === 'pickaxe') {
      ent = { id: uid('e'), type: 'pickaxe', x: c, y: r };
    } else if (type === 'bomb') {
      ent = { id: uid('e'), type: 'bomb', x: c, y: r };
    } else if (type === 'switch') {
      ent = { id: uid('e'), type: 'switch', x: c, y: r, kind: 'red' };
    } else if (type === 'stoneblock') {
      ent = { id: uid('e'), type: 'stoneblock', x: c, y: r };
    } else if (type === 'plate') {
      ent = { id: uid('e'), type: 'plate', x: c, y: r, kind: 'red' };
    } else if (type === 'chest') {
      ent = { id: uid('e'), type: 'chest', x: c, y: r, reward: 'rupees' };
    } else if (type === 'warp') {
      const keys = Object.keys(App.project.sections);
      const dest = keys.find((k) => k !== App.currentSection) || App.currentSection || '';
      ent = { id: uid('e'), type: 'warp', x: c, y: r, dest };
    } else if (type === 'heartpiece') {
      ent = { id: uid('e'), type: 'heartpiece', x: c, y: r };
    } else if (type === 'npc') {
      ent = { id: uid('e'), type: 'npc', x: c, y: r, kind: 'elder', name: 'Villager', text: 'Share a clue with the hero here!' };
    } else if (type === 'sword') {
      ent = { id: uid('e'), type: 'enemy', x: c, y: r, kind: 'stalfos' };
    } else if (type === 'shooter') {
      ent = { id: uid('e'), type: 'enemy', x: c, y: r, kind: 'octorok' };
    } else if (type === 'bat') {
      ent = { id: uid('e'), type: 'enemy', x: c, y: r, kind: 'bat' };
    } else if (type === 'armoredknight') {
      ent = { id: uid('e'), type: 'enemy', x: c, y: r, kind: 'armoredknight', hp: 3 };
    } else {
      const def = D.BOSSES.ironknight;
      ent = { id: uid('e'), type: 'boss', x: c, y: r, kind: 'ironknight', name: def.name, hp: def.hp };
    }
    sec.entities.push(ent);
    App.selectedEntityId = ent.id;
    App.tool = 'inspect';
    markDirty(); updateToolUI(); renderWorldGrid(); renderInspector(); drawEditorCanvas();
    toast(cleared ? 'Placed — cleared a solid block underneath. Edit it in the Inspector.' : 'Placed — edit it in the Inspector');
    if (window.innerWidth <= 1060) {
      setTimeout(() => { const insp = $('inspector'); if (insp) insp.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80);
    }
  }
  function applyPaint(c, r, mode) {
    const sec = getSec();
    if (!sec) return;
    const i = r * C.COLS + c;
    if (mode === 'paint') {
      if (sec.tiles[i] === App.currentBlock) return;
      sec.tiles[i] = App.currentBlock;
      markDirty(); drawEditorCanvas(); updateHoverInfo({ c, r });
    } else if (mode === 'erase') {
      if (sec.tiles[i] === 'grass') return;
      sec.tiles[i] = 'grass';
      markDirty(); drawEditorCanvas(); updateHoverInfo({ c, r });
    }
  }

  function bindCanvas() {
    const cv = $('editorCanvas');
    cv.addEventListener('pointerdown', (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      const sec = getSec();
      const { c, r } = cellFromEvent(ev);
      App.hoverCell = { c, r };
      updateHoverInfo(App.hoverCell);
      if (!sec) {
        toast('Pick a square on the World Map to create or edit an area');
        return;
      }
      ev.preventDefault();
      try { cv.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
      updateHoverInfo(App.hoverCell);
      if (App.tool === 'inspect') {
        const ent = entityAtCell(sec, c, r);
        App.selectedEntityId = ent ? ent.id : null;
        renderInspector(); drawEditorCanvas();
        return;
      }
      if (App.tool === 'pick') {
        const id = sec.tiles[r * C.COLS + c] || 'grass';
        App.currentBlock = id;
        const def = T.getDef(id, App.project);
        App.paletteCat = def.custom ? 'custom' : def.cat;
        App.paletteSearch = '';
        $('blockSearch').value = '';
        App.tool = 'paint';
        updateToolUI(); renderPalette(); renderInspector(); drawEditorCanvas();
        toast('Picked ' + def.name + ' — now painting');
        return;
      }
      if (App.tool === 'fill') {
        const target = sec.tiles[r * C.COLS + c];
        floodFill(sec, c, r, target, App.currentBlock);
        markDirty(); drawEditorCanvas(); updateHoverInfo(App.hoverCell);
        return;
      }
      if (App.tool === 'entity') {
        placeEntityAt(c, r);
        return;
      }
      // paint / erase drag
      App._drag = { id: ev.pointerId, mode: App.tool, lastC: c, lastR: r };
      applyPaint(c, r, App.tool);
    });
    cv.addEventListener('pointermove', (ev) => {
      const { c, r } = cellFromEvent(ev);
      const changedHover = !App.hoverCell || App.hoverCell.c !== c || App.hoverCell.r !== r;
      App.hoverCell = { c, r };
      updateHoverInfo(App.hoverCell);
      if (App._drag && App._drag.id === ev.pointerId) {
        if (App._drag.lastC !== c || App._drag.lastR !== r) {
          App._drag.lastC = c; App._drag.lastR = r;
          applyPaint(c, r, App._drag.mode);
        }
      } else if (changedHover) {
        drawEditorCanvas();
      }
    });
    const endDrag = (ev) => {
      if (App._drag && (ev.pointerId === undefined || App._drag.id === ev.pointerId)) App._drag = null;
    };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('pointerleave', () => {
      if (!App._drag) { App.hoverCell = null; updateHoverInfo(null); drawEditorCanvas(); }
    });
  }

  /* -------------------------------------------------------- world click */
  function bindWorld() {
    $('worldGrid').addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-sec]');
      if (!btn) return;
      selectSection(btn.dataset.sec, true);
    });
    $('blockSearch').addEventListener('input', (ev) => {
      App.paletteSearch = ev.target.value || '';
      renderPalette();
    });
    $('paletteCats').addEventListener('click', (ev) => {
      const chip = ev.target.closest('[data-cat]');
      if (!chip) return;
      App.paletteCat = chip.dataset.cat;
      renderPalette();
    });
    $('paletteGrid').addEventListener('click', (ev) => {
      const item = ev.target.closest('[data-block]');
      if (!item) return;
      App.currentBlock = item.dataset.block;
      renderPalette();
      if (App.tool === 'inspect' || App.tool === 'entity') {
        App.tool = 'paint'; updateToolUI();
      }
      renderInspector();
      if (AU()) Au.playSfxById(App.project, 'menu');
    });
    $('blockInfo').addEventListener('click', (ev) => {
      const b = ev.target.closest('#editCustomFromPalette');
      if (!b) return;
      const def = T.getDef(App.currentBlock, App.project);
      if (def.custom) App.openCustomSlot(def.slot);
    });
    $('gridToggle').addEventListener('change', (ev) => {
      App.gridOn = !!ev.target.checked;
      drawEditorCanvas();
    });
  }

  function selectSection(key, create) {
    if (!App.project.sections[key]) {
      if (!create) { App.currentSection = null; return false; }
      const [cx, cy] = coordsOfKey(key);
      const tuneId = App.project.tunes[0] ? App.project.tunes[0].id : 'overworld';
      App.project.sections[key] = {
        name: 'Area ' + D.coordLabel(cx, cy),
        music: tuneId,
        tiles: D.blankTiles('grass'),
        entities: [],
        sealArena: true,
        dark: false,
        weather: 'none'
      };
      App.currentSection = key;
      App.selectedEntityId = null;
      if (App.tool === 'entity') App.tool = 'inspect';
      markDirty(); updateToolUI(); renderWorldGrid(); renderInspector(); drawEditorCanvas();
      toast(`Created new area ${D.coordLabel(cx, cy)} — rename it and pick its music in the Inspector`);
      return true;
    }
    App.currentSection = key;
    App.selectedEntityId = null;
    if (App.tool === 'entity') App.tool = 'inspect';
    updateToolUI(); renderWorldGrid(); renderInspector(); drawEditorCanvas();
    return true;
  }

  function bindToolbar() {
    $('toolbar').addEventListener('click', (ev) => {
      const tb = ev.target.closest('[data-tool]');
      if (tb) {
        App.tool = tb.dataset.tool;
        updateToolUI(); drawEditorCanvas();
        return;
      }
      const eb = ev.target.closest('[data-entity]');
      if (eb) {
        App.tool = 'entity';
        App.entityType = eb.dataset.entity;
        App.selectedEntityId = null;
        updateToolUI(); renderInspector(); drawEditorCanvas();
      }
    });
  }

  /* --------------------------------------------------------------- tabs */
  function switchTab(name) {
    if (App.activeTab === name) return;
    if (App.activeTab === 'music' && SGB.Studio && SGB.Studio.stopTunePlayback) SGB.Studio.stopTunePlayback();
    App.activeTab = name;
    document.querySelectorAll('#tabBar .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    if (name === 'build') {
      renderWorldGrid(); renderPalette(); renderInspector(); drawEditorCanvas();
    }
    if (SGB.Studio && SGB.Studio.onShow) SGB.Studio.onShow(name);
    if (window.innerWidth <= 1060) {
      const main = $('main');
      if (main && main.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  App.switchTab = switchTab;

  function bindTabs() {
    $('tabBar').addEventListener('click', (ev) => {
      const tab = ev.target.closest('.tab');
      if (tab) switchTab(tab.dataset.tab);
    });
  }

  /* ------------------------------------------------------- project I/O */
  function downloadBackup() {
    try {
      const blob = new Blob([JSON.stringify(App.project, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (SGB.ROM.safeFilename(App.project.title) + '-backup.json');
      document.body.appendChild(a); a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
      toast('Backup file downloaded');
    } catch (err) { toast('Could not build backup file'); }
  }
  function replaceProject(proj, message, persistNow) {
    App.project = proj;
    const keys = Object.keys(proj.sections);
    App.currentSection = proj.start && proj.sections[proj.start.section] ? proj.start.section : (keys[0] || null);
    App.selectedEntityId = null;
    App.tool = 'inspect'; App.entityType = 'npc';
    App.currentBlock = 'grass'; App.paletteCat = 'all'; App.paletteSearch = ''; App.gridOn = true;
    App._drag = null; App.hoverCell = null;
    $('blockSearch').value = '';
    if (SGB.Studio && SGB.Studio.stopTunePlayback) SGB.Studio.stopTunePlayback();
    if (SGB.Studio && SGB.Studio.onProjectReplaced) SGB.Studio.onProjectReplaced();
    App.dirty = true;
    if (persistNow) persistProject();
    renderAll();
    if (message) toast(message);
  }
  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        const proj = D.normalizeProject(raw);
        if (!proj) throw new Error('bad project');
        replaceProject(proj, 'Backup imported — check your areas and music', true);
      } catch (err) {
        toast('Could not import that file — is it a project backup JSON?', 3000);
      }
      $('fileInput').value = '';
    };
    reader.onerror = () => { toast('Could not read that file'); $('fileInput').value = ''; };
    reader.readAsText(file);
  }
  function bindTopbar() {
    $('projectTitle').addEventListener('input', (ev) => {
      App.project.title = ev.target.value.slice(0, 40) || 'Untitled Adventure';
      markDirty();
      document.title = (ev.target.value || 'SNES Game Builder') + ' — SNES Game Builder';
    });
    $('saveBtn').addEventListener('click', saveManual);
    $('playBtn').addEventListener('click', () => {
      if (SGB.Studio && SGB.Studio.stopTunePlayback) SGB.Studio.stopTunePlayback();
      const selected = App.currentSection && App.project.sections[App.currentSection] ? App.currentSection : null;
      SGB.Game.open(App.project, { startSection: selected, onClose: () => { renderAll(); } });
    });
    $('romBtn').addEventListener('click', () => {
      try {
        const info = SGB.ROM.exportProject(App.project);
        showModal({
          title: 'SNES ROM exported',
          html: `<p class="modal-text"><strong>${esc(info.filename)}</strong> has been created and downloaded (${Math.round(info.bytes / 1024)} KB).</p>
            <div class="rom-facts">
              <div><span>Format</span><b>LoROM .sfc cartridge</b></div>
              <div><span>Start area</span><b>${esc(info.section || 'No area')}</b></div>
              <div><span>Compiled areas</span><b>${info.sections || 1} playable area${(info.sections || 1) === 1 ? '' : 's'}</b></div>
              <div><span>Graphics</span><b>${info.uniqueTiles} background + ${info.spriteTiles || 0} sprite tiles · 8 palettes</b></div>
              <div><span>Music</span><b>${info.music ? info.music + ' SPC700 tune' + (info.music === 1 ? '' : 's') : 'No tunes'}</b></div>
              <div><span>Checksum</span><b>$${info.checksum.toString(16).toUpperCase().padStart(4, '0')}</b></div>
            </div>
            <p class="modal-text"><a class="btn btn-save rom-download-link" href="${esc(info.downloadUrl || '#')}" download="${esc(info.filename)}">Download ${esc(info.filename)} again</a></p>
            <p class="modal-text muted">This is a real SNES ROM with a valid header, checksum, 65816 game code and SPC700 music + sound effect engine. It boots to your starting area: <strong>D-pad / arrow keys</strong> move the hero, <strong>B</strong> (or <strong>Y</strong>) swings the sword and talks to NPCs, <strong>A</strong> holds the shield, <strong>L / R</strong> moves the highlighted inventory slot, <strong>X</strong> uses the highlighted item, <strong>Y</strong> casts a fireball once the spell is picked up, <strong>Select</strong> opens the World Map and <strong>Start</strong> opens the Journal. Keys you find or buy show on the HUD keyring and open matching coloured locked doors. The HUD always shows hearts, the fireball spell and mana stock, the 4-slot inventory belt with the selected slot highlighted, the rupee counter and the room name; a speech bubble appears above a nearby NPC with a <strong>B/Y TALK TO</strong> prompt and an <strong>EXIT</strong> prompt appears near open edges. Pickups include rupees, heart pieces, the fireball spell, mana potions and inventory tools — when the belt is full, picking up a new item drops the first slot item at that spot. Enemies play a hit sound and bounce back when struck, and each room plays its assigned tune. Major pickups pause the action with a gold-trimmed item-get fanfare panel and a short jingle (**A** or **B** continues), and the boomerang always homes back to the hero. Step off an open edge to enter the connected area; NPCs open multi-page dialogue, enemies chase and shoot, and the sword, beam, fireball, arrows, boomerang, bomb, shield and tool items work with the joypad. Import the newly exported file (a fresh library entry, not the old copy) into your emulator to play it.</p>`,
          buttons: [{ label: 'Great!', cls: 'btn-play' }]
        });
      } catch (err) {
        toast('ROM export failed: ' + (err && err.message ? err.message : 'unknown error'), 4000);
      }
    });
    $('projectMenuBtn').addEventListener('click', (ev) => {
      ev.stopPropagation();
      const m = $('projectMenu');
      const open = m.classList.toggle('hidden') === false;
      $('projectMenuBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $('projectMenu').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-menu]');
      if (!b) return;
      $('projectMenu').classList.add('hidden');
      $('projectMenuBtn').setAttribute('aria-expanded', 'false');
      const act = b.dataset.menu;
      if (act === 'download') downloadBackup();
      else if (act === 'import') $('fileInput').click();
      else if (act === 'demo') {
        confirmDialog('Load the demo adventure?', 'This replaces your current project with the 8-section demo world “The Ember Crown”, including NPC clues, enemies, two bosses and five tunes.', 'Load Demo', () => {
          if (App.dirty) persistProject();
          replaceProject(D.defaultDemoProject(), 'Demo adventure loaded', true);
        }, true);
      } else if (act === 'new') {
        confirmDialog('Start a new project?', 'This replaces your current project with a fresh, empty world map. Download a backup first if you want to keep your work.', 'New Project', () => {
          const p = D.makeStarterProject('My SNES Adventure');
          replaceProject(p, 'New project started — your first area is ready to build', true);
        }, true);
      }
    });
    document.addEventListener('pointerdown', (ev) => {
      if (!ev.target.closest('.menu-wrap')) {
        $('projectMenu').classList.add('hidden');
        $('projectMenuBtn').setAttribute('aria-expanded', 'false');
      }
    });
    $('fileInput').addEventListener('change', (ev) => {
      if (ev.target.files && ev.target.files[0]) handleImportFile(ev.target.files[0]);
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && modalCloseCb) { closeModal(); }
    });
    window.addEventListener('pagehide', () => { if (App.dirty && App.project) persistProject(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && App.dirty && App.project) persistProject();
    });
  }

  function updateTitleUI() {
    $('projectTitle').value = App.project.title;
    document.title = App.project.title + ' — SNES Game Builder';
  }
  function renderAll() {
    updateTitleUI();
    renderWorldGrid();
    renderPalette();
    renderInspector();
    updateToolUI();
    drawEditorCanvas();
    if (!App.dirty) setSaveState(App._saveTime ? ('Saved on this device · ' + App._saveTime) : 'All changes saved', 'saved');
  }
  App.renderAll = renderAll;
  App.renderPalette = renderPalette;
  App.renderInspector = renderInspector;
  App.drawEditorCanvas = drawEditorCanvas;
  App.useBlockAndReturn = function (id) {
    App.currentBlock = id;
    const def = T.getDef(id, App.project);
    App.paletteCat = def.custom ? 'custom' : def.cat;
    App.paletteSearch = '';
    $('blockSearch').value = '';
    App.tool = 'paint';
    App.selectedEntityId = null;
    switchTab('build');
    renderPalette(); renderInspector(); updateToolUI(); drawEditorCanvas();
    toast(`“${def.name}” selected — tap the map to paint it`);
  };
  App.openCustomSlot = function (slot) {
    switchTab('blocks');
    if (SGB.Studio && SGB.Studio.openCustomSlot) SGB.Studio.openCustomSlot(slot);
  };
  App.onTunesChanged = function () {
    renderWorldGrid();
    if (App.activeTab === 'build') { renderInspector(); }
  };
  App.refreshBuildIfVisible = function () {
    if (App.activeTab === 'build') { renderWorldGrid(); renderPalette(); renderInspector(); drawEditorCanvas(); }
  };
  App.refreshAfterStudioChange = function () {
    renderPalette();
    if (App.activeTab === 'build') drawEditorCanvas();
  };

  function AU() { return Au && Au.ctx; }

  /* --------------------------------------------------------------- init */
  function init() {
    let restored = false;
    let proj = null;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        proj = D.normalizeProject(parsed);
        if (proj && Object.keys(proj.sections).length) restored = true;
      }
    } catch (err) { proj = null; }
    if (!proj) proj = D.defaultDemoProject();
    App.project = proj;
    const keys = Object.keys(proj.sections);
    App.currentSection = proj.start && proj.sections[proj.start.section] ? proj.start.section : (keys[0] || null);
    App.activeTab = 'build';
    App.dirty = false;

    bindTopbar();
    bindTabs();
    bindWorld();
    bindToolbar();
    bindCanvas();
    document.querySelectorAll('#inspector').forEach((el) => { /* inspector events are wired per render */ });
    Au.onStep = null;

    // unlock audio on first gesture
    const unlock = () => { Au.unlock(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    if (SGB.Studio && SGB.Studio.init) SGB.Studio.init();
    renderAll();
    App._saveTime = nowTime();
    if (restored) { setSaveState('Restored saved project', 'saved'); toast('Restored your saved project from this device'); }
    else { setSaveState('All changes saved', 'saved'); }

    // gentle animation refresh for animated tiles and sprite markers in the editor
    App._animTimer = setInterval(refreshEditorAnimation, 190);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

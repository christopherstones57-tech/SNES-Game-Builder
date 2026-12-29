/* SNES Game Builder — Play Test game engine
   Top-down Zelda-style action: sword, shield, NPC clues, sword/shooter enemies, bosses, pickups,
   visited-areas world map, per-section music and SFX. Logical resolution 256x224 (16x16 tiles). */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};
  const C = SGB.CONST, D = SGB.Data, T = SGB.Tiles, Sp = SGB.Sprites, Au = SGB.Audio, PF = SGB.PixelFont;
  const $ = (id) => document.getElementById(id);
  const W = 256, PH = 192, HUD = 32, H = 224;

  const COLORS = {
    hudBg: '#15102e', hudLine: '#ffcf4a', hudDim: '#8f83c8', gold: '#ffe27a', cyan: '#8fe0ff',
    white: '#ffffff', danger: '#ff5c6e', teal: '#4be0c0'
  };

  const G = {
    running: false, project: null, opts: null, ctx: null, canvas: null, raf: 0, lastTs: 0, time: 0,
    sectionKey: null, section: null, transition: 0, testSectionKey: null,
    player: null, npcs: [], shops: [], enemies: [], projectiles: [], particles: [], pickups: [], defeatFx: [],
    activeBoss: null, arenaSealed: false, dialogue: null, mapOpen: false, dead: false, msgOpen: false,
    visited: new Set(), defeatedBosses: new Set(), pendingMusicResume: false, thumbCache: new Map(),
    keys: {}, openDoors: new Set(), takenKeys: new Set(), keyPickups: [], doorBumpAt: -10, hasBossKey: false, bossDoorHint: null, bossDoorHintAt: -10,
    hasCompass: false,
    rupees: 0, hasMapCharm: false, rupeePickups: [], rupeeDrops: [], takenRupees: new Set(),
    shopOpen: false, shopSel: 0, shopPadPrev: { up: false, down: false },
    hasFireball: false, hasLantern: false, mana: 0, spellPickups: [], takenPickups: new Set(), fireballs: [], fireballCooldown: 0, castDeniedAt: -10, _fireBtnCan: null, bowCooldown: 0, arrows: [], boomerangActive: null, bombs: [], blasts: [], bombCooldown: 0, swordBeams: [],
    inventory: [], invSlot: 0, invSeq: 0, itemPickups: [], springs: [], saplings: [], takenItems: new Set(), grownTrees: new Set(), harvestedApples: new Set(), invFullMsgAt: -10, itemDeniedAt: -10, _invEls: null, _itemBtnCan: null, clearedTiles: new Map(), switches: [], switchState: { red: false, blue: false, green: false, yellow: false },
    blocks: [], plates: [], blockPositions: new Map(), plateState: { red: false, blue: false, green: false, yellow: false },
    chests: [], openedChests: new Set(),
    warps: [], warpCooldown: 0, warpFade: null, warpOnUid: null,
    journal: { clues: [], keysFound: {}, doorsOpened: [] }, journalOpen: false, journalTab: 'quests', journalSel: 0,
    heartPieces: 0, heartPickups: [], takenHeartPieces: new Set(),
    runStats: { heartPieces: 0 }, foundItems: new Set(),
    titleOpen: false, runInProgress: false, runFinished: false, runProject: null, pendingStartSection: null, titleFocus: 0,
    titlePadPrev: { up: false, down: false },
    endingOpen: false, endingCelebrating: false, celebrationTimer: 0, confettiTimer: 0, endingFocus: 0,
    endingPadPrev: { up: false, down: false }, _celebrationToasted: false,
    itemGet: null, itemGetQueue: [],
    miniMapMode: 1, miniMapCache: new Map(),
    keyHeld: new Set(), touchHeld: new Set(), touchDir: { x: 0, y: 0 },
    pad: { connected: false, id: '', x: 0, y: 0, shield: false, sword: false, fire: false, item: false, prevSlot: false, nextSlot: false, map: false, miniMap: false, journal: false, back: false, prevSword: false, prevFire: false, prevItem: false, prevPrevSlot: false, prevNextSlot: false, prevMap: false, prevMiniMap: false, prevJournal: false, prevBack: false },
    input: { attackQueued: false, mapQueued: false, miniMapQueued: false, cancelQueued: false, fireQueued: false, itemQueued: false, slotQueued: null, cycleQueued: 0, journalQueued: false },
    uidCounter: 0, _msgCallbacks: null, _bound: false, _dpadPointer: null, _btnPressed: new Set(), _suppressSave: false
  };
  const Game = SGB.Game = { open, close, _state: G };

  function sfx(id) { if (G.project) Au.playSfxById(G.project, id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function parseKey(key) { const p = key.split(','); return [+p[0], +p[1]]; }
  function keyOf(cx, cy) { return cx + ',' + cy; }
  function newKeyring() {
    const out = {};
    D.KEY_ORDER.forEach((c) => { out[c] = 0; });
    return out;
  }
  function neighborExists(side) {
    if (!G.sectionKey) return false;
    const [cx, cy] = parseKey(G.sectionKey);
    let nx = cx, ny = cy;
    if (side === 'left') nx--; else if (side === 'right') nx++; else if (side === 'up') ny--; else if (side === 'down') ny++;
    return !!(G.project && G.project.sections[keyOf(nx, ny)]);
  }
  function neighborKey(side) {
    const [cx, cy] = parseKey(G.sectionKey);
    let nx = cx, ny = cy;
    if (side === 'left') nx--; else if (side === 'right') nx++; else if (side === 'up') ny--; else if (side === 'down') ny++;
    return keyOf(nx, ny);
  }
  function faceVec(dir) {
    if (dir === 'up') return [0, -1];
    if (dir === 'down') return [0, 1];
    if (dir === 'left') return [-1, 0];
    return [1, 0];
  }
  function facingSource(srcX, srcY) {
    const [fx, fy] = faceVec(G.player.dir);
    const dx = srcX - (G.player.x + 8), dy = srcY - (G.player.y + 10);
    return dx * fx + dy * fy > -4;
  }
  function boxOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function boxMoveBlockedBy(curBox, nextBox, otherBox) {
    if (!boxOverlap(nextBox, otherBox)) return false;
    if (!boxOverlap(curBox, otherBox)) return true;
    const otherCx = otherBox.x + otherBox.w / 2, otherCy = otherBox.y + otherBox.h / 2;
    const curCx = curBox.x + curBox.w / 2, curCy = curBox.y + curBox.h / 2;
    const nextCx = nextBox.x + nextBox.w / 2, nextCy = nextBox.y + nextBox.h / 2;
    const curD = (curCx - otherCx) * (curCx - otherCx) + (curCy - otherCy) * (curCy - otherCy);
    const nextD = (nextCx - otherCx) * (nextCx - otherCx) + (nextCy - otherCy) * (nextCy - otherCy);
    return nextD < curD;
  }

  /* --------------------------------------------------------------- tiles */
  function tileAt(c, r) {
    if (!G.section) return 'grass';
    const idx = r * C.COLS + c;
    if (G.clearedTiles && G.clearedTiles.has(G.sectionKey + '|' + idx)) return G.clearedTiles.get(G.sectionKey + '|' + idx);
    return G.section.tiles[idx] || 'grass';
  }
  function doorKeyAt(c, r) { return G.sectionKey + '|' + c + ',' + r; }
  function doorIsOpen(c, r) { return G.openDoors.has(doorKeyAt(c, r)); }
  function tileSolidAt(c, r) {
    if (stoneBlockAt(c, r)) return true;
    if (chestAt(c, r)) return true;
    const def = T.getDef(tileAt(c, r), G.project);
    if (!def.solid) return false;
    if (def.keyColor && doorIsOpen(c, r)) return false;
    if (def.bridgeColor && channelOpen(def.bridgeColor)) return false;
    return true;
  }
  function stoneBlockAt(c, r) {
    if (!G.blocks || !G.blocks.length) return null;
    for (const b of G.blocks) if (b.c === c && b.r === r) return b;
    return null;
  }
  function chestAt(c, r) {
    if (!G.chests || !G.chests.length) return null;
    for (const ch of G.chests) if (ch.c === c && ch.r === r) return ch;
    return null;
  }
  function channelOpen(color) {
    return !!((G.switchState && G.switchState[color]) || (G.plateState && G.plateState[color]));
  }
  function blockDrawPos(b) {
    const t = clamp((G.time - (b.slideAt == null ? -10 : b.slideAt)) / 0.14, 0, 1);
    if (t >= 1) return { x: b.x, y: b.y };
    const e = 1 - Math.pow(1 - t, 2);
    return { x: b.fromX + (b.x - b.fromX) * e, y: b.fromY + (b.y - b.fromY) * e };
  }
  function refreshPlateState(playFx) {
    const prev = G.plateState || { red: false, blue: false, green: false, yellow: false };
    const next = { red: false, blue: false, green: false, yellow: false };
    for (const pl of (G.plates || [])) {
      const pressed = !!(G.blocks && G.blocks.some((b) => b.c === pl.c && b.r === pl.r));
      pl.pressed = pressed;
      if (pressed && D.KEYS[pl.kind]) next[pl.kind] = true;
    }
    G.plateState = next;
    if (!playFx) return;
    for (const color of D.KEY_ORDER) {
      if (!!prev[color] === !!next[color]) continue;
      const spec = D.KEYS[color] || {};
      for (const pl of (G.plates || [])) {
        if (pl.kind === color) spark(pl.x + 8, pl.y + 8, [spec.light || '#ffe27a', spec.color || '#ffcf4a', '#ffffff'], 8);
      }
      sfx('switch_click');
    }
  }
  function pushDestinationFree(c, r) {
    if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) return false;
    if (tileSolidAt(c, r)) return false;
    const def = T.getDef(tileAt(c, r), G.project);
    if (def.liquid || def.hazard) return false;
    for (const npc of (G.npcs || [])) if (Math.floor(npc.x / 16) === c && Math.floor(npc.y / 16) === r) return false;
    for (const sh of (G.shops || [])) if (Math.floor(sh.x / 16) === c && Math.floor(sh.y / 16) === r) return false;
    for (const sp of (G.springs || [])) if (Math.floor(sp.x / 16) === c && Math.floor(sp.y / 16) === r) return false;
    for (const sap of (G.saplings || [])) if (Math.floor(sap.x / 16) === c && Math.floor(sap.y / 16) === r) return false;
    for (const sw of (G.switches || [])) if (Math.floor(sw.x / 16) === c && Math.floor(sw.y / 16) === r) return false;
    const cellBox = { x: c * 16, y: r * 16, w: 16, h: 16 };
    for (const en of (G.enemies || [])) {
      if (en.alive && boxOverlap(cellBox, enemyBox(en))) return false;
    }
    return true;
  }
  function tryPushStoneBlock(nextBox, dx, dy) {
    if (!G.blocks || !G.blocks.length) return false;
    if ((dx === 0) === (dy === 0)) return false;
    const p = G.player;
    if (!p) return false;
    const curBox = playerBox(p.x, p.y);
    let moved = false;
    for (const b of G.blocks) {
      const bBox = { x: b.x, y: b.y, w: 16, h: 16 };
      if (!boxOverlap(nextBox, bBox) || boxOverlap(curBox, bBox)) continue;
      const nc = b.c + dx, nr = b.r + dy;
      if (!pushDestinationFree(nc, nr)) continue;
      const cur = blockDrawPos(b);
      const oldC = b.c, oldR = b.r;
      b.fromX = cur.x; b.fromY = cur.y;
      b.c = nc; b.r = nr; b.x = nc * 16; b.y = nr * 16; b.slideAt = G.time;
      if (!G.blockPositions) G.blockPositions = new Map();
      G.blockPositions.set(G.sectionKey + '|' + b.id, nc + ',' + nr);
      spawnParticles(oldC * 16 + 8, oldR * 16 + 14, 5, ['#b6bccd', '#8b91a3', '#ffffff'], { life: 0.28, speed: 1.2, gravity: 0.02 });
      refreshPlateState(true);
      saveRunProgress(true);
      moved = true;
    }
    return moved;
  }
  function switchBox(sw) { return { x: sw.x + 2, y: sw.y + 2, w: 12, h: 12 }; }
  function toggleSwitch(sw) {
    if (!G.switchState) return;
    G.switchState[sw.kind] = !G.switchState[sw.kind];
    const spec = D.KEYS[sw.kind] || {};
    sfx('switch_click');
    spark(sw.x + 8, sw.y + 8, [spec.light || '#ffe27a', spec.color || '#ffcf4a', '#ffffff'], 8);
    saveRunProgress(true);
  }
  function boxHitsSolid(box, allowEdges, curBox) {
    const c0 = Math.floor(box.x / 16), c1 = Math.floor((box.x + box.w - 0.01) / 16);
    const r0 = Math.floor(box.y / 16), r1 = Math.floor((box.y + box.h - 0.01) / 16);
    const cc0 = curBox ? Math.floor(curBox.x / 16) : -1, cc1 = curBox ? Math.floor((curBox.x + curBox.w - 0.01) / 16) : -2;
    const cr0 = curBox ? Math.floor(curBox.y / 16) : -1, cr1 = curBox ? Math.floor((curBox.y + curBox.h - 0.01) / 16) : -2;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) {
          if (!allowEdges) return true;
          if (c < 0 && (G.arenaSealed || !neighborExists('left'))) return true;
          if (c >= C.COLS && (G.arenaSealed || !neighborExists('right'))) return true;
          if (r < 0 && (G.arenaSealed || !neighborExists('up'))) return true;
          if (r >= C.ROWS && (G.arenaSealed || !neighborExists('down'))) return true;
          continue;
        }
        // Let the hero step off a tile that turned solid underneath them (like a closing drawbridge).
        if (curBox && c >= cc0 && c <= cc1 && r >= cr0 && r <= cr1) continue;
        if (tileSolidAt(c, r)) return true;
      }
    }
    return false;
  }

  /* -------------------------------------------------------------- player */
  function newPlayer() {
    return {
      x: 0, y: 0, dir: 'down', hp: 4, maxHp: 4, invuln: 0,
      attackCooldown: 0, attackTimer: 0, attackDir: 'down', hitIds: new Set(),
      shield: false, shieldHold: 0, shieldCooldown: 0, animTime: 0, moving: false, knockX: 0, knockY: 0, iceVx: 0, iceVy: 0
    };
  }
  function playerBox(x, y) { return { x: x + 3, y: y + 7, w: 10, h: 8 }; }
  function playerCollides(x, y) {
    const box = playerBox(x, y);
    const p = G.player;
    const curBox = p ? playerBox(p.x, p.y) : null;
    if (boxHitsSolid(box, true, curBox)) return true;
    for (const en of (G.enemies || [])) {
      if (!en.alive) continue;
      if (boxMoveBlockedBy(curBox, box, enemyBox(en))) return true;
    }
    return false;
  }
  function playerOnSlickIce() {
    const p = G.player;
    if (!p) return false;
    const bx = playerBox(p.x, p.y);
    const c = Math.floor((bx.x + bx.w / 2) / 16), r = Math.floor((bx.y + bx.h - 2) / 16);
    if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) return false;
    return tileAt(c, r) === 'slick_ice';
  }
  function lockedDoorsInBox(box) {
    const out = [];
    const c0 = Math.floor(box.x / 16), c1 = Math.floor((box.x + box.w - 0.01) / 16);
    const r0 = Math.floor(box.y / 16), r1 = Math.floor((box.y + box.h - 0.01) / 16);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) continue;
        const def = T.getDef(tileAt(c, r), G.project);
        if (def.keyColor && !doorIsOpen(c, r)) out.push({ c, r, color: def.keyColor });
      }
    }
    return out;
  }
  function tryUnlockDoors(box) {
    const doors = lockedDoorsInBox(box);
    if (!doors.length) return false;
    const match = doors.find((d) => d.color !== 'boss' && (G.keys[d.color] || 0) > 0);
    if (match) {
      G.keys[match.color] = Math.max(0, (G.keys[match.color] || 0) - 1);
      G.openDoors.add(doorKeyAt(match.c, match.r));
      if (G.journal) {
        const dk = doorKeyAt(match.c, match.r);
        if (!G.journal.doorsOpened.some((d) => d.id === dk)) {
          G.journal.doorsOpened.push({ id: dk, color: match.color, area: D.coordLabel(match.c, match.r), section: G.sectionKey, areaName: G.section ? G.section.name : '' });
        }
      }
      const spec = D.KEYS[match.color] || {};
      sfx('menu');
      spark(match.c * 16 + 8, match.r * 16 + 8, [spec.light || '#ffe27a', spec.color || '#ffcf4a', '#ffffff'], 10);
      saveRunProgress(true);
      return true;
    }
    const bossDoor = doors.find((d) => d.color === 'boss');
    if (bossDoor && G.hasBossKey) {
      G.openDoors.add(doorKeyAt(bossDoor.c, bossDoor.r));
      if (G.journal) {
        const dk = doorKeyAt(bossDoor.c, bossDoor.r);
        if (!G.journal.doorsOpened.some((d) => d.id === dk)) {
          G.journal.doorsOpened.push({ id: dk, color: 'boss', area: D.coordLabel(bossDoor.c, bossDoor.r), section: G.sectionKey, areaName: G.section ? G.section.name : '' });
        }
      }
      sfx('boss_unlock');
      spark(bossDoor.c * 16 + 8, bossDoor.r * 16 + 8, ['#fff3a8', '#ffcf4a', '#ff8a9a', '#ffffff'], 12);
      saveRunProgress(true);
      return true;
    }
    if (G.time - G.doorBumpAt > 0.45) {
      G.doorBumpAt = G.time;
      sfx('locked');
    }
    if (bossDoor && G.time - (G.bossDoorHintAt || -10) > 1.4) {
      G.bossDoorHintAt = G.time;
      G.bossDoorHint = { x: clamp(bossDoor.c * 16 + 8, 48, W - 48), y: clamp(bossDoor.r * 16 - 6, 8, PH - 12), text: 'BOSS KEY NEEDED', t: 1.3 };
      if (SGB.App && SGB.App.toast) SGB.App.toast('The Boss Door is sealed — find the Boss Key', 1600);
    }
    return false;
  }
  function swordBox() {
    const p = G.player;
    if (p.attackDir === 'up') return { x: p.x + 1, y: p.y - 11, w: 14, h: 18 };
    if (p.attackDir === 'down') return { x: p.x + 1, y: p.y + 10, w: 14, h: 18 };
    if (p.attackDir === 'left') return { x: p.x - 11, y: p.y + 1, w: 18, h: 14 };
    return { x: p.x + 9, y: p.y + 1, w: 18, h: 14 };
  }

  /* -------------------------------------------------------------- sectors */
  function findFreeSpawnCell(sec, cx, cy) {
    for (let rad = 0; rad <= 12; rad++) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const c = cx + dx, r = cy + dy;
        if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) continue;
        const def = T.getDef(sec.tiles[r * C.COLS + c] || 'grass', G.project);
        if (!def.solid && !def.hazard) {
          const blockedByEnt = (sec.entities || []).some((e) => (e.type === 'stoneblock' || e.type === 'chest') && e.x === c && e.y === r);
          if (!blockedByEnt) return { c, r };
        }
      }
    }
    return { c: clamp(cx, 0, C.COLS - 1), r: clamp(cy, 0, C.ROWS - 1) };
  }

  function loadSection(key, opts) {
    const sec = G.project.sections[key];
    if (!sec) return;
    opts = opts || {};
    // Leaving a room resets its pushable blocks for the next visit.
    if (G.sectionKey && G.sectionKey !== key && G.blockPositions && G.blockPositions.size) {
      const prefix = G.sectionKey + '|';
      for (const k of Array.from(G.blockPositions.keys())) {
        if (k.indexOf(prefix) === 0) G.blockPositions.delete(k);
      }
    }
    G.sectionKey = key;
    G.section = sec;
    G.visited.add(key);
    G.npcs = [];
    G.shops = [];
    G.enemies = [];
    G.projectiles = [];
    G.pickups = [];
    G.particles = [];
    G.defeatFx = [];
    G.keyPickups = [];
    G.spellPickups = [];
    G.itemPickups = [];
    G.springs = [];
    G.saplings = [];
    G.switches = [];
    G.blocks = [];
    G.plates = [];
    G.chests = [];
    G.warps = [];
    G.warpOnUid = null;
    G.heartPickups = [];
    G.rupeePickups = [];
    G.rupeeDrops = [];
    G.fireballs = [];
    G.arrows = [];
    G.boomerangActive = null;
    G.bombs = [];
    G.blasts = [];
    G.swordBeams = [];
    G.activeBoss = null;
    G.arenaSealed = false;
    G.dialogue = null;
    G.bossDoorHint = null;
    G.bossDoorHintAt = -10;
    G.uidCounter++;
    (sec.entities || []).forEach((e) => {
      if (e.type === 'npc') {
        G.npcs.push({ id: e.id, type: 'npc', kind: e.kind, name: e.name || 'Villager', text: e.text || '...', x: e.x * 16, y: e.y * 16 });
      } else if (e.type === 'key') {
        if (D.KEYS[e.kind] && !G.takenKeys.has(key + '|' + e.id)) {
          G.keyPickups.push({ id: e.id, kind: e.kind, x: e.x * 16, y: e.y * 16, phase: (e.x * 7 + e.y * 13) % 6 });
        }
      } else if (e.type === 'rupee') {
        if (D.RUPEE_KINDS[e.kind] && !G.takenRupees.has(key + '|' + e.id)) {
          G.rupeePickups.push({ id: e.id, kind: e.kind, x: e.x * 16, y: e.y * 16, phase: (e.x * 5 + e.y * 7) % 6 });
        }
      } else if (e.type === 'shop') {
        G.shops.push({ id: e.id, x: e.x * 16, y: e.y * 16 });
      } else if (e.type === 'fireball' || e.type === 'potion' || e.type === 'lantern' || e.type === 'bosskey' || e.type === 'compass') {
        if (!G.takenPickups.has(key + '|' + e.id)) {
          G.spellPickups.push({ id: e.id, type: e.type, x: e.x * 16, y: e.y * 16, phase: (e.x * 5 + e.y * 11) % 6 });
        }
      } else if (e.type === 'wateringcan' || e.type === 'bow' || e.type === 'boomerang' || e.type === 'axe' || e.type === 'pickaxe' || e.type === 'bomb') {
        if (!G.takenItems.has(key + '|' + e.id)) {
          G.itemPickups.push({ id: e.id, type: e.type, x: e.x * 16, y: e.y * 16, phase: (e.x * 3 + e.y * 7) % 6 });
        }
      } else if (e.type === 'spring') {
        G.springs.push({ id: e.id, x: e.x * 16, y: e.y * 16 });
      } else if (e.type === 'sapling') {
        const tk = key + '|' + e.id;
        G.saplings.push({ id: e.id, x: e.x * 16, y: e.y * 16, grown: G.grownTrees.has(tk), harvested: G.harvestedApples.has(tk) });
      } else if (e.type === 'switch') {
        if (D.KEYS[e.kind]) {
          G.switches.push({ id: e.id, kind: e.kind, x: e.x * 16, y: e.y * 16, uid: 'sw:' + key + '|' + e.id });
        }
      } else if (e.type === 'stoneblock') {
        let bc = e.x, br = e.y;
        const saved = G.blockPositions && G.blockPositions.get(key + '|' + e.id);
        if (typeof saved === 'string' && /^\d+,\d+$/.test(saved)) {
          const parts = saved.split(',');
          const sc = parseInt(parts[0], 10), sr = parseInt(parts[1], 10);
          if (sc >= 0 && sc < C.COLS && sr >= 0 && sr < C.ROWS) { bc = sc; br = sr; }
        }
        G.blocks.push({ id: e.id, x: bc * 16, y: br * 16, c: bc, r: br, fromX: bc * 16, fromY: br * 16, slideAt: -10, uid: 'blk:' + key + '|' + e.id });
      } else if (e.type === 'plate') {
        if (D.KEYS[e.kind]) {
          G.plates.push({ id: e.id, kind: e.kind, x: e.x * 16, y: e.y * 16, c: e.x, r: e.y, pressed: false, uid: 'pl:' + key + '|' + e.id });
        }
      } else if (e.type === 'chest') {
        const rw = D.CHEST_REWARDS.indexOf(e.reward) >= 0 ? e.reward : 'rupees';
        G.chests.push({ id: e.id, x: e.x * 16, y: e.y * 16, c: e.x, r: e.y, reward: rw, opened: G.openedChests.has(key + '|' + e.id), openAt: -10, uid: 'ch:' + key + '|' + e.id });
      } else if (e.type === 'warp') {
        G.warps.push({ id: e.id, x: e.x * 16, y: e.y * 16, c: e.x, r: e.y, dest: (typeof e.dest === 'string' && G.project.sections[e.dest]) ? e.dest : '', uid: 'wp:' + key + '|' + e.id });
      } else if (e.type === 'heartpiece') {
        if (!G.takenHeartPieces.has(key + '|' + e.id)) {
          G.heartPickups.push({ id: e.id, x: e.x * 16, y: e.y * 16, phase: (e.x * 5 + e.y * 3) % 6 });
        }
      } else if (e.type === 'enemy') {
        if (D.ENEMIES[e.kind]) { const en = spawnEnemy(e, false); if (en) G.enemies.push(en); }
      } else if (e.type === 'boss') {
        if (D.BOSSES[e.kind] && !G.defeatedBosses.has(key + '|' + e.id)) {
          const en = spawnEnemy(e, true);
          if (en) { G.enemies.push(en); G.activeBoss = en; }
        }
      }
    });
    refreshPlateState(false);
    G.arenaSealed = !!(sec.sealArena !== false && G.enemies.some((e) => e.boss && e.alive));
    G.transition = opts.fade === false ? 0 : 0.22;
    if (!opts.silent) {
      if (G.activeBoss) { sfx('boss_roar'); }
      if (G.arenaSealed) { sfx('arena_lock'); }
      playSectionTune();
      saveRunProgress(true);
    }
  }

  function playSectionTune() {
    const sec = G.section;
    if (!sec) return;
    const tune = G.project.tunes.find((t) => t.id === sec.music) || G.project.tunes[0];
    if (!tune) { Au.stopTune(); return; }
    if (Au.isTunePlaying(tune.id)) return;
    Au.onStep = null;
    Au.playTune(tune);
  }

  function spawnEnemy(e, boss) {
    const def = boss ? D.BOSSES[e.kind] : D.ENEMIES[e.kind];
    if (!def) return null;
    const scale = boss ? 2 : 1;
    const size = 16 * scale;
    let x = e.x * 16, y = e.y * 16;
    if (boss) {
      x = e.x * 16 + 8 - size / 2; y = e.y * 16 + 8 - size / 2;
      x = clamp(x, 0, W - size); y = clamp(y, 0, PH - size);
    } else {
      x = clamp(x, 0, W - 16); y = clamp(y, 0, PH - 16);
    }
    const hpRaw = boss ? clamp(e.hp || def.hp, 3, 9) : (def.hpRange ? clamp(e.hp || def.hp, def.hpRange[0], def.hpRange[1]) : def.hp);
    return {
      uid: ++G.uidCounter, entityId: e.id, kind: e.kind, def, boss: !!boss, scale, size,
      x, y, hp: hpRaw, maxHp: hpRaw, alive: true, flip: false,
      state: 'move', stateTimer: 0, cooldown: 0.55 + Math.random() * 0.6, shootTimer: 0.9 + Math.random() * 0.8,
      hurtTimer: 0, stunTimer: 0, anim: Math.random() * 4, dirX: 0, dirY: 1,
      attackDirX: 0, attackDirY: 1,
      knockX: 0, knockY: 0, attackHit: false, seed: Math.random() * 5,
      chargeTimer: 1.8 + Math.random() * 1.2, charging: 0, chargeX: 0, chargeY: 0,
      contactCooldown: 0, phase: 1, teleportTimer: 3.8, strafeDir: Math.random() < 0.5 ? 1 : -1, strafeTimer: 1.2,
      facing: def.frontShield ? 'down' : null, turnTimer: 0, shieldFlash: 0,
      zigTimer: 0, zigDir: Math.random() < 0.5 ? -1 : 1, zigBias: 0.7,
      aimX: 0, aimY: 1, aimTimer: Math.random() * 0.35, slideDir: Math.random() < 0.5 ? 1 : -1,
      roamX: 0, roamY: 0, roamTimer: Math.random() * 0.5, shotAng: null,
      bossName: boss ? (e.name || def.name) : def.name
    };
  }
  function enemyBox(en) {
    if (en.boss) return { x: en.x + 5, y: en.y + 9, w: en.size - 10, h: en.size - 13 };
    return { x: en.x + 2, y: en.y + 4, w: 12, h: 10 };
  }
  function enemyCenter(en) { return { x: en.x + en.size / 2, y: en.y + en.size / 2 }; }
  function boxHitsSolidIgnoringHazards(box) {
    const c0 = Math.floor(box.x / 16), c1 = Math.floor((box.x + box.w - 0.01) / 16);
    const r0 = Math.floor(box.y / 16), r1 = Math.floor((box.y + box.h - 0.01) / 16);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) return true;
        if (stoneBlockAt(c, r)) return true;
        if (chestAt(c, r)) return true;
        const def = T.getDef(tileAt(c, r), G.project);
        if (!def.solid) continue;
        if (def.hazard) continue;
        return true;
      }
    }
    return false;
  }
  function enemyBlockedAt(en, nx, ny) {
    const hb = enemyBox(en);
    const ox = nx - en.x, oy = ny - en.y;
    const box = { x: hb.x + ox, y: hb.y + oy, w: hb.w, h: hb.h };
    if (en.def && en.def.ignoresHazards) {
      if (boxHitsSolidIgnoringHazards(box)) return true;
    } else if (boxHitsSolid(box, false)) {
      return true;
    }
    const p = G.player;
    if (p && boxMoveBlockedBy(hb, box, playerBox(p.x, p.y))) return true;
    return false;
  }
  function moveEnemy(en, dx, dy) {
    let movedX = false, movedY = false;
    if (dx !== 0 && !enemyBlockedAt(en, en.x + dx, en.y)) { en.x += dx; movedX = true; }
    if (dy !== 0 && !enemyBlockedAt(en, en.x, en.y + dy)) { en.y += dy; movedY = true; }
    return movedX || movedY;
  }
  function clampEnemyToField(en) {
    en.x = clamp(en.x, 0, W - en.size); en.y = clamp(en.y, 0, PH - en.size);
  }

  /* ------------------------------------------------------------- dialogue */
  function dialogueMetrics() {
    const frame = document.querySelector('.game-frame');
    const fw = frame && frame.clientWidth ? frame.clientWidth : 340;
    const compact = fw < 480;
    const fontPx = Math.max(15, Math.min(20, fw * 0.046));
    const textW = Math.max(180, fw - (compact ? 36 : 48));
    const charsPerLine = Math.max(22, Math.floor(textW / (fontPx * 0.56)));
    return { charsPerLine, budget: charsPerLine * 4 };
  }
  function paginateText(text) {
    const raw = String(text || '...').replace(/\r/g, '').trim();
    const paras = raw.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (!paras.length) return ['...'];
    const budget = Math.max(90, dialogueMetrics().budget);
    const pages = [];
    let pageParas = [];
    const flush = () => { if (pageParas.length) { pages.push(pageParas.join('\n\n')); pageParas = []; } };
    const pageLen = (arr) => arr.reduce((s, p) => s + p.length, 0) + Math.max(0, arr.length - 1) * 2;
    paras.forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      let chunk = '';
      words.forEach((w) => {
        const candidate = pageParas.concat([chunk ? chunk + ' ' + w : w]);
        if (pageLen(candidate) > budget && (chunk || pageParas.length)) {
          if (chunk) { pageParas.push(chunk); chunk = ''; }
          flush();
        }
        chunk = chunk ? chunk + ' ' + w : w;
      });
      if (chunk) {
        const candidate = pageParas.concat([chunk]);
        if (pageLen(candidate) > budget && pageParas.length) flush();
        pageParas.push(chunk);
        chunk = '';
      }
    });
    flush();
    return pages.length ? pages : ['...'];
  }
  function hideDialogueDom() {
    const box = $('gameDialogue');
    if (box) box.classList.add('hidden');
  }
  function renderDialoguePage() {
    const box = $('gameDialogue'); if (!box) return;
    const d = G.dialogue;
    if (!d) { box.classList.add('hidden'); return; }
    const nameEl = $('gameDialogueName'), pageEl = $('gameDialoguePage'), textEl = $('gameDialogueText');
    const hintEl = $('gameDialogueHint'), btnEl = $('gameDialogueNext');
    if (nameEl) nameEl.textContent = d.name || 'Villager';
    if (pageEl) pageEl.textContent = d.pages.length > 1 ? `${d.page + 1} / ${d.pages.length}` : '';
    if (textEl) {
      textEl.textContent = '';
      String(d.pages[d.page] || '...').split(/\n\n/).forEach((p, i) => {
        if (i > 0) { const gap = document.createElement('div'); gap.className = 'game-dialogue-gap'; textEl.appendChild(gap); }
        const el = document.createElement('div'); el.className = 'game-dialogue-para'; el.textContent = p; textEl.appendChild(el);
      });
      textEl.scrollTop = 0;
    }
    const last = d.page >= d.pages.length - 1;
    if (hintEl) hintEl.textContent = last ? 'Z / A · Close' : 'Z / A · Next';
    if (btnEl) btnEl.textContent = last ? 'Close' : 'Next';
    box.classList.remove('hidden');
  }
  function updateTalkPromptDom() {
    const el = $('gameTalkPrompt'); if (!el) return;
    const target = (G.running && !G.titleOpen && !G.shopOpen && !G.endingOpen && !G.endingCelebrating && !G.itemGet && !G.dialogue && !G.mapOpen && !G.dead && !G.msgOpen) ? nearestInteractable() : null;
    const key = target ? (target.type === 'shop' ? 'shop|' + target.shop.id : target.type === 'chest' ? 'chest|' + target.chest.id : 'npc|' + target.npc.id + '|' + target.npc.name) : '';
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.textContent = '';
    if (!target) { el.classList.add('hidden'); return; }
    let label, aria;
    if (target.type === 'shop') { label = '🛒 Visit Shop'; aria = 'Open the shop'; }
    else if (target.type === 'chest') { label = '🎁 Open Chest'; aria = 'Open the treasure chest'; }
    else {
      const isShop = target.npc.kind === 'shopkeeper';
      label = isShop ? '🛒 Shop — ' + target.npc.name : '💬 Talk to ' + target.npc.name;
      aria = isShop ? 'Open the shop' : 'Talk to ' + target.npc.name;
    }
    const txt = document.createElement('span'); txt.textContent = label;
    const keys = document.createElement('span'); keys.className = 'talk-keys'; keys.textContent = 'Z / A';
    el.appendChild(txt); el.appendChild(keys);
    el.setAttribute('aria-label', aria);
    el.classList.remove('hidden');
  }
  function openDialogue(name, text, onClose) {
    G.dialogue = { name, pages: paginateText(text), page: 0, onClose: onClose || null };
    sfx('talk');
    renderDialoguePage();
    updateTalkPromptDom();
  }
  function advanceDialogue() {
    const d = G.dialogue; if (!d) return;
    if (d.page < d.pages.length - 1) { d.page++; sfx('talk'); renderDialoguePage(); }
    else {
      G.dialogue = null;
      hideDialogueDom();
      sfx('menu');
      updateTalkPromptDom();
      if (d.onClose) { try { d.onClose(); } catch (err) { /* ignore */ } }
    }
  }
  function nearestNpc() {
    if (!G.player) return null;
    const p = G.player; const pcx = p.x + 8, pcy = p.y + 8;
    let best = null, bd = 1e9;
    for (const npc of G.npcs) {
      const dx = Math.abs(pcx - (npc.x + 8)), dy = Math.abs(pcy - (npc.y + 8));
      if (dx < 22 && dy < 22) { const d = dx + dy; if (d < bd) { bd = d; best = npc; } }
    }
    return best;
  }
  function facingClosedChest() {
    if (!G.player) return null;
    const p = G.player; const [fx, fy] = faceVec(p.dir);
    const pcx = p.x + 8, pcy = p.y + 9;
    let best = null, bd = 1e9;
    for (const ch of (G.chests || [])) {
      if (ch.opened) continue;
      const dx = (ch.x + 8) - pcx, dy = (ch.y + 8) - pcy;
      const fwd = dx * fx + dy * fy;
      const side = Math.abs(dx * fy - dy * fx);
      if (fwd <= 1 || fwd > 28 || side > 15) continue;
      const d = fwd + side * 0.5;
      if (d < bd) { bd = d; best = ch; }
    }
    return best ? { chest: best, dist: bd } : null;
  }
  function nearestInteractable() {
    if (!G.player) return null;
    const p = G.player; const pcx = p.x + 8, pcy = p.y + 8;
    let best = null, bd = 1e9;
    for (const npc of G.npcs) {
      const dx = Math.abs(pcx - (npc.x + 8)), dy = Math.abs(pcy - (npc.y + 8));
      if (dx < 22 && dy < 22) { const d = dx + dy; if (d < bd) { bd = d; best = { type: 'npc', npc }; } }
    }
    for (const sh of G.shops) {
      const dx = Math.abs(pcx - (sh.x + 8)), dy = Math.abs(pcy - (sh.y + 8));
      if (dx < 24 && dy < 24) { const d = dx + dy - 4; if (d < bd) { bd = d; best = { type: 'shop', shop: sh }; } }
    }
    const chestTarget = facingClosedChest();
    if (chestTarget && chestTarget.dist < bd) { bd = chestTarget.dist; best = { type: 'chest', chest: chestTarget.chest }; }
    return best;
  }

  /* ------------------------------------------------------------ particles */
  function spawnParticles(x, y, count, colors, opts) {
    opts = opts || {};
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (opts.speed || 1.8) * (0.4 + Math.random() * 0.9);
      G.particles.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (opts.up || 0),
        life: (opts.life || 0.45) * (0.6 + Math.random() * 0.7), maxLife: opts.life || 0.45,
        color: colors[i % colors.length], size: opts.size || (Math.random() < 0.35 ? 2 : 1),
        gravity: opts.gravity == null ? 0.02 : opts.gravity
      });
    }
  }
  function spark(x, y, colors, n) { spawnParticles(x, y, n || 6, colors || ['#ffffff', '#ffe27a'], { life: 0.3, speed: 1.8, gravity: 0 }); }

  /* ---------------------------------------------------------- player hurt */
  function hurtPlayer(dmg, srcX, srcY, blockable) {
    const p = G.player;
    if (G.dead) return 'none';
    if (blockable && p.shield && facingSource(srcX, srcY)) {
      sfx('shield_block');
      const [fx, fy] = faceVec(p.dir);
      spark(p.x + 8 + fx * 10, p.y + 9 + fy * 10, ['#bfe4ff', '#ffffff', '#7fb4ff'], 6);
      p.knockX += fx * 1.1; p.knockY += fy * 1.1;
      return 'blocked';
    }
    if (p.invuln > 0) return 'none';
    p.hp -= dmg;
    p.invuln = 0.95;
    p.iceVx = 0; p.iceVy = 0;
    sfx('hurt');
    spark(p.x + 8, p.y + 8, ['#ff8a9a', '#ffd0d8', '#ffffff'], 9);
    const dx = (p.x + 8) - srcX, dy = (p.y + 9) - srcY, len = Math.hypot(dx, dy) || 1;
    p.knockX += (dx / len) * 3.4; p.knockY += (dy / len) * 3.4;
    if (p.hp <= 0) { p.hp = 0; onPlayerDeath(); }
    return 'hit';
  }

  function onPlayerDeath() {
    G.dead = true;
    G.msgOpen = true;
    G.dialogue = null;
    Au.stopTune();
    const retryNote = G.testSectionKey && G.project.sections[G.testSectionKey]
      ? 'Try again from the start of this test room — bosses you already defeated stay defeated.'
      : 'Try again from the start — bosses you already defeated stay defeated.';
    showOverlayMsg('You Fell', 'The hero is out of hearts. ' + retryNote, 'Try Again', 'Back to Builder',
      () => { hideOverlayMsg(); respawnAfterDeath(); },
      () => { close(); });
  }
  function respawnAfterDeath() {
    G.dead = false; G.msgOpen = false;
    resetItemGet();
    G.player.hp = G.player.maxHp;
    G.player.invuln = 1.3;
    G.player.knockX = G.player.knockY = 0;
    placePlayerAtStart(false);
  }

  /* ------------------------------------------------------------- combat */
  function damageEnemy(en, dmg, fromX, fromY, source) {
    if (!en.alive) return false;
    const c = enemyCenter(en);
    if (en.def && en.def.frontShield && source === 'sword') {
      const fv = en.facing === 'up' ? [0, -1] : en.facing === 'down' ? [0, 1] : en.facing === 'left' ? [-1, 0] : [1, 0];
      const ax = fromX - c.x, ay = fromY - c.y;
      if (ax * fv[0] + ay * fv[1] >= 0) {
        en.shieldFlash = 0.2;
        sfx('armor_block');
        spark(c.x + fv[0] * 9, c.y + fv[1] * 9, ['#e3ebf7', '#ffcf4a', '#ffffff'], 8);
        return false;
      }
    }
    en.hp -= dmg;
    en.hurtTimer = 0.2;
    en.stunTimer = Math.max(en.stunTimer, en.boss ? 0.08 : 0.2);
    const dx = c.x - fromX, dy = c.y - fromY, len = Math.hypot(dx, dy) || 1;
    const k = en.boss ? 1.5 : 3.0;
    en.knockX += (dx / len) * k; en.knockY += (dy / len) * k;
    sfx(en.boss ? 'boss_hit' : 'enemy_hit');
    spark(c.x, c.y - en.size * 0.1, en.boss ? ['#ffe27a', '#ffffff', '#ff9d2e'] : ['#ffffff', '#ffe27a', '#ff9ec4'], en.boss ? 12 : 7);
    if (en.boss && en.phase === 1 && en.hp <= Math.floor(en.maxHp / 2) && en.hp > 0) {
      en.phase = 2;
      sfx('boss_roar');
      spawnParticles(c.x, c.y, 18, ['#ff5c6e', '#ffcf4a', '#ffffff'], { life: 0.6, speed: 2.6, gravity: 0 });
    }
    if (en.hp <= 0) killEnemy(en);
    return true;
  }

  function spawnDefeatFx(en, c) {
    if (!G.defeatFx) G.defeatFx = [];
    G.defeatFx.push({
      kind: en.kind, x: c.x, y: c.y, t: 0,
      dur: en.kind === 'armoredknight' ? 0.55 : 0.42,
      seed: Math.random() * Math.PI * 2
    });
  }
  function updateDefeatFx(dt) {
    if (!G.defeatFx || !G.defeatFx.length) return;
    for (const fx of G.defeatFx) fx.t += dt;
    G.defeatFx = G.defeatFx.filter((fx) => fx.t < fx.dur);
  }

  function killEnemy(en) {
    if (!en.alive) return;
    en.alive = false;
    const c = enemyCenter(en);
    if (en.boss) {
      sfx('boss_die');
      spawnParticles(c.x, c.y, 34, ['#ff5c6e', '#ffcf4a', '#ffffff', '#ff9d2e'], { life: 0.8, speed: 3.2, gravity: 0.01 });
      scatterRupees(c.x, c.y, 3 + Math.floor(Math.random() * 3), true);
      onBossDefeated(en);
    } else {
      if (en.kind === 'bat') {
        sfx('bat_die');
        spawnParticles(c.x, c.y, 10, ['#8a5cc4', '#3a2456', '#ffd34d', '#ffffff'], { life: 0.45, speed: 2.4, gravity: 0.01 });
        spawnDefeatFx(en, c);
      } else if (en.kind === 'armoredknight') {
        sfx('knight_die');
        spawnParticles(c.x, c.y, 14, ['#aab7cc', '#e3ebf7', '#5b6e8a', '#f4c84e'], { life: 0.55, speed: 2.2, gravity: 0.045 });
        spawnDefeatFx(en, c);
      } else {
        sfx('enemy_die');
        spawnParticles(c.x, c.y, 12, ['#ffffff', '#c9c1e8', '#ffcf4a'], { life: 0.45, speed: 2.2, gravity: 0.02 });
      }
      scatterRupees(c.x, c.y, 1 + Math.floor(Math.random() * 2), false);
      if (G.player.hp < G.player.maxHp && Math.random() < 0.36) {
        G.pickups.push({ x: c.x - 5, y: c.y - 5, life: 12 });
      }
    }
  }

  function bossProgress() {
    let total = 0, defeated = 0;
    const sections = G.project && G.project.sections ? G.project.sections : null;
    if (sections) {
      for (const key of Object.keys(sections)) {
        const sec = sections[key];
        if (!sec || !Array.isArray(sec.entities)) continue;
        for (const e of sec.entities) {
          if (!e || e.type !== 'boss') continue;
          total++;
          if (G.defeatedBosses.has(key + '|' + e.id)) defeated++;
        }
      }
    }
    return { total, defeated };
  }
  function allBossesDefeated() {
    const prog = bossProgress();
    return prog.total > 0 && prog.defeated >= prog.total;
  }

  function onBossDefeated(en) {
    G.defeatedBosses.add(G.sectionKey + '|' + en.entityId);
    if (G.activeBoss === en) G.activeBoss = null;
    G.projectiles = G.projectiles.filter((p) => !p.fromBoss);
    if (G.arenaSealed && !G.enemies.some((e) => e.boss && e.alive)) {
      G.arenaSealed = false;
      sfx('arena_unlock');
    }
    G.player.maxHp = Math.min(8, G.player.maxHp + 1);
    G.player.hp = G.player.maxHp;
    sfx('pickup');
    G.pendingMusicResume = true;
    if (Au.playingTune) Au.stopTune();
    Au.onStep = null;
    const victory = G.project.tunes.find((t) => t.id === 'victory') || G.project.tunes.find((t) => /victor|fanfare/i.test(t.name));
    if (victory) Au.playTune(victory);
    const finalBoss = allBossesDefeated();
    const text = finalBoss
      ? `${en.bossName} is defeated!\n\nYou claimed a Heart Container! Your max hearts are now ${G.player.maxHp}.\n\nEvery boss has fallen — the quest is complete!`
      : `${en.bossName} is defeated!\n\nYou claimed a Heart Container! Your max hearts are now ${G.player.maxHp}.\n\nExplore the rest of the map for every clue and secret.`;
    G.dialogue = { name: 'Victory!', pages: paginateText(text), page: 0, onClose: () => {
      G.pendingMusicResume = false;
      queueItemGet('heartcontainer', () => {
        if (allBossesDefeated()) beginEndingCelebration();
        else playSectionTune();
      });
    } };
    renderDialoguePage();
    updateTalkPromptDom();
    G.dialogueOpenedOnKill = true;
    if (finalBoss) { clearSavedRun(); hideSavedIndicator(); }
    else saveRunProgress(true);
  }

  function playerAttackOrTalk() {
    const p = G.player;
    const target = nearestInteractable();
    if (target) {
      p.shield = false;
      if (target.type === 'shop') { openShop(); return; }
      if (target.type === 'chest') { openChest(target.chest); return; }
      const npc = target.npc;
      if (npc.kind === 'shopkeeper') { openShop(); return; }
      recordClue(npc);
      openDialogue(npc.name, npc.text);
      return;
    }
    if (p.attackCooldown > 0) return;
    p.attackCooldown = 0.36;
    p.attackTimer = 0.17;
    p.attackDir = p.dir;
    p.hitIds.clear();
    sfx('sword_swing');
    if (p.hp >= p.maxHp) {
      const [beamX, beamY] = faceVec(p.attackDir);
      G.swordBeams.push({
        x: p.x + 8 + beamX * 10, y: p.y + 8 + beamY * 10,
        vx: beamX * 3.6, vy: beamY * 3.6,
        dist: 0, maxDist: 64, seed: Math.random() * 6, dead: false
      });
      sfx('sword_beam');
    }
  }

  function chestItemName(reward) {
    if (reward === 'wateringcan') return 'the Watering Can';
    if (reward === 'bow') return 'the Bow & Arrow';
    if (reward === 'boomerang') return 'the Boomerang';
    if (reward === 'axe') return 'the Axe';
    if (reward === 'pickaxe') return 'the Pickaxe';
    if (reward === 'bomb') return 'the Bomb';
    return 'the item';
  }
  function openChest(ch) {
    if (!ch || ch.opened) return false;
    const p = G.player;
    const rw = D.CHEST_REWARDS.indexOf(ch.reward) >= 0 ? ch.reward : 'rupees';
    const cx = ch.x + 8, cy = ch.y + 8;
    ch.opened = true;
    ch.openAt = G.time;
    G.openedChests.add(G.sectionKey + '|' + ch.id);
    sfx('chest_open');
    spawnParticles(cx, cy - 2, 16, ['#fff3a8', '#ffcf4a', '#ff8a9e', '#ffffff'], { life: 0.6, speed: 2.2, gravity: 0.01, up: 0.9 });
    if (rw === 'rupees') {
      collectRupee('red', cx, cy);
      if (SGB.App && SGB.App.toast) SGB.App.toast('Treasure chest — found 20 rupees!', 1700);
    } else if (rw === 'heart') {
      const healed = p.hp < p.maxHp;
      p.hp = Math.min(p.maxHp, p.hp + 1);
      sfx('pickup');
      spark(cx, cy, ['#ff8fa5', '#ffd0d8', '#ffffff'], 10);
      if (SGB.App && SGB.App.toast) SGB.App.toast(healed ? 'Treasure chest — heart restored!' : 'Treasure chest — hearts are already full', 1600);
    } else if (rw === 'mana') {
      G.mana = D.MANA_MAX;
      syncFireButton();
      sfx('mana_refill');
      spark(cx, cy, ['#9ae8ff', '#3f8cff', '#ffffff', '#d8f6ff'], 10);
      if (SGB.App && SGB.App.toast) SGB.App.toast('Treasure chest — mana refilled!', 1600);
    } else {
      const item = rw === 'wateringcan' ? { kind: 'wateringcan', full: false } : { kind: rw };
      const slot = addInventoryItem(item, chestItemName(rw), { x: ch.x, y: ch.y });
      if (slot < 0) {
        ch.opened = false;
        G.openedChests.delete(G.sectionKey + '|' + ch.id);
        return false;
      }
      if (G.foundItems) G.foundItems.add(rw);
      sfx('pickup');
      spark(cx, cy, ['#9ae8ff', '#cfe4f7', '#ffffff'], 10);
      if (SGB.App && SGB.App.toast) SGB.App.toast('Treasure chest — found ' + chestItemName(rw) + '!', 1700);
      queueItemGet(rw);
    }
    saveRunProgress(true);
    updateTalkPromptDom();
    return true;
  }

  function updatePlayerAttack(dt) {
    const p = G.player;
    if (p.attackTimer <= 0) return;
    const hb = swordBox();
    const pc = { x: p.x + 8, y: p.y + 8 };
    for (const en of G.enemies) {
      if (!en.alive || p.hitIds.has(en.uid)) continue;
      if (boxOverlap(hb, enemyBox(en))) {
        p.hitIds.add(en.uid);
        damageEnemy(en, 1, pc.x, pc.y, 'sword');
      }
    }
    for (const sw of G.switches) {
      if (p.hitIds.has(sw.uid)) continue;
      if (boxOverlap(hb, switchBox(sw))) {
        p.hitIds.add(sw.uid);
        toggleSwitch(sw);
      }
    }
    // pots caught by the sword arc shatter and scatter rupees
    const hc0 = Math.max(0, Math.floor(hb.x / 16)), hc1 = Math.min(C.COLS - 1, Math.floor((hb.x + hb.w - 0.01) / 16));
    const hr0 = Math.max(0, Math.floor(hb.y / 16)), hr1 = Math.min(C.ROWS - 1, Math.floor((hb.y + hb.h - 0.01) / 16));
    for (let rr = hr0; rr <= hr1; rr++) {
      for (let cc = hc0; cc <= hc1; cc++) {
        if (tileAt(cc, rr) === 'pot') breakPotAt(cc, rr);
      }
    }
    // sword can also knock away enemy shots
    for (const pr of G.projectiles) {
      if (pr.dead) continue;
      if (pr.x > hb.x - 3 && pr.x < hb.x + hb.w + 3 && pr.y > hb.y - 3 && pr.y < hb.y + hb.h + 3) {
        pr.dead = true;
        sfx('shield_block');
        spark(pr.x, pr.y, ['#ffffff', '#bfe4ff'], 5);
      }
    }
  }

  /* ------------------------------------------------------------ projectiles */
  function enemyFire(en) {
    const c = enemyCenter(en);
    const def = en.def;
    const phase2 = en.phase >= 2;
    let count = 1, step = 0;
    if (en.boss) { count = phase2 ? 5 : (def.fan || 3); step = 0.25; }
    let baseAng;
    if (typeof en.shotAng === 'number') {
      baseAng = en.shotAng; // aim picked at the start of the wind-up, with a little scatter
    } else {
      const tx = G.player.x + 8, ty = G.player.y + 8;
      baseAng = Math.atan2(ty - c.y, tx - c.x);
    }
    const isFire = en.kind === 'emberwarlock';
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * step;
      const sp = def.shotSpeed * (phase2 ? 1.14 : 1);
      G.projectiles.push({
        x: c.x + Math.cos(ang) * en.size * 0.43, y: c.y + Math.sin(ang) * en.size * 0.43,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        kind: isFire ? 'fire' : (en.kind === 'octorok' ? 'rock' : 'orb'),
        r: isFire ? 4.5 : 4, life: 5.0, fromBoss: !!en.boss, wobble: Math.random() * 6, dead: false
      });
    }
    sfx('enemy_shot');
  }

  function updateProjectiles(dt, k) {
    const p = G.player;
    const hb = { x: p.x + 1, y: p.y + 2, w: 14, h: 14 };
    for (const pr of G.projectiles) {
      if (pr.dead) continue;
      pr.x += pr.vx * k; pr.y += pr.vy * k;
      pr.life -= dt;
      pr.wobble += dt * 12;
      if (pr.life <= 0) { pr.dead = true; continue; }
      const c = Math.floor(pr.x / 16), r = Math.floor(pr.y / 16);
      if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) { pr.dead = true; continue; }
      if (tileSolidAt(c, r)) {
        pr.dead = true;
        spark(pr.x, pr.y, pr.kind === 'fire' ? ['#ffe27a', '#ff8a2e'] : ['#cfc7ef', '#ffffff'], 4);
        continue;
      }
      const hit = pr.x > hb.x - pr.r && pr.x < hb.x + hb.w + pr.r && pr.y > hb.y - pr.r && pr.y < hb.y + hb.h + pr.r;
      if (hit) {
        const res = hurtPlayer(1, pr.x - pr.vx * 10, pr.y - pr.vy * 10, true);
        pr.dead = true;
        if (res === 'blocked') spark(pr.x, pr.y, ['#bfe4ff', '#ffffff'], 5);
      }
    }
    G.projectiles = G.projectiles.filter((pr) => !pr.dead);
  }

  /* --------------------------------------------------------------- enemies */
  function updateEnemies(dt, k) {
    const p = G.player;
    const pcx = p.x + 8, pcy = p.y + 9;
    for (const en of G.enemies) {
      if (!en.alive) continue;
      en.anim += dt * 6.5;
      en.hurtTimer = Math.max(0, en.hurtTimer - dt);
      en.stunTimer = Math.max(0, en.stunTimer - dt);
      en.shieldFlash = Math.max(0, (en.shieldFlash || 0) - dt);
      en.cooldown = Math.max(0, en.cooldown - dt);
      en.shootTimer = Math.max(0, en.shootTimer - dt);
      en.contactCooldown = Math.max(0, en.contactCooldown - dt);
      en.strafeTimer -= dt;
      if (en.boss) {
        if (en.hp <= Math.floor(en.maxHp / 2)) en.phase = 2;
        if (en.phase >= 2) { en.chargeTimer -= dt; en.teleportTimer -= dt; }
      }
      // knockback and separation
      if (Math.abs(en.knockX) > 0.05 || Math.abs(en.knockY) > 0.05) {
        moveEnemy(en, en.knockX * k, en.knockY * k);
        en.knockX *= Math.pow(0.82, k); en.knockY *= Math.pow(0.82, k);
      }
      const c = enemyCenter(en);
      const dx = pcx - c.x, dy = pcy - c.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist, ny = dy / dist;
      en.dirX = nx; en.dirY = ny;
      if (en.def && en.def.frontShield) {
        en.turnTimer = Math.max(0, (en.turnTimer || 0) - dt);
        if (!en.facing) en.facing = 'down';
        const faceLocked = en.stunTimer > 0 || en.state === 'windup' || en.state === 'attack';
        if (!faceLocked && en.turnTimer <= 0) {
          const axp = Math.abs(dx), ayp = Math.abs(dy);
          const nf = axp > ayp ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
          if (nf !== en.facing) { en.facing = nf; en.turnTimer = 0.42; }
          else en.turnTimer = 0.15;
        }
      }
      if (!en.boss) {
        if (en.def && en.def.frontShield && en.facing) en.flip = en.facing === 'left';
        else if (dx < -2) en.flip = true; else if (dx > 2) en.flip = false;
      }
      if (en.stunTimer > 0) continue;
      const def = en.def;

      if (def.category === 'flyer') {
        // ---------------- bats: erratic zig-zag flight over hazards ----------------
        en.zigTimer -= dt;
        if (en.zigTimer <= 0) {
          en.zigTimer = 0.24 + Math.random() * 0.3;
          en.zigDir = Math.random() < 0.5 ? -1 : 1;
          en.zigBias = 0.55 + Math.random() * 0.55;
        }
        // stale, slightly off-course dive heading instead of a perfect lock-on
        en.aimTimer -= dt;
        if (en.aimTimer <= 0) {
          en.aimTimer = 0.32 + Math.random() * 0.42;
          const diveAng = Math.atan2(ny, nx) + (Math.random() * 2 - 1) * 0.55;
          en.aimX = Math.cos(diveAng); en.aimY = Math.sin(diveAng);
        }
        const baseAng = Math.atan2(en.aimY, en.aimX);
        const wobble = Math.sin(en.anim * 2.4 + en.seed) * 0.35;
        const ang = baseAng + en.zigDir * en.zigBias + wobble;
        const sp = def.speed * k;
        let moved = moveEnemy(en, Math.cos(ang) * sp, Math.sin(ang) * sp);
        if (!moved) {
          en.zigDir *= -1;
          const ang2 = baseAng + en.zigDir * en.zigBias - wobble;
          moved = moveEnemy(en, Math.cos(ang2) * sp, Math.sin(ang2) * sp);
          if (!moved) moveEnemy(en, en.aimX * sp * 0.6, en.aimY * sp * 0.6);
        }
        const c2 = enemyCenter(en);
        if (Math.abs(pcx - c2.x) < 12 && Math.abs(pcy - c2.y) < 11 && en.contactCooldown <= 0) {
          const res = hurtPlayer(1, c2.x, c2.y, true);
          en.contactCooldown = 0.75;
          if (res === 'blocked') { en.knockX -= nx * 2; en.knockY -= ny * 2; en.stunTimer = Math.max(en.stunTimer, 0.18); }
        }
        continue;
      }
      if (def.category === 'sword') {
        // ---------------- sword enemies & Iron Knight ----------------
        if (en.charging > 0) {
          en.charging -= dt;
          const moved = moveEnemy(en, en.chargeX * def.speed * 3.6 * (en.phase >= 2 ? 1.2 : 1) * k, en.chargeY * def.speed * 3.6 * (en.phase >= 2 ? 1.2 : 1) * k);
          if (!moved) en.charging = 0;
          if (Math.random() < 0.5) spawnParticles(c.x, c.y + 8, 1, ['#ffcf4a', '#ff9d2e'], { life: 0.3, speed: 0.5, gravity: 0, up: 0.4 });
          if (Math.abs(pcx - c.x) < en.size * 0.5 + 7 && Math.abs(pcy - c.y) < en.size * 0.5 + 6 && en.contactCooldown <= 0) {
            const res = hurtPlayer(1, c.x, c.y, true);
            en.contactCooldown = 0.7;
            if (res === 'blocked') { en.charging = 0; en.stunTimer = 0.35; en.cooldown = Math.max(en.cooldown, 0.5); }
          }
          continue;
        }
        if (en.state === 'windup') {
          en.stateTimer -= dt;
          if (en.stateTimer <= 0) {
            en.state = 'attack';
            en.stateTimer = def.active * (en.phase >= 2 ? 1.15 : 1);
            en.attackHit = false;
            if (!en.boss) sfx('enemy_shot');
          }
          continue;
        }
        if (en.state === 'attack') {
          en.stateTimer -= dt;
          if (!en.attackHit) {
            const reach = en.boss ? 43 : 29;
            // Enemies commit to the direction recorded at wind-up.
            const adx = pcx - c.x, ady = pcy - c.y; const ad = Math.hypot(adx, ady) || 1;
            const align = (adx / ad) * en.attackDirX + (ady / ad) * en.attackDirY;
            if (ad <= reach && align > 0.15) {
              en.attackHit = true;
              const res = hurtPlayer(1, c.x, c.y, true);
              if (res === 'blocked') { en.stunTimer = 0.35; en.state = 'move'; en.stateTimer = 0; en.cooldown = Math.max(en.cooldown, 0.55); }
            }
          }
          if (en.stateTimer <= 0) {
            en.state = 'move';
            en.cooldown = def.cooldown * (en.phase >= 2 ? 0.68 : 1) * (0.85 + Math.random() * 0.3);
          }
          continue;
        }
        // move state
        const aggroR = def.aggro || 170;
        const inAggro = en.boss || dist <= aggroR;
        if (!inAggro) {
          // wander slowly until the hero comes within notice range
          en.roamTimer -= dt;
          if (en.roamTimer <= 0 || (!en.roamX && !en.roamY)) {
            en.roamTimer = 1.1 + Math.random() * 1.6;
            const ra = Math.random() * Math.PI * 2;
            en.roamX = Math.cos(ra); en.roamY = Math.sin(ra);
          }
          const rsp = def.speed * 0.5 * k;
          if (!moveEnemy(en, en.roamX * rsp, en.roamY * rsp)) {
            en.roamTimer = 0; en.roamX = 0; en.roamY = 0;
          }
        } else {
          // Imprecise pursuit: commit to a rough heading and only re-aim now and then.
          en.aimTimer -= dt;
          if (en.aimTimer <= 0) {
            en.aimTimer = (en.boss ? 0.34 : 0.55) + Math.random() * (en.boss ? 0.3 : 0.55);
            const spread = dist < 34 ? 0.2 : (en.boss ? 0.28 : 0.6);
            const aimAng = Math.atan2(ny, nx) + (Math.random() * 2 - 1) * spread;
            en.aimX = Math.cos(aimAng); en.aimY = Math.sin(aimAng);
            en.slideDir = Math.random() < 0.5 ? 1 : -1;
          }
          if (en.cooldown <= 0 && dist <= def.attackRange) {
            en.state = 'windup';
            en.stateTimer = def.windup * (en.phase >= 2 ? 0.78 : 1);
            en.attackDirX = nx; en.attackDirY = ny;
            continue;
          }
          if (en.boss && en.phase >= 2 && en.chargeTimer <= 0 && dist > 58 && dist < 260) {
            en.charging = 0.55;
            en.chargeX = nx; en.chargeY = ny;
            en.chargeTimer = (def.dashCooldown || 3.2) * (0.62 + Math.random() * 0.25);
            sfx('boss_roar');
            continue;
          }
          const sp = def.speed * (en.phase >= 2 ? 1.24 : 1) * k;
          let mx = 0, my = 0;
          if (dist > def.attackRange * 0.72) { mx = en.aimX * sp; my = en.aimY * sp; }
          const moved = moveEnemy(en, mx, my);
          if (!moved && (mx || my)) {
            // slide around obstacles on a randomly chosen side
            const sideX = -en.aimY * en.slideDir, sideY = en.aimX * en.slideDir;
            if (!moveEnemy(en, sideX * sp * 0.9, sideY * sp * 0.9)) en.slideDir *= -1;
          }
        }
        // contact damage when very close
        if (Math.abs(pcx - c.x) < en.size * 0.45 + 6 && Math.abs(pcy - c.y) < en.size * 0.45 + 5 && en.contactCooldown <= 0) {
          const res = hurtPlayer(1, c.x, c.y, true);
          en.contactCooldown = 0.75;
          if (res === 'blocked') { en.knockX -= nx * 2; en.knockY -= ny * 2; en.stunTimer = 0.18; }
        }
      } else {
        // ---------------- shooter enemies & Ember Warlock ----------------
        if (en.boss && en.phase >= 2 && en.teleportTimer <= 0 && en.state !== 'cast') {
          en.teleportTimer = 3.4;
          const nc = teleportBoss(en, pcx, pcy);
          if (nc) {
            spawnParticles(c.x, c.y, 14, ['#ffcf4a', '#ff5c6e', '#ffffff'], { life: 0.5, speed: 2.2, gravity: 0 });
            en.x = nc.x - en.size / 2; en.y = nc.y - en.size / 2;
            spawnParticles(nc.x, nc.y, 14, ['#ffcf4a', '#ff5c6e', '#ffffff'], { life: 0.5, speed: 2.2, gravity: 0 });
          }
          continue;
        }
        if (en.state === 'cast') {
          en.stateTimer -= dt;
          if (en.stateTimer <= 0) {
            enemyFire(en);
            en.state = 'move';
          }
          continue;
        }
        if (en.shootTimer <= 0 && dist <= def.aggro) {
          en.state = 'cast';
          en.stateTimer = def.windup * (en.phase >= 2 ? 0.74 : 1);
          en.shootTimer = def.shootCooldown * (en.phase >= 2 ? 0.66 : 1) * (0.88 + Math.random() * 0.24);
          // aim when the wind-up starts, with scatter, so the shot can miss a moving hero
          en.shotAng = Math.atan2(ny, nx) + (Math.random() * 2 - 1) * (en.boss ? 0.09 : 0.17);
          continue;
        }
        // movement: keep distance and strafe
        const keep = def.keepDist;
        let mx = 0, my = 0;
        if (dist < keep - 12) { mx = -nx; my = -ny; }
        else if (dist > keep + 24) { mx = nx; my = ny; }
        else {
          if (en.strafeTimer <= 0) { en.strafeDir *= -1; en.strafeTimer = 1.2 + Math.random() * 1.4; }
          mx = -ny * en.strafeDir; my = nx * en.strafeDir;
        }
        const sp = def.speed * (en.phase >= 2 ? 1.24 : 1) * k;
        const moved = moveEnemy(en, mx * sp, my * sp);
        if (!moved) {
          en.strafeDir *= -1; en.strafeTimer = 1.0 + Math.random();
          // push away/toward along the other axis
          moveEnemy(en, (mx === 0 ? nx : 0) * sp, (my === 0 ? ny : 0) * sp);
        }
        if (Math.abs(pcx - c.x) < en.size * 0.45 + 5 && Math.abs(pcy - c.y) < en.size * 0.45 + 5 && en.contactCooldown <= 0) {
          const res = hurtPlayer(1, c.x, c.y, true);
          en.contactCooldown = 0.85;
          if (res === 'blocked') { en.knockX -= nx * 2; en.knockY -= ny * 2; en.stunTimer = 0.2; }
        }
      }
    }
    G.enemies = G.enemies.filter((e) => e.alive);
  }
  function teleportBoss(en, pcx, pcy) {
    for (let tries = 0; tries < 24; tries++) {
      const x = 24 + Math.random() * (W - 48), y = 24 + Math.random() * (PH - 48);
      const d = Math.hypot(x - pcx, y - pcy);
      if (d < 54 || d > 150) continue;
      const probe = { boss: true, size: en.size, x: x - en.size / 2, y: y - en.size / 2 };
      if (!enemyBlockedAt(probe, probe.x, probe.y)) return { x, y };
    }
    return null;
  }

  /* ------------------------------------------------------- rupees & pots */
  function floorUnderBreakable(c, r) {
    const counts = new Map();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nc >= C.COLS || nr < 0 || nr >= C.ROWS) continue;
      const id = tileAt(nc, nr);
      if (id === 'pot' || id === 'cracked_wall') continue;
      const def = T.getDef(id, G.project);
      if (def.solid || def.hazard || def.liquid) continue;
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    let best = 'grass', bestN = 0;
    for (const [id, n] of counts) if (n > bestN) { best = id; bestN = n; }
    return best;
  }
  function pickRupeeKind(boss) {
    const r = Math.random();
    if (boss) return r < 0.3 ? 'green' : r < 0.75 ? 'blue' : 'red';
    return r < 0.68 ? 'green' : r < 0.94 ? 'blue' : 'red';
  }
  function spawnRupeeDrop(cx, cy, kind) {
    const k = D.RUPEE_KINDS[kind] ? kind : 'green';
    const ang = Math.random() * Math.PI * 2;
    const sp = 1.2 + Math.random() * 1.5;
    G.rupeeDrops.push({
      kind: k,
      x: clamp(cx - 8, 0, W - 16), y: clamp(cy - 8, 0, PH - 16),
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      age: 0, phase: Math.random() * 6, dead: false
    });
  }
  function scatterRupees(cx, cy, count, boss) {
    for (let i = 0; i < count; i++) spawnRupeeDrop(cx, cy, pickRupeeKind(boss));
  }
  function breakPotAt(c, r) {
    if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) return false;
    if (tileAt(c, r) !== 'pot') return false;
    G.clearedTiles.set(G.sectionKey + '|' + (r * C.COLS + c), floorUnderBreakable(c, r));
    const cx = c * 16 + 8, cy = r * 16 + 8;
    sfx('pot_break');
    spawnParticles(cx, cy, 12, ['#c98f6b', '#e8b58f', '#8a5a3a', '#ffffff'], { life: 0.45, speed: 2.4, gravity: 0.03 });
    scatterRupees(cx, cy, 1 + Math.floor(Math.random() * 3), false);
    saveRunProgress(false);
    return true;
  }
  function breakCrackedWallAt(c, r) {
    if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) return false;
    if (tileAt(c, r) !== 'cracked_wall') return false;
    G.clearedTiles.set(G.sectionKey + '|' + (r * C.COLS + c), floorUnderBreakable(c, r));
    const cx = c * 16 + 8, cy = r * 16 + 8;
    spawnParticles(cx, cy, 16, ['#757c90', '#a3abc0', '#525a70', '#2c3040', '#ffffff'], { life: 0.52, speed: 2.7, gravity: 0.045 });
    saveRunProgress(false);
    return true;
  }
  function collectRupee(kind, cx, cy) {
    const spec = D.RUPEE_KINDS[kind] || D.RUPEE_KINDS.green;
    G.rupees += spec.value;
    sfx('rupee');
    spark(cx, cy, [spec.light, spec.color, '#ffffff'], 8);
  }
  function rupeeBlockedAt(x, y) {
    const c = Math.floor((x + 8) / 16), r = Math.floor((y + 8) / 16);
    if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) return true;
    return tileSolidAt(c, r);
  }
  function updateRupeePickups(dt, k) {
    const p = G.player;
    for (const rp of G.rupeePickups) {
      if (rp.taken) continue;
      const cx = rp.x + 8, cy = rp.y + 8;
      if (Math.abs(cx - (p.x + 8)) < 13 && Math.abs(cy - (p.y + 9)) < 14) {
        rp.taken = true;
        G.takenRupees.add(G.sectionKey + '|' + rp.id);
        collectRupee(rp.kind, cx, cy);
        saveRunProgress(false);
      }
    }
    G.rupeePickups = G.rupeePickups.filter((rp) => !rp.taken);
  }
  function updateRupeeDrops(dt, k) {
    if (!G.rupeeDrops.length) return;
    const p = G.player;
    for (const rd of G.rupeeDrops) {
      if (rd.dead) continue;
      rd.age += dt;
      if (Math.abs(rd.vx) > 0.02 || Math.abs(rd.vy) > 0.02) {
        const nx = rd.x + rd.vx * k, ny = rd.y + rd.vy * k;
        const nxC = clamp(nx, 0, W - 16), nyC = clamp(ny, 0, PH - 16);
        if (nxC !== nx || rupeeBlockedAt(nxC, rd.y)) rd.vx *= -0.62; else rd.x = nx;
        if (nyC !== ny || rupeeBlockedAt(rd.x, nyC)) rd.vy *= -0.62; else rd.y = ny;
        const slow = Math.pow(0.84, k);
        rd.vx *= slow; rd.vy *= slow;
        if (Math.abs(rd.vx) < 0.025) rd.vx = 0;
        if (Math.abs(rd.vy) < 0.025) rd.vy = 0;
      }
      if (rd.age >= 0.22) {
        const cx = rd.x + 8, cy = rd.y + 8;
        if (Math.abs(cx - (p.x + 8)) < 13 && Math.abs(cy - (p.y + 9)) < 14) {
          rd.dead = true;
          collectRupee(rd.kind, cx, cy);
        }
      }
    }
    G.rupeeDrops = G.rupeeDrops.filter((rd) => !rd.dead);
  }

  /* ---------------------------------------------------------- main update */
  function updatePickups(dt, k) {
    const p = G.player;
    for (const pk of G.pickups) {
      pk.life -= dt;
      if (pk.life <= 0) continue;
      const cx = pk.x + 5, cy = pk.y + 5;
      if (Math.abs(cx - (p.x + 8)) < 12 && Math.abs(cy - (p.y + 10)) < 13 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        pk.life = 0;
        sfx('pickup');
        spark(cx, cy, ['#ff8fa5', '#ffd0d8', '#ffffff'], 8);
      }
    }
    G.pickups = G.pickups.filter((pk) => pk.life > 0);
  }
  function updateKeyPickups(dt, k) {
    const p = G.player;
    for (const kp of G.keyPickups) {
      if (kp.taken) continue;
      const cx = kp.x + 8, cy = kp.y + 8;
      if (Math.abs(cx - (p.x + 8)) < 13 && Math.abs(cy - (p.y + 9)) < 14) {
        kp.taken = true;
        G.takenKeys.add(G.sectionKey + '|' + kp.id);
        G.keys[kp.kind] = (G.keys[kp.kind] || 0) + 1;
        if (G.journal && !G.journal.keysFound[kp.kind]) {
          G.journal.keysFound[kp.kind] = { area: D.coordLabel(Math.floor(kp.x / 16), Math.floor(kp.y / 16)), section: G.sectionKey, areaName: G.section ? G.section.name : '' };
        }
        const spec = D.KEYS[kp.kind] || {};
        sfx('pickup');
        spark(cx, cy, [spec.light || '#ffe27a', spec.color || '#ffcf4a', '#ffffff'], 9);
        saveRunProgress(true);
      }
    }
    G.keyPickups = G.keyPickups.filter((kp) => !kp.taken);
  }
  function syncFireButton() {
    const el = $('btnFire');
    const can = !!(G.running && G.hasFireball && G.mana > 0);
    if (can === G._fireBtnCan) return;
    G._fireBtnCan = can;
    if (el) {
      el.classList.toggle('unavailable', !can);
      el.setAttribute('aria-disabled', can ? 'false' : 'true');
    }
  }
  function updateSpellPickups(dt, k) {
    const p = G.player;
    for (const sp of G.spellPickups) {
      if (sp.taken) continue;
      const cx = sp.x + 8, cy = sp.y + 8;
      if (Math.abs(cx - (p.x + 8)) < 13 && Math.abs(cy - (p.y + 9)) < 14) {
        sp.taken = true;
        G.takenPickups.add(G.sectionKey + '|' + sp.id);
        if (sp.type === 'fireball') {
          G.hasFireball = true;
          if (G.foundItems) G.foundItems.add('fireball');
          G.mana = Math.min(D.MANA_MAX, G.mana + D.FIREBALL_CHARGES);
          sfx('mana_refill');
          spark(cx, cy, ['#fff3a8', '#ffb43a', '#ff6d1e', '#ffffff'], 12);
          queueItemGet('fireball');
        } else if (sp.type === 'lantern') {
          G.hasLantern = true;
          if (G.foundItems) G.foundItems.add('lantern');
          sfx('pickup');
          spark(cx, cy, ['#fff3a8', '#ffd35c', '#ffffff', '#ffb43a'], 12);
          queueItemGet('lantern');
        } else if (sp.type === 'bosskey') {
          G.hasBossKey = true;
          if (G.foundItems) G.foundItems.add('bosskey');
          sfx('pickup');
          spark(cx, cy, ['#fff3a8', '#ffcf4a', '#ff8a9a', '#ffffff'], 12);
          queueItemGet('bosskey');
        } else if (sp.type === 'compass') {
          G.hasCompass = true;
          if (G.foundItems) G.foundItems.add('compass');
          sfx('map_open');
          spark(cx, cy, ['#fff3a8', '#ffcf4a', '#8fe0ff', '#ffffff'], 12);
          if (SGB.App && SGB.App.toast) SGB.App.toast('Secrets found!', 1800);
          queueItemGet('compass');
        } else {
          G.mana = D.MANA_MAX;
          sfx('mana_refill');
          spark(cx, cy, ['#9ae8ff', '#3f8cff', '#ffffff', '#d8f6ff'], 10);
        }
        syncFireButton();
        saveRunProgress(true);
      }
    }
    G.spellPickups = G.spellPickups.filter((sp) => !sp.taken);
  }
  function tryCastFireball() {
    if (!G.hasFireball || G.mana <= 0) {
      if (G.time - G.castDeniedAt > 0.4) {
        G.castDeniedAt = G.time;
        sfx('locked');
      }
      return false;
    }
    if (G.fireballCooldown > 0) return false;
    G.mana -= 1;
    G.fireballCooldown = 0.28;
    const p = G.player;
    const [fx, fy] = faceVec(p.dir);
    const x = p.x + 8 + fx * 10, y = p.y + 8 + fy * 10;
    G.fireballs.push({ x, y, vx: fx * 2.7, vy: fy * 2.7, life: 2.2, r: 4, wobble: Math.random() * 6, dead: false });
    sfx('fireball_cast');
    spark(x, y, ['#ffe36b', '#ff8a2e', '#fff7c2'], 5);
    syncFireButton();
    return true;
  }
  function updateFireballs(dt, k) {
    if (!G.fireballs.length) return;
    for (const fb of G.fireballs) {
      if (fb.dead) continue;
      fb.x += fb.vx * k; fb.y += fb.vy * k;
      fb.life -= dt; fb.wobble += dt * 16;
      if (fb.life <= 0) { fb.dead = true; continue; }
      const c = Math.floor(fb.x / 16), r = Math.floor(fb.y / 16);
      if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) { fb.dead = true; continue; }
      if (tileAt(c, r) === 'pot') {
        fb.dead = true;
        breakPotAt(c, r);
        continue;
      }
      if (tileSolidAt(c, r)) {
        fb.dead = true;
        sfx('fireball_hit');
        spark(fb.x - fb.vx * 2, fb.y - fb.vy * 2, ['#ffe36b', '#ff8a2e', '#ffffff'], 7);
        continue;
      }
      let hitSwitch = false;
      for (const sw of G.switches) {
        const sb = switchBox(sw);
        if (fb.x + fb.r > sb.x && fb.x - fb.r < sb.x + sb.w && fb.y + fb.r > sb.y && fb.y - fb.r < sb.y + sb.h) {
          fb.dead = true;
          toggleSwitch(sw);
          spawnParticles(fb.x, fb.y, 8, ['#ffe36b', '#ff8a2e', '#ffffff'], { life: 0.35, speed: 2.2, gravity: 0 });
          hitSwitch = true;
          break;
        }
      }
      if (hitSwitch) continue;
      for (const en of G.enemies) {
        if (!en.alive) continue;
        const eb = enemyBox(en);
        if (fb.x + fb.r > eb.x && fb.x - fb.r < eb.x + eb.w && fb.y + fb.r > eb.y && fb.y - fb.r < eb.y + eb.h) {
          fb.dead = true;
          sfx('fireball_hit');
          spawnParticles(fb.x, fb.y, 10, ['#ffe36b', '#ff8a2e', '#ff4b2e', '#fff7c2'], { life: 0.38, speed: 2.4, gravity: 0 });
          damageEnemy(en, 2, fb.x - fb.vx * 4, fb.y - fb.vy * 4, 'fireball');
          break;
        }
      }
    }
    G.fireballs = G.fireballs.filter((fb) => !fb.dead);
  }

  /* --------------------------------------------- four-slot inventory & items */
  function itemDisplayName(item) {
    if (!item) return 'Empty';
    if (item.kind === 'wateringcan') return item.full ? 'Watering Can (full)' : 'Watering Can (empty)';
    if (item.kind === 'apple') {
      const n = Math.max(1, item.count | 0);
      return n > 1 ? `Apple ×${n}` : 'Apple';
    }
    if (item.kind === 'bow') return 'Bow & Arrow';
    if (item.kind === 'boomerang') return 'Boomerang';
    if (item.kind === 'axe') return 'Axe';
    if (item.kind === 'pickaxe') return 'Pickaxe';
    if (item.kind === 'bomb') return 'Bomb';
    return 'Item';
  }
  function inventoryFullNotice(name) {
    if (G.time - G.invFullMsgAt < 1.25) return;
    G.invFullMsgAt = G.time;
    sfx('locked');
    if (SGB.App && SGB.App.toast) SGB.App.toast('Inventory full — no empty slot for ' + name, 1700);
  }
  function nextInvSeq() {
    G.invSeq = (G.invSeq | 0) + 1;
    return G.invSeq;
  }
  function cloneInventoryItem(item) {
    if (!item || !item.kind) return null;
    const out = { kind: item.kind };
    if (item.kind === 'wateringcan') out.full = !!item.full;
    if (item.kind === 'apple') out.count = Math.max(1, item.count | 0);
    return out;
  }
  function makeInventoryItem(item, seq) {
    const out = { kind: item.kind };
    if (item.kind === 'wateringcan') out.full = !!item.full;
    if (item.kind === 'apple') out.count = Math.max(1, item.count | 0);
    out.seq = seq;
    return out;
  }
  function addInventoryItem(item, noticeName, dropAt) {
    if (!item || !item.kind) return -1;
    const kind = item.kind;
    const amount = kind === 'apple' ? clamp(Math.max(1, item.count | 0), 1, 999) : 1;
    // Only one of each item is held; apples stack in a single slot with a stored count.
    const existingIdx = G.inventory.findIndex((v) => v && v.kind === kind);
    if (existingIdx >= 0) {
      if (kind === 'apple') {
        const stack = G.inventory[existingIdx];
        stack.count = Math.min(999, Math.max(1, stack.count | 0) + amount);
        renderInventoryHud();
      }
      return existingIdx;
    }
    const slot = G.inventory.findIndex((v) => !v);
    if (slot >= 0) {
      G.inventory[slot] = makeInventoryItem(kind === 'apple' ? { kind, count: amount } : item, nextInvSeq());
      renderInventoryHud();
      return slot;
    }
    if (!dropAt) {
      inventoryFullNotice(noticeName || 'that item');
      return -1;
    }
    // Full belt: drop only the first-collected item where the fifth item was picked up,
    // and put the newly collected item into that slot.
    let oldestIdx = -1;
    let oldestSeq = Infinity;
    for (let i = 0; i < G.inventory.length; i++) {
      const it = G.inventory[i];
      if (!it) continue;
      const s = Number.isFinite(it.seq) ? it.seq : i;
      if (s < oldestSeq) { oldestSeq = s; oldestIdx = i; }
    }
    if (oldestIdx < 0) oldestIdx = 0;
    const dropped = G.inventory[oldestIdx];
    if (dropped) {
      const droppedItem = cloneInventoryItem(dropped);
      G.itemPickups.push({
        id: 'drop_' + (G.uidCounter++),
        type: droppedItem.kind,
        droppedItem,
        x: clamp(Math.round(dropAt.x), 0, W - 16),
        y: clamp(Math.round(dropAt.y), 0, PH - 16),
        phase: Math.random() * 6,
        lock: true,
        taken: false
      });
      if (SGB.App && SGB.App.toast) SGB.App.toast('Inventory full — dropped ' + itemDisplayName(droppedItem) + ' here', 1700);
    }
    G.inventory[oldestIdx] = makeInventoryItem(kind === 'apple' ? { kind, count: amount } : item, nextInvSeq());
    renderInventoryHud();
    return oldestIdx;
  }
  function selectInvSlot(i) {
    const n = D.INV_SLOTS;
    i = Math.max(0, Math.min(n - 1, i | 0));
    if (G.invSlot === i) return;
    G.invSlot = i;
    sfx('menu');
    renderInventoryHud();
  }
  function cycleInvSlot(dir) {
    const n = D.INV_SLOTS;
    G.invSlot = ((G.invSlot + dir) % n + n) % n;
    sfx('menu');
    renderInventoryHud();
  }
  function ensureInventoryHud() {
    if (G._invEls) return;
    const wrap = $('gameInventory');
    if (!wrap) return;
    wrap.innerHTML = '';
    G._invEls = [];
    for (let i = 0; i < D.INV_SLOTS; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'inv-slot';
      b.dataset.slot = String(i);
      b.innerHTML = `<span class="inv-num">${i + 1}</span><span class="inv-count hidden"></span><canvas width="32" height="32"></canvas>`;
      const cv = b.querySelector('canvas');
      const cnt = b.querySelector('.inv-count');
      b.addEventListener('click', (ev) => {
        ev.preventDefault();
        if (!G.running) return;
        selectInvSlot(i);
      });
      wrap.appendChild(b);
      G._invEls.push({ btn: b, cv, cnt });
    }
  }
  function syncItemButton() {
    const el = $('btnItem');
    const can = !!(G.running && G.inventory[G.invSlot]);
    if (can === G._itemBtnCan) return;
    G._itemBtnCan = can;
    if (el) {
      el.classList.toggle('unavailable', !can);
      el.setAttribute('aria-disabled', can ? 'false' : 'true');
    }
  }
  function renderInventoryHud() {
    ensureInventoryHud();
    if (!G._invEls) return;
    for (let i = 0; i < G._invEls.length; i++) {
      const entries = G._invEls[i];
      const item = G.inventory[i] || null;
      entries.btn.classList.toggle('selected', i === G.invSlot);
      entries.btn.classList.toggle('filled', !!item);
      const cg = entries.cv.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.clearRect(0, 0, 32, 32);
      if (item) {
        const kind = item.kind === 'wateringcan' ? (item.full ? 'wateringcan_full' : 'wateringcan') : item.kind;
        cg.drawImage(Sp.getFrame(kind, 0), 0, 0, 32, 32);
      }
      if (entries.cnt) {
        if (item && item.kind === 'apple') {
          entries.cnt.textContent = String(Math.max(1, item.count | 0));
          entries.cnt.classList.remove('hidden');
        } else {
          entries.cnt.textContent = '';
          entries.cnt.classList.add('hidden');
        }
      }
      const label = itemDisplayName(item);
      entries.btn.title = `Slot ${i + 1}: ${label}`;
      entries.btn.setAttribute('aria-label', `Slot ${i + 1}: ${label}`);
    }
    syncItemButton();
  }
  function useSelectedItem() {
    const p = G.player;
    const item = G.inventory[G.invSlot];
    if (!item) {
      if (G.time - G.itemDeniedAt > 0.4) { G.itemDeniedAt = G.time; sfx('locked'); }
      return false;
    }
    const [fx, fy] = faceVec(p.dir);
    const pc = Math.floor((p.x + 8) / 16), pr = Math.floor((p.y + 8) / 16);
    const cells = [[pc + fx, pr + fy], [pc, pr]];
    if (item.kind === 'wateringcan') {
      if (!item.full) {
        for (const [c, r] of cells) {
          if (G.springs.some((s) => s.x === c * 16 && s.y === r * 16)) {
            item.full = true;
            sfx('mana_refill');
            spark(c * 16 + 8, r * 16 + 8, ['#9ae8ff', '#3f8cff', '#ffffff'], 9);
            renderInventoryHud();
            return true;
          }
        }
        if (G.time - G.itemDeniedAt > 0.5) { G.itemDeniedAt = G.time; sfx('locked'); }
        return false;
      }
      for (const [c, r] of cells) {
        const sap = G.saplings.find((s) => !s.grown && s.x === c * 16 && s.y === r * 16);
        if (sap) {
          sap.grown = true;
          G.grownTrees.add(G.sectionKey + '|' + sap.id);
          item.full = false;
          sfx('pickup');
          spark(sap.x + 8, sap.y + 8, ['#9af5b2', '#3fbf68', '#ffffff'], 10);
          renderInventoryHud();
          saveRunProgress(true);
          return true;
        }
      }
      if (G.time - G.itemDeniedAt > 0.5) { G.itemDeniedAt = G.time; sfx('locked'); }
      return false;
    }
    if (item.kind === 'apple') {
      if (p.hp >= p.maxHp) {
        if (G.time - G.itemDeniedAt > 0.6) {
          G.itemDeniedAt = G.time;
          sfx('locked');
          if (SGB.App && SGB.App.toast) SGB.App.toast('Health is already full', 1400);
        }
        return false;
      }
      p.hp = Math.min(p.maxHp, p.hp + 1);
      const stackCount = Math.max(1, item.count | 0);
      if (stackCount <= 1) G.inventory[G.invSlot] = null;
      else item.count = stackCount - 1;
      sfx('pickup');
      spark(p.x + 8, p.y + 8, ['#ff8fa5', '#ffd0d8', '#ffffff'], 8);
      renderInventoryHud();
      return true;
    }
    if (item.kind === 'bow') {
      if (G.bowCooldown > 0) return false;
      G.bowCooldown = 0.4;
      const [fx2, fy2] = faceVec(p.dir);
      const bx = p.x + 8 + fx2 * 10, by = p.y + 8 + fy2 * 10;
      G.arrows.push({ x: bx, y: by, vx: fx2 * 4.2, vy: fy2 * 4.2, life: 1.25, r: 3, dead: false });
      sfx('bow_shoot');
      spark(bx, by, ['#fff3c2', '#d9b26f'], 3);
      return true;
    }
    if (item.kind === 'boomerang') {
      if (G.boomerangActive) return false;
      const [fx3, fy3] = faceVec(p.dir);
      G.boomerangActive = {
        x: p.x + 8 + fx3 * 8, y: p.y + 8 + fy3 * 8, dirX: fx3, dirY: fy3,
        phase: 'out', dist: 0, maxDist: 84, spin: 0, speed: 3.1, hitOut: new Set(), hitBack: new Set()
      };
      sfx('boomerang_throw');
      return true;
    }
    if (item.kind === 'bomb') {
      if (G.bombCooldown > 0) return false;
      G.bombCooldown = 1.5;
      G.bombs.push({ x: p.x + 8, y: p.y + 12, fuse: 0.85, maxFuse: 0.85, exploded: false });
      return true;
    }
    if (item.kind === 'axe' || item.kind === 'pickaxe') {
      const [fx4, fy4] = faceVec(p.dir);
      const tc = Math.floor((p.x + 8) / 16) + fx4, tr = Math.floor((p.y + 8) / 16) + fy4;
      if (tc >= 0 && tc < C.COLS && tr >= 0 && tr < C.ROWS) {
        const id = tileAt(tc, tr);
        const ok = item.kind === 'axe' ? (id === 'tree' || id === 'pine') : (id === 'rock');
        if (ok) {
          G.clearedTiles.set(G.sectionKey + '|' + (tr * C.COLS + tc), 'grass');
          const cx = tc * 16 + 8, cy = tr * 16 + 8;
          if (item.kind === 'axe') {
            sfx('chop');
            spawnParticles(cx, cy, 12, ['#8a5a2f', '#b0703a', '#e0a266', '#2b8a49'], { life: 0.45, speed: 2.4, gravity: 0.02 });
          } else {
            sfx('rock_break');
            spawnParticles(cx, cy, 14, ['#7d8396', '#b4bac8', '#5d6375', '#ffffff'], { life: 0.5, speed: 2.6, gravity: 0.03 });
          }
          saveRunProgress(false);
          return true;
        }
      }
      if (G.time - G.itemDeniedAt > 0.5) { G.itemDeniedAt = G.time; sfx('locked'); }
      return false;
    }
    return false;
  }
  function updateArrows(dt, k) {
    if (!G.arrows.length) return;
    for (const ar of G.arrows) {
      if (ar.dead) continue;
      ar.x += ar.vx * k; ar.y += ar.vy * k;
      ar.life -= dt;
      if (ar.life <= 0) { ar.dead = true; continue; }
      const c = Math.floor(ar.x / 16), r = Math.floor(ar.y / 16);
      if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) { ar.dead = true; continue; }
      if (tileAt(c, r) === 'pot') {
        ar.dead = true;
        breakPotAt(c, r);
        continue;
      }
      if (tileSolidAt(c, r)) {
        ar.dead = true;
        sfx('arrow_hit');
        spark(ar.x - ar.vx * 2, ar.y - ar.vy * 2, ['#fff3c2', '#d9b26f', '#ffffff'], 5);
        continue;
      }
      for (const sw of G.switches) {
        const sb = switchBox(sw);
        if (ar.x + ar.r > sb.x && ar.x - ar.r < sb.x + sb.w && ar.y + ar.r > sb.y && ar.y - ar.r < sb.y + sb.h) {
          ar.dead = true;
          toggleSwitch(sw);
          break;
        }
      }
      if (ar.dead) continue;
      for (const en of G.enemies) {
        if (!en.alive) continue;
        const eb = enemyBox(en);
        if (ar.x + ar.r > eb.x && ar.x - ar.r < eb.x + eb.w && ar.y + ar.r > eb.y && ar.y - ar.r < eb.y + eb.h) {
          ar.dead = true;
          sfx('arrow_hit');
          spark(ar.x, ar.y, ['#fff3c2', '#ffd0d8', '#ffffff'], 7);
          damageEnemy(en, 2, ar.x - ar.vx * 4, ar.y - ar.vy * 4, 'arrow');
          break;
        }
      }
    }
    G.arrows = G.arrows.filter((ar) => !ar.dead);
  }
  function updateSwordBeams(dt, k) {
    if (!G.swordBeams.length) return;
    for (const b of G.swordBeams) {
      if (b.dead) continue;
      const step = Math.hypot(b.vx, b.vy) * k;
      b.x += b.vx * k; b.y += b.vy * k;
      b.dist += step;
      if (b.dist >= b.maxDist) { b.dead = true; continue; }
      const c = Math.floor(b.x / 16), r = Math.floor(b.y / 16);
      if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS || tileSolidAt(c, r)) {
        b.dead = true;
        spark(b.x - b.vx * 1.5, b.y - b.vy * 1.5, ['#bfefff', '#ffffff', '#ffe680'], 4);
        continue;
      }
      for (const en of G.enemies) {
        if (!en.alive) continue;
        const eb = enemyBox(en);
        if (b.x + 4 > eb.x && b.x - 4 < eb.x + eb.w && b.y + 4 > eb.y && b.y - 4 < eb.y + eb.h) {
          b.dead = true;
          damageEnemy(en, 1, b.x - b.vx * 2, b.y - b.vy * 2, 'sword');
          break;
        }
      }
    }
    G.swordBeams = G.swordBeams.filter((b) => !b.dead);
  }
  function updateBoomerang(dt, k) {
    const bm = G.boomerangActive;
    if (!bm) return;
    const p = G.player;
    const pcx = p.x + 8, pcy = p.y + 9;
    bm.spin += dt * 14;
    if (bm.phase === 'out') {
      const step = bm.speed * k;
      bm.x += bm.dirX * step; bm.y += bm.dirY * step;
      bm.dist += step;
      const c = Math.floor(bm.x / 16), r = Math.floor(bm.y / 16);
      if (bm.dist >= bm.maxDist || c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS || tileSolidAt(c, r)) {
        bm.phase = 'back';
      }
    } else {
      const dx = pcx - bm.x, dy = pcy - bm.y;
      const len = Math.hypot(dx, dy) || 1;
      if (len < 10) { G.boomerangActive = null; return; }
      const sp = 3.6 * k;
      bm.x += (dx / len) * sp; bm.y += (dy / len) * sp;
    }
    for (const en of G.enemies) {
      if (!en.alive) continue;
      const ec = enemyCenter(en);
      const eb = enemyBox(en);
      if (bm.x + 4 > eb.x && bm.x - 4 < eb.x + eb.w && bm.y + 4 > eb.y && bm.y - 4 < eb.y + eb.h) {
        const set = bm.phase === 'out' ? bm.hitOut : bm.hitBack;
        if (set.has(en.uid)) continue;
        set.add(en.uid);
        en.stunTimer = Math.max(en.stunTimer, 1.0);
        sfx('boomerang_hit');
        spark(ec.x, ec.y, ['#ffe0a8', '#ffd0a0', '#ffffff'], 7);
        damageEnemy(en, 1, bm.x, bm.y, 'boomerang');
      }
    }
  }
  function explodeBomb(b) {
    if (b.exploded) return;
    b.exploded = true;
    const bx = b.x, by = b.y;
    G.blasts.push({ x: bx, y: by, t: 0, dur: 0.38, r: 28 });
    sfx('bomb_boom');
    spawnParticles(bx, by, 24, ['#fff7c2', '#ffe36b', '#ff9d2e', '#ff4b2e', '#5a5168'], { life: 0.5, speed: 3.2, gravity: 0.02 });
    for (const en of G.enemies) {
      if (!en.alive) continue;
      const ec = enemyCenter(en);
      const reach = 28 + (en.boss ? en.size * 0.28 : 4);
      if (Math.hypot(ec.x - bx, ec.y - by) <= reach) {
        damageEnemy(en, 2, bx, by, 'bomb');
      }
    }
    const c0 = Math.max(0, Math.floor((bx - 28) / 16)), c1 = Math.min(C.COLS - 1, Math.floor((bx + 28) / 16));
    const r0 = Math.max(0, Math.floor((by - 28) / 16)), r1 = Math.min(C.ROWS - 1, Math.floor((by + 28) / 16));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const tx = c * 16 + 8, ty = r * 16 + 8;
        if (Math.hypot(tx - bx, ty - by) > 28) continue;
        const id = tileAt(c, r);
        if (id === 'pot') breakPotAt(c, r);
        else if (id === 'cracked_wall') breakCrackedWallAt(c, r);
      }
    }
  }
  function updateBombs(dt, k) {
    if (G.bombs && G.bombs.length) {
      for (const b of G.bombs) {
        if (b.exploded) continue;
        b.fuse -= dt;
        if (b.fuse <= 0) explodeBomb(b);
      }
      G.bombs = G.bombs.filter((b) => !b.exploded);
    }
    if (G.blasts && G.blasts.length) {
      for (const bl of G.blasts) bl.t += dt;
      G.blasts = G.blasts.filter((bl) => bl.t < bl.dur);
    }
  }
  function updateItemPickups(dt, k) {
    const p = G.player;
    for (let i = 0; i < G.itemPickups.length; i++) {
      const ip = G.itemPickups[i];
      if (ip.taken) continue;
      const cx = ip.x + 8, cy = ip.y + 8;
      const near = Math.abs(cx - (p.x + 8)) < 13 && Math.abs(cy - (p.y + 9)) < 14;
      if (ip.lock) {
        if (!near) ip.lock = false;
        continue;
      }
      if (!near) continue;
      const source = ip.droppedItem || { kind: ip.type };
      const item = source.kind === 'wateringcan'
        ? { kind: 'wateringcan', full: !!source.full }
        : source.kind === 'apple'
          ? { kind: 'apple', count: Math.max(1, source.count | 0) }
          : { kind: source.kind };
      const label = itemDisplayName(item);
      const slot = addInventoryItem(item, label, { x: ip.x, y: ip.y });
      if (slot < 0) continue;
      ip.taken = true;
      if (!ip.droppedItem) {
        G.takenItems.add(G.sectionKey + '|' + ip.id);
        if (G.foundItems) G.foundItems.add(ip.type);
        saveRunProgress(true);
      }
      sfx('pickup');
      spark(cx, cy, ['#9ae8ff', '#cfe4f7', '#ffffff'], 9);
      queueItemGet(source.kind);
    }
    G.itemPickups = G.itemPickups.filter((ip) => !ip.taken);
  }
  function updateSaplingApples(dt, k) {
    const p = G.player;
    for (const sap of G.saplings) {
      if (!sap.grown || sap.harvested) continue;
      const cx = sap.x + 8, cy = sap.y + 7;
      if (Math.abs(cx - (p.x + 8)) < 12 && Math.abs(cy - (p.y + 9)) < 13) {
        const slot = addInventoryItem({ kind: 'apple' }, 'the Apple', { x: sap.x, y: sap.y });
        if (slot < 0) continue;
        sap.harvested = true;
        G.harvestedApples.add(G.sectionKey + '|' + sap.id);
        sfx('pickup');
        spark(cx, cy, ['#ff8fa5', '#ffd0d8', '#ffffff'], 8);
        saveRunProgress(true);
      }
    }
  }
  function updateHeartPickups(dt, k) {
    const p = G.player;
    for (const hp of G.heartPickups) {
      if (hp.taken) continue;
      const cx = hp.x + 8, cy = hp.y + 8;
      if (Math.abs(cx - (p.x + 8)) < 13 && Math.abs(cy - (p.y + 9)) < 14) {
        hp.taken = true;
        G.takenHeartPieces.add(G.sectionKey + '|' + hp.id);
        G.heartPieces += 1;
        if (G.runStats) G.runStats.heartPieces += 1;
        if (G.heartPieces >= 4) {
          G.heartPieces = 0;
          const before = p.maxHp;
          p.maxHp = Math.min(8, p.maxHp + 1);
          p.hp = Math.min(p.maxHp, p.hp + 1);
          sfx('pickup');
          spawnParticles(cx, cy, 18, ['#ff8fa5', '#ffd0d8', '#ffcf4a', '#ffffff'], { life: 0.6, speed: 2.6, gravity: 0.01 });
          if (SGB.App && SGB.App.toast) {
            SGB.App.toast(p.maxHp > before
              ? `Heart Container! Maximum hearts increased to ${p.maxHp}`
              : 'Heart Container! Maximum hearts are already at the limit', 2600);
          }
          queueItemGet('heartcontainer');
        } else {
          sfx('pickup');
          spark(cx, cy, ['#ff8fa5', '#ffd0d8', '#ffffff', '#ffcf4a'], 10);
          if (SGB.App && SGB.App.toast) SGB.App.toast(`Heart Piece collected! (${G.heartPieces}/4)`, 1500);
        }
        saveRunProgress(true);
      }
    }
    G.heartPickups = G.heartPickups.filter((hp) => !hp.taken);
  }

  /* ---------------------------------------------------------- quest journal */
  function jEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function recordClue(npc) {
    if (!G.journal) return;
    const id = G.sectionKey + '|' + npc.id;
    const entry = {
      id, name: npc.name || 'Villager', text: npc.text || '...',
      area: D.coordLabel(Math.floor(npc.x / 16), Math.floor(npc.y / 16)),
      areaName: G.section ? G.section.name : '', section: G.sectionKey
    };
    const i = G.journal.clues.findIndex((c) => c.id === id);
    if (i >= 0) G.journal.clues[i] = entry; else G.journal.clues.push(entry);
  }
  function itemJournalBody(item) {
    if (!item) return '';
    if (item.kind === 'wateringcan') return item.full ? 'A full watering can. Use it while facing an apple sapling to grow an apple tree.' : 'An empty watering can. Use it while facing a water spring to fill it.';
    if (item.kind === 'apple') return 'A crisp apple. Use it to restore one heart when your health is not full.';
    if (item.kind === 'bow') return 'Bow & Arrow. Fires arrows in the facing direction with a short cooldown; arrows damage enemies and bosses and stop at solid walls.';
    if (item.kind === 'boomerang') return 'Boomerang. Throws out in the facing direction, damages and briefly stuns enemies on the way out and back, then returns to be thrown again.';
    if (item.kind === 'axe') return 'Axe. Use it while facing a tree or pine tile to chop it down to grass. It is not consumed.';
    if (item.kind === 'pickaxe') return 'Pickaxe. Use it while facing a boulder tile to shatter it into ground. It is not consumed.';
    if (item.kind === 'bomb') return 'Bomb. Sets a bomb at the hero\'s feet that flashes during a short fuse, then bursts to damage enemies and bosses, smash pots and break cracked walls. It recharges on a short cooldown and is not consumed.';
    return 'A useful item held in the inventory.';
  }
  function journalEntries() {
    const tab = G.journalTab || 'quests';
    const j = G.journal || { clues: [], keysFound: {}, doorsOpened: [] };
    const clues = j.clues || [];
    const kf = j.keysFound || {};
    const doors = j.doorsOpened || [];
    const inv = G.inventory || [];
    const builtAreas = Object.keys(G.project.sections || {}).length;
    const out = [];
    if (tab === 'quests') {
      const visited = G.visited.size;
      const exploreGoal = Math.max(1, Math.min(3, builtAreas));
      const keyNames = D.KEY_ORDER.filter((c) => kf[c]).map((c) => D.KEYS[c].name);
      const itemCount = inv.filter(Boolean).length;
      out.push({ badge: 'Quest', title: 'Explore the world', done: visited >= exploreGoal, sub: `${visited} of ${builtAreas} areas visited`, body: 'Walk through the edges of each area to discover new rooms and landmarks. Every area you enter is remembered for this run.', meta: `Areas visited: ${visited} of ${builtAreas}.` });
      out.push({ badge: 'Quest', title: 'Find the coloured keys', done: keyNames.length > 0, sub: keyNames.length ? `${keyNames.length} key colour(s) found` : 'No keys found yet', body: 'Collect keys from the world and keep them on your keyring. Each coloured key unlocks a matching locked door.', meta: keyNames.length ? 'Found keys: ' + keyNames.join(', ') + '.' : 'No keys found yet.' });
      out.push({ badge: 'Quest', title: 'Unlock a locked door', done: doors.length > 0, sub: doors.length ? `${doors.length} door(s) opened` : 'No doors opened yet', body: 'Walk into a coloured locked door while carrying its matching key to unlock it for the rest of the run.', meta: doors.length ? 'Opened: ' + doors.map((d) => `${D.KEYS[d.color] ? D.KEYS[d.color].name.replace(/ Key$/, '') : d.color} door at ${d.area}`).join(', ') + '.' : 'No locked doors opened yet.' });
      out.push({ badge: 'Quest', title: 'Talk to the villagers', done: clues.length > 0, sub: clues.length ? `${clues.length} clue(s) recorded` : 'No clues recorded yet', body: 'Speak to NPCs you meet. Everything they tell you is written into the Clues tab so you can read it again later.', meta: clues.length ? `Clues recorded: ${clues.length}.` : 'Talk to an NPC to record the first clue.' });
      out.push({ badge: 'Quest', title: 'Collect items and spells', done: itemCount > 0 || !!G.hasFireball, sub: `${itemCount} item(s) carried${G.hasFireball ? ' · fireball learned' : ''}`, body: 'Gather tools, weapons and spells from around the map. Held items are listed in the Items tab and used with the item action.', meta: `Inventory slots in use: ${itemCount} of ${D.INV_SLOTS}${G.hasFireball ? ` · Mana ${G.mana}/${D.MANA_MAX}` : ''}.` });
      out.push({ badge: 'Quest', title: 'Defeat a boss', done: G.defeatedBosses.size > 0, sub: G.defeatedBosses.size ? `${G.defeatedBosses.size} boss(es) defeated` : 'No bosses defeated yet', body: 'Bosses guard important places. Use your sword, fireballs, arrows and boomerang to defeat them and claim their Heart Container.', meta: `Bosses defeated: ${G.defeatedBosses.size}.` });
    } else if (tab === 'clues') {
      clues.forEach((c) => out.push({ badge: 'Clue', title: c.name, sub: `${c.area}${c.areaName ? ' · ' + c.areaName : ''}`, body: c.text, meta: `Spoken in area ${c.area}${c.areaName ? ' · ' + c.areaName : ''}.` }));
    } else {
      inv.forEach((item, i) => {
        if (item) out.push({ badge: 'Held', title: itemDisplayName(item), sub: `Inventory slot ${i + 1}`, body: itemJournalBody(item), meta: 'Use the selected item with C / ITEM / gamepad X.' });
      });
      if (G.hasFireball) out.push({ badge: 'Spell', title: 'Magic Fireball', sub: `Mana ${G.mana} / ${D.MANA_MAX}`, body: 'Fires a damaging fireball in the facing direction. Each shot uses one mana charge; potions and fireball pickups refill the bar.', meta: 'Cast with F / gamepad Y / FIRE button.' });
      if (G.hasLantern) out.push({ badge: 'Item', title: 'Lantern', sub: 'Widened light radius', body: 'A lantern found in the dark. It widens the soft pool of light around the hero in dark rooms for the rest of the run.', meta: 'Collected for this adventure.' });
      if (G.hasBossKey) out.push({ badge: 'Key', title: 'Boss Key', sub: 'Opens Boss Doors', body: 'An ornate Boss Key. Carrying it opens matching Boss Door blocks for the rest of the run.', meta: 'Kept on the HUD keyring.' });
      if (G.hasMapCharm) out.push({ badge: 'Charm', title: 'Map Charm', sub: 'All areas revealed', body: 'A charm bought from a village shop. Every built area is marked on the world map for the rest of the run.', meta: 'Open the world map with M / TAB / gamepad LB or START.' });
      D.KEY_ORDER.forEach((c) => {
        if (!kf[c]) return;
        const info = kf[c];
        out.push({ badge: 'Key found', title: D.KEYS[c].name, sub: `Found in ${info.area}${info.areaName ? ' · ' + info.areaName : ''}`, body: 'A coloured key. Walk into the matching coloured locked door while carrying it to unlock the door for the rest of the run.', meta: `Currently on keyring: ${G.keys[c] || 0}.` });
      });
      doors.forEach((d) => out.push({ badge: 'Door opened', title: d.color === 'boss' ? 'Boss Door' : `${D.KEYS[d.color] ? D.KEYS[d.color].name.replace(/ Key$/, '') : d.color} Locked Door`, sub: `${d.area}${d.areaName ? ' · ' + d.areaName : ''}`, body: 'Unlocked during this run with its matching key. It stays open across rooms until a new Play Test begins.', meta: 'Recorded as opened in this run.' }));
    }
    return out;
  }
  function bindJournalDom() {
    const root = $('gameJournal');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', (ev) => {
      if (ev.target.closest('#journalCloseBtn')) { closeJournal(); return; }
      const tabBtn = ev.target.closest('[data-jtab]');
      if (tabBtn) {
        G.journalTab = tabBtn.dataset.jtab;
        G.journalSel = 0;
        sfx('menu');
        renderJournal();
        return;
      }
      const entBtn = ev.target.closest('[data-jidx]');
      if (entBtn) {
        G.journalSel = parseInt(entBtn.dataset.jidx, 10) || 0;
        renderJournal();
      }
    });
  }
  function renderJournal() {
    bindJournalDom();
    const root = $('gameJournal');
    if (!root) return;
    const listEl = $('journalList'), detEl = $('journalDetail');
    if (!listEl || !detEl) return;
    root.querySelectorAll('.journal-tab').forEach((btn) => {
      const active = btn.dataset.jtab === G.journalTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const entries = journalEntries();
    if (!entries.length) {
      const msg = G.journalTab === 'clues'
        ? 'No clues recorded yet. Talk to NPCs while exploring and their words will be written here.'
        : G.journalTab === 'items'
          ? 'Nothing in your pack yet. Explore to find keys, tools, weapons and spells.'
          : 'No entries yet.';
      listEl.innerHTML = `<div class="journal-empty">${jEsc(msg)}</div>`;
      detEl.innerHTML = `<span class="journal-detail-badge">${G.journalTab === 'clues' ? 'Clues' : G.journalTab === 'items' ? 'Items' : 'Quests'}</span><h3>Nothing recorded yet</h3><p>${jEsc(msg)}</p>`;
      return;
    }
    if (G.journalSel >= entries.length) G.journalSel = entries.length - 1;
    if (G.journalSel < 0) G.journalSel = 0;
    listEl.innerHTML = entries.map((e, i) => {
      let mark = '•', markCls = 'journal-check bullet';
      if (e.done === true) { mark = '✓'; markCls = 'journal-check done'; }
      else if (e.done === false) { mark = ''; markCls = 'journal-check'; }
      return `<button type="button" class="journal-entry${i === G.journalSel ? ' active' : ''}" data-jidx="${i}" role="option" aria-selected="${i === G.journalSel ? 'true' : 'false'}"><span class="${markCls}">${mark}</span><span class="journal-entry-title">${jEsc(e.title)}<span class="journal-entry-sub">${jEsc(e.sub)}</span></span></button>`;
    }).join('');
    const sel = entries[G.journalSel];
    detEl.innerHTML = `<span class="journal-detail-badge">${jEsc(sel.badge)}</span><h3>${jEsc(sel.title)}</h3><p>${jEsc(sel.body)}</p>${sel.meta ? `<small>${jEsc(sel.meta)}</small>` : ''}`;
  }
  function openJournal() {
    if (!G.running || G.journalOpen || G.titleOpen || G.shopOpen || G.endingOpen || G.endingCelebrating) return;
    if (G.dialogue || G.dead || G.msgOpen || G.mapOpen) return;
    G.journalOpen = true;
    G.journalSel = 0;
    G.player.shield = false;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0);
    bindJournalDom();
    const el = $('gameJournal');
    if (el) { el.classList.remove('hidden'); el.setAttribute('aria-hidden', 'false'); }
    sfx('map_open');
    renderJournal();
  }
  function closeJournal() {
    if (!G.journalOpen) return;
    G.journalOpen = false;
    const el = $('gameJournal');
    if (el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true'); }
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0);
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false;
    G.input.fireQueued = false; G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false;
    sfx('menu');
  }
  function hideJournalDom() {
    G.journalOpen = false;
    const el = $('gameJournal');
    if (el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true'); }
  }
  function toggleJournal() {
    if (G.journalOpen) closeJournal(); else openJournal();
  }
  /* ----------------------------------------------------------- village shop */
  const SHOP_WARES = [
    { id: 'heart', name: 'Heart', desc: 'Restore one heart', price: 10, icon: 'heart' },
    { id: 'key', name: 'Key', desc: 'Adds a Red Key to your keyring', price: 20, icon: 'key:red' },
    { id: 'potion', name: 'Mana Potion', desc: 'Refill the fireball mana bar', price: 15, icon: 'potion' },
    { id: 'mapcharm', name: 'Map Charm', desc: 'Reveals every area on the world map', price: 30, icon: 'mapcharm' }
  ];
  function shopWareStatus(ware) {
    if (ware.id === 'mapcharm' && G.hasMapCharm) return { usable: false, owned: true };
    if (ware.id === 'heart' && G.player && G.player.hp >= G.player.maxHp) return { usable: false, full: true };
    if (ware.id === 'potion' && G.mana >= D.MANA_MAX) return { usable: false, full: true };
    return { usable: true };
  }
  function shopWareNote(ware, st) {
    if (st.owned) return 'Owned — active for this run.';
    if (st.full) return ware.id === 'heart' ? 'Hearts are already full.' : 'Mana is already full.';
    const short = ware.price - G.rupees;
    if (short > 0) return `Need ${short} more rupees.`;
    return ware.desc;
  }
  function resetShopPad() {
    G.shopPadPrev = { up: false, down: false };
  }
  function bindShopDom() {
    const root = $('gameShop');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', (ev) => {
      if (!G.running || !G.shopOpen) return;
      if (ev.target.closest('#shopLeaveBtn')) { closeShop(); return; }
      const buy = ev.target.closest('#shopBuyBtn');
      if (buy) { if (!buy.disabled) tryBuyShopWare(); return; }
      const row = ev.target.closest('[data-shop-ware]');
      if (row) {
        const idx = parseInt(row.dataset.shopWare, 10);
        if (isFinite(idx)) selectShopWare(idx);
      }
    });
  }
  function openShop() {
    if (!G.running || G.titleOpen || G.shopOpen || G.endingOpen || G.endingCelebrating) return;
    if (G.dialogue || G.dead || G.msgOpen || G.mapOpen || G.journalOpen) return;
    G.shopOpen = true;
    G.shopSel = 0;
    G.player.shield = false; G.player.moving = false;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0);
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    resetShopPad();
    bindShopDom();
    const el = $('gameShop');
    if (el) { el.classList.remove('hidden'); el.setAttribute('aria-hidden', 'false'); }
    sfx('map_open');
    renderShop();
    updateTalkPromptDom();
  }
  function closeShop() {
    if (!G.shopOpen) return;
    G.shopOpen = false;
    const el = $('gameShop');
    if (el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true'); }
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0);
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    resetShopPad();
    sfx('menu');
    updateTalkPromptDom();
  }
  function hideShopDom() {
    G.shopOpen = false;
    const el = $('gameShop');
    if (el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true'); }
    resetShopPad();
  }
  function selectShopWare(i) {
    const n = SHOP_WARES.length;
    G.shopSel = ((i % n) + n) % n;
    sfx('menu');
    renderShop();
  }
  function moveShopSel(dir) {
    selectShopWare(G.shopSel + dir);
  }
  function tryBuyShopWare() {
    if (!G.shopOpen) return false;
    const ware = SHOP_WARES[G.shopSel];
    if (!ware) return false;
    const st = shopWareStatus(ware);
    if (!st.usable) {
      sfx('locked');
      if (SGB.App && SGB.App.toast) SGB.App.toast(st.owned ? 'Already owned' : 'Already full', 1200);
      return false;
    }
    if (G.rupees < ware.price) {
      sfx('locked');
      if (SGB.App && SGB.App.toast) SGB.App.toast(`Need ${ware.price - G.rupees} more rupees`, 1300);
      return false;
    }
    G.rupees -= ware.price;
    if (ware.id === 'heart') {
      G.player.hp = Math.min(G.player.maxHp, G.player.hp + 1);
      spark(G.player.x + 8, G.player.y + 8, ['#ff8fa5', '#ffd0d8', '#ffffff'], 9);
    } else if (ware.id === 'key') {
      G.keys.red = (G.keys.red || 0) + 1;
    } else if (ware.id === 'potion') {
      G.mana = D.MANA_MAX;
      syncFireButton();
    } else if (ware.id === 'mapcharm') {
      G.hasMapCharm = true;
      if (G.foundItems) G.foundItems.add('mapcharm');
      Object.keys(G.project.sections || {}).forEach((k) => G.visited.add(k));
    }
    sfx('buy');
    if (SGB.App && SGB.App.toast) SGB.App.toast(`Bought ${ware.name}`, 1300);
    renderShop();
    saveRunProgress(true);
    return true;
  }
  function renderShop() {
    if (!G.shopOpen) return;
    const root = $('gameShop'); if (!root) return;
    const totalEl = $('shopPurseTotal');
    if (totalEl) totalEl.textContent = G.rupees > 999 ? '999+' : String(G.rupees);
    const purseCv = $('shopPurseIcon');
    if (purseCv) {
      const pg = purseCv.getContext('2d'); pg.imageSmoothingEnabled = false;
      pg.clearRect(0, 0, 16, 16); pg.drawImage(Sp.getFrame('coinpurse', 0), 0, 0);
    }
    const listEl = $('shopList');
    if (listEl) {
      listEl.innerHTML = SHOP_WARES.map((ware, i) => {
        const st = shopWareStatus(ware);
        const affordable = G.rupees >= ware.price;
        const cls = ['shop-row'];
        if (i === G.shopSel) cls.push('selected');
        if (!affordable) cls.push('unaffordable');
        if (!st.usable) cls.push('inactive');
        let status, statusCls;
        if (st.owned) { status = 'Owned'; statusCls = 'owned'; }
        else if (!affordable) { status = `Need ${ware.price - G.rupees}`; statusCls = 'need'; }
        else if (!st.usable) { status = 'Full'; statusCls = 'full'; }
        else { status = 'Ready'; statusCls = 'ready'; }
        return `<button type="button" class="${cls.join(' ')}" data-shop-ware="${i}" role="option" aria-selected="${i === G.shopSel ? 'true' : 'false'}">
          <canvas class="shop-icon" width="16" height="16" data-shop-icon="${ware.icon}" aria-hidden="true"></canvas>
          <span class="shop-row-info"><span class="shop-row-name">${jEsc(ware.name)}</span><span class="shop-row-desc">${jEsc(ware.desc)}</span></span>
          <span class="shop-row-side"><span class="shop-price"><canvas width="9" height="9" class="shop-rupee-mini" data-shop-rupee aria-hidden="true"></canvas><span class="shop-price-num">${ware.price}</span></span><span class="shop-row-status ${statusCls}">${jEsc(status)}</span></span>
        </button>`;
      }).join('');
      listEl.querySelectorAll('canvas[data-shop-icon]').forEach((cv) => {
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 16, 16);
        g.drawImage(Sp.getFrame(cv.dataset.shopIcon, 0), 0, 0);
      });
      listEl.querySelectorAll('canvas[data-shop-rupee]').forEach((cv) => {
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 9, 9);
        g.drawImage(Sp.getMiniRupee('green'), 0, 0);
      });
    }
    const ware = SHOP_WARES[G.shopSel];
    const st = ware ? shopWareStatus(ware) : null;
    const detailEl = $('shopDetail');
    if (detailEl && ware && st) detailEl.textContent = shopWareNote(ware, st);
    const buyBtn = $('shopBuyBtn');
    if (buyBtn) {
      const can = !!(ware && st && st.usable && G.rupees >= ware.price);
      buyBtn.disabled = !can;
      buyBtn.setAttribute('aria-disabled', can ? 'false' : 'true');
      buyBtn.title = can ? `Buy ${ware.name} for ${ware.price} rupees` : (ware ? shopWareNote(ware, st) : '');
    }
    const rows = listEl ? listEl.querySelectorAll('.shop-row') : [];
    const selRow = rows[G.shopSel];
    if (listEl && selRow && listEl.scrollHeight > listEl.clientHeight) {
      const top = selRow.offsetTop - 4, bottom = selRow.offsetTop + selRow.offsetHeight + 4;
      if (top < listEl.scrollTop) listEl.scrollTop = top;
      else if (bottom > listEl.scrollTop + listEl.clientHeight) listEl.scrollTop = bottom - listEl.clientHeight;
    }
  }

  function updateParticles(dt, k) {
    for (const pa of G.particles) {
      pa.x += pa.vx * k; pa.y += pa.vy * k;
      pa.vy += (pa.gravity || 0) * k;
      pa.vx *= Math.pow(0.96, k);
      pa.life -= dt;
    }
    G.particles = G.particles.filter((pa) => pa.life > 0);
  }

  function updateWorld(dt) {
    if (G.titleOpen) return;
    if (G.shopOpen) return;
    if (G.endingOpen) return;
    if (G.endingCelebrating) {
      const k = dt * 60;
      G.celebrationTimer -= dt;
      G.confettiTimer -= dt;
      if (G.confettiTimer <= 0) {
        G.confettiTimer = 0.22;
        spawnCelebrationConfetti();
      }
      updateParticles(dt, k);
      if (G.celebrationTimer <= 0) {
        G.endingCelebrating = false;
        showEndingScreen();
      }
      return;
    }
    if (G.itemGet) {
      G.itemGet.t += dt;
      G.transition = Math.max(0, G.transition - dt);
      if (G.input.attackQueued) { G.input.attackQueued = false; dismissItemGet(); }
      return;
    }
    maybeShowItemGet();
    if (G.itemGet) return;
    const k = dt * 60;
    G.transition = Math.max(0, G.transition - dt);
    const p = G.player;
    G.warpCooldown = Math.max(0, G.warpCooldown - dt);
    if (G.warpFade) {
      const wf = G.warpFade;
      wf.t += dt;
      if (wf.phase === 'out' && wf.t >= wf.dur) {
        const destKey = wf.dest;
        const destSec = G.project.sections[destKey];
        if (destSec) {
          loadSection(destKey, { fade: false, silent: true });
          const cell = findWarpArrivalCell(destSec);
          p.x = cell.c * 16; p.y = cell.r * 16;
          p.knockX = p.knockY = 0; p.iceVx = p.iceVy = 0;
          p.moving = false; p.attackTimer = 0; p.attackCooldown = 0;
          p.invuln = Math.max(p.invuln, 0.8);
          G.warpOnUid = null;
          if (G.activeBoss) sfx('boss_roar');
          if (G.arenaSealed) sfx('arena_lock');
          playSectionTune();
          saveRunProgress(true);
          spark(p.x + 8, p.y + 8, ['#8fe0ff', '#bfe8ff', '#ffffff', '#ffe9a8'], 10);
        }
        wf.phase = 'in'; wf.t = 0; wf.dur = 0.24;
      } else if (wf.phase === 'in' && wf.t >= wf.dur) {
        G.warpFade = null;
      }
      updateParticles(dt, k);
      return;
    }
    syncFireButton();
    syncItemButton();

    if (G.input.journalQueued) {
      G.input.journalQueued = false;
      if (G.journalOpen) closeJournal();
      else if (!G.dialogue && !G.dead && !G.msgOpen && !G.mapOpen) openJournal();
    }
    if (G.journalOpen) {
      if (G.input.cancelQueued) { G.input.cancelQueued = false; closeJournal(); }
      return;
    }

    if (G.input.slotQueued != null) {
      const idx = G.input.slotQueued;
      G.input.slotQueued = null;
      if (!G.dead && !G.msgOpen) selectInvSlot(idx);
    }
    if (G.input.cycleQueued) {
      const dir = G.input.cycleQueued;
      G.input.cycleQueued = 0;
      if (!G.dead && !G.msgOpen) cycleInvSlot(dir);
    }
    if (G.input.itemQueued) {
      G.input.itemQueued = false;
      if (!G.mapOpen && !G.dialogue && !G.dead && !G.msgOpen) useSelectedItem();
    }
    if (G.input.mapQueued) {
      G.input.mapQueued = false;
      if (!G.dialogue && !G.dead && !G.msgOpen) {
        G.mapOpen = !G.mapOpen;
        sfx(G.mapOpen ? 'map_open' : 'menu');
      }
    }
    if (G.input.miniMapQueued) {
      G.input.miniMapQueued = false;
      if (!G.dialogue && !G.dead && !G.msgOpen) cycleMiniMapMode();
    }
    if (G.input.cancelQueued) {
      G.input.cancelQueued = false;
      if (G.mapOpen) { G.mapOpen = false; sfx('menu'); }
      else if (G.dialogue) {
        const dlg = G.dialogue;
        G.dialogue = null;
        hideDialogueDom();
        sfx('menu');
        updateTalkPromptDom();
        if (dlg.onClose) { try { dlg.onClose(); } catch (err) { /* ignore */ } }
      }
    }
    if (G.input.fireQueued) {
      G.input.fireQueued = false;
      if (!G.mapOpen && !G.dialogue && !G.dead && !G.msgOpen) tryCastFireball();
    }
    if (G.mapOpen) {
      if (G.input.attackQueued) { G.input.attackQueued = false; G.mapOpen = false; sfx('menu'); }
      return;
    }
    if (G.input.attackQueued) {
      G.input.attackQueued = false;
      if (G.dialogue) advanceDialogue();
      else if (!G.dead && !G.msgOpen) {
        playerAttackOrTalk();
        if (G.dialogue || G.shopOpen || G.itemGet) return;
      }
    }
    if (G.dialogue || G.endingCelebrating || G.itemGet) return;
    if (G.dead || G.msgOpen) return;

    // timers
    p.invuln = Math.max(0, p.invuln - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (G.bossDoorHint) { G.bossDoorHint.t -= dt; if (G.bossDoorHint.t <= 0) G.bossDoorHint = null; }
    G.fireballCooldown = Math.max(0, G.fireballCooldown - dt);
    G.bowCooldown = Math.max(0, G.bowCooldown - dt);
    G.bombCooldown = Math.max(0, G.bombCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);

    // held direction and shield (keyboard, touch and gamepad)
    const up = G.keyHeld.has('up') || G.touchDir.y < 0 || G.touchHeld.has('up');
    const down = G.keyHeld.has('down') || G.touchDir.y > 0 || G.touchHeld.has('down');
    const left = G.keyHeld.has('left') || G.touchDir.x < 0 || G.touchHeld.has('left');
    const right = G.keyHeld.has('right') || G.touchDir.x > 0 || G.touchHeld.has('right');
    const shieldHeld = G.keyHeld.has('shield') || G.touchHeld.has('shield') || G.pad.shield;
    p.shieldCooldown = Math.max(0, p.shieldCooldown - dt);
    const shieldWanted = shieldHeld && p.attackTimer <= 0 && !G.dialogue;
    if (p.shieldCooldown > 0) {
      p.shield = false;
      p.shieldHold = 0;
    } else if (shieldWanted) {
      if (!p.shield) p.shieldHold = 0;
      p.shield = true;
      p.shieldHold += dt;
      if (p.shieldHold >= 5) {
        p.shield = false;
        p.shieldHold = 0;
        p.shieldCooldown = 1;
      }
    } else {
      p.shield = false;
      p.shieldHold = 0;
    }

    let dx = (right ? 1 : 0) - (left ? 1 : 0);
    let dy = (down ? 1 : 0) - (up ? 1 : 0);
    let moveX = 0, moveY = 0;
    const padX = G.pad.x, padY = G.pad.y;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      moveX = dx / len; moveY = dy / len;
      if (dx !== 0) p.dir = dx > 0 ? 'right' : 'left';
      else p.dir = dy > 0 ? 'down' : 'up';
    } else if (Math.abs(padX) > 0.01 || Math.abs(padY) > 0.01) {
      // analog stick / d-pad from a standard-mapping gamepad
      moveX = padX; moveY = padY;
      const ax = Math.abs(padX), ay = Math.abs(padY);
      if (ax > ay * 1.15 && ax > 0.3) p.dir = padX > 0 ? 'right' : 'left';
      else if (ay > 0.3) p.dir = padY > 0 ? 'down' : 'up';
    }
    if (moveX !== 0 || moveY !== 0) {
      p.moving = true;
      const strength = Math.max(0.55, Math.min(1, Math.hypot(moveX, moveY)));
      p.animTime += dt * 10 * strength;
    } else {
      p.moving = false;
      p.animTime = 0;
    }

    // knockback first
    if (Math.abs(p.knockX) > 0.05 || Math.abs(p.knockY) > 0.05) {
      const kx = p.knockX * k, ky = p.knockY * k;
      if (kx && !playerCollides(p.x + kx, p.y)) p.x += kx;
      if (ky && !playerCollides(p.x, p.y + ky)) p.y += ky;
      p.knockX *= Math.pow(0.82, k); p.knockY *= Math.pow(0.82, k);
    }

    const baseSpeed = p.shield ? 0.82 : (p.attackTimer > 0 ? 0.95 : 1.45);
    const speed = baseSpeed * k;
    if (playerOnSlickIce()) {
      const hasInput = moveX !== 0 || moveY !== 0;
      if (hasInput) {
        const desiredX = moveX * baseSpeed, desiredY = moveY * baseSpeed;
        if (Math.hypot(p.iceVx, p.iceVy) < 0.05) {
          p.iceVx = desiredX; p.iceVy = desiredY;
        } else {
          const steer = 1 - Math.exp(-6 * dt);
          p.iceVx += (desiredX - p.iceVx) * steer;
          p.iceVy += (desiredY - p.iceVy) * steer;
        }
      } else {
        const slideFriction = Math.pow(0.96, k);
        p.iceVx *= slideFriction; p.iceVy *= slideFriction;
        if (Math.hypot(p.iceVx, p.iceVy) < 0.06) { p.iceVx = 0; p.iceVy = 0; }
      }
      const cur = Math.hypot(p.iceVx, p.iceVy);
      if (cur > 1.45) { p.iceVx = p.iceVx / cur * 1.45; p.iceVy = p.iceVy / cur * 1.45; }
      if (p.iceVx !== 0) {
        const nx = p.x + p.iceVx * k;
        if (playerCollides(nx, p.y)) { tryUnlockDoors(playerBox(nx, p.y)); p.iceVx = 0; }
        else p.x = nx;
      }
      if (p.iceVy !== 0) {
        const ny = p.y + p.iceVy * k;
        if (playerCollides(p.x, ny)) { tryUnlockDoors(playerBox(p.x, ny)); p.iceVy = 0; }
        else p.y = ny;
      }
      if (!playerOnSlickIce()) { p.iceVx = 0; p.iceVy = 0; }
      if (Math.abs(p.iceVx) > 0.05 || Math.abs(p.iceVy) > 0.05) {
        p.moving = true;
        if (!hasInput) p.animTime += dt * 10;
      }
    } else {
      p.iceVx = 0; p.iceVy = 0;
      if (moveX !== 0) {
        const nx = p.x + moveX * speed;
        if (playerCollides(nx, p.y)) {
          if (!tryPushStoneBlock(playerBox(nx, p.y), Math.sign(moveX), 0)) tryUnlockDoors(playerBox(nx, p.y));
        }
        if (!playerCollides(nx, p.y)) p.x = nx;
      }
      if (moveY !== 0) {
        const ny = p.y + moveY * speed;
        if (playerCollides(p.x, ny)) {
          if (!tryPushStoneBlock(playerBox(p.x, ny), 0, Math.sign(moveY))) tryUnlockDoors(playerBox(p.x, ny));
        }
        if (!playerCollides(p.x, ny)) p.y = ny;
      }
    }

    // section transitions when the hero's centre crosses a playfield edge
    const pcx = p.x + 8, pcy = p.y + 8;
    let side = null;
    if (pcx < 0) side = 'left'; else if (pcx > W) side = 'right';
    else if (pcy < 0) side = 'up'; else if (pcy > PH) side = 'down';
    if (side) {
      const nk = neighborKey(side);
      if (G.project.sections[nk]) {
        let nx = p.x, ny = p.y;
        if (side === 'left') { nx = W - 18; ny = findFreeY(nx, ny); }
        else if (side === 'right') { nx = 2; ny = findFreeY(nx, ny); }
        else if (side === 'up') { ny = PH - 18; nx = findFreeX(nx, ny); }
        else { ny = 2; nx = findFreeX(nx, ny); }
        p.x = nx; p.y = ny; p.knockX = p.knockY = 0; p.attackTimer = 0; p.attackCooldown = 0; p.iceVx = p.iceVy = 0;
        loadSection(nk, { fade: true });
        return;
      }
    }

    // hazard tiles underfoot
    if (p.invuln <= 0) {
      const bx = playerBox(p.x, p.y);
      const bcx = Math.floor((bx.x + bx.w / 2) / 16), bcy = Math.floor((bx.y + bx.h - 2) / 16);
      if (bcx >= 0 && bcx < C.COLS && bcy >= 0 && bcy < C.ROWS) {
        const hd = T.getDef(tileAt(bcx, bcy), G.project);
        if (hd.hazard) {
          hurtPlayer(1, bcx * 16 + 8, bcy * 16 + 8, false);
        }
      }
    }

    if (updateWarpStairs()) {
      updateParticles(dt, k);
      return;
    }

    updatePlayerAttack(dt);
    updateFireballs(dt, k);
    updateArrows(dt, k);
    updateSwordBeams(dt, k);
    updateBoomerang(dt, k);
    updateBombs(dt, k);
    updateKeyPickups(dt, k);
    updateSpellPickups(dt, k);
    updateItemPickups(dt, k);
    updateSaplingApples(dt, k);
    updateHeartPickups(dt, k);
    updateRupeePickups(dt, k);
    if (G.itemGet) { updateParticles(dt, k); return; }
    updateEnemies(dt, k);
    updateProjectiles(dt, k);
    updatePickups(dt, k);
    updateRupeeDrops(dt, k);
    updateDefeatFx(dt);
    updateParticles(dt, k);
  }

  function findFreeY(x, y) {
    for (let off = 0; off <= 192; off += 8) {
      for (const s of (off === 0 ? [1] : [1, -1])) {
        const yy = clamp(y + off * s, 0, PH - 16);
        if (!playerCollides(x, yy)) return yy;
      }
    }
    return clamp(y, 0, PH - 16);
  }
  function findFreeX(x, y) {
    for (let off = 0; off <= 256; off += 8) {
      for (const s of (off === 0 ? [1] : [1, -1])) {
        const xx = clamp(x + off * s, 0, W - 16);
        if (!playerCollides(xx, y)) return xx;
      }
    }
    return clamp(x, 0, W - 16);
  }
  function findWarpArrivalCell(sec) {
    const cx = Math.floor(C.COLS / 2), cy = Math.floor(C.ROWS / 2);
    let fallback = null;
    const solidEnts = { stoneblock: 1, chest: 1, npc: 1, shop: 1, spring: 1, sapling: 1, enemy: 1, boss: 1 };
    for (let rad = 0; rad <= 12; rad++) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const c = cx + dx, r = cy + dy;
        if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) continue;
        const def = T.getDef(sec.tiles[r * C.COLS + c] || 'grass', G.project);
        if (def.solid || def.hazard || def.liquid) continue;
        const ents = sec.entities || [];
        if (ents.some((e) => solidEnts[e.type] && e.x === c && e.y === r)) continue;
        if (!fallback) fallback = { c, r };
        if (!ents.some((e) => e.type === 'warp' && e.x === c && e.y === r)) return { c, r };
      }
    }
    return fallback || findFreeSpawnCell(sec, cx, cy);
  }
  function startWarp(st) {
    if (!st || !st.dest || !G.project.sections[st.dest]) return false;
    G.warpFade = { phase: 'out', t: 0, dur: 0.28, dest: st.dest };
    G.warpCooldown = 1.25;
    G.warpOnUid = st.uid;
    sfx('warp');
    spark(st.x + 8, st.y + 8, ['#8fe0ff', '#bfe8ff', '#ffffff', '#ffe9a8'], 10);
    if (G.player) {
      G.player.moving = false; G.player.attackTimer = 0; G.player.attackCooldown = 0;
      G.player.iceVx = 0; G.player.iceVy = 0; G.player.knockX = 0; G.player.knockY = 0;
    }
    updateTalkPromptDom();
    return true;
  }
  function updateWarpStairs() {
    if (!G.player) return false;
    const p = G.player;
    const c = Math.floor((p.x + 8) / 16), r = Math.floor((p.y + 10) / 16);
    let st = null;
    for (const w of (G.warps || [])) if (w.c === c && w.r === r) { st = w; break; }
    if (!st) { G.warpOnUid = null; return false; }
    if (G.warpCooldown > 0) { G.warpOnUid = st.uid; return false; }
    if (G.warpOnUid === st.uid) return false;
    G.warpOnUid = st.uid;
    if (!st.dest || !G.project.sections[st.dest]) return false;
    return startWarp(st);
  }

  /* ================================================================ RENDER */
  const HEART_ROWS = [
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
  function drawHeartIcon(g, x, y, fill) {
    const pal = fill
      ? { O: '#4a1030', L: '#ffe1e6', R: '#ff4d6d', D: '#c92a4d' }
      : { O: '#5b4a7a', L: '#3e2f61', R: '#2a2046', D: '#211938' };
    for (let r = 0; r < HEART_ROWS.length; r++) {
      const row = HEART_ROWS[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row.charAt(c)];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x + c, y + r, 1, 1);
      }
    }
  }
  function drawSlashArc(g, cx, cy, angle, radius, color, alpha) {
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(8,6,20,0.55)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, radius, -0.95, 0.95); g.stroke();
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, radius, -0.9, 0.9); g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(0, 0, radius - 1.5, -0.72, 0.72); g.stroke();
    g.restore();
  }
  function dirAngle(dir) {
    if (dir === 'right') return 0;
    if (dir === 'down') return Math.PI / 2;
    if (dir === 'left') return Math.PI;
    return -Math.PI / 2;
  }
  function aimAngle(nx, ny) { return Math.atan2(ny, nx); }

  /* Soft elliptical sprite shadows, cached by size. */
  const softShadowCache = new Map();
  function getSoftShadow(w, h) {
    const k = w + 'x' + h;
    let cv = softShadowCache.get(k);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const sg = cv.getContext('2d');
    const rx = w / 2, ry = h / 2;
    sg.save();
    sg.scale(1, ry / rx);
    const grad = sg.createRadialGradient(rx, rx, 0, rx, rx, rx);
    grad.addColorStop(0, 'rgba(4,3,14,0.48)');
    grad.addColorStop(0.55, 'rgba(4,3,14,0.28)');
    grad.addColorStop(1, 'rgba(4,3,14,0)');
    sg.fillStyle = grad;
    sg.fillRect(0, 0, w, rx * 2 + 1);
    sg.restore();
    softShadowCache.set(k, cv);
    return cv;
  }
  function drawSoftShadow(g, cx, cy, w, h) {
    g.drawImage(getSoftShadow(w, h), Math.round(cx - w / 2), Math.round(cy - h / 2));
  }

  /* Warm wash + gentle vignette that gives the playfield depth. */
  let lightCv = null;
  function getLightOverlay() {
    if (lightCv) return lightCv;
    lightCv = document.createElement('canvas'); lightCv.width = W; lightCv.height = PH;
    const lg = lightCv.getContext('2d');
    const vig = lg.createRadialGradient(W / 2, PH / 2, 58, W / 2, PH / 2, 178);
    vig.addColorStop(0, 'rgba(6,4,18,0)');
    vig.addColorStop(0.6, 'rgba(6,4,18,0.05)');
    vig.addColorStop(1, 'rgba(6,4,18,0.36)');
    lg.fillStyle = vig; lg.fillRect(0, 0, W, PH);
    const wash = lg.createLinearGradient(0, 0, W * 0.8, PH * 0.9);
    wash.addColorStop(0, 'rgba(255,246,206,0.08)');
    wash.addColorStop(0.45, 'rgba(255,246,206,0.015)');
    wash.addColorStop(1, 'rgba(8,6,24,0.08)');
    lg.fillStyle = wash; lg.fillRect(0, 0, W, PH);
    return lightCv;
  }

  /* Drifting fireflies / dust motes for a living overworld. */
  const MOTES = [];
  (function () {
    let s = 0x9e3779b9;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 11; i++) {
      MOTES.push({
        x: rnd(), y: rnd(), phase: rnd() * Math.PI * 2,
        sway: 0.5 + rnd() * 0.8, rise: 0.012 + rnd() * 0.022,
        twinkle: 1.1 + rnd() * 1.8, warm: i % 3 !== 0, big: i % 5 === 0
      });
    }
  })();
  function drawAmbient(g) {
    for (const m of MOTES) {
      const x = m.x * W + Math.sin(G.time * m.sway + m.phase) * 9;
      const y = (((m.y - G.time * m.rise) % 1) + 1) % 1 * PH;
      const a = 0.12 + 0.32 * (0.5 + 0.5 * Math.sin(G.time * m.twinkle + m.phase));
      g.globalAlpha = a;
      g.fillStyle = m.warm ? '#ffe9a8' : '#bff5ff';
      const sz = m.big ? 2 : 1;
      g.fillRect(Math.round(x), Math.round(y), sz, sz);
    }
    g.globalAlpha = 1;
  }

  /* Darkness overlay for dark sections: dims the playfield and cuts soft pools
     of light around the hero, torches, campfires and crystals. */
  let darkCv = null, darkCtx = null;
  function drawDarknessOverlay(g) {
    if (!darkCv) {
      darkCv = document.createElement('canvas'); darkCv.width = W; darkCv.height = PH;
      darkCtx = darkCv.getContext('2d');
    }
    const dg = darkCtx;
    dg.globalCompositeOperation = 'source-over';
    dg.clearRect(0, 0, W, PH);
    dg.fillStyle = 'rgba(4,4,15,0.84)';
    dg.fillRect(0, 0, W, PH);
    dg.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, strength) => {
      const gr = dg.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${strength})`);
      gr.addColorStop(0.55, `rgba(0,0,0,${(strength * 0.72).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      dg.fillStyle = gr;
      dg.beginPath(); dg.arc(x, y, r, 0, Math.PI * 2); dg.fill();
    };
    const p = G.player;
    if (p) punch(p.x + 8, p.y + 9, G.hasLantern ? 92 : 54, 0.97);
    const lights = [];
    for (let r = 0; r < C.ROWS; r++) {
      for (let c = 0; c < C.COLS; c++) {
        const id = tileAt(c, r);
        if (id !== 'torch' && id !== 'campfire' && id !== 'crystal') continue;
        const flicker = 1 + Math.sin(G.time * 7 + c * 1.7 + r * 2.3) * 0.06;
        const baseR = id === 'campfire' ? 42 : id === 'torch' ? 34 : 36;
        const rad = baseR * flicker;
        const lx = c * 16 + 8, ly = r * 16 + 8;
        punch(lx, ly, rad, 0.93);
        lights.push({ x: lx, y: ly, rad: rad * 1.08, color: id === 'crystal' ? '140,225,255' : '255,190,95' });
      }
    }
    dg.globalCompositeOperation = 'source-over';
    g.drawImage(darkCv, 0, 0);
    if (lights.length) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.rad);
        gr.addColorStop(0, `rgba(${l.color},0.20)`);
        gr.addColorStop(0.5, `rgba(${l.color},0.09)`);
        gr.addColorStop(1, `rgba(${l.color},0)`);
        g.fillStyle = gr;
        g.beginPath(); g.arc(l.x, l.y, l.rad, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
  }

  /* Weather overlay for sections with Rain or Snow: purely visual particles
     that never touch movement, combat or projectiles. */
  const RAIN_DROPS = [];
  const RAIN_SPLASHES = [];
  const SNOW_FLAKES = [];
  (function initWeatherParticles() {
    let seed = 1337;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 72; i++) {
      RAIN_DROPS.push({ x: rnd() * W, phase: rnd(), speed: 1.35 + rnd() * 0.7, len: 5 + Math.floor(rnd() * 4), slant: -0.28 - rnd() * 0.16 });
    }
    for (let i = 0; i < 26; i++) {
      RAIN_SPLASHES.push({ x: 6 + rnd() * (W - 12), y: 10 + rnd() * (PH - 16), phase: rnd(), period: 0.85 + rnd() * 0.9 });
    }
    for (let i = 0; i < 64; i++) {
      SNOW_FLAKES.push({ x: rnd() * W, y: rnd() * (PH + 8), speed: 10 + rnd() * 18, amp: 3 + rnd() * 10, freq: 0.6 + rnd() * 1.4, wind: -5 + rnd() * 10, phase: rnd() * Math.PI * 2, size: rnd() < 0.22 ? 2 : 1 });
    }
  })();
  function modW(v) { return ((v % W) + W) % W; }
  function drawWeather(g) {
    const kind = G.section && G.section.weather;
    if (kind === 'rain') {
      const t = G.time;
      g.fillStyle = 'rgba(36,58,104,0.10)';
      g.fillRect(0, 0, W, PH);
      for (const d of RAIN_DROPS) {
        const p = ((t * d.speed + d.phase) % 1 + 1) % 1;
        const y = p * (PH + 20) - 10;
        const x = modW(d.x + p * d.slant * 26);
        for (let i = 0; i < d.len; i++) {
          const sx = Math.round(x + i * d.slant);
          const sy = Math.round(y - i);
          if (sx < 0 || sx >= W || sy < 0 || sy >= PH) continue;
          g.fillStyle = i === 0 ? 'rgba(214,238,255,0.78)' : 'rgba(148,198,255,0.48)';
          g.fillRect(sx, sy, 1, 1);
        }
      }
      for (const sp of RAIN_SPLASHES) {
        const p = ((t + sp.phase) % sp.period) / sp.period;
        if (p > 0.3) continue;
        const a = 1 - p / 0.3;
        const x = Math.round(sp.x), y = Math.round(sp.y);
        g.fillStyle = `rgba(190,226,255,${(0.58 * a).toFixed(2)})`;
        g.fillRect(x - 1, y, 3, 1);
        if (a > 0.35) {
          g.fillStyle = `rgba(210,238,255,${(0.5 * a).toFixed(2)})`;
          g.fillRect(x - 2, y - 1, 1, 1);
          g.fillRect(x + 2, y - 1, 1, 1);
        }
        if (a > 0.65) {
          g.fillStyle = `rgba(230,246,255,${(0.45 * a).toFixed(2)})`;
          g.fillRect(x, y - 2, 1, 1);
        }
      }
    } else if (kind === 'snow') {
      const t = G.time;
      for (const f of SNOW_FLAKES) {
        const y = ((f.y + t * f.speed) % (PH + 8) + (PH + 8)) % (PH + 8) - 4;
        const x = modW(f.x + t * f.wind + Math.sin(t * f.freq + f.phase) * f.amp);
        if (y < 0 || y >= PH) continue;
        const tw = 0.55 + 0.35 * Math.sin(t * 2.1 + f.phase);
        const px = Math.min(Math.round(x), W - (f.size === 2 ? 2 : 1));
        const py = Math.round(y);
        g.fillStyle = `rgba(226,240,255,${tw.toFixed(2)})`;
        g.fillRect(px, py, f.size, f.size);
        if (f.size === 2) {
          g.fillStyle = `rgba(255,255,255,${Math.min(1, tw + 0.2).toFixed(2)})`;
          g.fillRect(px, py, 1, 1);
        }
      }
    }
  }

  let hudBgCv = null;
  function getHudBg() {
    if (hudBgCv) return hudBgCv;
    hudBgCv = document.createElement('canvas'); hudBgCv.width = W; hudBgCv.height = HUD;
    const hg = hudBgCv.getContext('2d');
    const grad = hg.createLinearGradient(0, 0, 0, HUD);
    grad.addColorStop(0, '#241d52');
    grad.addColorStop(0.42, '#15102f');
    grad.addColorStop(1, '#0b081d');
    hg.fillStyle = grad; hg.fillRect(0, 0, W, HUD);
    hg.fillStyle = 'rgba(255,255,255,0.028)';
    for (let x = 0; x < W; x += 8) hg.fillRect(x, 2, 1, HUD - 5);
    hg.fillStyle = 'rgba(255,255,255,0.08)'; hg.fillRect(0, 0, W, 1);
    hg.fillStyle = 'rgba(255,255,255,0.03)'; hg.fillRect(0, 1, W, 2);
    hg.fillStyle = '#5e430c'; hg.fillRect(0, HUD - 3, W, 1);
    hg.fillStyle = '#d89f25'; hg.fillRect(0, HUD - 2, W, 2);
    hg.fillStyle = '#ffe680'; hg.fillRect(0, HUD - 2, W, 1);
    return hudBgCv;
  }

  function keyringBox() {
    const owned = D.KEY_ORDER.filter((c) => (G.keys[c] || 0) > 0);
    const hasBoss = !!G.hasBossKey;
    if (!owned.length && !hasBoss) return null;
    let width = 2;
    if (hasBoss) width += 15;
    for (const c of owned) width += 13 + ((G.keys[c] || 0) > 1 ? 12 : 0);
    return { x: 4, y: 17, w: width + 2, h: 12, owned, hasBoss };
  }
  function drawKeyring(g) {
    const box = keyringBox();
    if (!box) return null;
    g.fillStyle = 'rgba(8,6,20,0.68)'; g.fillRect(box.x, box.y, box.w, box.h);
    g.strokeStyle = 'rgba(255,207,74,0.45)'; g.lineWidth = 1; g.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    let x = box.x + 2;
    if (box.hasBoss) {
      g.drawImage(Sp.getMiniBossKey(), x, box.y);
      x += 15;
    }
    for (const c of box.owned) {
      g.drawImage(Sp.getMiniKey(c), x, box.y);
      x += 13;
      const n = G.keys[c] || 0;
      if (n > 1) {
        PF.draw(g, 'X' + n, x, box.y + 2, { color: '#ffe9a8', shadow: '#161029' });
        x += 12;
      }
    }
    return box;
  }
  function drawFlameIcon(g, x, y, active) {
    const pal = active
      ? { o: '#5a1a0a', r: '#ff7a1e', y: '#ffe36b', w: '#fff7c2' }
      : { o: '#2a2440', r: '#3a3355', y: '#4a4268', w: '#5a5278' };
    const rows = [
      '...oo...',
      '..orro..',
      '..orro..',
      '.orrdro.',
      '.orydrro',
      'oryyydro',
      'orywyydo',
      '.orrrddo'
    ];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const col = pal[rows[r].charAt(c)];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x + c, y + r, 1, 1);
      }
    }
  }
  function rupeeHudText() {
    return G.rupees > 999 ? '999+' : String(G.rupees);
  }
  function drawHeartPieceCounter(g, box) {
    g.fillStyle = 'rgba(8,6,20,0.68)'; g.fillRect(box.x, box.y, box.w, box.h);
    g.strokeStyle = 'rgba(255,150,190,0.45)'; g.lineWidth = 1; g.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    g.drawImage(Sp.getFrame('heartpiece', 0), box.x + 2, box.y, 11, 11);
    PF.draw(g, `${G.heartPieces}/4`, box.x + 15, box.y + 3, { color: G.heartPieces > 0 ? '#ffd0dc' : '#b8a9d8', shadow: '#1a1024' });
  }
  function drawRupeeCounter(g, box) {
    g.fillStyle = 'rgba(8,6,20,0.68)'; g.fillRect(box.x, box.y, box.w, box.h);
    g.strokeStyle = 'rgba(120,235,160,0.5)'; g.lineWidth = 1; g.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    g.drawImage(Sp.getMiniRupee('green'), box.x + 2, box.y + 1);
    PF.draw(g, rupeeHudText(), box.x + 13, box.y + 3, { color: G.rupees > 0 ? '#eaffd8' : '#b8a9d8', shadow: '#10241a' });
  }
  function drawManaBar(g, box) {
    const maxMana = D.MANA_MAX;
    const fixed = 12;
    const gap = 1;
    const pipW = 4;
    const barW = box.w;
    const barH = box.h;
    const x = box.x, y = box.y;
    g.fillStyle = 'rgba(8,6,20,0.68)'; g.fillRect(x, y, barW, barH);
    g.strokeStyle = G.hasFireball ? 'rgba(255,150,60,0.6)' : 'rgba(255,207,74,0.28)';
    g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, barW - 1, barH - 1);
    drawFlameIcon(g, x + 2, y + 1, G.hasFireball);
    for (let i = 0; i < maxMana; i++) {
      const px = x + fixed + i * (pipW + gap);
      const py = y + 2, ph = barH - 4;
      if (i < G.mana) {
        g.fillStyle = '#7a1c0c'; g.fillRect(px, py, pipW, ph);
        g.fillStyle = '#ff8a2e'; g.fillRect(px, py + 1, pipW, ph - 2);
        g.fillStyle = '#ffe36b'; g.fillRect(px, py + 1, pipW, 2);
      } else {
        g.fillStyle = '#1b1634'; g.fillRect(px, py, pipW, ph);
        g.fillStyle = '#2a2350'; g.fillRect(px, py, pipW, 1);
      }
    }
  }
  function hudWidgetWidths() {
    const pieceW = 2 + 11 + 2 + PF.width('0/4', 1) + 2;
    const rupeeW = 2 + 9 + 2 + PF.width(rupeeHudText(), 1) + 2;
    const manaW = 12 + D.MANA_MAX * 4 + (D.MANA_MAX - 1) * 1;
    return { pieceW, rupeeW, manaW };
  }
  /* Pack HUD widgets into the free space right of the hearts and keyring without overlapping when room allows. */
  function placeHudWidget(w, h, row, limit) {
    const topY = h <= 11 ? 6 : 5;
    const box = (x, y, r) => ({ x, y, w, h, row: r });
    if (row.topX + w <= limit) { const b = box(row.topX, topY, 'top'); row.topX += w + 3; return b; }
    if (row.bottomX + w <= limit) { const b = box(row.bottomX, 17, 'bottom'); row.bottomX += w + 3; return b; }
    const topFree = Math.max(0, limit - row.topX);
    const bottomFree = Math.max(0, limit - row.bottomX);
    if (topFree >= bottomFree) {
      const x = Math.max(4, Math.min(row.topX, limit - w));
      row.topX = limit;
      return box(x, topY, 'top');
    }
    const x = Math.max(4, Math.min(row.bottomX, limit - w));
    row.bottomX = limit;
    return box(x, 17, 'bottom');
  }

  function syncMiniMapButton() {
    const btn = $('gameMiniMapBtn');
    if (!btn) return;
    const mode = G.miniMapMode | 0;
    const label = mode === 0 ? 'Off' : (mode === 2 ? 'Large' : 'Small');
    btn.textContent = '🗺️ Map: ' + label;
    btn.title = `Mini-map: ${label}. Tap to change size.`;
    btn.setAttribute('aria-label', `Mini-map: ${label}. Change size`);
  }
  function cycleMiniMapMode() {
    G.miniMapMode = G.miniMapMode === 1 ? 2 : (G.miniMapMode === 2 ? 0 : 1);
    syncMiniMapButton();
    sfx('menu');
  }
  function getMiniMapRoomInfo(key, sec) {
    if (!G.miniMapCache) G.miniMapCache = new Map();
    const cached = G.miniMapCache.get(key);
    if (cached && cached.sec === sec) return cached;
    const tiles = sec && sec.tiles ? sec.tiles : [];
    const samples = [17, 30, 55, 82, 94, 98, 108, 118, 143, 166, 176, 189];
    let r = 0, g = 0, b = 0, n = 0;
    for (const idx of samples) {
      const id = tiles[idx];
      if (!id) continue;
      const col = T.getMiniColor(id, G.project);
      r += col[0]; g += col[1]; b += col[2]; n++;
    }
    const color = n
      ? `rgb(${clamp(Math.round(r / n * 0.82 + 26), 0, 255)},${clamp(Math.round(g / n * 0.82 + 26), 0, 255)},${clamp(Math.round(b / n * 0.82 + 30), 0, 255)})`
      : '#3b356a';
    const doorTiles = [];
    const bridgeColors = [];
    for (let i = 0; i < tiles.length; i++) {
      const id = tiles[i];
      if (!id) continue;
      const def = T.getDef(id, G.project);
      if (def.keyColor) {
        const c = i % C.COLS, rrow = Math.floor(i / C.COLS);
        doorTiles.push({ color: def.keyColor, doorKey: key + '|' + c + ',' + rrow });
      }
      if (def.bridgeColor && bridgeColors.indexOf(def.bridgeColor) < 0) bridgeColors.push(def.bridgeColor);
    }
    const info = { sec, color, doorTiles, bridgeColors };
    G.miniMapCache.set(key, info);
    return info;
  }
  function sectionSecretsInfo(key, sec) {
    if (!G.hasCompass || !sec) return null;
    let chest = false, heart = false, boss = false;
    const ents = sec.entities || [];
    for (const e of ents) {
      if (!e) continue;
      if (e.type === 'chest') {
        if (!G.openedChests || !G.openedChests.has(key + '|' + e.id)) chest = true;
      } else if (e.type === 'heartpiece') {
        if (!G.takenHeartPieces || !G.takenHeartPieces.has(key + '|' + e.id)) heart = true;
      } else if (e.type === 'boss') {
        if (!G.defeatedBosses || !G.defeatedBosses.has(key + '|' + e.id)) boss = true;
      }
    }
    if (!chest && !heart && !boss) return null;
    return { chest, heart, boss };
  }
  function drawMiniMapSecrets(g, cellX, cellY, cs, info) {
    if (!info) return;
    const ms = cs >= 9 ? 3 : 2;
    const xL = cellX + 1, xR = cellX + cs - 1 - ms;
    const yT = cellY + 1, yB = cellY + cs - 1 - ms;
    if (info.chest) { g.fillStyle = '#ffcf4a'; g.fillRect(xL, yT, ms, ms); }
    if (info.heart) { g.fillStyle = '#ff8fa5'; g.fillRect(xR, yT, ms, ms); }
    if (info.boss) { g.fillStyle = '#ff5c6e'; g.fillRect(xL, yB, ms, ms); }
  }
  function drawWorldMapSecrets(g, x, y, info, includeBoss) {
    if (!info) return;
    let px = x + 1;
    const py = y + 12;
    if (info.chest) {
      g.fillStyle = '#2a1a08'; g.fillRect(px, py, 4, 4);
      g.fillStyle = '#ffcf4a'; g.fillRect(px, py, 4, 2);
      g.fillStyle = '#f0b23a'; g.fillRect(px, py + 2, 4, 2);
      g.fillStyle = '#2a1a08'; g.fillRect(px + 1, py + 1, 2, 2);
      px += 4;
    }
    if (info.heart) {
      g.fillStyle = '#3a1024'; g.fillRect(px, py, 4, 4);
      g.fillStyle = '#ff8fa5';
      g.fillRect(px + 1, py, 2, 1);
      g.fillRect(px, py + 1, 4, 2);
      g.fillRect(px + 1, py + 3, 2, 1);
      px += 4;
    }
    if (includeBoss && info.boss) {
      g.fillStyle = '#080612'; g.fillRect(px, py, 4, 4);
      g.fillStyle = '#ff5c6e'; g.fillRect(px + 1, py + 1, 2, 2);
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(px + 1, py + 1, 1, 1);
    }
  }
  function drawMiniMap(g) {
    const mode = G.miniMapMode | 0;
    if (!mode || !G.running || !G.project || !G.sectionKey) return;
    const cs = mode === 2 ? 10 : 7;
    const gap = 1, pad = 2;
    const size = cs * 3 + gap * 2 + pad * 2;
    // Top-left of the playfield (below the 32px HUD); the large map ends at x=40, clear of the boss bar at x=45.
    const x = 4, y = HUD + 4;
    g.fillStyle = 'rgba(8,6,20,0.80)';
    g.fillRect(x, y, size, size);
    g.strokeStyle = 'rgba(255,207,74,0.55)';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    const [cx, cy] = parseKey(G.sectionKey);
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        const wx = cx + gx - 1, wy = cy + gy - 1;
        const k = keyOf(wx, wy);
        const isCurrent = gx === 1 && gy === 1;
        const sec = G.project.sections[k];
        const cellX = x + pad + gx * (cs + gap);
        const cellY = y + pad + gy * (cs + gap);
        const visited = !!sec && G.visited.has(k);
        if (!visited) {
          if (sec) {
            g.fillStyle = 'rgba(22,18,46,0.65)'; g.fillRect(cellX, cellY, cs, cs);
            drawMiniMapSecrets(g, cellX, cellY, cs, sectionSecretsInfo(k, sec));
          }
          continue;
        }
        const info = getMiniMapRoomInfo(k, sec);
        g.fillStyle = info.color;
        g.fillRect(cellX, cellY, cs, cs);
        if (isCurrent) {
          const pulse = 0.65 + 0.35 * Math.sin(G.time * 5);
          g.strokeStyle = `rgba(255,226,122,${pulse.toFixed(2)})`;
          g.lineWidth = 1;
          g.strokeRect(cellX + 0.5, cellY + 0.5, cs - 1, cs - 1);
        } else {
          g.strokeStyle = 'rgba(8,6,20,0.75)';
          g.lineWidth = 1;
          g.strokeRect(cellX + 0.5, cellY + 0.5, cs - 1, cs - 1);
        }
        if (isCurrent) {
          const ms = cs >= 9 ? 5 : 3;
          const mx = cellX + Math.floor((cs - ms) / 2);
          const my = cellY + Math.floor((cs - ms) / 2);
          if (ms >= 5) {
            g.fillStyle = '#171326';
            g.fillRect(mx, my, ms, ms);
            g.fillStyle = '#ffe680';
            g.fillRect(mx + 1, my + 1, ms - 2, ms - 2);
            g.fillStyle = '#ffffff';
            g.fillRect(mx + 2, my + 2, 1, 1);
          } else {
            g.fillStyle = '#ffe680';
            g.fillRect(mx, my, ms, ms);
            g.fillStyle = '#ffffff';
            g.fillRect(mx + 1, my + 1, 1, 1);
          }
        }
        let lockedColors = null;
        if (info.doorTiles.length) {
          for (const d of info.doorTiles) {
            if (G.openDoors.has(d.doorKey)) continue;
            if (!lockedColors) lockedColors = [];
            if (lockedColors.indexOf(d.color) < 0) lockedColors.push(d.color);
          }
        }
        if (lockedColors && lockedColors.length) {
          const maxPips = cs >= 9 ? 3 : 2;
          const pipY = cs >= 9 ? cellY + cs - 3 : cellY + cs - 1;
          const pipH = cs >= 9 ? 2 : 1;
          for (let i = 0; i < lockedColors.length && i < maxPips; i++) {
            const spec = D.KEYS[lockedColors[i]];
            g.fillStyle = spec ? spec.light : '#ffe27a';
            g.fillRect(cellX + 1 + i * 3, pipY, 2, pipH);
          }
        }
        if (info.bridgeColors.some((c) => channelOpen(c))) {
          g.fillStyle = '#8fe0ff';
          g.fillRect(cellX + 1, cellY + 1, cs - 2, 1);
        }
        drawMiniMapSecrets(g, cellX, cellY, cs, sectionSecretsInfo(k, sec));
      }
    }
  }

  function drawHud(g) {
    const p = G.player;
    g.drawImage(getHudBg(), 0, 0);
    // crisp pixel hearts
    for (let i = 0; i < p.maxHp && i < 8; i++) drawHeartIcon(g, 6 + i * 15, 6, i < p.hp);
    const ringBox = drawKeyring(g);
    const heartsEnd = 6 + Math.min(p.maxHp, 8) * 15 - 2;
    const rows = { topX: heartsEnd + 3, bottomX: ringBox ? ringBox.x + ringBox.w + 3 : 4 };
    const sizes = hudWidgetWidths();
    drawHeartPieceCounter(g, placeHudWidget(sizes.pieceW, 12, rows, 126));
    drawRupeeCounter(g, placeHudWidget(sizes.rupeeW, 12, rows, 126));
    drawManaBar(g, placeHudWidget(sizes.manaW, 11, rows, 126));
    // section name and tune (crisp bitmap font)
    const secName = G.section ? G.section.name : '';
    PF.draw(g, PF.fit(secName, 122, 1), 250, 8, { color: '#ffe27a', shadow: '#161029', align: 'right' });
    const sec = G.section;
    const tune = sec ? (G.project.tunes.find((t) => t.id === sec.music) || G.project.tunes[0]) : null;
    const hudCoord = G.sectionKey ? parseKey(G.sectionKey) : null;
    const tuneText = (hudCoord ? D.coordLabel(hudCoord[0], hudCoord[1]) + ' · ' : '') + (tune ? tune.name : 'No music');
    PF.draw(g, PF.fit(tuneText, 122, 1), 250, 19, { color: '#a99ee0', shadow: '#120f2a', align: 'right' });
    // boss bar
    if (G.activeBoss && G.activeBoss.alive) {
      const b = G.activeBoss;
      const bx = 48, by = 36, bw = 160, bh = 10;
      g.fillStyle = 'rgba(8,6,20,0.8)'; g.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
      g.fillStyle = '#3a1424'; g.fillRect(bx, by, bw, bh);
      const w = Math.max(0, Math.round(bw * (b.hp / b.maxHp)));
      g.fillStyle = '#ff4d6b'; g.fillRect(bx, by, w, bh);
      g.fillStyle = '#ff9db0'; g.fillRect(bx, by, w, 2);
      g.fillStyle = 'rgba(0,0,0,0.4)';
      for (let i = 1; i < b.maxHp; i++) g.fillRect(bx + Math.round(bw * i / b.maxHp), by + 1, 1, bh - 1);
      g.fillStyle = '#ffcf4a'; g.fillRect(bx - 1, by - 1, bw + 2, 1); g.fillRect(bx - 1, by + bh, bw + 2, 1);
      g.fillRect(bx - 1, by, 1, bh); g.fillRect(bx + bw, by, 1, bh);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(bx, by, bw, 1);
      const barText = PF.fit(`${b.bossName}  ${b.hp}/${b.maxHp}${b.phase >= 2 ? '  ENRAGED' : ''}`, bw - 8, 1);
      PF.draw(g, barText, bx + bw / 2, by + 2, { color: '#ffffff', shadow: '#1a0810', align: 'center' });
    }
  }

  let mapBgCv = null;
  function getMapBg() {
    if (mapBgCv) return mapBgCv;
    mapBgCv = document.createElement('canvas'); mapBgCv.width = W; mapBgCv.height = H;
    const mg = mapBgCv.getContext('2d');
    const grad = mg.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#110e29');
    grad.addColorStop(0.55, '#0a081a');
    grad.addColorStop(1, '#070612');
    mg.fillStyle = grad; mg.fillRect(0, 0, W, H);
    mg.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 3; y < H; y += 8) {
      for (let x = (y % 16 === 3 ? 2 : 6); x < W; x += 10) mg.fillRect(x, y, 1, 1);
    }
    return mapBgCv;
  }

  /* 12x9 averaged thumbnail of a section, cached per section until the project changes. */
  function getSectionThumb(key, sec) {
    const entry = G.thumbCache.get(key);
    if (entry && entry.sec === sec) return entry.cv;
    const tw = 12, th = 9;
    const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    const cg = cv.getContext('2d');
    const img = cg.createImageData(tw, th);
    const tiles = sec.tiles || [];
    for (let my = 0; my < th; my++) {
      const r0 = Math.floor(my * C.ROWS / th), r1 = Math.max(r0 + 1, Math.ceil((my + 1) * C.ROWS / th));
      for (let mx = 0; mx < tw; mx++) {
        const c0 = Math.floor(mx * C.COLS / tw), c1 = Math.max(c0 + 1, Math.ceil((mx + 1) * C.COLS / tw));
        let r = 0, g = 0, b = 0, n = 0;
        for (let rr = r0; rr < r1 && rr < C.ROWS; rr++) {
          for (let cc = c0; cc < c1 && cc < C.COLS; cc++) {
            const col = T.getMiniColor(tiles[rr * C.COLS + cc] || 'grass', G.project);
            r += col[0]; g += col[1]; b += col[2]; n++;
          }
        }
        const o = (my * tw + mx) * 4;
        if (n) { img.data[o] = Math.round(r / n); img.data[o + 1] = Math.round(g / n); img.data[o + 2] = Math.round(b / n); }
        else { img.data[o] = 32; img.data[o + 1] = 28; img.data[o + 2] = 60; }
        img.data[o + 3] = 255;
      }
    }
    cg.putImageData(img, 0, 0);
    G.thumbCache.set(key, { sec, cv });
    return cv;
  }

  function drawMapScreen(g) {
    g.drawImage(getMapBg(), 0, 0);
    // header
    g.fillStyle = '#151133'; g.fillRect(0, 0, W, 22);
    g.fillStyle = '#2a2258'; g.fillRect(0, 0, W, 1);
    g.fillStyle = '#3a3078'; g.fillRect(0, 20, W, 1);
    g.fillStyle = '#ffcf4a'; g.fillRect(0, 21, W, 2);
    PF.draw(g, 'WORLD MAP', 8, 4, { color: '#ffe27a', shadow: '#3a2604', scale: 2 });
    const built = Object.keys(G.project.sections).length;
    PF.draw(g, `${G.visited.size}/${built} VISITED`, W - 8, 10, { color: '#8fe0ff', shadow: '#081826', align: 'right' });

    const startX = 11, startY = 33, cw = 14, ch = 18, gx = 1, gy = 1;
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 5);
    const curCoord = G.sectionKey ? parseKey(G.sectionKey) : [-1, -1];

    // column and row headers
    for (let c = 0; c < C.WORLD_COLS; c++) {
      const cx = startX + c * (cw + gx) + cw / 2;
      PF.draw(g, String.fromCharCode(65 + c), cx, 24, { color: c === curCoord[0] ? '#ffe27a' : '#a79cdc', shadow: '#120f2a', align: 'center' });
    }
    for (let r = 0; r < C.WORLD_ROWS; r++) {
      const ry = startY + r * (ch + gy) + 6;
      PF.draw(g, String(r + 1), 5, ry, { color: r === curCoord[1] ? '#ffe27a' : '#a79cdc', shadow: '#120f2a', align: 'center' });
    }

    for (let r = 0; r < C.WORLD_ROWS; r++) {
      for (let c = 0; c < C.WORLD_COLS; c++) {
        const key = keyOf(c, r), sec = G.project.sections[key];
        const x = startX + c * (cw + gx), y = startY + r * (ch + gy);
        if (!sec) {
          g.fillStyle = '#0c0a1c'; g.fillRect(x, y, cw, ch);
          g.strokeStyle = '#1b1638'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
          g.fillStyle = '#211b45'; g.fillRect(x + 6, y + 8, 2, 2);
          continue;
        }
        const visited = G.visited.has(key);
        if (visited) {
          const isCur = key === G.sectionKey;
          g.fillStyle = '#191535'; g.fillRect(x, y, cw, ch);
          g.drawImage(getSectionThumb(key, sec), x + 1, y + 2);
          g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 1.5, cw - 1, 10);
          // status strip beneath the thumbnail
          g.fillStyle = isCur ? '#6b5214' : '#123d35'; g.fillRect(x + 1, y + 12, cw - 2, 4);
          // markers
          const hasBoss = (sec.entities || []).find((e) => e.type === 'boss');
          if (hasBoss) {
            const dead = G.defeatedBosses.has(key + '|' + hasBoss.id);
            g.fillStyle = '#080612'; g.fillRect(x + 8, y + 1, 5, 5);
            g.fillStyle = dead ? '#4bd17a' : '#ff5c6e'; g.fillRect(x + 9, y + 2, 3, 3);
            g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + 9, y + 2, 1, 1);
          }
          if ((sec.entities || []).some((e) => e.type === 'npc')) {
            g.fillStyle = '#080612'; g.fillRect(x + 1, y + 1, 5, 5);
            g.fillStyle = '#4be0c0'; g.fillRect(x + 2, y + 2, 3, 3);
            g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 2, y + 2, 1, 1);
          }
          drawWorldMapSecrets(g, x, y, sectionSecretsInfo(key, sec), false);
          if (isCur) {
            const a = 0.65 + 0.35 * pulse;
            g.strokeStyle = `rgba(255,207,74,${a.toFixed(2)})`;
            g.lineWidth = 2; g.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
            g.drawImage(Sp.getFrame('hero:down', 0), x + 3, y + 9, 8, 8);
            // pulsing corner sparks
            g.fillStyle = `rgba(255,236,160,${a.toFixed(2)})`;
            g.fillRect(x, y, 2, 2); g.fillRect(x + cw - 2, y + ch - 2, 2, 2);
          } else {
            g.strokeStyle = '#51449a'; g.lineWidth = 1;
            g.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
          }
        } else {
          g.fillStyle = '#15112c'; g.fillRect(x, y, cw, ch);
          g.strokeStyle = '#3a306c'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
          g.fillStyle = '#1b1640';
          for (let yy = y + 3; yy < y + 11; yy += 3) for (let xx = x + 3; xx < x + cw - 2; xx += 3) g.fillRect(xx, yy, 1, 1);
          g.fillStyle = '#1d183f'; g.fillRect(x + 1, y + 12, cw - 2, 4);
          PF.draw(g, '?', x + cw / 2, y + 5, { color: '#8d81c8', shadow: '#080614', align: 'center' });
          drawWorldMapSecrets(g, x, y, sectionSecretsInfo(key, sec), true);
        }
      }
    }

    // footer
    g.fillStyle = '#110e28'; g.fillRect(0, 186, W, H - 186);
    g.fillStyle = '#3a3070'; g.fillRect(0, 186, W, 1);
    g.fillStyle = 'rgba(255,207,74,0.32)'; g.fillRect(0, 187, W, 1);
    const curSec = G.section;
    const curName = curSec ? curSec.name : 'Unknown';
    const curKey = G.sectionKey ? parseKey(G.sectionKey) : [0, 0];
    PF.draw(g, PF.fit(`YOU ARE HERE: ${D.coordLabel(curKey[0], curKey[1])} ${curName}`, 240, 1), 8, 191, { color: '#ffe27a', shadow: '#1a1206' });
    const visitedText = `VISITED ${G.visited.size} OF ${built}`;
    PF.draw(g, visitedText, 8, 203, { color: '#d5cef0', shadow: '#0d0a20' });
    // legend
    let lx = 8 + PF.width(visitedText, 1) + 8;
    g.fillStyle = '#ff5c6e'; g.fillRect(lx, 203, 5, 5);
    PF.draw(g, 'BOSS', lx + 7, 203, { color: '#d5cef0' });
    lx += 7 + PF.width('BOSS', 1) + 8;
    g.fillStyle = '#4bd17a'; g.fillRect(lx, 203, 5, 5);
    PF.draw(g, 'CLEARED', lx + 7, 203, { color: '#d5cef0' });
    lx += 7 + PF.width('CLEARED', 1) + 8;
    g.fillStyle = '#4be0c0'; g.fillRect(lx, 203, 5, 5);
    PF.draw(g, 'NPC', lx + 7, 203, { color: '#d5cef0' });
    PF.draw(g, 'EXPLORE EDGES TO TRAVEL · M CLOSES MAP', 8, 215, { color: '#a79cdc', shadow: '#0d0a20' });
  }

  function drawGateCell(g, c, r, verticalEdge) {
    if (tileSolidAt(c, r)) return;
    const x = c * 16, y = r * 16;
    const pulse = 0.55 + 0.45 * Math.sin(G.time * 5 + c + r);
    g.save();
    g.fillStyle = 'rgba(10,8,22,0.58)';
    g.fillRect(x, y, 16, 16);
    if (!verticalEdge) {
      // gate across a top/bottom edge opening: vertical iron bars
      g.fillStyle = '#2a2740'; g.fillRect(x, y + 1, 16, 2); g.fillRect(x, y + 13, 16, 2);
      g.fillStyle = '#77809a'; g.fillRect(x, y + 1, 16, 1); g.fillRect(x, y + 13, 16, 1);
      g.fillStyle = '#19162a';
      for (let bx = 2; bx < 16; bx += 4) g.fillRect(x + bx, y, 2, 16);
      g.fillStyle = '#aeb8cf';
      for (let bx = 2; bx < 16; bx += 4) g.fillRect(x + bx, y, 1, 16);
      g.fillStyle = '#3a3556'; g.fillRect(x, y + 6, 16, 4);
      g.fillStyle = '#8d97ad'; g.fillRect(x, y + 6, 16, 1);
    } else {
      // gate across a left/right edge opening: horizontal iron bars
      g.fillStyle = '#2a2740'; g.fillRect(x + 1, y, 2, 16); g.fillRect(x + 13, y, 2, 16);
      g.fillStyle = '#77809a'; g.fillRect(x + 1, y, 1, 16); g.fillRect(x + 13, y, 1, 16);
      g.fillStyle = '#19162a';
      for (let by = 2; by < 16; by += 4) g.fillRect(x, y + by, 16, 2);
      g.fillStyle = '#aeb8cf';
      for (let by = 2; by < 16; by += 4) g.fillRect(x, y + by, 16, 1);
      g.fillStyle = '#3a3556'; g.fillRect(x + 6, y, 4, 16);
      g.fillStyle = '#8d97ad'; g.fillRect(x + 6, y, 1, 16);
    }
    g.fillStyle = '#3a2a0a'; g.fillRect(x + 6, y + 6, 4, 4);
    g.fillStyle = '#ffcf4a'; g.fillRect(x + 7, y + 7, 2, 2);
    g.fillStyle = `rgba(255,243,168,${(0.45 + 0.45 * pulse).toFixed(2)})`;
    g.fillRect(x + 7, y + 7, 1, 1);
    g.restore();
  }
  function drawArenaGates(g) {
    if (!G.arenaSealed || !G.section) return;
    for (let r = 0; r < C.ROWS; r++) {
      drawGateCell(g, 0, r, true);
      drawGateCell(g, C.COLS - 1, r, true);
    }
    for (let c = 1; c < C.COLS - 1; c++) {
      drawGateCell(g, c, 0, false);
      drawGateCell(g, c, C.ROWS - 1, false);
    }
  }

  function drawEntitySprites(g) {
    const p = G.player;
    const time = G.time;
    // floor switches
    for (const sw of G.switches) {
      const active = !!(G.switchState && G.switchState[sw.kind]);
      g.drawImage(Sp.getFrame(active ? 'switch_on:' + sw.kind : 'switch:' + sw.kind, 0), Math.round(sw.x), Math.round(sw.y));
      if (active) {
        g.fillStyle = 'rgba(255,246,200,0.12)';
        g.fillRect(Math.round(sw.x) + 2, Math.round(sw.y) + 8, 12, 6);
      }
    }
    // coloured pressure plates (floor level, under blocks and the hero)
    for (const pl of G.plates) {
      g.drawImage(Sp.getFrame(pl.pressed ? 'plate_on:' + pl.kind : 'plate:' + pl.kind, 0), Math.round(pl.x), Math.round(pl.y));
      if (pl.pressed) {
        const spec = D.KEYS[pl.kind] || {};
        g.fillStyle = 'rgba(255,246,200,0.10)';
        g.fillRect(Math.round(pl.x) + 2, Math.round(pl.y) + 2, 12, 12);
        g.fillStyle = spec.light || '#ffe27a';
        g.fillRect(Math.round(pl.x) + 2, Math.round(pl.y) + 2, 1, 1);
        g.fillRect(Math.round(pl.x) + 13, Math.round(pl.y) + 2, 1, 1);
        g.fillRect(Math.round(pl.x) + 2, Math.round(pl.y) + 13, 1, 1);
        g.fillRect(Math.round(pl.x) + 13, Math.round(pl.y) + 13, 1, 1);
      }
    }
    // glowing warp stairways (floor level)
    for (const w of (G.warps || [])) {
      const pulse = 0.10 + 0.07 * Math.sin(time * 4 + w.x * 0.07);
      g.fillStyle = `rgba(110,210,255,${pulse.toFixed(2)})`;
      g.beginPath(); g.arc(Math.round(w.x) + 8, Math.round(w.y) + 8, 11, 0, Math.PI * 2); g.fill();
      g.drawImage(Sp.getFrame('warp', Math.floor(time * 3 + w.x * 0.05) % 2), Math.round(w.x), Math.round(w.y));
    }
    // collectible keys
    for (const kp of G.keyPickups) {
      const bob = Math.sin(time * 4 + kp.phase) * 1.5;
      const glow = 0.12 + 0.08 * Math.sin(time * 5 + kp.phase);
      g.fillStyle = `rgba(255,246,200,${glow.toFixed(2)})`;
      g.beginPath(); g.arc(Math.round(kp.x + 8), Math.round(kp.y + 8 + bob), 8, 0, Math.PI * 2); g.fill();
      drawSoftShadow(g, kp.x + 8, kp.y + 14, 10, 3);
      g.drawImage(Sp.getFrame('key:' + kp.kind, Math.floor(time * 3 + kp.phase) % 2), Math.round(kp.x), Math.round(kp.y + bob));
    }
    // collectible rupee pickups
    for (const rp of G.rupeePickups) {
      const spec = D.RUPEE_KINDS[rp.kind] || D.RUPEE_KINDS.green;
      const bob = Math.sin(time * 4 + rp.phase) * 1.5;
      g.globalAlpha = 0.12 + 0.06 * Math.sin(time * 5 + rp.phase);
      g.fillStyle = spec.light;
      g.beginPath(); g.arc(Math.round(rp.x + 8), Math.round(rp.y + 8 + bob), 8, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      drawSoftShadow(g, rp.x + 8, rp.y + 14, 10, 3);
      g.drawImage(Sp.getFrame('rupee:' + rp.kind, Math.floor(time * 3 + rp.phase) % 2), Math.round(rp.x), Math.round(rp.y + bob));
    }
    // scattered rupee drops from enemies and pots
    for (const rd of G.rupeeDrops) {
      const bob = rd.age > 0.22 ? Math.sin(time * 4 + rd.phase) * 1.3 : 0;
      const hop = rd.age < 0.22 ? Math.sin(Math.min(1, rd.age / 0.22) * Math.PI) * 5 : 0;
      drawSoftShadow(g, rd.x + 8, rd.y + 14, 9, 3);
      g.drawImage(Sp.getFrame('rupee:' + rd.kind, Math.floor(time * 4 + rd.phase) % 2), Math.round(rd.x), Math.round(rd.y - hop + bob));
    }
    // spell and mana pickups
    for (const sp of G.spellPickups) {
      const bob = Math.sin(time * 3.6 + sp.phase) * 1.5;
      const glow = 0.14 + 0.08 * Math.sin(time * 5 + sp.phase);
      const glowCol = sp.type === 'fireball' ? '255,150,60' : sp.type === 'lantern' ? '255,205,100' : sp.type === 'bosskey' ? '255,190,90' : sp.type === 'compass' ? '255,224,130' : '120,210,255';
      g.fillStyle = `rgba(${glowCol},${glow.toFixed(2)})`;
      g.beginPath(); g.arc(Math.round(sp.x + 8), Math.round(sp.y + 8 + bob), 9, 0, Math.PI * 2); g.fill();
      drawSoftShadow(g, sp.x + 8, sp.y + 14, 11, 3);
      g.drawImage(Sp.getFrame(sp.type, Math.floor(time * 4 + sp.phase) % 2), Math.round(sp.x), Math.round(sp.y + bob));
    }
    // inventory item pickups (watering can, weapons, tools, bomb)
    for (const ip of G.itemPickups) {
      const bob = Math.sin(time * 3.8 + ip.phase) * 1.5;
      const glow = 0.13 + 0.07 * Math.sin(time * 5 + ip.phase);
      g.fillStyle = ip.type === 'bomb' ? `rgba(255,170,80,${glow.toFixed(2)})` : `rgba(140,230,210,${glow.toFixed(2)})`;
      g.beginPath(); g.arc(Math.round(ip.x + 8), Math.round(ip.y + 8 + bob), 8, 0, Math.PI * 2); g.fill();
      drawSoftShadow(g, ip.x + 8, ip.y + 14, 11, 3);
      g.drawImage(Sp.getFrame(ip.type, 0), Math.round(ip.x), Math.round(ip.y + bob));
    }
    // set bombs: sparking fuse with a flashing warning glow
    for (const b of G.bombs) {
      const remain = clamp(b.fuse / b.maxFuse, 0, 1);
      const urgent = remain < 0.5;
      const flash = Math.floor(time * (urgent ? 22 : 12)) % 2 === 0;
      drawSoftShadow(g, b.x, b.y + 8, 13, 4);
      if (flash) {
        g.fillStyle = urgent ? 'rgba(255,180,90,0.34)' : 'rgba(255,243,168,0.22)';
        g.beginPath(); g.arc(Math.round(b.x), Math.round(b.y), urgent ? 10 : 8, 0, Math.PI * 2); g.fill();
      }
      const bounce = urgent ? Math.sin(time * 24) * 1 : 0;
      g.save();
      g.translate(Math.round(b.x), Math.round(b.y + bounce));
      g.drawImage(Sp.getFrame('bomb', flash ? 1 : 0), -8, -8);
      g.restore();
    }
    // heart piece pickups
    for (const hp of G.heartPickups) {
      const bob = Math.sin(time * 3.7 + hp.phase) * 1.5;
      const glow = 0.14 + 0.08 * Math.sin(time * 5 + hp.phase);
      g.fillStyle = `rgba(255,120,165,${glow.toFixed(2)})`;
      g.beginPath(); g.arc(Math.round(hp.x + 8), Math.round(hp.y + 8 + bob), 9, 0, Math.PI * 2); g.fill();
      drawSoftShadow(g, hp.x + 8, hp.y + 14, 11, 3);
      g.drawImage(Sp.getFrame('heartpiece', Math.floor(time * 4 + hp.phase) % 2), Math.round(hp.x), Math.round(hp.y + bob));
    }
    // pickups
    for (const pk of G.pickups) {
      const bob = Math.sin(time * 6 + pk.x * 0.2) * 1.5;
      const alpha = pk.life < 2 ? (0.4 + 0.6 * Math.abs(Math.sin(time * 12))) : 1;
      const halo = 5.5 + Math.sin(time * 5 + pk.x * 0.1) * 1.2;
      g.fillStyle = 'rgba(255,110,140,0.16)';
      g.beginPath(); g.arc(Math.round(pk.x + 4), Math.round(pk.y + 4 + bob), halo, 0, Math.PI * 2); g.fill();
      g.globalAlpha = alpha;
      g.drawImage(heart8, Math.round(pk.x), Math.round(pk.y + bob));
      g.globalAlpha = 1;
    }
    const drawables = [];
    for (const spring of G.springs) {
      drawables.push({ y: spring.y + 16, draw: () => {
        drawSoftShadow(g, spring.x + 8, spring.y + 14, 14, 4);
        g.drawImage(Sp.getFrame('spring', Math.floor(time * 3 + spring.x * 0.1) % 2), Math.round(spring.x), Math.round(spring.y));
      } });
    }
    for (const sap of G.saplings) {
      drawables.push({ y: sap.y + 16, draw: () => {
        if (sap.grown) {
          drawSoftShadow(g, sap.x + 8, sap.y + 15, 15, 5);
          g.drawImage(Sp.getFrame('appletree', 0), Math.round(sap.x), Math.round(sap.y));
          if (!sap.harvested) {
            const bob = Math.sin(time * 4 + sap.x * 0.1) * 1.2;
            g.fillStyle = 'rgba(255,230,140,0.16)';
            g.beginPath(); g.arc(Math.round(sap.x + 8), Math.round(sap.y + 7 + bob), 6, 0, Math.PI * 2); g.fill();
            g.drawImage(Sp.getFrame('apple', Math.floor(time * 3) % 2), Math.round(sap.x), Math.round(sap.y + bob));
          }
        } else {
          drawSoftShadow(g, sap.x + 8, sap.y + 14, 9, 3);
          g.drawImage(Sp.getFrame('sapling', Math.floor(time * 2 + sap.x * 0.1) % 2), Math.round(sap.x), Math.round(sap.y));
        }
      } });
    }
    for (const sh of G.shops) {
      drawables.push({ y: sh.y + 16, draw: () => {
        drawSoftShadow(g, sh.x + 8, sh.y + 14, 15, 4);
        g.drawImage(Sp.getFrame('shop', Math.floor(time * 2 + sh.x) % 2), Math.round(sh.x), Math.round(sh.y));
      } });
    }
    for (const ch of (G.chests || [])) {
      drawables.push({ y: ch.y + 16, draw: () => {
        drawSoftShadow(g, ch.x + 8, ch.y + 15, 14, 4);
        if (!ch.opened) {
          g.drawImage(Sp.getFrame('chest', Math.floor(time * 2 + ch.x * 0.05) % 2), Math.round(ch.x), Math.round(ch.y));
        } else {
          const age = time - ch.openAt;
          let kind = 'chest_open';
          let lift = 0;
          if (age >= 0 && age < 0.28) {
            if (age < 0.08) { kind = 'chest'; lift = Math.round((age / 0.08) * 2); }
            else if (age < 0.18) { kind = 'chest_opening'; lift = 2; }
            else { kind = 'chest_open'; lift = Math.max(0, Math.round(((0.28 - age) / 0.1) * 1)); }
          }
          if (age >= 0 && age < 0.45) {
            const ga = 1 - age / 0.45;
            g.fillStyle = `rgba(255,240,160,${(0.32 * ga).toFixed(2)})`;
            g.beginPath(); g.arc(ch.x + 8, ch.y + 6, 6 + age * 22, 0, Math.PI * 2); g.fill();
            if (age < 0.28) {
              g.fillStyle = `rgba(255,255,255,${(0.55 * (1 - age / 0.28)).toFixed(2)})`;
              g.fillRect(Math.round(ch.x) + 5, Math.round(ch.y) + 2, 1, 1);
              g.fillRect(Math.round(ch.x) + 10, Math.round(ch.y) + 4, 1, 1);
            }
          }
          g.drawImage(Sp.getFrame(kind, 0), Math.round(ch.x), Math.round(ch.y - lift));
        }
      } });
    }
    for (const npc of G.npcs) {
      drawables.push({ y: npc.y + 16, draw: () => {
        drawSoftShadow(g, npc.x + 8, npc.y + 14, 13, 4);
        g.drawImage(Sp.getFrame('npc:' + npc.kind, Math.floor(time * 2.5 + npc.x) % 2), npc.x, npc.y);
      } });
    }
    for (const b of G.blocks) {
      drawables.push({ y: b.y + 16, draw: () => {
        const pos = blockDrawPos(b);
        drawSoftShadow(g, pos.x + 8, pos.y + 14, 13, 4);
        g.drawImage(Sp.getFrame('stoneblock', 0), Math.round(pos.x), Math.round(pos.y));
      } });
    }
    for (const en of G.enemies) {
      if (!en.alive) continue;
      drawables.push({ y: en.y + en.size, draw: () => drawEnemy(g, en) });
    }
    drawables.push({ y: p.y + 16, draw: () => drawPlayer(g) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // projectiles
    for (const pr of G.projectiles) {
      const x = Math.round(pr.x), y = Math.round(pr.y);
      if (pr.kind === 'rock') {
        g.fillStyle = '#2b2530'; g.fillRect(x - 4, y - 4, 8, 8);
        g.fillStyle = '#9a95a8'; g.fillRect(x - 3, y - 3, 6, 6);
        g.fillStyle = '#d9d4e6'; g.fillRect(x - 2, y - 2, 2, 2);
        g.fillStyle = '#6b6578'; g.fillRect(x, y + 1, 2, 2);
      } else if (pr.kind === 'fire') {
        const wob = Math.round(Math.sin(pr.wobble) * 1.2);
        g.fillStyle = '#6b1a0e'; g.fillRect(x - 5, y - 5, 10, 10);
        g.fillStyle = '#ff6d1e'; g.fillRect(x - 4, y - 4, 8, 8);
        g.fillStyle = '#ffb43a'; g.fillRect(x - 2 + wob, y - 2, 5, 5);
        g.fillStyle = '#fff3a8'; g.fillRect(x - 1 + wob, y - 1, 2, 2);
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(pr.wobble);
        g.fillStyle = '#1a1a48'; g.fillRect(x - 4, y - 4, 8, 8);
        g.fillStyle = '#4c6bff'; g.fillRect(x - 3, y - 3, 6, 6);
        g.fillStyle = '#7df9ff'; g.fillRect(x - 2, y - 2, 4, 4);
        g.fillStyle = '#e9ffff'; g.fillRect(x - 1, y - 1, Math.round(1 + pulse), Math.round(1 + pulse));
      }
    }
    // player fireballs (flickering core, orbiting embers and a flame trail)
    for (const fb of G.fireballs) {
      const x = Math.round(fb.x), y = Math.round(fb.y);
      const t = fb.wobble;
      const rad = 7 + Math.sin(t) * 1.2;
      g.fillStyle = 'rgba(255,140,40,0.16)';
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      const nx = Math.abs(fb.vx) > Math.abs(fb.vy) ? Math.sign(fb.vx) : 0;
      const ny = nx === 0 ? Math.sign(fb.vy) : 0;
      g.fillStyle = 'rgba(255,110,30,0.5)'; g.fillRect(x - nx * 6 - 2, y - ny * 6 - 2, 4, 4);
      g.fillStyle = 'rgba(255,70,20,0.3)'; g.fillRect(x - nx * 10 - 1, y - ny * 10 - 1, 3, 3);
      const wob = Math.floor(t) % 2;
      g.fillStyle = '#3a0f10';
      g.fillRect(x - 4, y - 5, 8, 10); g.fillRect(x - 5, y - 4, 10, 8);
      g.fillStyle = '#7a1c0c';
      g.fillRect(x - 3, y - 4, 6, 8); g.fillRect(x - 4, y - 3, 8, 6);
      g.fillStyle = '#ff6d1e';
      g.fillRect(x - 2, y - 3, 4, 6); g.fillRect(x - 3, y - 2, 6, 4);
      g.fillStyle = '#ffb43a';
      g.fillRect(x - 1 + wob, y - 2, 3, 4); g.fillRect(x - 2 + wob, y - 1, 5, 2);
      g.fillStyle = '#fff3a8'; g.fillRect(x - 1 + wob, y - 1, 2, 2);
      g.fillStyle = '#ffffff'; g.fillRect(x - 1 + wob, y - 1, 1, 1);
      for (let i = 0; i < 4; i++) {
        const a = t + i * Math.PI / 2;
        g.fillStyle = i % 2 ? '#ffcf4a' : '#ff7a1e';
        g.fillRect(Math.round(x + Math.cos(a) * 6), Math.round(y + Math.sin(a) * 6), 1, 1);
      }
    }
    // bow arrows and the returning boomerang
    for (const ar of G.arrows) {
      const x = Math.round(ar.x), y = Math.round(ar.y);
      g.fillStyle = 'rgba(255,243,194,0.35)';
      g.fillRect(Math.round(ar.x - ar.vx * 1.6), Math.round(ar.y - ar.vy * 1.6), 2, 2);
      const ang = Math.atan2(ar.vy, ar.vx);
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.drawImage(Sp.getFrame('arrow', 0), -8, -8);
      g.restore();
    }
    if (G.boomerangActive) {
      const bm = G.boomerangActive;
      const x = Math.round(bm.x), y = Math.round(bm.y);
      g.fillStyle = 'rgba(255,208,120,0.16)';
      g.beginPath(); g.arc(x, y, 7 + Math.sin(G.time * 12) * 1.2, 0, Math.PI * 2); g.fill();
      g.drawImage(Sp.getFrame('boomerang', Math.floor(bm.spin) % 4), x - 8, y - 8);
    }
    // full-health sword beams
    for (const b of G.swordBeams) {
      const x = Math.round(b.x), y = Math.round(b.y);
      const ang = Math.atan2(b.vy, b.vx);
      const pulse = 0.75 + 0.25 * Math.sin(G.time * 26 + b.seed);
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.globalAlpha = 0.26 * pulse;
      g.fillStyle = '#8fe8ff';
      g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(191,239,255,0.8)';
      g.fillRect(-10, -1 + Math.round(Math.sin(G.time * 30 + b.seed) * 2), 2, 1);
      g.fillStyle = 'rgba(255,230,128,0.85)';
      g.fillRect(-8, 1 - Math.round(Math.cos(G.time * 24 + b.seed) * 2), 1, 1);
      g.fillStyle = '#4bb8ff';
      g.fillRect(-7, -2, 4, 4); g.fillRect(-4, -3, 7, 6); g.fillRect(3, -2, 4, 4); g.fillRect(7, -1, 2, 2);
      g.fillStyle = '#a8ecff';
      g.fillRect(-5, -2, 7, 4); g.fillRect(2, -1, 4, 2);
      g.fillStyle = '#ffffff';
      g.fillRect(-3, -1, 7, 2); g.fillRect(1, -2, 2, 4);
      g.fillStyle = '#ffe680';
      g.fillRect(-6, 0, 2, 1); g.fillRect(4, 0, 1, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(Math.sin(G.time * 30 + b.seed) * 4), -5, 1, 1);
      g.fillStyle = '#a8ecff';
      g.fillRect(-Math.round(Math.sin(G.time * 30 + b.seed) * 3), 5, 1, 1);
      g.restore();
    }
    // expanding bomb blast rings
    for (const bl of G.blasts) {
      const p = clamp(bl.t / bl.dur, 0, 1);
      const rad = 6 + p * bl.r;
      const a = 1 - p;
      g.save();
      g.globalAlpha = a * 0.34;
      g.fillStyle = p < 0.35 ? '#fff7c2' : '#ffb43a';
      g.beginPath(); g.arc(bl.x, bl.y, rad, 0, Math.PI * 2); g.fill();
      g.globalAlpha = a * 0.9;
      g.strokeStyle = p < 0.45 ? '#ffffff' : '#ff8a2e';
      g.lineWidth = Math.max(1, 3.5 - p * 2.5);
      g.beginPath(); g.arc(bl.x, bl.y, rad, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = a * 0.55;
      g.strokeStyle = '#ff6d1e';
      g.beginPath(); g.arc(bl.x, bl.y, rad * 0.58, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    // particles
    for (const pa of G.particles) {
      const a = clamp(pa.life / (pa.maxLife || 0.4), 0, 1);
      g.globalAlpha = a;
      g.fillStyle = pa.color;
      g.fillRect(Math.round(pa.x), Math.round(pa.y), pa.size, pa.size);
    }
    g.globalAlpha = 1;
    drawDefeatFx(g);
    if (G.bossDoorHint && G.bossDoorHint.t > 0) {
      PF.draw(g, G.bossDoorHint.text, G.bossDoorHint.x, G.bossDoorHint.y, { color: '#ffe9a8', shadow: '#1a0e00', align: 'center' });
    }
  }

  function drawDefeatFx(g) {
    if (!G.defeatFx || !G.defeatFx.length) return;
    for (const fx of G.defeatFx) {
      const p = clamp(fx.t / fx.dur, 0, 1);
      const a = 1 - p;
      if (fx.kind === 'bat') {
        g.globalAlpha = a;
        g.fillStyle = '#8a5cc4';
        const r = 3 + p * 9;
        for (let i = 0; i < 8; i++) {
          const ang = i * Math.PI / 4 + fx.seed;
          g.fillRect(Math.round(fx.x + Math.cos(ang) * r), Math.round(fx.y + Math.sin(ang) * r - p * 5), 2, 2);
        }
        g.fillStyle = '#3a2456';
        const wy = Math.round(fx.y - p * 11);
        const flap = Math.round(Math.sin(p * Math.PI * 3) * 2);
        g.fillRect(Math.round(fx.x - 6), wy - flap, 4, 2);
        g.fillRect(Math.round(fx.x + 2), wy - flap, 4, 2);
        g.fillStyle = '#ffd34d';
        g.fillRect(Math.round(fx.x - 1), Math.round(fx.y - 1), 2, 2);
        g.globalAlpha = 1;
      } else if (fx.kind === 'armoredknight') {
        g.globalAlpha = a;
        g.fillStyle = '#ffe680';
        const r = 3 + p * 11;
        for (let i = 0; i < 8; i++) {
          const ang = i * Math.PI / 4 + fx.seed;
          g.fillRect(Math.round(fx.x + Math.cos(ang) * r), Math.round(fx.y + Math.sin(ang) * r), 1, 1);
        }
        const bits = [
          ['#dfe8f5', -1, -1], ['#9aa8c0', 1, -1], ['#556178', -1, 1], ['#f4c84e', 1, 1],
          ['#9aa8c0', -1.4, 0.2], ['#dfe8f5', 1.3, 0.4]
        ];
        for (let i = 0; i < bits.length; i++) {
          const [col, dx, dy] = bits[i];
          g.fillStyle = col;
          const bx = Math.round(fx.x + dx * p * 15);
          const by = Math.round(fx.y + dy * p * 12 + p * p * 9);
          g.fillRect(bx, by, 2 + (i % 2), 2);
        }
        const sh = Math.round(p * 13);
        g.fillStyle = '#d8e1f0'; g.fillRect(Math.round(fx.x - 3 - sh), Math.round(fx.y - 2 + p * 5), 3, 4);
        g.fillStyle = '#8c98b3'; g.fillRect(Math.round(fx.x + 1 + sh), Math.round(fx.y - 2 + p * 5), 3, 4);
        g.fillStyle = '#f4c84e'; g.fillRect(Math.round(fx.x - 2 - sh), Math.round(fx.y + p * 5), 1, 1); g.fillRect(Math.round(fx.x + 3 + sh), Math.round(fx.y + p * 5), 1, 1);
        g.globalAlpha = 1;
      }
    }
  }

  function drawPlayer(g) {
    const p = G.player;
    const frame = p.moving ? Math.floor(p.animTime) % 4 : 0;
    const blink = p.invuln > 0 && Math.floor(G.time * 26) % 2 === 0;
    drawSoftShadow(g, p.x + 8, p.y + 14, 15, 5);
    g.save();
    if (blink) g.globalAlpha = 0.45;
    g.drawImage(Sp.getFrame('hero:' + p.dir, frame), Math.round(p.x), Math.round(p.y));
    g.restore();
    if (p.shield) {
      g.save(); g.translate(Math.round(p.x), Math.round(p.y));
      Sp.drawShieldRaised(g, p.dir);
      g.restore();
    }
    if (p.attackTimer > 0) {
      const t = 1 - p.attackTimer / 0.17;
      drawSlashArc(g, p.x + 8, p.y + 8, dirAngle(p.attackDir), 17, t < 0.5 ? '#eaf5ff' : '#9ed8ff', 0.95 - t * 0.55);
    }
  }

  function drawArmoredKnightShield(g, en, yOff) {
    const c = enemyCenter(en);
    const facing = en.facing || 'down';
    const ang = facing === 'up' ? Math.PI : facing === 'left' ? -Math.PI / 2 : facing === 'right' ? Math.PI / 2 : 0;
    const ox = facing === 'left' ? -7 : facing === 'right' ? 7 : 0;
    const oy = facing === 'up' ? -7 : facing === 'down' ? 7 : 0;
    g.save();
    g.translate(Math.round(c.x + ox), Math.round(c.y + yOff + oy));
    g.rotate(ang);
    const ink = '#13101d', steel = '#aab7cc', steelL = '#e3ebf7', steelD = '#5b6e8a', gold = '#f4c84e', crest = '#c53b45';
    const px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const rows = [[-4, 2], [-3, 3], [-2, 3], [-1, 3], [0, 3], [1, 2], [2, 2], [3, 1]];
    for (const [y, half] of rows) {
      px(ink, -half, y, half * 2 + 1, 1);
      if (half > 1) {
        px(steel, -half + 1, y, half * 2 - 1, 1);
        px(steelL, -half + 1, y, 1, 1);
        px(steelD, half - 1, y, 1, 1);
      }
    }
    px(gold, -2, -3, 5, 1);
    px(gold, -2, -1, 1, 1); px(gold, 2, -1, 1, 1);
    px(gold, -1, 0, 3, 1); px(crest, 0, 0, 1, 1);
    if (en.shieldFlash > 0) {
      g.globalAlpha = Math.min(1, en.shieldFlash * 6);
      px('#fff7c2', -2, -4, 5, 2);
      px('#ffffff', -3, -2, 2, 2);
      px('#ffe680', 2, 1, 2, 2);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  function drawEnemy(g, en) {
    const c = enemyCenter(en);
    const frame = Math.floor(G.time * 7 + en.seed) % 4;
    const isFlyer = !!(en.def && en.def.category === 'flyer');
    const flyOff = isFlyer ? Math.sin(G.time * 8 + en.seed) * 1.5 : 0;
    const yOff = (en.state === 'windup' ? Math.sin(G.time * 40 + en.seed) * 0.8 : 0) + flyOff;
    // shadow
    const sw = Math.max(14, Math.round(en.size * 0.95));
    const shh = Math.max(4, Math.round(en.size * 0.28));
    if (isFlyer) drawSoftShadow(g, c.x, en.y + en.size + 1, Math.max(9, sw - 4), Math.max(3, shh - 1));
    else drawSoftShadow(g, c.x, en.y + en.size - 2, sw, shh);
    g.save();
    if (en.hurtTimer > 0 && Math.floor(G.time * 45) % 2 === 0) g.globalAlpha = 0.5;
    const fr = Sp.getFrame(en.kind, frame, { scale: en.scale, flip: !en.boss && en.flip });
    g.drawImage(fr, Math.round(en.x), Math.round(en.y + yOff));
    g.restore();
    if (en.kind === 'armoredknight') drawArmoredKnightShield(g, en, yOff);
    if (en.boss) {
      // thin health pip frame isn't needed; HUD shows the boss bar
    }
    // sword attack telegraph / slash
    if (en.def.category === 'sword') {
      if (en.state === 'windup') {
        const ang = aimAngle(en.dirX, en.dirY);
        const a = 0.35 + 0.35 * Math.abs(Math.sin(G.time * 30));
        g.save(); g.translate(c.x, c.y); g.rotate(ang); g.globalAlpha = a;
        g.strokeStyle = '#ffcf4a'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, en.boss ? 27 : 16, -0.85, 0.85); g.stroke();
        g.restore();
      } else if (en.state === 'attack') {
        const active = en.def.active * (en.phase >= 2 ? 1.15 : 1);
        const t = clamp(1 - en.stateTimer / active, 0, 1);
        drawSlashArc(g, c.x, c.y, aimAngle(en.attackDirX == null ? en.dirX : en.attackDirX, en.attackDirY == null ? en.dirY : en.attackDirY), en.boss ? 28 : 16, en.boss ? '#ffc0c8' : '#ffd9e0', 0.95 - t * 0.6);
      }
      if (en.charging > 0) {
        // speed streaks behind a charging boss
        g.fillStyle = 'rgba(255,207,74,0.6)';
        for (let i = 0; i < 3; i++) g.fillRect(Math.round(c.x - en.chargeX * (18 + i * 7) + (i - 1) * 5), Math.round(c.y - en.chargeY * (18 + i * 7) + (i - 1) * 5), 2, 2);
      }
    } else if (en.state === 'cast') {
      // gathering energy glow
      const p = clamp(1 - en.stateTimer / (en.def.windup * 0.8), 0, 1);
      const gx = c.x + en.scale * 8, gy = c.y - en.scale * 1;
      g.fillStyle = en.kind === 'emberwarlock' ? 'rgba(255,140,40,0.5)' : 'rgba(110,210,255,0.5)';
      const rr = 2 + p * (en.boss ? 7 : 4);
      g.beginPath(); g.arc(gx, gy, rr, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff7c2'; g.fillRect(Math.round(gx - 1), Math.round(gy - 1), 2, 2);
    }
  }

  function render() {
    const g = G.ctx;
    g.imageSmoothingEnabled = false;
    updateTalkPromptDom();
    if (G.endingOpen) { drawEndingBackdrop(g); return; }
    if (G.titleOpen) { drawTitleBackdrop(g); return; }
    if (G.mapOpen) { drawMapScreen(g); return; }
    g.fillStyle = '#0b091c'; g.fillRect(0, 0, W, H);
    // playfield
    g.save();
    g.translate(0, HUD);
    if (G.section) {
      const frame = Math.floor(G.time * 4) % 4;
      let openDoorIdx = null;
      for (let r = 0; r < C.ROWS; r++) for (let c = 0; c < C.COLS; c++) {
        const id = tileAt(c, r);
        const def = T.getDef(id, G.project);
        if (def.keyColor && doorIsOpen(c, r)) {
          g.drawImage(T.getOpenDoorImage(def.keyColor), c * 16, r * 16);
          if (!openDoorIdx) openDoorIdx = [];
          openDoorIdx.push(r * C.COLS + c);
        } else if (def.bridgeColor && channelOpen(def.bridgeColor)) {
          g.drawImage(T.getDrawbridgeOpenImage(def.bridgeColor), c * 16, r * 16);
          if (!openDoorIdx) openDoorIdx = [];
          openDoorIdx.push(r * C.COLS + c);
        } else {
          g.drawImage(T.getImage(id, G.project, frame), c * 16, r * 16);
        }
      }
      let shadowTiles = G.section.tiles;
      let clearedHere = null;
      if (G.clearedTiles && G.clearedTiles.size) {
        const prefix = G.sectionKey + '|';
        for (const [k, v] of G.clearedTiles) {
          if (k.indexOf(prefix) === 0) {
            if (!clearedHere) clearedHere = [];
            clearedHere.push([parseInt(k.slice(prefix.length), 10), v]);
          }
        }
      }
      if (openDoorIdx || clearedHere) {
        shadowTiles = G.section.tiles.slice();
        if (openDoorIdx) openDoorIdx.forEach((i) => { shadowTiles[i] = 'grass'; });
        if (clearedHere) clearedHere.forEach(([i, v]) => { shadowTiles[i] = v; });
      }
      T.drawTileShadows(g, G.project, shadowTiles, C.COLS, C.ROWS, frame);
      drawAmbient(g);
      drawEntitySprites(g);
      if (G.arenaSealed) drawArenaGates(g);
      g.drawImage(getLightOverlay(), 0, 0);
      if (G.section && G.section.dark) drawDarknessOverlay(g);
      drawWeather(g);
    }
    if (G.transition > 0) {
      g.fillStyle = `rgba(6,4,16,${clamp(G.transition / 0.22, 0, 1).toFixed(2)})`;
      g.fillRect(0, 0, W, PH);
    }
    g.restore();
    drawHud(g);
    drawMiniMap(g);
    if (G.warpFade) {
      const wf = G.warpFade;
      const a = wf.phase === 'out' ? Math.min(1, wf.t / wf.dur) : 1 - Math.min(1, wf.t / wf.dur);
      g.fillStyle = `rgba(8,6,22,${clamp(a, 0, 1).toFixed(2)})`;
      g.fillRect(0, 0, W, H);
    }
  }

  // pre-rendered 8x8 pickup heart
  let heart8 = null;
  function makeHeart8() {
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const g = c.getContext('2d');
    const rows = ['.XX.XX..', 'XXXXXXX.', 'XXXXXXX.', 'XXXXXXX.', '.XXXXX..', '..XXX...', '...X....'];
    for (let r = 0; r < rows.length; r++) for (let x = 0; x < 8; x++) {
      if (rows[r].charAt(x) !== 'X') continue;
      g.fillStyle = '#341226'; g.fillRect(x, r + 1, 1, 1);
    }
    for (let r = 0; r < rows.length; r++) for (let x = 0; x < 8; x++) {
      if (rows[r].charAt(x) !== 'X') continue;
      g.fillStyle = (x === 1 && r === 1) ? '#ffd7de' : '#ff4d6d'; g.fillRect(x, r + 1, 1, 1);
    }
    return c;
  }

  /* ------------------------------------------------------- item-get fanfare */
  function majorItemInfo(kind) {
    switch (kind) {
      case 'fireball': return { kind: 'fireball', name: 'Magic Fireball', icon: 'fireball' };
      case 'bow': return { kind: 'bow', name: 'Bow & Arrow', icon: 'bow' };
      case 'boomerang': return { kind: 'boomerang', name: 'Boomerang', icon: 'boomerang' };
      case 'axe': return { kind: 'axe', name: 'Axe', icon: 'axe' };
      case 'pickaxe': return { kind: 'pickaxe', name: 'Pickaxe', icon: 'pickaxe' };
      case 'bomb': return { kind: 'bomb', name: 'Bomb', icon: 'bomb' };
      case 'wateringcan': return { kind: 'wateringcan', name: 'Watering Can', icon: 'wateringcan' };
      case 'lantern': return { kind: 'lantern', name: 'Lantern', icon: 'lantern' };
      case 'bosskey': return { kind: 'bosskey', name: 'Boss Key', icon: 'bosskey' };
      case 'compass': return { kind: 'compass', name: 'Magic Compass', icon: 'compass' };
      case 'heartcontainer': return { kind: 'heartcontainer', name: 'Heart Container', icon: 'heart' };
      default: return null;
    }
  }
  function itemGetBlocked() {
    return !!(G.titleOpen || G.shopOpen || G.endingOpen || G.endingCelebrating || G.dialogue || G.mapOpen ||
      G.dead || G.msgOpen || G.journalOpen || G.warpFade);
  }
  function hideItemGetDom() {
    const root = $('gameItemGet');
    if (!root) return;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    const active = document.activeElement;
    if (active && root.contains(active)) { try { active.blur(); } catch (err) { /* ignore */ } }
  }
  function showItemGetDom(info) {
    const root = $('gameItemGet');
    if (!root) return;
    const titleEl = $('itemGetTitle');
    if (titleEl) titleEl.textContent = 'You got the ' + info.name + '!';
    const cv = $('itemGetIcon');
    if (cv) {
      const cg = cv.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.clearRect(0, 0, cv.width, cv.height);
      cg.drawImage(Sp.getFrame(info.icon, 0), 0, 0, cv.width, cv.height);
    }
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
  }
  function resetItemGet() {
    G.itemGet = null;
    G.itemGetQueue = [];
    hideItemGetDom();
  }
  function maybeShowItemGet() {
    if (G.itemGet || !G.itemGetQueue.length) return false;
    if (!G.running || !G.runInProgress || G.runFinished || itemGetBlocked()) return false;
    const entry = G.itemGetQueue.shift();
    const info = majorItemInfo(entry.kind);
    if (!info) {
      if (entry.after) { try { entry.after(); } catch (err) { /* ignore */ } }
      return maybeShowItemGet();
    }
    G.itemGet = { kind: info.kind, name: info.name, t: 0, after: entry.after || null, tunePaused: null };
    if (Au.playingTune) {
      G.itemGet.tunePaused = Au.playingTune;
      Au.stopTune();
      Au.onStep = null;
    }
    if (G.player) { G.player.moving = false; G.player.shield = false; }
    showItemGetDom(info);
    if (Au.playItemFanfare) Au.playItemFanfare();
    return true;
  }
  function queueItemGet(kind, after) {
    const info = majorItemInfo(kind);
    if (!info) {
      if (typeof after === 'function') { try { after(); } catch (err) { /* ignore */ } }
      return false;
    }
    G.itemGetQueue.push({ kind: info.kind, after: typeof after === 'function' ? after : null });
    maybeShowItemGet();
    return true;
  }
  function dismissItemGet() {
    const entry = G.itemGet;
    if (!entry) return false;
    G.itemGet = null;
    hideItemGetDom();
    sfx('menu');
    if (entry.after) { try { entry.after(); } catch (err) { /* ignore */ } }
    else if (entry.tunePaused && G.running && !G.titleOpen && !G.endingOpen && !G.endingCelebrating && !G.runFinished) {
      playSectionTune();
    }
    if (!G.itemGet && G.itemGetQueue.length) maybeShowItemGet();
    return true;
  }

  /* ----------------------------------------------------------- run control */
  function placePlayerAtStart(fullReset) {
    const p = G.player;
    G.warpFade = null; G.warpCooldown = 0; G.warpOnUid = null;
    let start = null;
    if (G.testSectionKey && G.project.sections[G.testSectionKey]) {
      const key = G.testSectionKey;
      const ownStart = G.project.start && G.project.start.section === key ? G.project.start : null;
      start = ownStart
        ? { section: key, x: ownStart.x, y: ownStart.y }
        : { section: key, x: Math.floor(C.COLS / 2), y: Math.floor(C.ROWS / 2) };
    }
    if (!start) start = G.project.start && G.project.sections[G.project.start.section] ? G.project.start : null;
    if (!start) {
      const keys = Object.keys(G.project.sections);
      if (!keys.length) return false;
      start = { section: keys[0], x: 7, y: 6 };
    }
    const sec = G.project.sections[start.section];
    const spawn = findFreeSpawnCell(sec, start.x, start.y);
    p.x = spawn.c * 16; p.y = spawn.r * 16; p.dir = 'down'; p.moving = false; p.animTime = 0;
    p.knockX = p.knockY = 0; p.iceVx = p.iceVy = 0; p.shield = false; p.shieldHold = 0; p.shieldCooldown = 0; p.attackTimer = 0; p.attackCooldown = 0;
    p.invuln = 1.0;
    loadSection(start.section, { fade: true });
    return true;
  }

  function startRun(fullReset) {
    clearSavedRun();
    hideSavedIndicator();
    resetItemGet();
    G.runInProgress = false;
    G.runFinished = false; G.endingOpen = false; G.endingCelebrating = false; G.celebrationTimer = 0; G.confettiTimer = 0;
    G.runStats = { heartPieces: 0 }; G.foundItems = new Set(); G._celebrationToasted = false;
    G.defeatFx = [];
    G.miniMapMode = 1; G.miniMapCache = new Map();
    syncMiniMapButton();
    hideEndingScreen();
    hideOverlayMsg();
    hideDialogueDom();
    updateTalkPromptDom();
    G.mapOpen = false; G.dead = false; G.msgOpen = false; G.dialogue = null;
    G.projectiles = []; G.pickups = []; G.particles = [];
    G.visited = new Set(); G.defeatedBosses = new Set();
    G.arenaSealed = false;
    G.keys = newKeyring(); G.openDoors = new Set(); G.takenKeys = new Set(); G.keyPickups = []; G.doorBumpAt = -10;
    G.hasBossKey = false; G.bossDoorHint = null; G.bossDoorHintAt = -10;
    G.hasCompass = false;
    G.hasFireball = false; G.hasLantern = false; G.mana = 0; G.spellPickups = []; G.takenPickups = new Set(); G.fireballs = []; G.fireballCooldown = 0; G.castDeniedAt = -10;
    G.bowCooldown = 0; G.arrows = []; G.boomerangActive = null;
    G.bombs = []; G.blasts = []; G.bombCooldown = 0; G.swordBeams = [];
    G.inventory = new Array(D.INV_SLOTS).fill(null); G.invSlot = 0; G.invSeq = 0;
    G.itemPickups = []; G.springs = []; G.saplings = []; G.clearedTiles = new Map();
    G.switches = []; G.switchState = { red: false, blue: false, green: false, yellow: false };
    G.blocks = []; G.plates = []; G.blockPositions = new Map(); G.plateState = { red: false, blue: false, green: false, yellow: false };
    G.chests = []; G.openedChests = new Set();
    G.warps = []; G.warpCooldown = 0; G.warpFade = null; G.warpOnUid = null;
    G.journal = { clues: [], keysFound: {}, doorsOpened: [] }; G.journalOpen = false; G.journalTab = 'quests'; G.journalSel = 0;
    G.heartPieces = 0; G.takenHeartPieces = new Set(); G.heartPickups = [];
    G.rupees = 0; G.hasMapCharm = false; G.takenRupees = new Set(); G.rupeePickups = []; G.rupeeDrops = [];
    G.shops = []; G.shopOpen = false; G.shopSel = 0;
    hideShopDom();
    hideJournalDom();
    G.takenItems = new Set(); G.grownTrees = new Set(); G.harvestedApples = new Set(); G.invFullMsgAt = -10; G.itemDeniedAt = -10;
    G.player = newPlayer();
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    G.keyHeld.clear(); G.touchHeld.clear(); G.touchDir = { x: 0, y: 0 }; resetDpadVisual();
    resetPadRuntime(false);
    syncFireButton();
    renderInventoryHud();
    if (!Object.keys(G.project.sections).length) { G.runInProgress = false; G.runProject = null; return false; }
    G._suppressSave = true;
    const ok = placePlayerAtStart(fullReset);
    G._suppressSave = false;
    if (ok) { G.runInProgress = true; G.runProject = G.project; }
    else { G.runInProgress = false; G.runProject = null; }
    updateTestRoomPill();
    return ok;
  }

  /* ----------------------------------------------------------- title screen */
  let titleBackdropCache = null;
  function titleButtonList() {
    return ['titleNewBtn', 'titleContinueBtn', 'titleBackBtn'].map((id) => $(id)).filter(Boolean);
  }
  function canContinueRun() {
    return !!(G.project && G.runInProgress && !G.runFinished && G.runProject === G.project && G.player &&
      G.sectionKey && G.project.sections[G.sectionKey]);
  }
  function titlePreviewKey() {
    if (!G.project) return null;
    const p = G.project;
    if (G.pendingStartSection && p.sections[G.pendingStartSection]) return G.pendingStartSection;
    if (p.start && p.sections[p.start.section]) return p.start.section;
    return Object.keys(p.sections)[0] || null;
  }
  function updateTestRoomPill() {
    const el = $('gameTestRoom');
    if (!el) return;
    if (G.titleOpen || G.endingOpen || G.endingCelebrating || !G.project || !G.testSectionKey || !G.project.sections[G.testSectionKey]) {
      el.textContent = '';
      el.removeAttribute('title');
      el.classList.add('hidden');
      return;
    }
    const [tcx, tcy] = parseKey(G.testSectionKey);
    const tsec = G.project.sections[G.testSectionKey];
    el.textContent = `Testing room ${D.coordLabel(tcx, tcy)} · ${tsec.name || 'Area'}`;
    el.title = 'Play Test starts here. Restart and Try Again return to this room.';
    el.classList.remove('hidden');
  }
  function resetTitlePad() {
    G.titlePadPrev = { up: false, down: false };
  }
  function setTitleFocus(idx, focusDom) {
    const btns = titleButtonList();
    if (!btns.length) return;
    if (idx < 0 || idx >= btns.length || btns[idx].disabled) {
      idx = btns.findIndex((b) => !b.disabled);
      if (idx < 0) idx = 0;
    }
    G.titleFocus = idx;
    btns.forEach((b, i) => b.classList.toggle('pad-focus', i === idx));
    const target = btns[idx];
    if (focusDom && target && !target.disabled) {
      try { target.focus({ preventScroll: true }); } catch (err) { try { target.focus(); } catch (e2) { /* ignore */ } }
    }
  }
  function moveTitleFocus(dir) {
    const btns = titleButtonList();
    if (!btns.length) return;
    let i = G.titleFocus;
    for (let step = 0; step < btns.length; step++) {
      i = (i + dir + btns.length) % btns.length;
      if (!btns[i].disabled) { setTitleFocus(i, true); return; }
    }
  }
  function activateTitleFocus() {
    const btns = titleButtonList();
    const btn = btns[G.titleFocus];
    if (btn && !btn.disabled) btn.click();
  }
  function blurTitleButtons() {
    const active = document.activeElement;
    if (active && active.classList && active.classList.contains('title-btn')) {
      try { active.blur(); } catch (err) { /* ignore */ }
    }
  }
  function hideTitleScreen() {
    G.titleOpen = false;
    const root = $('gameTitle');
    if (root) { root.classList.add('hidden'); root.setAttribute('aria-hidden', 'true'); }
    titleButtonList().forEach((b) => b.classList.remove('pad-focus'));
  }
  function showTitleScreen() {
    const root = $('gameTitle');
    if (!root) return;
    G.titleOpen = true;
    resetItemGet();
    const heading = $('gameTitleHeading');
    if (heading) heading.textContent = G.project.title || 'Adventure';
    const contBtn = $('titleContinueBtn');
    const can = canContinueRun();
    if (contBtn) {
      contBtn.disabled = !can;
      contBtn.setAttribute('aria-disabled', can ? 'false' : 'true');
      contBtn.title = can ? 'Resume your adventure in progress' : 'No adventure in progress yet';
    }
    drawTitleCrest(titlePreviewKey());
    hideOverlayMsg();
    hideDialogueDom();
    hideJournalDom();
    hideShopDom();
    G.mapOpen = false; G.dialogue = null;
    resetTitlePad();
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    updateTestRoomPill();
    setTitleFocus(0, true);
  }
  function startNewAdventure() {
    if (!G.running || !G.project) return;
    const req = G.pendingStartSection && G.project.sections[G.pendingStartSection] ? G.pendingStartSection : null;
    G.testSectionKey = req;
    G.runFinished = false; G.endingOpen = false; G.endingCelebrating = false; G.celebrationTimer = 0;
    resetItemGet();
    hideEndingScreen();
    hideTitleScreen();
    G.dead = false; G.msgOpen = false;
    hideOverlayMsg(); hideDialogueDom(); hideJournalDom(); hideShopDom();
    G.time = 0; G.lastTs = 0; G.transition = 0.22;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); resetDpadVisual();
    const padHeld = { sword: G.pad.sword, fire: G.pad.fire, item: G.pad.item, map: G.pad.map, back: G.pad.back };
    resetTitlePad();
    const ok = startRun(true);
    G.pad.prevSword = padHeld.sword; G.pad.prevFire = padHeld.fire; G.pad.prevItem = padHeld.item;
    G.pad.prevMap = padHeld.map; G.pad.prevBack = padHeld.back;
    G.runInProgress = !!ok;
    G.runProject = ok ? G.project : null;
    blurTitleButtons();
    updateTestRoomPill();
    G.lastTs = 0;
  }
  function continueRun() {
    if (!G.running || !canContinueRun()) return;
    hideTitleScreen();
    hideEndingScreen();
    resetItemGet();
    hideOverlayMsg(); hideDialogueDom(); hideJournalDom(); hideShopDom();
    G.mapOpen = false; G.dialogue = null; G.msgOpen = false; G.shopOpen = false;
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); resetDpadVisual();
    const padHeld = { sword: G.pad.sword, fire: G.pad.fire, item: G.pad.item, map: G.pad.map, back: G.pad.back };
    resetPadRuntime(false);
    G.pad.prevSword = padHeld.sword; G.pad.prevFire = padHeld.fire; G.pad.prevItem = padHeld.item;
    G.pad.prevMap = padHeld.map; G.pad.prevBack = padHeld.back;
    resetTitlePad();
    if (G.dead) {
      G.dead = false;
      respawnAfterDeath();
    } else {
      G.player.shield = false; G.player.moving = false;
      G.transition = 0.15;
      if (G.section) playSectionTune();
    }
    renderInventoryHud();
    syncFireButton(); syncItemButton();
    updateTalkPromptDom();
    blurTitleButtons();
    updateTestRoomPill();
    G.lastTs = 0;
    if (allBossesDefeated() && !G.runFinished) beginEndingCelebration();
  }

  /* ---------------------------------------------------------- ending screen */
  let endingBackdropCache = null;
  const ENDING_STARS = (function () {
    let s = 0x51f15e3d;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const out = [];
    for (let i = 0; i < 72; i++) {
      out.push({
        x: Math.floor(rnd() * W), y: Math.floor(rnd() * H),
        phase: rnd() * Math.PI * 2, speed: 0.7 + rnd() * 2.1,
        size: rnd() < 0.14 ? 2 : 1, warm: rnd() < 0.32
      });
    }
    return out;
  })();
  function endingButtonList() {
    return ['endingPlayAgainBtn', 'endingBackBtn'].map((id) => $(id)).filter(Boolean);
  }
  function resetEndingPad() {
    G.endingPadPrev = { up: false, down: false };
  }
  function setEndingFocus(idx, focusDom) {
    const btns = endingButtonList();
    if (!btns.length) return;
    if (idx < 0 || idx >= btns.length) idx = 0;
    G.endingFocus = idx;
    btns.forEach((b, i) => b.classList.toggle('pad-focus', i === idx));
    const target = btns[idx];
    if (focusDom && target) {
      try { target.focus({ preventScroll: true }); } catch (err) { try { target.focus(); } catch (e2) { /* ignore */ } }
    }
  }
  function moveEndingFocus(dir) {
    const btns = endingButtonList();
    if (!btns.length) return;
    setEndingFocus(((G.endingFocus + dir) % btns.length + btns.length) % btns.length, true);
  }
  function activateEndingFocus() {
    const btns = endingButtonList();
    const btn = btns[G.endingFocus];
    if (btn) btn.click();
  }
  function blurEndingButtons() {
    const active = document.activeElement;
    if (active && active.classList && active.classList.contains('ending-btn')) {
      try { active.blur(); } catch (err) { /* ignore */ }
    }
  }
  function hideEndingScreen() {
    G.endingOpen = false;
    const root = $('gameEnding');
    if (root) { root.classList.add('hidden'); root.setAttribute('aria-hidden', 'true'); }
    endingButtonList().forEach((b) => b.classList.remove('pad-focus'));
    blurEndingButtons();
    resetEndingPad();
  }
  function spawnCelebrationConfetti() {
    if (!G.player) return;
    const colors = ['#ffe27a', '#ffcf4a', '#ff8fa5', '#9af5b2', '#8fe0ff', '#ffffff'];
    spawnParticles(G.player.x + 8, G.player.y + 8, 12, colors, { life: 0.9, speed: 2.5, gravity: 0.03, up: 1.1, size: 2 });
    for (let i = 0; i < 2; i++) {
      spawnParticles(18 + Math.random() * (W - 36), 8 + Math.random() * 66, 7, colors, { life: 1.05, speed: 1.4, gravity: 0.055, up: 0.35, size: 2 });
    }
    if (SGB.App && SGB.App.toast && !G._celebrationToasted) {
      G._celebrationToasted = true;
      SGB.App.toast('Quest complete!', 1600);
    }
  }
  function beginEndingCelebration() {
    if (!G.running || G.endingOpen || G.endingCelebrating) return;
    if (!allBossesDefeated()) return;
    clearSavedRun();
    hideSavedIndicator();
    resetItemGet();
    G.endingCelebrating = true;
    G.celebrationTimer = 1.7;
    G.confettiTimer = 0;
    G._celebrationToasted = false;
    G.runFinished = true;
    G.runInProgress = false;
    G.runProject = G.project;
    G.mapOpen = false; G.dialogue = null; G.msgOpen = false; G.dead = false;
    G.player.shield = false; G.player.moving = false; G.player.attackTimer = 0; G.player.attackCooldown = 0;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); resetDpadVisual();
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    hideOverlayMsg(); hideDialogueDom(); hideJournalDom(); hideShopDom();
    updateTalkPromptDom();
    const victory = G.project.tunes.find((t) => t.id === 'victory') || G.project.tunes.find((t) => /victor|fanfare/i.test(t.name));
    if (victory && !Au.isTunePlaying(victory.id)) { Au.onStep = null; Au.playTune(victory); }
    spawnCelebrationConfetti();
  }
  function showEndingScreen() {
    if (!G.running || !G.project) return;
    clearSavedRun();
    hideSavedIndicator();
    resetItemGet();
    G.endingCelebrating = false;
    G.endingOpen = true;
    G.runFinished = true;
    G.runInProgress = false;
    G.runProject = G.project;
    G.mapOpen = false; G.dialogue = null; G.msgOpen = false; G.dead = false;
    hideTitleScreen();
    hideOverlayMsg();
    hideDialogueDom();
    hideJournalDom();
    hideShopDom();
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); resetDpadVisual();
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    const root = $('gameEnding');
    if (!root) return;
    const titleEl = $('endingTitle');
    if (titleEl) titleEl.textContent = G.project.title || 'Adventure';
    const contBtn = $('titleContinueBtn');
    if (contBtn) { contBtn.disabled = true; contBtn.setAttribute('aria-disabled', 'true'); }
    const prog = bossProgress();
    const setStat = (id, val) => { const el = $(id); if (el) el.textContent = String(val); };
    setStat('endStatAreas', G.visited.size);
    setStat('endStatBosses', `${prog.defeated}/${prog.total}`);
    setStat('endStatPieces', (G.runStats && G.runStats.heartPieces) || 0);
    setStat('endStatItems', (G.foundItems && G.foundItems.size) || 0);
    drawEndingCrest();
    resetEndingPad();
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    updateTestRoomPill();
    updateTalkPromptDom();
    setEndingFocus(0, true);
  }
  function getEndingBackdropCanvas() {
    const sec = G.section;
    if (!sec || !sec.tiles) return null;
    if (endingBackdropCache && endingBackdropCache.project === G.project && endingBackdropCache.sec === sec) return endingBackdropCache.cv;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const bg = cv.getContext('2d'); bg.imageSmoothingEnabled = false;
    bg.fillStyle = '#070614'; bg.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) {
      for (let x = 0; x < W; x += 16) {
        const c = Math.floor(x / 16), r = Math.floor(y / 16);
        const tx = ((c % C.COLS) + C.COLS) % C.COLS;
        const ty = ((r % C.ROWS) + C.ROWS) % C.ROWS;
        const id = sec.tiles[ty * C.COLS + tx] || 'grass';
        bg.drawImage(T.getImage(id, G.project, 0), x, y);
      }
    }
    endingBackdropCache = { project: G.project, sec, cv };
    return cv;
  }
  function drawEndingBackdrop(g) {
    g.fillStyle = '#070614'; g.fillRect(0, 0, W, H);
    const cv = getEndingBackdropCanvas();
    if (cv) g.drawImage(cv, 0, 0);
    // dim night wash over the last area
    g.fillStyle = 'rgba(8,7,26,0.70)'; g.fillRect(0, 0, W, H);
    const vg = g.createRadialGradient(W / 2, H / 2, 28, W / 2, H / 2, 170);
    vg.addColorStop(0, 'rgba(30,24,70,0.10)');
    vg.addColorStop(0.65, 'rgba(8,6,24,0.32)');
    vg.addColorStop(1, 'rgba(3,2,10,0.80)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // twinkling starfield
    for (const st of ENDING_STARS) {
      const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(G.time * st.speed + st.phase));
      g.fillStyle = st.warm ? `rgba(255,236,180,${a.toFixed(2)})` : `rgba(200,225,255,${a.toFixed(2)})`;
      g.fillRect(st.x, st.y, st.size, st.size);
      if (st.size > 1 && a > 0.7) {
        g.fillRect(st.x - 1, st.y, 1, 1); g.fillRect(st.x + 2, st.y, 1, 1);
        g.fillRect(st.x + 1, st.y - 1, 1, 1); g.fillRect(st.x + 1, st.y + 2, 1, 1);
      }
    }
    // slow golden dust
    for (let i = 0; i < 10; i++) {
      const t = (G.time * (4 + (i % 4)) + i * 41) % 100 / 100;
      const x = (i * 59 + 13) % W;
      const y = ((t * (H + 20) + i * 17) % (H + 20)) - 10;
      const a = 0.12 + 0.22 * (0.5 + 0.5 * Math.sin(G.time * 1.5 + i * 1.3));
      g.fillStyle = `rgba(255,226,138,${a.toFixed(2)})`;
      g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  function drawEndingCrest() {
    const cv = $('endingCrest');
    if (!cv) return;
    const cg = cv.getContext('2d');
    const S = 32;
    cg.imageSmoothingEnabled = false;
    cg.clearRect(0, 0, cv.width, cv.height);
    const sc = cv.width / S;
    cg.save();
    cg.scale(sc, sc);
    const px = (col, x, y, w, h) => { cg.fillStyle = col; cg.fillRect(x, y, w == null ? 1 : w, h == null ? 1 : h); };
    // starburst rays
    const rayCols = ['#ffcf4a', '#ffe680', '#b9801f'];
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      const len = i % 2 === 0 ? 15 : 13;
      for (let r = 11; r <= len; r++) {
        const x = Math.round(16 + Math.cos(a) * r), y = Math.round(16 + Math.sin(a) * r);
        if (x >= 0 && x < S && y >= 0 && y < S) px(rayCols[i % rayCols.length], x, y);
      }
    }
    // stepped golden medallion
    for (let y = -13; y <= 13; y++) {
      for (let x = -13; x <= 13; x++) {
        const ax = Math.abs(x), ay = Math.abs(y);
        const d = Math.max(ax, ay) * 0.72 + (ax + ay) * 0.28;
        if (d > 13) continue;
        if (d > 11.6) px((x + y < 0) ? '#ffe680' : '#9a6418', 16 + x, 16 + y);
        else if (d > 10.4) px('#7a5214', 16 + x, 16 + y);
        else if (d > 9.2) px('#5a360c', 16 + x, 16 + y);
        else px((x + y < 0) ? '#3a220c' : '#2a180a', 16 + x, 16 + y);
      }
    }
    // inner gold ring
    for (let i = 0; i < 44; i++) {
      const a = i * Math.PI * 2 / 44;
      px('#ffcf4a', Math.round(16 + Math.cos(a) * 9), Math.round(16 + Math.sin(a) * 9));
    }
    // golden crown
    const gold = '#ffcf4a', goldL = '#ffe680', goldD = '#b9801f', ink = '#3a220c', gem = '#e0473f';
    px(ink, 9, 9, 3, 7); px(gold, 10, 10, 1, 5); px(goldL, 10, 10, 1, 3);
    px(ink, 14, 5, 4, 11); px(gold, 15, 6, 2, 9); px(goldL, 15, 6, 1, 4); px(goldD, 16, 10, 1, 5);
    px(ink, 20, 9, 3, 7); px(gold, 21, 10, 1, 5); px(goldL, 21, 10, 1, 3);
    px(ink, 9, 15, 14, 4); px(gold, 10, 16, 12, 1); px(goldD, 10, 17, 12, 1);
    px(goldL, 10, 8, 1, 1); px(goldL, 15, 4, 2, 1); px(goldL, 21, 8, 1, 1);
    px(ink, 11, 16, 2, 2); px(goldL, 11, 16, 1, 1);
    px(ink, 19, 16, 2, 2); px(goldL, 19, 16, 1, 1);
    px(ink, 14, 15, 4, 3); px(gem, 15, 16, 2, 1); px('#ff9a8a', 15, 16, 1, 1);
    // ribbon tails
    px(goldD, 11, 26, 3, 3); px(gold, 11, 26, 2, 2);
    px(goldD, 18, 26, 3, 3); px(gold, 19, 26, 2, 2);
    px(goldL, 12, 27, 1, 1); px(goldL, 19, 27, 1, 1);
    cg.restore();
    cg.fillStyle = '#fff3a8';
    cg.fillRect(6, 6, 3, 3); cg.fillRect(87, 10, 2, 2); cg.fillRect(9, 86, 2, 2); cg.fillRect(84, 82, 3, 3);
  }

  function getTitleBackdropCanvas(key, sec) {
    if (titleBackdropCache && titleBackdropCache.project === G.project && titleBackdropCache.key === key) return titleBackdropCache.cv;
    const bw = W + 48, bh = H + 48;
    const cv = document.createElement('canvas'); cv.width = bw; cv.height = bh;
    const bg = cv.getContext('2d'); bg.imageSmoothingEnabled = false;
    bg.fillStyle = '#080614'; bg.fillRect(0, 0, bw, bh);
    for (let y = 0; y < bh; y += 16) {
      for (let x = 0; x < bw; x += 16) {
        const c = Math.floor(x / 16), r = Math.floor(y / 16);
        const tx = ((c % C.COLS) + C.COLS) % C.COLS;
        const ty = ((r % C.ROWS) + C.ROWS) % C.ROWS;
        const id = sec.tiles[ty * C.COLS + tx] || 'grass';
        bg.drawImage(T.getImage(id, G.project, 0), x, y);
      }
    }
    titleBackdropCache = { project: G.project, key, cv };
    return cv;
  }
  function drawTitleBackdrop(g) {
    const key = titlePreviewKey();
    const sec = key && G.project ? G.project.sections[key] : null;
    g.fillStyle = '#080614'; g.fillRect(0, 0, W, H);
    if (sec && sec.tiles) {
      const cv = getTitleBackdropCanvas(key, sec);
      const driftX = Math.sin(G.time * 0.22) * 10;
      const driftY = Math.cos(G.time * 0.17) * 6;
      const ox = Math.round((cv.width - W) / 2 + driftX);
      const oy = Math.round((cv.height - H) / 2 + driftY);
      g.drawImage(cv, -ox, -oy);
    }
    // dim the drifting scene so the title panel stands out
    g.fillStyle = 'rgba(8,6,20,0.40)'; g.fillRect(0, 0, W, H);
    const vg = g.createRadialGradient(W / 2, H / 2, 26, W / 2, H / 2, 170);
    vg.addColorStop(0, 'rgba(12,9,28,0.02)');
    vg.addColorStop(0.65, 'rgba(7,5,18,0.18)');
    vg.addColorStop(1, 'rgba(3,2,9,0.58)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // slow golden dust drifting over the scene
    for (let i = 0; i < 14; i++) {
      const t = (G.time * (5 + (i % 5)) + i * 37) % 100 / 100;
      const x = (i * 53 + 17) % W;
      const y = ((t * (H + 20) + i * 13) % (H + 20)) - 10 + Math.sin(G.time * 0.7 + i) * 4;
      const a = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(G.time * 1.6 + i * 1.7));
      g.fillStyle = `rgba(255,226,138,${a.toFixed(2)})`;
      g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  function drawTitleCrest(previewKey) {
    const cv = $('gameTitleCrest');
    if (!cv) return;
    const cg = cv.getContext('2d');
    const Wc = 64, Hc = 64;
    cg.imageSmoothingEnabled = false;
    cg.clearRect(0, 0, Wc, Hc);
    const sec = previewKey && G.project ? G.project.sections[previewKey] : null;
    const mask = new Uint8Array(Wc * Hc);
    for (let y = 5; y < Hc; y++) {
      let x0, x1;
      if (y < 9) { x0 = 14 + (9 - y) * 2; x1 = 50 - (9 - y) * 2; }
      else if (y <= 33) { x0 = 10; x1 = 54; }
      else {
        const t = Math.min(1, (y - 33) / 27);
        const half = Math.round(22 * Math.pow(1 - t, 0.7));
        x0 = 32 - half; x1 = 32 + half;
      }
      if (x1 < x0) continue;
      for (let x = x0; x <= x1; x++) mask[y * Wc + x] = 1;
    }
    const tmp = document.createElement('canvas'); tmp.width = Wc; tmp.height = Hc;
    const tg = tmp.getContext('2d'); tg.imageSmoothingEnabled = false;
    const tiles = sec && sec.tiles ? sec.tiles : [];
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        let id = 'grass';
        if (tiles.length) {
          const c = (gx * 3 + gy * 5 + 2) % C.COLS;
          const r = (gy * 3 + gx * 2 + 1) % C.ROWS;
          id = tiles[r * C.COLS + c] || 'grass';
        }
        tg.drawImage(T.getImage(id, G.project, 0), gx * 16, gy * 16);
      }
    }
    let srcData = null;
    try { srcData = tg.getImageData(0, 0, Wc, Hc).data; } catch (err) { srcData = null; }
    const out = cg.createImageData(Wc, Hc);
    const od = out.data;
    const solid = (x, y) => (x < 0 || y < 0 || x >= Wc || y >= Hc) ? 0 : mask[y * Wc + x];
    for (let y = 0; y < Hc; y++) {
      for (let x = 0; x < Wc; x++) {
        const i = y * Wc + x;
        if (!mask[i]) continue;
        const o = i * 4;
        const edge1 = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
        const edge2 = !solid(x - 2, y) || !solid(x + 2, y) || !solid(x, y - 2) || !solid(x, y + 2);
        if (edge1) {
          const hi = (y < 16 || x < 16) && x + y < 68;
          const lo = x > 46 || y > 50 || x + y > 96;
          if (hi) { od[o] = 255; od[o + 1] = 232; od[o + 2] = 146; }
          else if (lo) { od[o] = 154; od[o + 1] = 99; od[o + 2] = 20; }
          else { od[o] = 255; od[o + 1] = 203; od[o + 2] = 62; }
        } else if (edge2) {
          od[o] = 104; od[o + 1] = 66; od[o + 2] = 14;
        } else if (srcData) {
          od[o] = Math.round(srcData[o] * 0.82);
          od[o + 1] = Math.round(srcData[o + 1] * 0.82);
          od[o + 2] = Math.round(srcData[o + 2] * 0.92);
        } else {
          od[o] = 42; od[o + 1] = 34; od[o + 2] = 86;
        }
        od[o + 3] = 255;
      }
    }
    cg.putImageData(out, 0, 0);
    // gold-rimmed medallion with the hero sprite
    const cx = 32, cy = 31;
    for (let y = -19; y <= 19; y++) {
      for (let x = -19; x <= 19; x++) {
        const ax = Math.abs(x), ay = Math.abs(y);
        const d = Math.max(ax, ay) * 0.68 + (ax + ay) * 0.32;
        if (d > 18.2) continue;
        if (d > 16.8) cg.fillStyle = (x + y < 0) ? '#ffe680' : '#b9801f';
        else if (d > 15.4) cg.fillStyle = '#7a5214';
        else cg.fillStyle = '#181234';
        cg.fillRect(cx + x, cy + y, 1, 1);
      }
    }
    cg.fillStyle = 'rgba(255,255,255,0.07)';
    cg.fillRect(cx - 12, cy - 15, 24, 5);
    const hero = Sp.getFrame('hero:down', 0);
    cg.drawImage(hero, 0, 0, 16, 16, cx - 16, cy - 17, 32, 32);
    cg.fillStyle = 'rgba(255,246,200,0.75)';
    cg.fillRect(48, 14, 2, 2); cg.fillRect(12, 30, 1, 1);
  }

  /* ------------------------------------------------------------- gamepad */
  function shortPadName(id) {
    let s = String(id || 'Gamepad')
      .replace(/\(.*?\)/g, ' ')
      .replace(/vendor:\s*[0-9a-f]+/ig, ' ')
      .replace(/product:\s*[0-9a-f]+/ig, ' ')
      .replace(/\s+/g, ' ').trim();
    if (!s) s = 'Gamepad';
    return s.length > 26 ? s.slice(0, 25) + '…' : s;
  }
  function updatePadStatus(pad) {
    const el = $('gamePadStatus');
    if (!el) return;
    if (pad) {
      el.textContent = '🎮 ' + shortPadName(pad.id);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
      el.textContent = '';
    }
  }
  function resetPadRuntime(clearConnection) {
    const p = G.pad;
    p.x = 0; p.y = 0; p.shield = false; p.sword = false; p.fire = false; p.item = false; p.prevSlot = false; p.nextSlot = false; p.map = false; p.miniMap = false; p.journal = false; p.back = false;
    p.prevSword = false; p.prevFire = false; p.prevItem = false; p.prevPrevSlot = false; p.prevNextSlot = false; p.prevMap = false; p.prevMiniMap = false; p.prevJournal = false; p.prevBack = false;
    if (clearConnection) { p.connected = false; p.id = ''; updatePadStatus(null); }
  }
  function pollGamepads() {
    if (!G.running) return;
    const p = G.pad;
    let pad = null;
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : null;
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const cand = list[i];
          if (cand && cand.connected) { pad = cand; break; }
        }
      }
    } catch (err) { pad = null; }
    if (!pad) {
      if (p.connected) {
        p.connected = false; p.id = ''; p.x = 0; p.y = 0; p.shield = false; p.sword = p.fire = p.item = p.prevSlot = p.nextSlot = p.map = p.miniMap = p.journal = p.back = false;
        p.prevSword = p.prevFire = p.prevItem = p.prevPrevSlot = p.prevNextSlot = p.prevMap = p.prevMiniMap = p.prevJournal = p.prevBack = false;
        updatePadStatus(null);
        if (SGB.App && SGB.App.toast) SGB.App.toast('🎮 Gamepad disconnected', 1800);
      }
      return;
    }
    const btn = (i) => {
      const b = pad.buttons && pad.buttons[i];
      return !!(b && (b.pressed || (typeof b.value === 'number' && b.value > 0.5)));
    };
    const newId = pad.id || 'Gamepad';
    if (!p.connected || p.id !== newId) {
      p.connected = true; p.id = newId;
      updatePadStatus(pad);
      if (SGB.App && SGB.App.toast) SGB.App.toast('🎮 Gamepad connected: ' + shortPadName(newId) + ' — A sword/talk · B shield · X item · Y fireball · LB world map · RB journal · LT/RT slots · Start map · Select journal', 3800);
    }
    // Movement: left analog stick (with dead zone) or d-pad.
    let ax = 0, ay = 0;
    if (pad.axes && pad.axes.length) {
      const rawX = +pad.axes[0] || 0, rawY = +pad.axes[1] || 0;
      if (Math.hypot(rawX, rawY) >= 0.26) { ax = rawX; ay = rawY; }
    }
    let ddx = 0, ddy = 0;
    if (btn(14)) ddx = -1; else if (btn(15)) ddx = 1;
    if (btn(12)) ddy = -1; else if (btn(13)) ddy = 1;
    if (ddx !== 0 || ddy !== 0) { ax = ddx; ay = ddy; }
    const am = Math.hypot(ax, ay);
    if (am > 1) { ax /= am; ay /= am; }
    if (Math.abs(ax) < 0.02) ax = 0;
    if (Math.abs(ay) < 0.02) ay = 0;
    p.x = ax; p.y = ay;
    // Standard mapping: A(0) sword/talk, B(1) shield, X(2) use item, Y(3) fireball, LB(4) world map, RB(5) journal, LT(6)/RT(7) cycle slots, Start(9) map, Select/Back(8) journal.
    const sword = btn(0);
    const shield = btn(1);
    const fire = btn(3);
    const item = btn(2);
    const prevSlotBtn = btn(6);
    const nextSlotBtn = btn(7);
    const map = btn(9) || btn(4);
    const miniMapBtn = false;
    const journalBtn = btn(8) || btn(5);
    const back = btn(1);
    p.shield = shield; p.sword = sword; p.fire = fire; p.item = item; p.prevSlot = prevSlotBtn; p.nextSlot = nextSlotBtn; p.map = map; p.miniMap = miniMapBtn; p.journal = journalBtn; p.back = back;
    const swordEdge = sword && !p.prevSword;
    const fireEdge = fire && !p.prevFire;
    const itemEdge = item && !p.prevItem;
    const prevSlotEdge = prevSlotBtn && !p.prevPrevSlot;
    const nextSlotEdge = nextSlotBtn && !p.prevNextSlot;
    const mapEdge = map && !p.prevMap;
    const miniMapEdge = miniMapBtn && !p.prevMiniMap;
    const journalEdge = journalBtn && !p.prevJournal;
    const backEdge = back && !p.prevBack;
    p.prevSword = sword; p.prevFire = fire; p.prevItem = item; p.prevPrevSlot = prevSlotBtn; p.prevNextSlot = nextSlotBtn; p.prevMap = map; p.prevMiniMap = miniMapBtn; p.prevJournal = journalBtn; p.prevBack = back;
    // Title screen navigation: D-pad / stick to move focus, A (or Start) to choose, B to go back.
    if (G.titleOpen) {
      const titleUp = btn(12) || ay < -0.55;
      const titleDown = btn(13) || ay > 0.55;
      const tp = G.titlePadPrev;
      if (titleUp && !tp.up) moveTitleFocus(-1);
      if (titleDown && !tp.down) moveTitleFocus(1);
      tp.up = titleUp; tp.down = titleDown;
      if (swordEdge || mapEdge) activateTitleFocus();
      if (backEdge) close();
      return;
    }
    if (G.shopOpen) {
      const shopUp = btn(12) || ay < -0.55;
      const shopDown = btn(13) || ay > 0.55;
      const sp = G.shopPadPrev;
      if (shopUp && !sp.up) moveShopSel(-1);
      if (shopDown && !sp.down) moveShopSel(1);
      sp.up = shopUp; sp.down = shopDown;
      if (swordEdge) tryBuyShopWare();
      if (backEdge) closeShop();
      return;
    }
    if (G.endingOpen) {
      const endingUp = btn(12) || ay < -0.55;
      const endingDown = btn(13) || ay > 0.55;
      const ep = G.endingPadPrev;
      if (endingUp && !ep.up) moveEndingFocus(-1);
      if (endingDown && !ep.down) moveEndingFocus(1);
      ep.up = endingUp; ep.down = endingDown;
      if (swordEdge || mapEdge) activateEndingFocus();
      if (backEdge) close();
      return;
    }
    if (G.itemGet) {
      if (swordEdge) dismissItemGet();
      return;
    }
    if (G.endingCelebrating) return;
    // A / B can confirm or cancel the death / victory overlay.
    if (G.msgOpen && G._msgCallbacks) {
      if (swordEdge && G._msgCallbacks.primary) { G._msgCallbacks.primary(); return; }
      if (backEdge && G._msgCallbacks.secondary) { G._msgCallbacks.secondary(); return; }
    }
    if (swordEdge) G.input.attackQueued = true;
    if (fireEdge) G.input.fireQueued = true;
    if (itemEdge) G.input.itemQueued = true;
    if (prevSlotEdge) G.input.cycleQueued = -1;
    if (nextSlotEdge) G.input.cycleQueued = 1;
    if (backEdge && (G.mapOpen || G.dialogue || G.journalOpen)) G.input.cancelQueued = true;
    if (mapEdge) G.input.mapQueued = true;
    if (miniMapEdge) G.input.miniMapQueued = true;
    if (journalEdge) G.input.journalQueued = true;
  }

  function loop(ts) {
    if (!G.running) return;
    const now = ts || performance.now();
    if (!G.lastTs) G.lastTs = now;
    const dt = Math.min(0.034, Math.max(0.001, (now - G.lastTs) / 1000));
    G.lastTs = now;
    G.time += dt;
    try { pollGamepads(); } catch (err) { console.error('Gamepad poll error', err); }
    if (!G.running) return;
    try { updateWorld(dt); } catch (err) { console.error('Game update error', err); }
    try { render(); } catch (err) { console.error('Game render error', err); }
    G.raf = requestAnimationFrame(loop);
  }

  /* ----------------------------------------------------------- modal-ish */
  function showOverlayMsg(title, text, primary, secondary, onPrimary, onSecondary) {
    $('gameMsgTitle').textContent = title;
    $('gameMsgText').textContent = text;
    $('gameMsgPrimary').textContent = primary;
    $('gameMsgSecondary').textContent = secondary;
    G._msgCallbacks = { primary: onPrimary, secondary: onSecondary };
    $('gameOverlayMsg').classList.remove('hidden');
    G.msgOpen = true;
  }
  function hideOverlayMsg() {
    $('gameOverlayMsg').classList.add('hidden');
    G.msgOpen = false;
    G._msgCallbacks = null;
  }

  /* --------------------------------------------------------------- inputs */
  function resetDpadVisual() {
    const knob = $('dpadKnob'); if (knob) knob.style.transform = 'translate(0px, 0px)';
  }
  function setTouchDirs(dx, dy) {
    G.touchDir = { x: dx, y: dy };
    const knob = $('dpadKnob');
    if (knob) knob.style.transform = `translate(${dx * 26}px, ${dy * 26}px)`;
  }
  function updateDpadFromEvent(ev) {
    const pad = $('dpad'); if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    let dx = (ev.clientX - cx) / (rect.width / 2), dy = (ev.clientY - cy) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len < 0.3) { setTouchDirs(0, 0); return; }
    const n = Math.min(1, len);
    let nx = dx / len, ny = dy / len;
    // snap to 8 directions
    nx = Math.abs(nx) < 0.38 ? 0 : Math.sign(nx);
    ny = Math.abs(ny) < 0.38 ? 0 : Math.sign(ny);
    setTouchDirs(nx, ny);
  }

  function bindInputsOnce() {
    if (G._bound) return;
    G._bound = true;
    // keyboard
    document.addEventListener('keydown', (ev) => {
      if (!G.running) return;
      const code = ev.code;
      if (G.titleOpen) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (code === 'ArrowUp' || code === 'KeyW') {
          if (!ev.repeat) moveTitleFocus(-1);
          ev.preventDefault(); return;
        }
        if (code === 'ArrowDown' || code === 'KeyS') {
          if (!ev.repeat) moveTitleFocus(1);
          ev.preventDefault(); return;
        }
        if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
          const active = document.activeElement;
          const otherBtn = active && active.tagName === 'BUTTON' && active.closest('#gameOverlay') && !active.closest('#gameTitle');
          if (!otherBtn) {
            if (!ev.repeat) activateTitleFocus();
            ev.preventDefault();
          }
          return;
        }
        if (code === 'Escape') {
          if (!ev.repeat) close();
          ev.preventDefault(); return;
        }
        return;
      }
      if (G.shopOpen) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (code === 'ArrowUp' || code === 'KeyW') {
          if (!ev.repeat) moveShopSel(-1);
          ev.preventDefault(); return;
        }
        if (code === 'ArrowDown' || code === 'KeyS') {
          if (!ev.repeat) moveShopSel(1);
          ev.preventDefault(); return;
        }
        if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
          if (!ev.repeat) tryBuyShopWare();
          ev.preventDefault(); return;
        }
        if (code === 'Escape') {
          if (!ev.repeat) closeShop();
          ev.preventDefault(); return;
        }
        return;
      }
      if (G.endingOpen) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (code === 'ArrowUp' || code === 'KeyW') {
          if (!ev.repeat) moveEndingFocus(-1);
          ev.preventDefault(); return;
        }
        if (code === 'ArrowDown' || code === 'KeyS') {
          if (!ev.repeat) moveEndingFocus(1);
          ev.preventDefault(); return;
        }
        if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
          const active = document.activeElement;
          const otherBtn = active && active.tagName === 'BUTTON' && active.closest('#gameOverlay') && !active.closest('#gameEnding');
          if (!otherBtn) {
            if (!ev.repeat) activateEndingFocus();
            ev.preventDefault();
          }
          return;
        }
        if (code === 'Escape') {
          if (!ev.repeat) close();
          ev.preventDefault(); return;
        }
        return;
      }
      if (G.itemGet) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (code === 'KeyZ' || code === 'Enter' || code === 'Space' || code === 'Escape') {
          if (!ev.repeat) dismissItemGet();
          ev.preventDefault();
        }
        return;
      }
      if (G.endingCelebrating) return;
      if (G.msgOpen && G._msgCallbacks) {
        if (code === 'KeyZ' || code === 'KeyJ' || code === 'Space' || code === 'Enter') {
          if (!ev.repeat && G._msgCallbacks.primary) G._msgCallbacks.primary();
          ev.preventDefault();
          return;
        }
        if (code === 'Escape') {
          if (!ev.repeat && G._msgCallbacks.secondary) G._msgCallbacks.secondary();
          ev.preventDefault();
          return;
        }
      }
      const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyX: 'shield', KeyK: 'shield', ShiftLeft: 'shield', ShiftRight: 'shield' };
      if (map[code]) {
        G.keyHeld.add(map[code]);
        if (code.indexOf('Arrow') === 0 || code === 'Space') ev.preventDefault();
        return;
      }
      if (code === 'KeyJ') {
        if (!ev.repeat) G.input.journalQueued = true;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyZ' || code === 'Space' || code === 'Enter') {
        if (!ev.repeat) G.input.attackQueued = true;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyM' || code === 'Tab') {
        if (!ev.repeat) G.input.mapQueued = true;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyF') {
        if (!ev.repeat) G.input.fireQueued = true;
        ev.preventDefault();
        return;
      }
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code);
      if (digit) {
        if (!ev.repeat) G.input.slotQueued = parseInt(digit[1], 10) - 1;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyQ') {
        if (!ev.repeat) G.input.cycleQueued = -1;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyE') {
        if (!ev.repeat) G.input.cycleQueued = 1;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyC') {
        if (!ev.repeat) G.input.itemQueued = true;
        ev.preventDefault();
        return;
      }
      if (code === 'Escape') {
        ev.preventDefault();
        if (G.journalOpen) { closeJournal(); }
        else if (G.mapOpen) { G.mapOpen = false; sfx('menu'); }
        else if (G.dialogue) { /* dialogue can be closed with Z/A */ }
        else if (!G.msgOpen) close();
      }
    });
    document.addEventListener('keyup', (ev) => {
      if (!G.running) return;
      const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyX: 'shield', KeyK: 'shield', ShiftLeft: 'shield', ShiftRight: 'shield' };
      if (map[ev.code]) G.keyHeld.delete(map[ev.code]);
    });
    window.addEventListener('blur', () => { G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); });

    // Clear, tappable DOM controls for NPC talk prompts and dialogue pages.
    const dlgNext = $('gameDialogueNext');
    if (dlgNext) {
      dlgNext.addEventListener('click', (ev) => {
        ev.preventDefault();
        if (G.running && G.dialogue) advanceDialogue();
      });
    }
    const talkPrompt = $('gameTalkPrompt');
    if (talkPrompt) {
      talkPrompt.addEventListener('click', (ev) => {
        ev.preventDefault();
        if (!G.running || G.dialogue || G.mapOpen || G.dead || G.msgOpen || G.shopOpen || G.endingOpen || G.endingCelebrating || G.itemGet) return;
        const target = nearestInteractable();
        if (target) {
          G.player.shield = false;
          if (target.type === 'shop' || target.npc.kind === 'shopkeeper') openShop();
          else { recordClue(target.npc); openDialogue(target.npc.name, target.npc.text); }
        }
      });
    }

    // D-pad joystick
    const pad = $('dpad');
    pad.addEventListener('pointerdown', (ev) => {
      if (!G.running) return;
      ev.preventDefault();
      try { pad.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
      G._dpadPointer = ev.pointerId;
      updateDpadFromEvent(ev);
    });
    pad.addEventListener('pointermove', (ev) => {
      if (G._dpadPointer !== ev.pointerId) return;
      updateDpadFromEvent(ev);
    });
    const padEnd = (ev) => {
      if (G._dpadPointer === ev.pointerId) { G._dpadPointer = null; setTouchDirs(0, 0); }
    };
    pad.addEventListener('pointerup', padEnd);
    pad.addEventListener('pointercancel', padEnd);
    pad.addEventListener('lostpointercapture', () => { G._dpadPointer = null; setTouchDirs(0, 0); });

    // Action buttons
    function bindHoldButton(id, down, up) {
      const el = $(id);
      el.addEventListener('pointerdown', (ev) => {
        if (!G.running) return;
        ev.preventDefault();
        try { el.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
        el.classList.add('pressed'); G._btnPressed.add(ev.pointerId);
        down();
      });
      const end = (ev) => {
        el.classList.remove('pressed'); G._btnPressed.delete(ev.pointerId);
        if (up) up();
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', () => { el.classList.remove('pressed'); if (up) up(); });
    }
    bindHoldButton('btnAttack', () => { G.input.attackQueued = true; });
    bindHoldButton('btnShield', () => { G.touchHeld.add('shield'); }, () => { G.touchHeld.delete('shield'); });
    bindHoldButton('btnFire', () => { G.input.fireQueued = true; });
    bindHoldButton('btnItem', () => { G.input.itemQueued = true; });
    bindHoldButton('btnMap', () => { G.input.mapQueued = true; });
    const journalBtn = $('gameJournalBtn');
    if (journalBtn) journalBtn.addEventListener('click', () => { if (G.running && !G.titleOpen && !G.shopOpen && !G.endingOpen && !G.endingCelebrating && !G.itemGet) G.input.journalQueued = true; });
    const miniMapBtn = $('gameMiniMapBtn');
    if (miniMapBtn) miniMapBtn.addEventListener('click', () => { if (G.running) cycleMiniMapMode(); });
    bindJournalDom();
    bindShopDom();

    // item-get fanfare: tap / click anywhere on the panel to continue
    const itemGetRoot = $('gameItemGet');
    if (itemGetRoot) {
      itemGetRoot.addEventListener('click', (ev) => {
        if (!G.running || !G.itemGet) return;
        ev.preventDefault();
        dismissItemGet();
      });
    }

    // ending screen buttons (click / tap) and native keyboard focus sync
    const endingRoot = $('gameEnding');
    if (endingRoot) {
      endingRoot.addEventListener('click', (ev) => {
        if (!G.running || !G.endingOpen) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest('.ending-btn') : null;
        if (!btn || btn.disabled) return;
        if (btn.id === 'endingPlayAgainBtn') startNewAdventure();
        else if (btn.id === 'endingBackBtn') close();
      });
      endingRoot.addEventListener('focusin', (ev) => {
        if (!G.endingOpen) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest('.ending-btn') : null;
        if (!btn) return;
        const idx = endingButtonList().indexOf(btn);
        if (idx >= 0) setEndingFocus(idx, false);
      });
    }

    // title screen buttons (click / tap) and native keyboard focus sync
    const titleRoot = $('gameTitle');
    if (titleRoot) {
      titleRoot.addEventListener('click', (ev) => {
        if (!G.running || !G.titleOpen) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest('.title-btn') : null;
        if (!btn || btn.disabled) return;
        if (btn.id === 'titleNewBtn') startNewAdventure();
        else if (btn.id === 'titleContinueBtn') continueRun();
        else if (btn.id === 'titleBackBtn') close();
      });
      titleRoot.addEventListener('focusin', (ev) => {
        if (!G.titleOpen) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest('.title-btn') : null;
        if (!btn) return;
        const idx = titleButtonList().indexOf(btn);
        if (idx >= 0) setTitleFocus(idx, false);
      });
    }

    // top bar buttons
    $('gameRestartBtn').addEventListener('click', () => {
      if (G.titleOpen || G.endingOpen) { startNewAdventure(); return; }
      auClick();
      startRun(true);
    });
    $('gameMuteBtn').addEventListener('click', () => { Au.unlock(); toggleMute(); });
    $('gameCloseBtn').addEventListener('click', () => close());
    $('gameMsgPrimary').addEventListener('click', () => {
      const cb = G._msgCallbacks && G._msgCallbacks.primary;
      if (cb) cb();
    });
    $('gameMsgSecondary').addEventListener('click', () => {
      const cb = G._msgCallbacks && G._msgCallbacks.secondary;
      if (cb) cb();
    });
  }
  function auClick() { /* reserved */ }
  function toggleMute() {
    Au.setMuted(!Au.muted);
    $('gameMuteBtn').textContent = Au.muted ? '🔇 Sound Off' : '🔊 Sound On';
  }

  /* ----------------------------------------------------- run persistence */
  const RUN_SAVE_KEY = 'sgb_run_save_v1';
  let saveIndicatorTimer = 0;
  function projectSaveKey(project) {
    if (!project) return '';
    const keys = Object.keys(project.sections || {}).sort().join(',');
    return String(project.title || '') + '|' + keys;
  }
  function showSavedIndicator() {
    const el = $('gameSaveBadge');
    if (!el) return;
    el.classList.remove('hidden');
    if (saveIndicatorTimer) clearTimeout(saveIndicatorTimer);
    saveIndicatorTimer = setTimeout(() => {
      el.classList.add('hidden');
      saveIndicatorTimer = 0;
    }, 1400);
  }
  function hideSavedIndicator() {
    const el = $('gameSaveBadge');
    if (el) el.classList.add('hidden');
    if (saveIndicatorTimer) { clearTimeout(saveIndicatorTimer); saveIndicatorTimer = 0; }
  }
  function clearSavedRun() {
    try { localStorage.removeItem(RUN_SAVE_KEY); } catch (err) { /* ignore */ }
  }
  function safeStringSet(arr) {
    const out = new Set();
    if (!Array.isArray(arr)) return out;
    for (const v of arr) if (typeof v === 'string' && v.length <= 160) out.add(v);
    return out;
  }
  function saveRunProgress(showIndicator) {
    if (!G.project || !G.runInProgress || G.runFinished || !G.player || !G.sectionKey) return false;
    if (G._suppressSave) return false;
    if (allBossesDefeated()) return false;
    const p = G.player;
    const payload = {
      v: 1,
      savedAt: Date.now(),
      projectKey: projectSaveKey(G.project),
      sectionKey: G.sectionKey,
      testSectionKey: G.testSectionKey || null,
      player: { x: p.x, y: p.y, dir: p.dir, hp: p.hp, maxHp: p.maxHp },
      dead: !!G.dead,
      visited: Array.from(G.visited || []),
      defeatedBosses: Array.from(G.defeatedBosses || []),
      keys: Object.assign(newKeyring(), G.keys || {}),
      openDoors: Array.from(G.openDoors || []),
      takenKeys: Array.from(G.takenKeys || []),
      hasFireball: !!G.hasFireball,
      hasLantern: !!G.hasLantern,
      hasBossKey: !!G.hasBossKey,
      hasCompass: !!G.hasCompass,
      mana: G.mana || 0,
      takenPickups: Array.from(G.takenPickups || []),
      inventory: (G.inventory || []).map((it) => {
        if (!it) return null;
        if (it.kind === 'wateringcan') return { kind: 'wateringcan', full: !!it.full, seq: it.seq | 0 };
        if (it.kind === 'apple') return { kind: 'apple', count: Math.max(1, it.count | 0), seq: it.seq | 0 };
        return { kind: it.kind, seq: it.seq | 0 };
      }),
      invSeq: G.invSeq | 0,
      invSlot: G.invSlot || 0,
      takenItems: Array.from(G.takenItems || []),
      openedChests: Array.from(G.openedChests || []),
      grownTrees: Array.from(G.grownTrees || []),
      harvestedApples: Array.from(G.harvestedApples || []),
      clearedTiles: Array.from((G.clearedTiles || new Map()).entries()),
      blockPositions: Array.from((G.blockPositions || new Map()).entries()),
      switchState: {
        red: !!(G.switchState && G.switchState.red), blue: !!(G.switchState && G.switchState.blue),
        green: !!(G.switchState && G.switchState.green), yellow: !!(G.switchState && G.switchState.yellow)
      },
      journal: {
        clues: (G.journal && Array.isArray(G.journal.clues)) ? G.journal.clues.map((c) => Object.assign({}, c)) : [],
        keysFound: (G.journal && G.journal.keysFound) ? Object.assign({}, G.journal.keysFound) : {},
        doorsOpened: (G.journal && Array.isArray(G.journal.doorsOpened)) ? G.journal.doorsOpened.map((d) => Object.assign({}, d)) : []
      },
      heartPieces: G.heartPieces || 0,
      takenHeartPieces: Array.from(G.takenHeartPieces || []),
      rupees: G.rupees || 0,
      hasMapCharm: !!G.hasMapCharm,
      takenRupees: Array.from(G.takenRupees || []),
      runStats: { heartPieces: (G.runStats && G.runStats.heartPieces) || 0 },
      foundItems: Array.from(G.foundItems || [])
    };
    try {
      localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(payload));
      if (showIndicator !== false) showSavedIndicator();
      return true;
    } catch (err) {
      return false;
    }
  }
  function restoreSavedRun(project) {
    let raw = null;
    try {
      const stored = localStorage.getItem(RUN_SAVE_KEY);
      if (!stored) return false;
      raw = JSON.parse(stored);
    } catch (err) {
      clearSavedRun();
      return false;
    }
    if (!raw || typeof raw !== 'object') { clearSavedRun(); return false; }
    if (raw.v !== 1) { clearSavedRun(); return false; }
    if (raw.projectKey !== projectSaveKey(project)) return false;
    if (typeof raw.sectionKey !== 'string' || !project.sections[raw.sectionKey]) return false;
    if (!raw.player || typeof raw.player !== 'object') return false;
    const rawX = Number(raw.player.x), rawY = Number(raw.player.y);
    if (!isFinite(rawX) || !isFinite(rawY)) return false;
    try {
      const maxHp = clamp(Math.round(Number(raw.player.maxHp) || 4), 4, 8);
      const hpNum = Number(raw.player.hp);
      const hp = clamp(isFinite(hpNum) ? Math.round(hpNum) : maxHp, 0, maxHp);
      const dead = !!raw.dead;
      resetItemGet();
      G.runProject = project;
      G.runInProgress = true;
      G.runFinished = false;
      G.testSectionKey = (typeof raw.testSectionKey === 'string' && project.sections[raw.testSectionKey]) ? raw.testSectionKey : null;
      G.visited = safeStringSet(raw.visited);
      G.defeatedBosses = safeStringSet(raw.defeatedBosses);
      G.keys = newKeyring();
      if (raw.keys && typeof raw.keys === 'object') {
        D.KEY_ORDER.forEach((c) => {
          const n = Number(raw.keys[c]);
          G.keys[c] = isFinite(n) && n > 0 ? Math.min(999, Math.floor(n)) : 0;
        });
      }
      G.openDoors = safeStringSet(raw.openDoors);
      G.takenKeys = safeStringSet(raw.takenKeys);
      G.hasFireball = !!raw.hasFireball;
      G.hasLantern = !!raw.hasLantern;
      G.hasBossKey = !!raw.hasBossKey;
      G.hasCompass = !!raw.hasCompass;
      G.mana = clamp(Math.round(Number(raw.mana) || 0), 0, D.MANA_MAX);
      G.takenPickups = safeStringSet(raw.takenPickups);
      G.inventory = new Array(D.INV_SLOTS).fill(null);
      const allowedItems = ['apple', 'bow', 'boomerang', 'axe', 'pickaxe', 'bomb'];
      let invSeqMax = clamp(Math.round(Number(raw.invSeq) || 0), 0, 1e9);
      if (Array.isArray(raw.inventory)) {
        for (let i = 0; i < D.INV_SLOTS; i++) {
          const it = raw.inventory[i];
          if (!it || typeof it !== 'object') continue;
          const seqNum = Number(it.seq);
          const seq = Number.isFinite(seqNum) && seqNum > 0 ? Math.min(1e9, Math.floor(seqNum)) : 0;
          let entry = null;
          if (it.kind === 'wateringcan') entry = { kind: 'wateringcan', full: !!it.full };
          else if (it.kind === 'apple') entry = { kind: 'apple', count: clamp(Math.round(Number(it.count) || 1), 1, 999) };
          else if (allowedItems.indexOf(it.kind) >= 0) entry = { kind: it.kind };
          if (!entry) continue;
          const dup = G.inventory.find((v) => v && v.kind === entry.kind);
          if (dup) {
            if (entry.kind === 'apple') dup.count = Math.min(999, (dup.count || 1) + entry.count);
            continue;
          }
          if (seq > invSeqMax) invSeqMax = seq;
          entry.seq = seq || (++invSeqMax);
          G.inventory[i] = entry;
        }
      }
      G.invSeq = invSeqMax;
      G.invSlot = clamp(Math.round(Number(raw.invSlot) || 0), 0, D.INV_SLOTS - 1);
      G.takenItems = safeStringSet(raw.takenItems);
      G.openedChests = safeStringSet(raw.openedChests);
      G.chests = [];
      G.warps = []; G.warpCooldown = 0; G.warpFade = null; G.warpOnUid = null;
      G.grownTrees = safeStringSet(raw.grownTrees);
      G.harvestedApples = safeStringSet(raw.harvestedApples);
      G.clearedTiles = new Map();
      if (Array.isArray(raw.clearedTiles)) {
        for (const entry of raw.clearedTiles) {
          if (!Array.isArray(entry) || entry.length < 2) continue;
          const k = entry[0], v = entry[1];
          if (typeof k === 'string' && /^\d+,\d+\|\d+$/.test(k) && typeof v === 'string' && /^(c\d+|[a-z0-9_]+)$/.test(v)) {
            G.clearedTiles.set(k, v);
          }
        }
      }
      G.blockPositions = new Map();
      if (Array.isArray(raw.blockPositions)) {
        for (const entry of raw.blockPositions) {
          if (!Array.isArray(entry) || entry.length < 2) continue;
          const k = entry[0], v = entry[1];
          if (typeof k !== 'string' || typeof v !== 'string' || k.length > 160) continue;
          if (!/^\d+,\d+\|.+$/.test(k) || !/^\d+,\d+$/.test(v)) continue;
          const [bc, br] = v.split(',').map(Number);
          if (bc >= 0 && bc < C.COLS && br >= 0 && br < C.ROWS) G.blockPositions.set(k, bc + ',' + br);
        }
      }
      G.blocks = []; G.plates = [];
      G.plateState = { red: false, blue: false, green: false, yellow: false };
      G.switchState = {
        red: !!(raw.switchState && raw.switchState.red), blue: !!(raw.switchState && raw.switchState.blue),
        green: !!(raw.switchState && raw.switchState.green), yellow: !!(raw.switchState && raw.switchState.yellow)
      };
      const jr = raw.journal && typeof raw.journal === 'object' ? raw.journal : {};
      const clues = Array.isArray(jr.clues) ? jr.clues.filter((c) => c && typeof c === 'object' && typeof c.id === 'string').map((c) => ({
        id: String(c.id), name: String(c.name || 'Villager'), text: String(c.text || '...'), area: String(c.area || ''), areaName: String(c.areaName || ''), section: String(c.section || '')
      })) : [];
      const keysFound = {};
      if (jr.keysFound && typeof jr.keysFound === 'object') {
        D.KEY_ORDER.forEach((c) => {
          const v = jr.keysFound[c];
          if (v && typeof v === 'object') keysFound[c] = { area: String(v.area || ''), section: String(v.section || ''), areaName: String(v.areaName || '') };
        });
      }
      const doorsOpened = Array.isArray(jr.doorsOpened) ? jr.doorsOpened.filter((d) => d && typeof d === 'object' && typeof d.id === 'string').map((d) => ({
        id: String(d.id), color: String(d.color || ''), area: String(d.area || ''), section: String(d.section || ''), areaName: String(d.areaName || '')
      })) : [];
      G.journal = { clues, keysFound, doorsOpened };
      G.heartPieces = clamp(Math.round(Number(raw.heartPieces) || 0), 0, 3);
      G.takenHeartPieces = safeStringSet(raw.takenHeartPieces);
      G.rupees = clamp(Math.round(Number(raw.rupees) || 0), 0, 999999);
      G.hasMapCharm = !!raw.hasMapCharm;
      G.takenRupees = safeStringSet(raw.takenRupees);
      G.runStats = { heartPieces: clamp(Math.round(Number(raw.runStats && raw.runStats.heartPieces) || 0), 0, 9999) };
      G.foundItems = safeStringSet(raw.foundItems);
      G.dead = dead;
      G.msgOpen = false; G.dialogue = null; G.mapOpen = false; G.shopOpen = false;
      G.journalOpen = false; G.endingOpen = false; G.endingCelebrating = false;
      G.doorBumpAt = -10; G.castDeniedAt = -10; G.invFullMsgAt = -10; G.itemDeniedAt = -10;
      G.bowCooldown = 0; G.fireballCooldown = 0;
      G.player = newPlayer();
      G.player.maxHp = maxHp;
      G.player.hp = dead ? 0 : Math.max(1, hp);
      G.player.x = clamp(rawX, 0, W - 16);
      G.player.y = clamp(rawY, 0, PH - 16);
      G.player.dir = ['up', 'down', 'left', 'right'].indexOf(raw.player.dir) >= 0 ? raw.player.dir : 'down';
      G.player.invuln = 0.8;
      G._suppressSave = true;
      loadSection(raw.sectionKey, { fade: false, silent: true });
      G._suppressSave = false;
      return true;
    } catch (err) {
      G._suppressSave = false;
      clearSavedRun();
      return false;
    }
  }

  /* ----------------------------------------------------------- open/close */
  function open(project, opts) {
    if (!project || !Object.keys(project.sections || {}).length) {
      if (SGB.App && SGB.App.toast) SGB.App.toast('Build an area first — pick a square on the World Map');
      return;
    }
    if (G.runInProgress && (G.runProject !== project || !G.player || !G.sectionKey || !project.sections[G.sectionKey])) {
      G.runInProgress = false;
      G.runProject = null;
    }
    if (G.runFinished && (G.runProject !== project || !G.player || !G.sectionKey || !project.sections[G.sectionKey])) {
      G.runFinished = false;
      G.runProject = null;
      G.endingOpen = false; G.endingCelebrating = false; G.celebrationTimer = 0;
    }
    if (G.runFinished) G.runInProgress = false;
    G.project = project;
    G.opts = opts || {};
    resetItemGet();
    const reqKey = G.opts.startSection;
    G.pendingStartSection = (typeof reqKey === 'string' && project.sections[reqKey]) ? reqKey : null;
    if (!G.runInProgress && !G.runFinished) restoreSavedRun(project);
    G.thumbCache.clear();
    G.miniMapCache = new Map();
    titleBackdropCache = null;
    endingBackdropCache = null;
    G.canvas = $('gameCanvas');
    G.ctx = G.canvas.getContext('2d');
    G.ctx.imageSmoothingEnabled = false;
    heart8 = makeHeart8();
    bindInputsOnce();
    Au.unlock();
    Au.stopTune();
    Au.onStep = null;
    const overlay = $('gameOverlay');
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    $('gameTitleLabel').textContent = project.title || 'Adventure';
    $('gameMuteBtn').textContent = Au.muted ? '🔇 Sound Off' : '🔊 Sound On';
    const resumeState = G.runInProgress || G.runFinished;
    G.time = resumeState ? G.time : 0;
    G.lastTs = 0; G.transition = resumeState ? 0.15 : 0;
    G.raf = 0;
    G.running = true;
    G._dpadPointer = null;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); resetDpadVisual();
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false; G.input.fireQueued = false;
    G.input.itemQueued = false; G.input.slotQueued = null; G.input.cycleQueued = 0; G.input.journalQueued = false; G.input.miniMapQueued = false;
    resetPadRuntime(true);
    resetTitlePad();
    resetEndingPad();
    G.endingOpen = false; G.endingCelebrating = false; G.celebrationTimer = 0; G.confettiTimer = 0;
    hideEndingScreen();
    if (!G.runInProgress && !G.runFinished) {
      G.player = newPlayer();
      G.section = null; G.sectionKey = null;
      G.dead = false; G.msgOpen = false; G.mapOpen = false; G.dialogue = null;
      G.visited = new Set(); G.defeatedBosses = new Set();
      G.arenaSealed = false;
      G.testSectionKey = null;
      G.rupees = 0; G.hasMapCharm = false; G.takenRupees = new Set();
      G.hasLantern = false;
      G.hasBossKey = false;
      G.hasCompass = false;
      G.blocks = []; G.plates = []; G.blockPositions = new Map(); G.plateState = { red: false, blue: false, green: false, yellow: false };
    G.chests = []; G.openedChests = new Set();
    G.warps = []; G.warpCooldown = 0; G.warpFade = null; G.warpOnUid = null;
      G.rupeePickups = []; G.rupeeDrops = []; G.shops = [];
      G.shopOpen = false; G.shopSel = 0;
      G.runStats = { heartPieces: 0 }; G.foundItems = new Set();
      G.inventory = new Array(D.INV_SLOTS).fill(null); G.invSlot = 0; G.invSeq = 0;
      G.miniMapMode = 1;
      G.runFinished = false;
      hideShopDom();
    } else {
      G.mapOpen = false; G.dialogue = null; G.msgOpen = false;
      G.shopOpen = false;
      if (G.runFinished) G.dead = false;
      hideShopDom();
    }
    syncMiniMapButton();
    if (G.runFinished) showEndingScreen();
    else showTitleScreen();
    G.lastTs = 0;
    cancelAnimationFrame(G.raf);
    G.raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!G.running) {
      // still make sure overlay is hidden
      const ov = $('gameOverlay'); if (ov) ov.classList.add('hidden');
      return;
    }
    if (G.runInProgress && !G.runFinished) {
      if (allBossesDefeated()) clearSavedRun();
      else saveRunProgress(false);
    }
    hideSavedIndicator();
    G.running = false;
    cancelAnimationFrame(G.raf);
    Au.stopTune();
    Au.onStep = null;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0); resetDpadVisual();
    resetPadRuntime(true);
    resetTitlePad();
    resetEndingPad();
    G.endingCelebrating = false; G.celebrationTimer = 0;
    hideEndingScreen();
    hideTitleScreen();
    hideOverlayMsg();
    hideDialogueDom();
    hideJournalDom();
    hideShopDom();
    resetItemGet();
    updateTalkPromptDom();
    G.dialogue = null; G.mapOpen = false; G.msgOpen = false;
    const testRoomEl = $('gameTestRoom');
    if (testRoomEl) {
      testRoomEl.textContent = '';
      testRoomEl.removeAttribute('title');
      testRoomEl.classList.add('hidden');
    }
    $('gameOverlay').classList.add('hidden');
    $('gameOverlay').setAttribute('aria-hidden', 'true');
    const cb = G.opts && G.opts.onClose;
    G.opts = null;
    if (cb) { try { cb(); } catch (err) { /* ignore */ } }
  }
})();

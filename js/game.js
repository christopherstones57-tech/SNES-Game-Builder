/* SNES Game Builder — Play Test game engine
   Top-down Zelda-style action: sword, shield, NPC clues, sword/shooter enemies, bosses, pickups,
   visited-areas world map, per-section music and SFX. Logical resolution 256x224 (16x16 tiles). */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};
  const C = SGB.CONST, D = SGB.Data, T = SGB.Tiles, Sp = SGB.Sprites, Au = SGB.Audio;
  const $ = (id) => document.getElementById(id);
  const W = 256, PH = 192, HUD = 32, H = 224;

  const COLORS = {
    hudBg: '#15102e', hudLine: '#ffcf4a', hudDim: '#8f83c8', gold: '#ffe27a', cyan: '#8fe0ff',
    white: '#ffffff', danger: '#ff5c6e', teal: '#4be0c0'
  };

  const G = {
    running: false, project: null, opts: null, ctx: null, canvas: null, raf: 0, lastTs: 0, time: 0,
    sectionKey: null, section: null, transition: 0,
    player: null, npcs: [], enemies: [], projectiles: [], particles: [], pickups: [],
    activeBoss: null, dialogue: null, mapOpen: false, dead: false, msgOpen: false,
    visited: new Set(), defeatedBosses: new Set(), pendingMusicResume: false, thumbCache: new Map(),
    keyHeld: new Set(), touchHeld: new Set(), touchDir: { x: 0, y: 0 },
    pad: { connected: false, id: '', x: 0, y: 0, shield: false, sword: false, map: false, back: false, prevSword: false, prevMap: false, prevBack: false },
    input: { attackQueued: false, mapQueued: false, cancelQueued: false },
    uidCounter: 0, _msgCallbacks: null, _bound: false, _dpadPointer: null, _btnPressed: new Set()
  };
  const Game = SGB.Game = { open, close, _state: G };

  function sfx(id) { if (G.project) Au.playSfxById(G.project, id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function parseKey(key) { const p = key.split(','); return [+p[0], +p[1]]; }
  function keyOf(cx, cy) { return cx + ',' + cy; }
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

  /* --------------------------------------------------------------- tiles */
  function tileAt(c, r) {
    if (!G.section) return 'grass';
    return G.section.tiles[r * C.COLS + c] || 'grass';
  }
  function boxHitsSolid(box, allowEdges) {
    const c0 = Math.floor(box.x / 16), c1 = Math.floor((box.x + box.w - 0.01) / 16);
    const r0 = Math.floor(box.y / 16), r1 = Math.floor((box.y + box.h - 0.01) / 16);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= C.COLS || r < 0 || r >= C.ROWS) {
          if (!allowEdges) return true;
          if (c < 0 && !neighborExists('left')) return true;
          if (c >= C.COLS && !neighborExists('right')) return true;
          if (r < 0 && !neighborExists('up')) return true;
          if (r >= C.ROWS && !neighborExists('down')) return true;
          continue;
        }
        if (T.getDef(tileAt(c, r), G.project).solid) return true;
      }
    }
    return false;
  }

  /* -------------------------------------------------------------- player */
  function newPlayer() {
    return {
      x: 0, y: 0, dir: 'down', hp: 4, maxHp: 4, invuln: 0,
      attackCooldown: 0, attackTimer: 0, attackDir: 'down', hitIds: new Set(),
      shield: false, animTime: 0, moving: false, knockX: 0, knockY: 0
    };
  }
  function playerBox(x, y) { return { x: x + 3, y: y + 7, w: 10, h: 8 }; }
  function playerCollides(x, y) { return boxHitsSolid(playerBox(x, y), true); }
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
        if (!def.solid && !def.hazard) return { c, r };
      }
    }
    return { c: clamp(cx, 0, C.COLS - 1), r: clamp(cy, 0, C.ROWS - 1) };
  }

  function loadSection(key, opts) {
    const sec = G.project.sections[key];
    if (!sec) return;
    opts = opts || {};
    G.sectionKey = key;
    G.section = sec;
    G.visited.add(key);
    G.npcs = [];
    G.enemies = [];
    G.projectiles = [];
    G.pickups = [];
    G.particles = [];
    G.activeBoss = null;
    G.dialogue = null;
    G.uidCounter++;
    (sec.entities || []).forEach((e) => {
      if (e.type === 'npc') {
        G.npcs.push({ id: e.id, type: 'npc', kind: e.kind, name: e.name || 'Villager', text: e.text || '...', x: e.x * 16, y: e.y * 16 });
      } else if (e.type === 'enemy') {
        if (D.ENEMIES[e.kind]) { const en = spawnEnemy(e, false); if (en) G.enemies.push(en); }
      } else if (e.type === 'boss') {
        if (D.BOSSES[e.kind] && !G.defeatedBosses.has(key + '|' + e.id)) {
          const en = spawnEnemy(e, true);
          if (en) { G.enemies.push(en); G.activeBoss = en; }
        }
      }
    });
    G.transition = opts.fade === false ? 0 : 0.22;
    if (G.activeBoss) { sfx('boss_roar'); }
    playSectionTune();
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
    const hp = boss ? clamp(e.hp || def.hp, 3, 9) : def.hp;
    return {
      uid: ++G.uidCounter, entityId: e.id, kind: e.kind, def, boss: !!boss, scale, size,
      x, y, hp, maxHp: hp, alive: true, flip: false,
      state: 'move', stateTimer: 0, cooldown: 0.55 + Math.random() * 0.6, shootTimer: 0.9 + Math.random() * 0.8,
      hurtTimer: 0, stunTimer: 0, anim: Math.random() * 4, dirX: 0, dirY: 1,
      attackDirX: 0, attackDirY: 1,
      knockX: 0, knockY: 0, attackHit: false, seed: Math.random() * 5,
      chargeTimer: 1.8 + Math.random() * 1.2, charging: 0, chargeX: 0, chargeY: 0,
      contactCooldown: 0, phase: 1, teleportTimer: 3.8, strafeDir: Math.random() < 0.5 ? 1 : -1, strafeTimer: 1.2,
      bossName: boss ? (e.name || def.name) : def.name
    };
  }
  function enemyBox(en) {
    if (en.boss) return { x: en.x + 5, y: en.y + 9, w: en.size - 10, h: en.size - 13 };
    return { x: en.x + 2, y: en.y + 4, w: 12, h: 10 };
  }
  function enemyCenter(en) { return { x: en.x + en.size / 2, y: en.y + en.size / 2 }; }
  function enemyBlockedAt(en, nx, ny) {
    const hb = enemyBox(en);
    const ox = nx - en.x, oy = ny - en.y;
    return boxHitsSolid({ x: hb.x + ox, y: hb.y + oy, w: hb.w, h: hb.h }, false);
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
    const npc = (G.running && !G.dialogue && !G.mapOpen && !G.dead && !G.msgOpen) ? nearestNpc() : null;
    const key = npc ? npc.id + '|' + npc.name : '';
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.textContent = '';
    if (!npc) { el.classList.add('hidden'); return; }
    const txt = document.createElement('span'); txt.textContent = '💬 Talk to ' + npc.name;
    const keys = document.createElement('span'); keys.className = 'talk-keys'; keys.textContent = 'Z / A';
    el.appendChild(txt); el.appendChild(keys);
    el.setAttribute('aria-label', 'Talk to ' + npc.name);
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
    const p = G.player; const pcx = p.x + 8, pcy = p.y + 8;
    let best = null, bd = 1e9;
    for (const npc of G.npcs) {
      const dx = Math.abs(pcx - (npc.x + 8)), dy = Math.abs(pcy - (npc.y + 8));
      if (dx < 22 && dy < 22) { const d = dx + dy; if (d < bd) { bd = d; best = npc; } }
    }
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
    showOverlayMsg('You Fell', 'The hero is out of hearts. Try again from the start — bosses you already defeated stay defeated.', 'Try Again', 'Back to Builder',
      () => { hideOverlayMsg(); respawnAfterDeath(); },
      () => { close(); });
  }
  function respawnAfterDeath() {
    G.dead = false; G.msgOpen = false;
    G.player.hp = G.player.maxHp;
    G.player.invuln = 1.3;
    G.player.knockX = G.player.knockY = 0;
    placePlayerAtStart(false);
  }

  /* ------------------------------------------------------------- combat */
  function damageEnemy(en, dmg, fromX, fromY) {
    if (!en.alive) return;
    const c = enemyCenter(en);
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
  }

  function killEnemy(en) {
    if (!en.alive) return;
    en.alive = false;
    const c = enemyCenter(en);
    if (en.boss) {
      sfx('boss_die');
      spawnParticles(c.x, c.y, 34, ['#ff5c6e', '#ffcf4a', '#ffffff', '#ff9d2e'], { life: 0.8, speed: 3.2, gravity: 0.01 });
      onBossDefeated(en);
    } else {
      sfx('enemy_die');
      spawnParticles(c.x, c.y, 12, ['#ffffff', '#c9c1e8', '#ffcf4a'], { life: 0.45, speed: 2.2, gravity: 0.02 });
      if (G.player.hp < G.player.maxHp && Math.random() < 0.36) {
        G.pickups.push({ x: c.x - 5, y: c.y - 5, life: 12 });
      }
    }
  }

  function onBossDefeated(en) {
    G.defeatedBosses.add(G.sectionKey + '|' + en.entityId);
    if (G.activeBoss === en) G.activeBoss = null;
    G.projectiles = G.projectiles.filter((p) => !p.fromBoss);
    G.player.maxHp = Math.min(8, G.player.maxHp + 1);
    G.player.hp = G.player.maxHp;
    sfx('pickup');
    G.pendingMusicResume = true;
    if (Au.playingTune) Au.stopTune();
    Au.onStep = null;
    const victory = G.project.tunes.find((t) => t.id === 'victory') || G.project.tunes.find((t) => /victor|fanfare/i.test(t.name));
    if (victory) Au.playTune(victory);
    const text = `${en.bossName} is defeated!\n\nYou claimed a Heart Container! Your max hearts are now ${G.player.maxHp}.\n\nExplore the rest of the map for every clue and secret.`;
    G.dialogue = { name: 'Victory!', pages: paginateText(text), page: 0, onClose: () => { G.pendingMusicResume = false; playSectionTune(); } };
    renderDialoguePage();
    updateTalkPromptDom();
    G.dialogueOpenedOnKill = true;
  }

  function playerAttackOrTalk() {
    const p = G.player;
    if (p.attackCooldown > 0) return;
    const npc = nearestNpc();
    if (npc) {
      p.shield = false;
      openDialogue(npc.name, npc.text);
      return;
    }
    p.attackCooldown = 0.36;
    p.attackTimer = 0.17;
    p.attackDir = p.dir;
    p.hitIds.clear();
    sfx('sword_swing');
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
        damageEnemy(en, 1, pc.x, pc.y);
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
    const tx = G.player.x + 8, ty = G.player.y + 8;
    let nx = tx - c.x, ny = ty - c.y; const dist = Math.hypot(nx, ny) || 1; nx /= dist; ny /= dist;
    const def = en.def;
    const phase2 = en.phase >= 2;
    let count = 1, step = 0;
    if (en.boss) { count = phase2 ? 5 : (def.fan || 3); step = 0.25; }
    const baseAng = Math.atan2(ny, nx);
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
      if (T.getDef(tileAt(c, r), G.project).solid) {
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
      if (!en.boss) {
        if (dx < -2) en.flip = true; else if (dx > 2) en.flip = false;
      }
      if (en.stunTimer > 0) continue;
      const def = en.def;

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
        if (dist > def.attackRange * 0.72) { mx = nx * sp; my = ny * sp; }
        const moved = moveEnemy(en, mx, my);
        if (!moved && (mx || my)) {
          // slide around obstacles: try horizontal or vertical only
          const sideX = -ny, sideY = nx;
          moveEnemy(en, sideX * sp * 0.9, sideY * sp * 0.9);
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
    const k = dt * 60;
    G.transition = Math.max(0, G.transition - dt);
    const p = G.player;

    if (G.input.mapQueued) {
      G.input.mapQueued = false;
      if (!G.dialogue && !G.dead && !G.msgOpen) {
        G.mapOpen = !G.mapOpen;
        sfx(G.mapOpen ? 'map_open' : 'menu');
      }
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
    if (G.mapOpen) {
      if (G.input.attackQueued) { G.input.attackQueued = false; G.mapOpen = false; sfx('menu'); }
      return;
    }
    if (G.input.attackQueued) {
      G.input.attackQueued = false;
      if (G.dialogue) advanceDialogue();
      else if (!G.dead && !G.msgOpen) {
        playerAttackOrTalk();
        if (G.dialogue) return;
      }
    }
    if (G.dialogue) return;
    if (G.dead || G.msgOpen) return;

    // timers
    p.invuln = Math.max(0, p.invuln - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);

    // held direction and shield (keyboard, touch and gamepad)
    const up = G.keyHeld.has('up') || G.touchDir.y < 0 || G.touchHeld.has('up');
    const down = G.keyHeld.has('down') || G.touchDir.y > 0 || G.touchHeld.has('down');
    const left = G.keyHeld.has('left') || G.touchDir.x < 0 || G.touchHeld.has('left');
    const right = G.keyHeld.has('right') || G.touchDir.x > 0 || G.touchHeld.has('right');
    const shieldHeld = G.keyHeld.has('shield') || G.touchHeld.has('shield') || G.pad.shield;
    p.shield = shieldHeld && p.attackTimer <= 0 && !G.dialogue;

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
    if (moveX !== 0) { if (!playerCollides(p.x + moveX * speed, p.y)) p.x += moveX * speed; }
    if (moveY !== 0) { if (!playerCollides(p.x, p.y + moveY * speed)) p.y += moveY * speed; }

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
        p.x = nx; p.y = ny; p.knockX = p.knockY = 0; p.attackTimer = 0; p.attackCooldown = 0;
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
        if (hd.hazard && !hd.liquid) {
          hurtPlayer(1, bcx * 16 + 8, bcy * 16 + 8, false);
        }
      }
    }

    updatePlayerAttack(dt);
    updateEnemies(dt, k);
    updateProjectiles(dt, k);
    updatePickups(dt, k);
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

  /* ================================================================ RENDER */
  function fitText(g, text, maxW) {
    let t = String(text || '');
    if (g.measureText(t).width <= maxW) return t;
    while (t.length > 1 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function drawHeartIcon(g, x, y, scaleX, scaleY, fill) {
    // 7x6 heart bitmap
    const rows = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      if (rows[r].charAt(c) !== '1') continue;
      let col;
      if (fill) col = (c === 1 && r === 1) ? '#ffd7de' : (c >= 5 && r >= 2) ? '#d13a58' : '#ff5372';
      else col = (r === 0 || c === 0) ? '#422a4f' : '#2a1a36';
      g.fillStyle = col;
      g.fillRect(x + c * scaleX, y + r * scaleY, scaleX, scaleY);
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

  function drawHud(g) {
    const p = G.player;
    g.drawImage(getHudBg(), 0, 0);
    // hearts
    for (let i = 0; i < p.maxHp && i < 8; i++) drawHeartIcon(g, 6 + i * 15, 6, 2, 2, i < p.hp);
    // section name
    g.font = 'bold 8px monospace'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#161029'; g.fillText(fitText(g, (G.section ? G.section.name : '').toUpperCase(), 122), 251, 13);
    g.fillStyle = '#ffe27a'; g.fillText(fitText(g, (G.section ? G.section.name : '').toUpperCase(), 122), 250, 12);
    const sec = G.section;
    const tune = sec ? (G.project.tunes.find((t) => t.id === sec.music) || G.project.tunes[0]) : null;
    const hudCoord = G.sectionKey ? parseKey(G.sectionKey) : null;
    g.font = 'bold 7px monospace';
    g.fillStyle = '#8f83c8';
    const tuneText = (hudCoord ? D.coordLabel(hudCoord[0], hudCoord[1]) + ' · ' : '') + 'TUNE: ' + (tune ? tune.name.toUpperCase() : 'NONE');
    g.fillText(fitText(g, tuneText, 122), 250, 23);
    g.textAlign = 'left';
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
      g.font = 'bold 7px monospace'; g.textAlign = 'center';
      const barText = fitText(g, `${b.bossName}  ${b.hp}/${b.maxHp}${b.phase >= 2 ? '  ENRAGED' : ''}`, bw - 8);
      g.fillStyle = '#1a0810'; g.fillText(barText, bx + bw / 2 + 1, by + 8 + 1);
      g.fillStyle = '#ffffff'; g.fillText(barText, bx + bw / 2, by + 8);
      g.textAlign = 'left';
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
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = 'bold 11px monospace';
    g.fillStyle = '#1a1206'; g.fillText('WORLD MAP', 9, 16);
    g.fillStyle = '#ffe27a'; g.fillText('WORLD MAP', 8, 15);
    const built = Object.keys(G.project.sections).length;
    g.font = 'bold 8px monospace'; g.textAlign = 'right'; g.fillStyle = '#8fe0ff';
    g.fillText(`${G.visited.size}/${built} VISITED`, W - 8, 15);
    g.textAlign = 'left';

    const startX = 11, startY = 33, cw = 14, ch = 18, gx = 1, gy = 1;
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 5);
    const curCoord = G.sectionKey ? parseKey(G.sectionKey) : [-1, -1];

    // column and row headers
    g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let c = 0; c < C.WORLD_COLS; c++) {
      const cx = startX + c * (cw + gx) + cw / 2;
      g.fillStyle = c === curCoord[0] ? '#ffe27a' : '#8d81c4';
      g.fillText(String.fromCharCode(65 + c), cx, 31);
    }
    for (let r = 0; r < C.WORLD_ROWS; r++) {
      const ry = startY + r * (ch + gy) + ch / 2 + 2;
      g.fillStyle = r === curCoord[1] ? '#ffe27a' : '#8d81c4';
      g.fillText(String(r + 1), 5, ry);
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
          g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#6a5fa3'; g.fillText('?', x + cw / 2, y + 8);
          g.textBaseline = 'alphabetic'; g.textAlign = 'left';
        }
      }
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';

    // footer
    g.fillStyle = '#110e28'; g.fillRect(0, 186, W, H - 186);
    g.fillStyle = '#3a3070'; g.fillRect(0, 186, W, 1);
    g.fillStyle = 'rgba(255,207,74,0.32)'; g.fillRect(0, 187, W, 1);
    g.font = 'bold 8px monospace';
    const curSec = G.section;
    const curName = curSec ? curSec.name : 'Unknown';
    const curKey = G.sectionKey ? parseKey(G.sectionKey) : [0, 0];
    g.fillStyle = '#ffe27a';
    g.fillText(fitText(g, `You are here: ${D.coordLabel(curKey[0], curKey[1])} ${curName}`, 240), 8, 198);
    g.font = 'bold 7px monospace';
    g.fillStyle = '#c9c1e8';
    g.fillText(`Visited ${G.visited.size} of ${built} areas`, 8, 210);
    // legend
    g.fillStyle = '#ff5c6e'; g.fillRect(130, 204, 5, 5);
    g.fillStyle = '#bfb5e6'; g.fillText('boss', 138, 210);
    g.fillStyle = '#4bd17a'; g.fillRect(170, 204, 5, 5);
    g.fillStyle = '#bfb5e6'; g.fillText('cleared', 178, 210);
    g.fillStyle = '#4be0c0'; g.fillRect(214, 204, 5, 5);
    g.fillStyle = '#bfb5e6'; g.fillText('NPC', 222, 210);
    g.font = '6px monospace'; g.fillStyle = '#8f83c8';
    g.fillText('Explore screen edges to travel  ·  M / MAP closes', 8, 221);
  }

  function drawEntitySprites(g) {
    const p = G.player;
    const time = G.time;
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
    for (const npc of G.npcs) {
      drawables.push({ y: npc.y + 16, draw: () => {
        drawSoftShadow(g, npc.x + 8, npc.y + 14, 13, 4);
        g.drawImage(Sp.getFrame('npc:' + npc.kind, Math.floor(time * 2.5 + npc.x) % 2), npc.x, npc.y);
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
    // particles
    for (const pa of G.particles) {
      const a = clamp(pa.life / (pa.maxLife || 0.4), 0, 1);
      g.globalAlpha = a;
      g.fillStyle = pa.color;
      g.fillRect(Math.round(pa.x), Math.round(pa.y), pa.size, pa.size);
    }
    g.globalAlpha = 1;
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

  function drawEnemy(g, en) {
    const c = enemyCenter(en);
    const frame = Math.floor(G.time * 7 + en.seed) % 4;
    const yOff = en.state === 'windup' ? Math.sin(G.time * 40 + en.seed) * 0.8 : 0;
    // shadow
    const sw = Math.max(14, Math.round(en.size * 0.95));
    const shh = Math.max(4, Math.round(en.size * 0.28));
    drawSoftShadow(g, c.x, en.y + en.size - 2, sw, shh);
    g.save();
    if (en.hurtTimer > 0 && Math.floor(G.time * 45) % 2 === 0) g.globalAlpha = 0.5;
    const fr = Sp.getFrame(en.kind, frame, { scale: en.scale, flip: !en.boss && en.flip });
    g.drawImage(fr, Math.round(en.x), Math.round(en.y + yOff));
    g.restore();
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
    if (G.mapOpen) { drawMapScreen(g); return; }
    g.fillStyle = '#0b091c'; g.fillRect(0, 0, W, H);
    // playfield
    g.save();
    g.translate(0, HUD);
    if (G.section) {
      const frame = Math.floor(G.time * 4) % 4;
      for (let r = 0; r < C.ROWS; r++) for (let c = 0; c < C.COLS; c++) {
        const id = tileAt(c, r);
        g.drawImage(T.getImage(id, G.project, frame), c * 16, r * 16);
      }
      T.drawTileShadows(g, G.project, G.section.tiles, C.COLS, C.ROWS, frame);
      drawAmbient(g);
      drawEntitySprites(g);
      g.drawImage(getLightOverlay(), 0, 0);
    }
    if (G.transition > 0) {
      g.fillStyle = `rgba(6,4,16,${clamp(G.transition / 0.22, 0, 1).toFixed(2)})`;
      g.fillRect(0, 0, W, PH);
    }
    g.restore();
    drawHud(g);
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

  /* ----------------------------------------------------------- run control */
  function placePlayerAtStart(fullReset) {
    const p = G.player;
    let start = G.project.start && G.project.sections[G.project.start.section] ? G.project.start : null;
    if (!start) {
      const keys = Object.keys(G.project.sections);
      if (!keys.length) return false;
      const [cx, cy] = parseKey(keys[0]);
      start = { section: keys[0], x: 7, y: 6 };
    }
    const sec = G.project.sections[start.section];
    const spawn = findFreeSpawnCell(sec, start.x, start.y);
    p.x = spawn.c * 16; p.y = spawn.r * 16; p.dir = 'down'; p.moving = false; p.animTime = 0;
    p.knockX = p.knockY = 0; p.shield = false; p.attackTimer = 0; p.attackCooldown = 0;
    p.invuln = 1.0;
    loadSection(start.section, { fade: true });
    return true;
  }

  function startRun(fullReset) {
    hideOverlayMsg();
    hideDialogueDom();
    updateTalkPromptDom();
    G.mapOpen = false; G.dead = false; G.msgOpen = false; G.dialogue = null;
    G.projectiles = []; G.pickups = []; G.particles = [];
    G.visited = new Set(); G.defeatedBosses = new Set();
    G.player = newPlayer();
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false;
    G.keyHeld.clear(); G.touchHeld.clear(); G.touchDir = { x: 0, y: 0 }; resetDpadVisual();
    resetPadRuntime(false);
    if (!Object.keys(G.project.sections).length) return false;
    return placePlayerAtStart(fullReset);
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
    p.x = 0; p.y = 0; p.shield = false; p.sword = false; p.map = false; p.back = false;
    p.prevSword = false; p.prevMap = false; p.prevBack = false;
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
        p.connected = false; p.id = ''; p.x = 0; p.y = 0; p.shield = false; p.sword = p.map = p.back = false;
        p.prevSword = p.prevMap = p.prevBack = false;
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
      if (SGB.App && SGB.App.toast) SGB.App.toast('🎮 Gamepad connected: ' + shortPadName(newId) + ' — A sword/talk · B shield/cancel · Start map', 3600);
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
    // Standard mapping: A(0) sword/talk, B(1)/X(2)/bumpers/triggers shield, Y(3)/Select(8)/Start(9) map.
    const sword = btn(0);
    const shield = btn(1) || btn(2) || btn(4) || btn(5) || btn(6) || btn(7);
    const map = btn(9) || btn(8) || btn(3);
    const back = btn(1);
    p.shield = shield; p.sword = sword; p.map = map; p.back = back;
    const swordEdge = sword && !p.prevSword;
    const mapEdge = map && !p.prevMap;
    const backEdge = back && !p.prevBack;
    p.prevSword = sword; p.prevMap = map; p.prevBack = back;
    // A / B can confirm or cancel the death / victory overlay.
    if (G.msgOpen && G._msgCallbacks) {
      if (swordEdge && G._msgCallbacks.primary) { G._msgCallbacks.primary(); return; }
      if (backEdge && G._msgCallbacks.secondary) { G._msgCallbacks.secondary(); return; }
    }
    if (swordEdge) G.input.attackQueued = true;
    if (backEdge && (G.mapOpen || G.dialogue)) G.input.cancelQueued = true;
    if (mapEdge) G.input.mapQueued = true;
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
      const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyX: 'shield', KeyK: 'shield', ShiftLeft: 'shield', ShiftRight: 'shield' };
      if (map[code]) {
        G.keyHeld.add(map[code]);
        if (code.indexOf('Arrow') === 0 || code === 'Space') ev.preventDefault();
        return;
      }
      if (code === 'KeyZ' || code === 'KeyJ' || code === 'Space' || code === 'Enter') {
        if (!ev.repeat) G.input.attackQueued = true;
        ev.preventDefault();
        return;
      }
      if (code === 'KeyM' || code === 'Tab') {
        if (!ev.repeat) G.input.mapQueued = true;
        ev.preventDefault();
        return;
      }
      if (code === 'Escape') {
        ev.preventDefault();
        if (G.mapOpen) { G.mapOpen = false; sfx('menu'); }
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
        if (!G.running || G.dialogue || G.mapOpen || G.dead || G.msgOpen) return;
        const npc = nearestNpc();
        if (npc) { G.player.shield = false; openDialogue(npc.name, npc.text); }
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
    bindHoldButton('btnMap', () => { G.input.mapQueued = true; });

    // top bar buttons
    $('gameRestartBtn').addEventListener('click', () => { auClick(); startRun(true); });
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

  /* ----------------------------------------------------------- open/close */
  function open(project, opts) {
    if (!project || !Object.keys(project.sections || {}).length) {
      if (SGB.App && SGB.App.toast) SGB.App.toast('Build an area first — pick a square on the World Map');
      return;
    }
    G.project = project;
    G.opts = opts || {};
    G.thumbCache.clear();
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
    hideOverlayMsg();
    hideDialogueDom();
    G.mapOpen = false; G.dead = false; G.msgOpen = false; G.dialogue = null;
    G.time = 0; G.lastTs = 0; G.transition = 0.22;
    G.raf = 0;
    G.running = true;
    G._dpadPointer = null;
    // reset full state
    G.defeatedBosses = new Set();
    G.visited = new Set();
    G.player = newPlayer();
    G.input.attackQueued = false; G.input.mapQueued = false; G.input.cancelQueued = false;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0);
    resetPadRuntime(true);
    if (!startRun(false)) {
      // should not happen because sections exist, but guard anyway
    }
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
    G.running = false;
    cancelAnimationFrame(G.raf);
    Au.stopTune();
    Au.onStep = null;
    G.keyHeld.clear(); G.touchHeld.clear(); setTouchDirs(0, 0);
    resetPadRuntime(true);
    hideOverlayMsg();
    hideDialogueDom();
    updateTalkPromptDom();
    G.dialogue = null; G.mapOpen = false;
    $('gameOverlay').classList.add('hidden');
    $('gameOverlay').setAttribute('aria-hidden', 'true');
    const cb = G.opts && G.opts.onClose;
    G.opts = null;
    if (cb) { try { cb(); } catch (err) { /* ignore */ } }
  }
})();

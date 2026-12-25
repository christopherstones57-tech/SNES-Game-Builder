/* SNES Game Builder — 16x16 pixel sprite sheets
   Every hero/enemy/boss is drawn from a 16x16 grid with a 4-frame animation cycle. */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};
  const R = (ctx, color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

  /* ---------------------------------------------------------------- hero */
  const HP = {
    ink: '#171326', skin: '#f3c692', shade: '#c98d5c', hair: '#e9b94a', hairD: '#b78328',
    cap: '#3cb85f', capD: '#237c40', capL: '#8be698',
    tunic: '#2fa658', tunicD: '#1b6d3a', tunicL: '#68d685',
    belt: '#7c4a24', beltD: '#4c2b12', buckle: '#f4c84e',
    boot: '#7c4a24', bootD: '#4a2b14',
    shield: '#2f62c8', shieldL: '#7fb4ff', shieldD: '#1b3b83', trim: '#f4c84e',
    blade: '#eef4fc', bladeD: '#a8b9cf', hilt: '#f4c84e'
  };

  function heroBoot(ctx, x, y, lifted) {
    const h = 16 - y;
    R(ctx, HP.ink, x - 1, y, 1, h);
    R(ctx, HP.ink, x + 3, y, 1, h);
    R(ctx, HP.boot, x, y, 3, h - 1);
    R(ctx, HP.bootD, x, y, 1, h - 1);
    R(ctx, HP.bootD, x, 15, 3, 1);
    if (!lifted) R(ctx, HP.boot, x, y, 3, 1);
  }

  function heroShield(ctx, ox, oy) {
    R(ctx, HP.ink, ox + 1, oy, 3, 1);
    R(ctx, HP.ink, ox, oy + 1, 5, 4);
    R(ctx, HP.ink, ox + 1, oy + 5, 3, 1);
    R(ctx, HP.ink, ox + 2, oy + 6, 1, 1);
    R(ctx, HP.shield, ox + 1, oy + 1, 3, 4);
    R(ctx, HP.shieldL, ox + 1, oy + 1, 3, 1);
    R(ctx, HP.shieldD, ox + 1, oy + 4, 3, 1);
    R(ctx, HP.trim, ox + 2, oy + 2, 1, 2);
  }

  function heroHeadDown(ctx, hy) {
    R(ctx, HP.ink, 5, hy, 6, 1);
    R(ctx, HP.ink, 4, hy + 1, 8, 2);
    R(ctx, HP.ink, 3, hy + 2, 1, 2);
    R(ctx, HP.cap, 5, hy + 1, 6, 2);
    R(ctx, HP.capL, 6, hy + 1, 3, 1);
    R(ctx, HP.capD, 4, hy + 2, 1, 1);
    R(ctx, HP.capD, 4, hy + 3, 8, 1);
    R(ctx, HP.hair, 5, hy + 4, 6, 1);
    R(ctx, HP.hairD, 4, hy + 4, 1, 3);
    R(ctx, HP.hair, 11, hy + 4, 1, 2);
    R(ctx, HP.skin, 5, hy + 5, 6, 3);
    R(ctx, HP.shade, 5, hy + 7, 6, 1);
    R(ctx, HP.ink, 6, hy + 5, 1, 2);
    R(ctx, HP.ink, 9, hy + 5, 1, 2);
    R(ctx, HP.shade, 7, hy + 7, 2, 1);
  }

  function heroHeadUp(ctx, hy) {
    R(ctx, HP.ink, 5, hy, 6, 1);
    R(ctx, HP.ink, 4, hy + 1, 8, 5);
    R(ctx, HP.ink, 3, hy + 2, 1, 2);
    R(ctx, HP.cap, 5, hy + 1, 6, 4);
    R(ctx, HP.capL, 6, hy + 1, 3, 1);
    R(ctx, HP.capD, 4, hy + 2, 1, 1);
    R(ctx, HP.capD, 4, hy + 4, 8, 2);
    R(ctx, HP.hair, 5, hy + 6, 6, 2);
    R(ctx, HP.hairD, 6, hy + 7, 4, 1);
  }

  function heroBodyDown(ctx, bob, f, shieldSide) {
    // sword arm & sword are mirrored for the back view
    const sway = f === 3 ? 1 : 0;
    if (shieldSide === 'left') {
      const sw = 2 + bob + sway;
      R(ctx, HP.bladeD, 15, sw + 2, 1, 6);
      R(ctx, HP.blade, 14, sw + 1, 1, 7);
      R(ctx, HP.bladeD, 14, sw, 1, 1);
      R(ctx, HP.hilt, 13, sw + 8, 3, 1);
      R(ctx, HP.boot, 14, sw + 9, 1, 2);
    } else {
      const sw = 2 + bob + sway;
      R(ctx, HP.bladeD, 0, sw + 2, 1, 6);
      R(ctx, HP.blade, 1, sw + 1, 1, 7);
      R(ctx, HP.bladeD, 1, sw, 1, 1);
      R(ctx, HP.hilt, 0, sw + 8, 3, 1);
      R(ctx, HP.boot, 1, sw + 9, 1, 2);
    }
    // tunic
    R(ctx, HP.tunicD, 4, 8 + bob, 8, 5);
    R(ctx, HP.tunic, 5, 8 + bob, 6, 4);
    R(ctx, HP.tunicL, 5, 8 + bob, 2, 2);
    R(ctx, HP.beltD, 4, 10 + bob, 8, 1);
    R(ctx, HP.buckle, 7, 10 + bob, 2, 1);
    R(ctx, HP.tunicD, 4, 11 + bob, 8, 1);
    // arm & hand
    if (shieldSide === 'left') {
      R(ctx, HP.tunic, 11, 9 + bob, 2, 2);
      R(ctx, HP.skin, 12, 10 + bob, 2, 2);
      heroShield(ctx, 1, 7 + bob + (f === 3 ? 1 : 0));
    } else {
      R(ctx, HP.tunic, 3, 9 + bob, 2, 2);
      R(ctx, HP.skin, 2, 10 + bob, 2, 2);
      heroShield(ctx, 10, 7 + bob + (f === 3 ? 1 : 0));
    }
  }

  function drawHeroDown(ctx, f) {
    const bob = f === 1 ? -1 : 0;
    // legs
    R(ctx, HP.tunicD, 5, 12 + bob, 2, 2);
    R(ctx, HP.tunicD, 9, 12 + bob, 2, 2);
    heroBoot(ctx, 4, 13 + (f === 0 ? 1 : 0), f === 0);
    heroBoot(ctx, 9, 13 + (f === 2 ? 1 : 0), f === 2);
    heroBodyDown(ctx, bob, f, 'left');
    heroHeadDown(ctx, 1 + bob);
  }

  function drawHeroUp(ctx, f) {
    const bob = f === 1 ? -1 : 0;
    R(ctx, HP.tunicD, 5, 12 + bob, 2, 2);
    R(ctx, HP.tunicD, 9, 12 + bob, 2, 2);
    heroBoot(ctx, 4, 13 + (f === 0 ? 1 : 0), f === 0);
    heroBoot(ctx, 9, 13 + (f === 2 ? 1 : 0), f === 2);
    heroBodyDown(ctx, bob, f, 'right');
    heroHeadUp(ctx, 1 + bob);
  }

  function sideBoot(ctx, x, y) {
    R(ctx, HP.ink, x - 1, y, 1, 3);
    R(ctx, HP.ink, x + 4, y, 1, 2);
    R(ctx, HP.boot, x, y, 4, 2);
    R(ctx, HP.bootD, x, y + 2, 5, 1);
    R(ctx, HP.ink, x - 1, y + 2, 1, 1);
    R(ctx, HP.ink, x + 4, y + 2, 1, 1);
  }

  function drawHeroRight(ctx, f) {
    const bob = (f === 1 || f === 3) ? -1 : 0;
    const stride = [2, 0, -2, 1][f];
    const liftB = f === 3 ? 1 : 0;
    // back leg then front leg
    R(ctx, HP.tunicD, 5 - stride, 12 + bob, 2, 2);
    R(ctx, HP.tunicD, 8 + stride, 12 + bob, 2, 2);
    sideBoot(ctx, 3 - stride, 13 - liftB);
    sideBoot(ctx, 8 + stride, 13);
    // tunic profile
    R(ctx, HP.tunicD, 5, 8 + bob, 6, 5);
    R(ctx, HP.tunic, 6, 8 + bob, 4, 4);
    R(ctx, HP.tunicL, 6, 8 + bob, 2, 2);
    R(ctx, HP.beltD, 5, 10 + bob, 6, 1);
    R(ctx, HP.buckle, 8, 10 + bob, 1, 1);
    R(ctx, HP.tunicD, 5, 11 + bob, 6, 1);
    // sword (held upright ahead)
    const sw = 1 + bob + (f === 2 ? 1 : 0);
    R(ctx, HP.bladeD, 15, sw + 1, 1, 6);
    R(ctx, HP.blade, 14, sw, 1, 7);
    R(ctx, HP.bladeD, 14, sw - 1 + 0, 1, 1);
    R(ctx, HP.hilt, 13, sw + 7, 3, 1);
    R(ctx, HP.boot, 14, sw + 8, 1, 1);
    // head
    const hy = 1 + bob;
    R(ctx, HP.ink, 6, hy, 5, 1);
    R(ctx, HP.ink, 4, hy + 1, 7, 2);
    R(ctx, HP.ink, 2, hy + 2, 2, 2);
    R(ctx, HP.capD, 3, hy + 2, 1, 1);
    R(ctx, HP.cap, 5, hy + 1, 6, 3);
    R(ctx, HP.capL, 6, hy + 1, 3, 1);
    R(ctx, HP.capD, 4, hy + 4, 7, 1);
    R(ctx, HP.hair, 9, hy + 4, 2, 1);
    R(ctx, HP.hairD, 8, hy + 4, 1, 3);
    R(ctx, HP.skin, 10, hy + 4, 3, 4);
    R(ctx, HP.shade, 10, hy + 7, 3, 1);
    R(ctx, HP.ink, 11, hy + 5, 1, 2);
    R(ctx, HP.skin, 13, hy + 6, 1, 1);
    // shield held forward
    R(ctx, HP.ink, 11, 9 + bob, 5, 7);
    R(ctx, HP.shield, 12, 10 + bob, 3, 5);
    R(ctx, HP.shieldL, 12, 10 + bob, 3, 1);
    R(ctx, HP.shieldD, 12, 14 + bob, 3, 1);
    R(ctx, HP.trim, 13, 11 + bob, 1, 2);
    // hand near hilt
    R(ctx, HP.skin, 12, 8 + bob, 2, 1);
  }

  function drawHero(ctx, frame, dir) {
    const f = ((frame | 0) % 4 + 4) % 4;
    switch (dir) {
      case 'up': drawHeroUp(ctx, f); break;
      case 'right': drawHeroRight(ctx, f); break;
      case 'left':
        ctx.save(); ctx.translate(16, 0); ctx.scale(-1, 1);
        drawHeroRight(ctx, f);
        ctx.restore(); break;
      default: drawHeroDown(ctx, f);
    }
  }

  /* ------------------------------------------------------------- enemies */
  function drawStalfos(ctx, f) {
    const ink = '#16121f', bone = '#ece5d2', shade = '#b8af98', dark = '#6e6758';
    const rust = '#8f4c39', rustD = '#5b2b21', eye = '#ff5a3c';
    const blade = '#eaf2fb', bladeD = '#9fb1c7', hilt = '#e4b84f';
    const bob = f === 1 || f === 3 ? -1 : 0;
    const sway = [0, -1, 1, 0][f];
    const liftL = f === 2, liftR = f === 1;
    // bone feet
    R(ctx, ink, 4, liftL ? 14 : 13, 3, liftL ? 2 : 3); R(ctx, bone, 4, liftL ? 14 : 13, 3, liftL ? 1 : 2);
    R(ctx, ink, 9, liftR ? 14 : 13, 3, liftR ? 2 : 3); R(ctx, bone, 9, liftR ? 14 : 13, 3, liftR ? 1 : 2);
    // ragged tunic
    R(ctx, ink, 4, 11 + bob, 8, 4);
    R(ctx, rust, 5, 11 + bob, 6, 2);
    R(ctx, rustD, 5, 13 + bob, 1, 1); R(ctx, rustD, 8, 13 + bob, 1, 1); R(ctx, rustD, 10, 13 + bob, 1, 1);
    R(ctx, rust, 10, 11 + bob, 1, 2);
    // spine and ribs
    R(ctx, ink, 7, 7 + bob, 2, 7);
    R(ctx, bone, 7, 8 + bob, 1, 4);
    R(ctx, bone, 5, 8 + bob, 6, 1);
    R(ctx, shade, 5, 9 + bob, 2, 1); R(ctx, shade, 9, 9 + bob, 2, 1);
    R(ctx, bone, 5, 10 + bob, 2, 1); R(ctx, bone, 9, 10 + bob, 2, 1);
    R(ctx, ink, 6, 9 + bob, 1, 1); R(ctx, ink, 8, 9 + bob, 1, 1);
    // left arm bones
    R(ctx, ink, 2, 8 + bob, 3, 2);
    R(ctx, bone, 2, 9 + bob, 2, 3);
    R(ctx, ink, 2, 12 + bob, 2, 1);
    // sword arm and blade
    R(ctx, ink, 11, 8 + bob, 3, 2); R(ctx, bone, 11, 9 + bob, 2, 2);
    const sy = 1 + bob + sway;
    R(ctx, ink, 13, sy + 1, 3, 8);
    R(ctx, blade, 14, sy + 2, 2, 6);
    R(ctx, bladeD, 15, sy + 2, 1, 6);
    R(ctx, hilt, 12, sy + 8, 4, 1);
    R(ctx, hilt, 14, sy + 9, 1, 2);
    // skull
    const hy = 1 + bob;
    R(ctx, ink, 4, hy, 8, 7);
    R(ctx, bone, 5, hy + 1, 6, 4);
    R(ctx, shade, 10, hy + 1, 1, 4);
    R(ctx, bone, 5, hy + 5, 6, 2);
    R(ctx, ink, 5, hy + 2, 2, 2); R(ctx, ink, 9, hy + 2, 2, 2);
    R(ctx, eye, 6, hy + 3, 1, 1); R(ctx, eye, 9, hy + 3, 1, 1);
    R(ctx, ink, 7, hy + 4, 2, 1);
    R(ctx, dark, 6, hy + 6, 1, 1); R(ctx, dark, 8, hy + 6, 1, 1);
    if (f === 3) R(ctx, ink, 5, hy + 5, 6, 1);
  }

  function drawMoblin(ctx, f) {
    const ink = '#171225', fur = '#7a4eb8', furD = '#4b2b78', furL = '#aa88df';
    const snout = '#e6a2a2', tusk = '#f8f0dc', eye = '#ffd34d';
    const armor = '#b5662f', armorD = '#733c1a', armorL = '#e99b54', gold = '#f4c84e';
    const blade = '#e9f1f9', bladeD = '#9aadc2', hilt = '#f0c24f', boot = '#34203d';
    const bob = f === 1 || f === 3 ? -1 : 0;
    const sway = [0, -1, 1, 0][f];
    const liftL = f === 2, liftR = f === 1;
    // tail
    R(ctx, ink, 1, 10 + bob, 3, 2); R(ctx, furD, 2, 10 + bob, 2, 1);
    // legs
    R(ctx, ink, 4, liftL ? 14 : 13, 4, 3); R(ctx, fur, 4, liftL ? 14 : 13, 3, 2);
    R(ctx, ink, 9, liftR ? 14 : 13, 4, 3); R(ctx, fur, 9, liftR ? 14 : 13, 3, 2);
    // chest armor
    R(ctx, ink, 4, 8 + bob, 8, 6);
    R(ctx, armor, 5, 9 + bob, 6, 3);
    R(ctx, armorL, 5, 9 + bob, 2, 1);
    R(ctx, armorD, 5, 12 + bob, 6, 1);
    R(ctx, gold, 7, 10 + bob, 2, 2);
    // left arm
    R(ctx, ink, 2, 9 + bob, 3, 4); R(ctx, fur, 2, 10 + bob, 2, 2); R(ctx, ink, 2, 12 + bob, 2, 1);
    // right arm and cleaver sword
    R(ctx, ink, 11, 8 + bob, 3, 3); R(ctx, fur, 11, 9 + bob, 2, 2);
    const sy = 1 + bob + sway;
    R(ctx, ink, 12, sy + 2, 4, 7);
    R(ctx, blade, 13, sy + 3, 3, 5);
    R(ctx, bladeD, 15, sy + 3, 1, 5);
    R(ctx, hilt, 11, sy + 8, 4, 1);
    R(ctx, boot, 13, sy + 9, 1, 2);
    // ears
    const hy = 1 + bob;
    R(ctx, ink, 2, hy + 1, 3, 3); R(ctx, furL, 2, hy + 1, 2, 2);
    R(ctx, ink, 11, hy + 1, 3, 3); R(ctx, furL, 12, hy + 1, 2, 2);
    // head
    R(ctx, ink, 4, hy, 8, 7);
    R(ctx, fur, 5, hy + 1, 6, 5);
    R(ctx, furL, 5, hy + 1, 3, 1);
    R(ctx, furD, 10, hy + 1, 1, 5);
    R(ctx, furD, 5, hy + 2, 2, 1); R(ctx, furD, 9, hy + 2, 2, 1);
    R(ctx, eye, 5, hy + 3, 2, 2); R(ctx, eye, 9, hy + 3, 2, 2);
    R(ctx, ink, 6, hy + 4, 1, 1); R(ctx, ink, 9, hy + 4, 1, 1);
    // snout and tusks
    R(ctx, ink, 5, hy + 5, 6, 4);
    R(ctx, snout, 6, hy + 5, 4, 3);
    R(ctx, ink, 6, hy + 6, 1, 1); R(ctx, ink, 9, hy + 6, 1, 1);
    R(ctx, tusk, 5, hy + 6, 1, 2); R(ctx, tusk, 10, hy + 6, 1, 2);
    R(ctx, furD, 7, hy + 8, 2, 1);
  }

  function drawOctorok(ctx, f) {
    const ink = '#1a1121', red = '#d84b3c', redD = '#8d2a26', redL = '#ff8a6b';
    const belly = '#f5c9a4', snout = '#ffcf6b', snoutD = '#a86a2a';
    const white = '#f8f4ff', pupil = '#1a1121';
    const bob = [0, -1, 0, 0][f];
    const dx = [0, 1, 0, -1][f];
    const dy = [1, 0, -1, 0][f];
    // tentacles
    R(ctx, ink, 1 + dx, 11, 4, 4); R(ctx, redD, 2 + dx, 12, 2, 2); R(ctx, red, 2 + dx, 12, 1, 1);
    R(ctx, ink, 11 - dx, 11, 4, 4); R(ctx, redD, 12 - dx, 12, 2, 2); R(ctx, red, 13 - dx, 12, 1, 1);
    R(ctx, ink, 4 + dy, 13, 3, 3); R(ctx, redD, 5 + dy, 13, 1, 2);
    R(ctx, ink, 9 - dy, 13, 3, 3); R(ctx, redD, 10 - dy, 13, 1, 2);
    // bulb body
    R(ctx, ink, 3, 3 + bob, 10, 9);
    R(ctx, red, 4, 4 + bob, 8, 7);
    R(ctx, redL, 4, 4 + bob, 3, 2);
    R(ctx, redD, 10, 5 + bob, 2, 5);
    R(ctx, redD, 5, 9 + bob, 2, 1);
    R(ctx, belly, 6, 8 + bob, 4, 2);
    // eyes
    R(ctx, white, 4, 5 + bob, 2, 2); R(ctx, white, 10, 5 + bob, 2, 2);
    R(ctx, pupil, 5, 6 + bob, 1, 1); R(ctx, pupil, 10, 6 + bob, 1, 1);
    R(ctx, redD, 4, 4 + bob, 2, 1); R(ctx, redD, 10, 4 + bob, 2, 1);
    // snout
    const so = [0, 1, 0, 1][f];
    R(ctx, ink, 6, 10 + bob + so, 4, 4);
    R(ctx, snout, 7, 11 + bob + so, 2, 2);
    R(ctx, snoutD, 7, 13 + bob + so, 2, 1);
    if (f === 1) R(ctx, red, 3, 4 + bob, 1, 2);
  }

  function drawWizzrobe(ctx, f) {
    const ink = '#10101f', robe = '#3553b8', robeD = '#203478', robeL = '#6f8fe8';
    const trim = '#ffd24a', face = '#17142b', eye = '#7df9ff', orb = '#42d8f5', orbL = '#e9ffff';
    const staff = '#8a5a2b', staffL = '#c99555';
    const bob = f === 1 || f === 3 ? -1 : 0;
    const bigOrb = f === 1 || f === 3;
    const flick = f === 1 || f === 3;
    const tail = [0, 1, -1, 0][f];
    // pointed hood
    const hy = 1 + bob;
    R(ctx, ink, 2, hy + 1, 4, 2);
    R(ctx, ink, 4, hy, 3, 2);
    R(ctx, ink, 4, hy + 2, 8, 6);
    R(ctx, robe, 3, hy + 1, 3, 1);
    R(ctx, robe, 5, hy + 2, 6, 3);
    R(ctx, robeL, 5, hy + 2, 3, 1);
    R(ctx, robeD, 4, hy + 4, 8, 1);
    // face opening
    R(ctx, face, 5, hy + 5, 6, 2);
    R(ctx, eye, 6, hy + 5, 1, 1); R(ctx, eye, 9, hy + 5, 1, 1);
    if (flick) { R(ctx, orbL, 9, hy + 5, 1, 1); }
    // robe body
    R(ctx, ink, 4, 8 + bob, 8, 6);
    R(ctx, robe, 5, 8 + bob, 6, 5);
    R(ctx, robeL, 5, 8 + bob, 2, 2);
    R(ctx, robeD, 10, 9 + bob, 1, 4);
    R(ctx, trim, 7, 9 + bob, 1, 5);
    R(ctx, ink, 3, 12 + bob, 10, 2);
    R(ctx, robe, 4, 12 + bob, 8, 1);
    R(ctx, trim, 5, 12 + bob, 1, 1); R(ctx, trim, 8, 12 + bob, 1, 1); R(ctx, trim, 10, 12 + bob, 1, 1);
    // ghostly hem strips
    R(ctx, ink, 4 + tail, 14 + bob, 2, 1); R(ctx, robeD, 4 + tail, 14 + bob, 1, 1);
    R(ctx, ink, 7 - tail, 14 + bob, 2, 1); R(ctx, robeD, 7 - tail, 14 + bob, 1, 1);
    R(ctx, ink, 10 + tail, 14 + bob, 2, 1); R(ctx, robeD, 10 + tail, 14 + bob, 1, 1);
    // sleeves
    R(ctx, ink, 2, 8 + bob, 3, 3); R(ctx, robe, 2, 9 + bob, 2, 2);
    R(ctx, ink, 11, 8 + bob, 3, 3); R(ctx, robe, 11, 9 + bob, 2, 2);
    // staff + pulsing orb
    const oy = 1 + bob;
    if (bigOrb) {
      R(ctx, ink, 13, oy, 2, 4); R(ctx, ink, 12, oy + 1, 4, 2);
      R(ctx, orb, 13, oy + 1, 2, 2); R(ctx, orb, 13, oy, 2, 1); R(ctx, orb, 12, oy + 1, 1, 2);
      R(ctx, orbL, 13, oy + 1, 2, 2);
    } else {
      R(ctx, ink, 13, oy + 1, 2, 2);
      R(ctx, orb, 13, oy + 1, 2, 2);
      R(ctx, orbL, 13, oy + 1, 1, 1);
    }
    R(ctx, ink, 13, oy + 4, 2, 16 - (oy + 4));
    R(ctx, staff, 13, oy + 4, 1, 15 - (oy + 4));
    R(ctx, staffL, 13, oy + 4, 1, 2);
  }

  /* --------------------------------------------------------------- bosses */
  function drawIronknight(ctx, f) {
    const ink = '#110d1c', armor = '#8c98b3', armorD = '#4b566e', armorL = '#d8e1f0';
    const cape = '#8a1f31', capeD = '#571222', plume = '#f04b3c', gold = '#f4c84e';
    const visor = '#12101c', eye = '#ff6a45', blade = '#f2f7ff', bladeD = '#a9b9d0', leather = '#5b3a2a';
    const sway = [0, -1, 1, 0][f];
    const pw = [0, -1, 1, 0][f];
    const liftL = f === 1, liftR = f === 2;
    // flowing cape
    R(ctx, ink, 2, 8, 12, 7);
    R(ctx, capeD, 3, 8, 10, 6);
    R(ctx, cape, 3, 8, 9, 4);
    if (f === 1) { R(ctx, ink, 1, 11, 2, 4); R(ctx, cape, 2, 11, 1, 3); }
    else if (f === 2) { R(ctx, ink, 13, 11, 2, 4); R(ctx, cape, 13, 11, 1, 3); }
    else { R(ctx, ink, 2, 14, 2, 1); R(ctx, ink, 12, 14, 2, 1); }
    // greaves
    const ly = liftL ? 14 : 13, ry = liftR ? 14 : 13;
    R(ctx, ink, 4, ly - 1, 4, 16 - (ly - 1)); R(ctx, armorD, 5, ly, 2, 15 - ly); R(ctx, armorL, 5, ly, 1, 1);
    R(ctx, ink, 9, ry - 1, 4, 16 - (ry - 1)); R(ctx, armorD, 10, ry, 2, 15 - ry); R(ctx, armorL, 10, ry, 1, 1);
    // cuirass
    R(ctx, ink, 4, 8, 8, 6);
    R(ctx, armor, 5, 8, 6, 4);
    R(ctx, armorL, 5, 8, 3, 1);
    R(ctx, armorD, 5, 11, 6, 1);
    R(ctx, gold, 7, 9, 2, 2);
    R(ctx, armorD, 5, 12, 6, 1);
    R(ctx, gold, 5, 12, 2, 1); R(ctx, gold, 9, 12, 2, 1);
    // pauldrons
    R(ctx, ink, 1, 8, 4, 3); R(ctx, armor, 2, 8, 2, 2); R(ctx, armorL, 2, 8, 1, 1); R(ctx, gold, 2, 9, 2, 1);
    R(ctx, ink, 11, 8, 4, 3); R(ctx, armor, 12, 8, 2, 2); R(ctx, armorL, 12, 8, 1, 1); R(ctx, gold, 12, 9, 2, 1);
    // left gauntlet
    R(ctx, ink, 1, 11, 3, 3); R(ctx, armorD, 1, 11, 2, 2); R(ctx, armor, 2, 11, 1, 1);
    // right arm and greatsword
    R(ctx, ink, 11, 10, 3, 3); R(ctx, armorD, 11, 10, 2, 2);
    const sy = 1 + sway;
    R(ctx, ink, 12, sy + 1, 4, 9);
    R(ctx, blade, 14, sy + 2, 2, 7);
    R(ctx, bladeD, 15, sy + 2, 1, 7);
    R(ctx, blade, 13, sy + 2, 1, 1);
    R(ctx, gold, 12, sy + 9, 4, 1);
    R(ctx, leather, 13, sy + 10, 2, 2);
    // horns
    R(ctx, ink, 1, 1, 3, 2); R(ctx, gold, 1, 2, 2, 1);
    R(ctx, ink, 12, 1, 3, 2); R(ctx, gold, 13, 2, 2, 1);
    R(ctx, ink, 0, 3, 2, 2); R(ctx, gold, 1, 3, 1, 1);
    R(ctx, ink, 14, 3, 2, 2); R(ctx, gold, 14, 3, 1, 1);
    // plume
    R(ctx, ink, 6 + pw, 0, 4, 1); R(ctx, plume, 7 + pw, 0, 2, 1);
    R(ctx, ink, 4 + pw, 1, 4, 1); R(ctx, plume, 5 + pw, 1, 3, 1);
    // helmet dome
    R(ctx, ink, 3, 1, 10, 7);
    R(ctx, armor, 4, 2, 8, 5);
    R(ctx, armorL, 5, 2, 4, 1);
    R(ctx, armorD, 10, 2, 2, 5);
    // T-visor
    R(ctx, visor, 4, 4, 8, 2);
    R(ctx, visor, 7, 5, 2, 3);
    if (f === 3) {
      R(ctx, eye, 5, 4, 2, 2); R(ctx, eye, 9, 4, 2, 2);
      R(ctx, gold, 5, 4, 1, 1); R(ctx, gold, 9, 4, 1, 1);
    } else {
      R(ctx, eye, 5, 5, 2, 1); R(ctx, eye, 9, 5, 2, 1);
    }
    R(ctx, gold, 4, 3, 8, 1);
    R(ctx, armor, 4, 6, 1, 1); R(ctx, armor, 11, 6, 1, 1);
  }

  function flameTip(ctx, cx, top) {
    const ink = '#190a14', flame = '#ff8a2e', flameL = '#ffe66b';
    // outer silhouette
    R(ctx, ink, cx - 1, top, 3, 1);
    R(ctx, ink, cx - 2, top + 1, 5, 2);
    R(ctx, ink, cx - 3, top + 3, 7, 2);
    // fire inside
    R(ctx, flame, cx - 1, top + 1, 3, 2);
    R(ctx, flame, cx - 2, top + 3, 5, 1);
    R(ctx, flameL, cx - 1, top + 1, 1, 1);
    R(ctx, flameL, cx, top + 2, 1, 1);
    R(ctx, flameL, cx - 1, top + 3, 2, 1);
  }

  function drawEmberwarlock(ctx, f) {
    const ink = '#150b18', robe = '#7a1f2e', robeD = '#4a1020', robeL = '#c2332f';
    const trim = '#ffd24a', flame = '#ff8a2e', flameL = '#ffe66b', face = '#1a0c1a', eye = '#ffe66b';
    const orb = '#ff7a1e', orbL = '#fff2a8', gold = '#f4c84e';
    const bob = f === 1 || f === 3 ? -1 : 0;
    const eyeShift = f === 1 || f === 3;
    // robe silhouette
    R(ctx, ink, 4, 8 + bob, 8, 5);
    R(ctx, ink, 3, 11 + bob, 10, 3);
    R(ctx, robe, 5, 8 + bob, 6, 4);
    R(ctx, robeL, 5, 8 + bob, 2, 2);
    R(ctx, robeD, 10, 9 + bob, 1, 3);
    R(ctx, robe, 4, 12 + bob, 8, 1);
    R(ctx, trim, 7, 9 + bob, 2, 4);
    R(ctx, trim, 5, 12 + bob, 1, 1); R(ctx, trim, 9, 12 + bob, 1, 1);
    // sleeves
    R(ctx, ink, 1, 8 + bob, 3, 4); R(ctx, robe, 2, 9 + bob, 2, 2);
    R(ctx, ink, 12, 8 + bob, 3, 4); R(ctx, robe, 12, 9 + bob, 2, 2);
    // pulsing fire orb held on the left
    const oy = 6 + bob - (eyeShift ? 1 : 0);
    R(ctx, ink, 0, oy, 4, 4);
    R(ctx, orb, 1, oy + 1, 2, 2);
    R(ctx, orbL, 1, oy + 1, 1, 1);
    if (eyeShift) R(ctx, orb, 2, oy, 1, 1);
    // crown + hood
    const hy = 1 + bob;
    R(ctx, ink, 2, hy, 2, 2); R(ctx, gold, 2, hy + 1, 1, 1);
    R(ctx, ink, 12, hy, 2, 2); R(ctx, gold, 13, hy + 1, 1, 1);
    R(ctx, ink, 4, hy + 1, 8, 3);
    R(ctx, gold, 5, hy + 2, 6, 1);
    R(ctx, flame, 7, hy + 2, 2, 1);
    R(ctx, gold, 5, hy + 1, 1, 1); R(ctx, gold, 7, hy + 1, 2, 1); R(ctx, gold, 10, hy + 1, 1, 1);
    R(ctx, ink, 4, hy + 3, 8, 5);
    R(ctx, robe, 5, hy + 4, 6, 4);
    R(ctx, robeL, 5, hy + 4, 2, 1);
    R(ctx, face, 6, hy + 4, 4, 3);
    if (eyeShift) {
      R(ctx, eye, 6, hy + 5, 2, 1); R(ctx, eye, 9, hy + 5, 1, 1);
      R(ctx, orbL, 6, hy + 5, 1, 1);
    } else {
      R(ctx, eye, 6, hy + 5, 1, 1); R(ctx, eye, 9, hy + 5, 1, 1);
      R(ctx, eye, 8, hy + 6, 1, 1);
    }
    // living flame base
    const tops = [
      [11, 10, 11],
      [10, 11, 9],
      [11, 9, 11],
      [10, 11, 10]
    ][f];
    flameTip(ctx, 3, tops[0]);
    flameTip(ctx, 8, tops[1]);
    flameTip(ctx, 12, tops[2]);
  }

  const enemyDrawers = {
    stalfos: drawStalfos,
    moblin: drawMoblin,
    octorok: drawOctorok,
    wizzrobe: drawWizzrobe,
    ironknight: drawIronknight,
    emberwarlock: drawEmberwarlock
  };

  /* ----------------------------------------------------------------- NPCs */
  function npcCommonArms(ctx, p, bob, y) {
    R(ctx, p.ink, 2, y, 3, 5); R(ctx, p.robeD, 2, y + 1, 2, 3);
    R(ctx, p.ink, 11, y, 3, 5); R(ctx, p.robeD, 12, y + 1, 2, 3);
  }

  function drawNpcElder(ctx, f) {
    const p = { ink: '#171326', robe: '#e8dcc0', robeD: '#b9a57e', trim: '#8b5a2b', skin: '#f0c090', shade: '#c78f62', hair: '#f4f1ea', hairD: '#c9c3b2', staff: '#6b4423' };
    const bob = f === 1 ? -1 : 0;
    // robe
    R(ctx, p.ink, 4, 7 + bob, 8, 9);
    R(ctx, p.robe, 5, 8 + bob, 6, 6 + bob);
    R(ctx, p.robe, 5, 14, 6, 1);
    R(ctx, p.robeD, 5, 8 + bob, 2, 4);
    R(ctx, p.trim, 7, 8 + bob, 2, 6);
    R(ctx, p.robeD, 5, 13, 6, 1);
    // staff
    R(ctx, p.ink, 13, 2, 2, 14); R(ctx, p.staff, 13, 3, 1, 12);
    R(ctx, p.ink, 12, 1, 3, 2); R(ctx, '#ffd24a', 12, 1, 2, 1);
    // arms
    npcCommonArms(ctx, p, bob, 8 + bob);
    R(ctx, p.skin, 3, 12 + bob, 2, 2); R(ctx, p.skin, 11, 12 + bob, 2, 2);
    // head
    const hy = 1 + bob;
    R(ctx, p.ink, 4, hy + 1, 8, 7);
    R(ctx, p.skin, 5, hy + 3, 6, 3);
    R(ctx, p.shade, 5, hy + 5, 6, 1);
    R(ctx, p.hair, 5, hy + 1, 6, 2);
    R(ctx, p.hair, 4, hy + 2, 1, 4); R(ctx, p.hair, 11, hy + 2, 1, 4);
    R(ctx, p.ink, 6, hy + 4, 1, 1); R(ctx, p.ink, 9, hy + 4, 1, 1);
    R(ctx, p.shade, 7, hy + 5, 2, 1);
    // long beard
    R(ctx, p.hair, 4, hy + 5, 8, 3);
    R(ctx, p.hair, 5, hy + 8, 6, 2);
    R(ctx, p.hairD, 6, hy + 9, 4, 1);
    R(ctx, p.shade, 5, hy + 7, 1, 1);
  }

  function drawNpcChild(ctx, f) {
    const p = { ink: '#171326', tunic: '#35b5a5', tunicD: '#1c7a70', tunicL: '#86efe0', skin: '#f5c795', shade: '#cc9465', hair: '#e78f3f', hairD: '#a65c22', boot: '#6a4223' };
    const hop = f === 1 || f === 3 ? -1 : 0;
    // legs
    R(ctx, p.ink, 5, 13 + hop, 3, 3); R(ctx, p.boot, 5, 14 + hop, 2, 2);
    R(ctx, p.ink, 9, 13 + hop, 3, 3); R(ctx, p.boot, 9, 14 + hop, 2, 2);
    // body
    R(ctx, p.ink, 5, 9 + hop, 7, 5);
    R(ctx, p.tunic, 6, 9 + hop, 5, 4);
    R(ctx, p.tunicL, 6, 9 + hop, 2, 1);
    R(ctx, p.tunicD, 6, 12 + hop, 5, 1);
    // arms
    R(ctx, p.ink, 3, 9 + hop, 2, 4); R(ctx, p.tunic, 3, 10 + hop, 2, 2); R(ctx, p.skin, 3, 12 + hop, 2, 1);
    R(ctx, p.ink, 12, 9 + hop, 2, 4); R(ctx, p.tunic, 12, 10 + hop, 2, 2); R(ctx, p.skin, 12, 12 + hop, 2, 1);
    // oversized head
    const hy = 2 + hop;
    R(ctx, p.ink, 4, hy + 1, 8, 7);
    R(ctx, p.hair, 5, hy, 6, 3);
    R(ctx, p.hairD, 4, hy + 2, 2, 3); R(ctx, p.hairD, 10, hy + 1, 2, 4);
    R(ctx, p.skin, 5, hy + 3, 6, 4);
    R(ctx, p.shade, 5, hy + 6, 6, 1);
    R(ctx, p.ink, 6, hy + 4, 1, 2); R(ctx, p.ink, 9, hy + 4, 1, 2);
    R(ctx, p.hairD, 6, hy + 7, 4, 1);
    R(ctx, p.hair, 7, hy - 1, 2, 1);
  }

  function drawNpcScholar(ctx, f) {
    const p = { ink: '#171326', robe: '#7a4fb8', robeD: '#4b2b78', robeL: '#b18ee6', trim: '#ffcf4a', skin: '#f0c090', shade: '#c78f62', hair: '#3b2a20', book: '#8a4b2a', pages: '#f3e4b5' };
    const bob = f === 1 ? -1 : 0;
    R(ctx, p.ink, 4, 7 + bob, 8, 9);
    R(ctx, p.robe, 5, 8 + bob, 6, 7);
    R(ctx, p.robeL, 5, 8 + bob, 2, 3);
    R(ctx, p.robeD, 5, 14, 6, 1);
    R(ctx, p.trim, 4, 12 + bob, 8, 1);
    npcCommonArms(ctx, p, bob, 8 + bob);
    // spell book
    R(ctx, p.ink, 5, 10 + bob, 7, 4);
    R(ctx, p.book, 6, 10 + bob, 5, 3);
    R(ctx, p.pages, 6, 11 + bob, 5, 1);
    R(ctx, p.ink, 8, 10 + bob, 1, 3);
    R(ctx, p.skin, 4, 11 + bob, 2, 2); R(ctx, p.skin, 11, 11 + bob, 2, 2);
    // head
    const hy = 1 + bob;
    R(ctx, p.ink, 4, hy + 1, 8, 6);
    R(ctx, p.hair, 5, hy, 7, 2);
    R(ctx, p.hair, 4, hy + 1, 2, 4); R(ctx, p.hair, 11, hy + 1, 1, 4);
    R(ctx, p.skin, 5, hy + 3, 6, 3);
    R(ctx, p.shade, 5, hy + 5, 6, 1);
    // spectacles
    R(ctx, p.ink, 5, hy + 4, 2, 2); R(ctx, p.ink, 9, hy + 4, 2, 2); R(ctx, p.ink, 7, hy + 4, 2, 1);
    R(ctx, p.robeL, 6, hy + 4, 1, 1); R(ctx, p.robeL, 9, hy + 4, 1, 1);
    R(ctx, p.shade, 7, hy + 6, 2, 1);
  }

  function drawNpcGuard(ctx, f) {
    const p = { ink: '#171326', tunic: '#c53b45', tunicD: '#7d1f2c', tunicL: '#f07a80', skin: '#f0c090', shade: '#c78f62', armor: '#aab7cc', armorD: '#5e6b82', armorL: '#e3ebf7', gold: '#f4c84e', staff: '#8a5a2b', blade: '#e9f2fb' };
    const bob = f === 1 ? -1 : 0;
    // legs
    R(ctx, p.ink, 5, 13 + bob, 3, 3); R(ctx, p.armorD, 5, 13 + bob, 2, 2);
    R(ctx, p.ink, 9, 13 + bob, 3, 3); R(ctx, p.armorD, 9, 13 + bob, 2, 2);
    // tunic
    R(ctx, p.ink, 4, 8 + bob, 8, 6);
    R(ctx, p.tunic, 5, 8 + bob, 6, 4);
    R(ctx, p.tunicL, 5, 8 + bob, 2, 1);
    R(ctx, p.armor, 4, 10 + bob, 8, 1);
    R(ctx, p.gold, 7, 10 + bob, 2, 1);
    R(ctx, p.tunicD, 5, 12 + bob, 6, 1);
    // arms
    R(ctx, p.ink, 2, 8 + bob, 3, 4); R(ctx, p.armor, 2, 9 + bob, 2, 2);
    R(ctx, p.ink, 11, 8 + bob, 3, 4); R(ctx, p.armor, 12, 9 + bob, 2, 2);
    // spear
    R(ctx, p.ink, 13, 2, 2, 14); R(ctx, p.staff, 13, 3, 1, 12);
    R(ctx, p.blade, 13, 0, 2, 3); R(ctx, p.armorL, 13, 0, 1, 2);
    R(ctx, p.gold, 12, 3, 3, 1);
    // helmeted head
    const hy = 1 + bob;
    R(ctx, p.ink, 4, hy + 1, 8, 7);
    R(ctx, p.armor, 5, hy + 2, 6, 4);
    R(ctx, p.armorL, 5, hy + 2, 3, 1);
    R(ctx, p.armorD, 10, hy + 2, 1, 4);
    R(ctx, p.skin, 5, hy + 4, 6, 3);
    R(ctx, p.shade, 5, hy + 6, 6, 1);
    R(ctx, p.ink, 6, hy + 5, 1, 1); R(ctx, p.ink, 9, hy + 5, 1, 1);
    R(ctx, p.armorD, 7, hy + 4, 2, 3);
    R(ctx, p.gold, 6, hy + 1, 4, 1);
    R(ctx, p.armor, 4, hy + 2, 1, 4); R(ctx, p.armor, 11, hy + 2, 1, 4);
  }

  const npcDrawers = {
    elder: drawNpcElder,
    child: drawNpcChild,
    scholar: drawNpcScholar,
    guard: drawNpcGuard
  };

  function drawNpc(ctx, kind, frame) {
    (npcDrawers[kind] || drawNpcElder)(ctx, ((frame | 0) % 4 + 4) % 4);
  }

  /* ------------------------------------------------------------ dispatch */
  const frameCache = new Map();

  function drawKind(ctx, kind, frame, opts) {
    if (kind.indexOf('hero:') === 0) {
      drawHero(ctx, frame, kind.slice(5), opts);
    } else if (kind.indexOf('npc:') === 0) {
      drawNpc(ctx, kind.slice(4), frame);
    } else if (enemyDrawers[kind]) {
      enemyDrawers[kind](ctx, frame);
    }
  }

  function getFrame(kind, frame, opts) {
    opts = opts || {};
    const scale = opts.scale || 1;
    const flip = opts.flip ? 1 : 0;
    const key = kind + '|' + (frame | 0) + '|' + scale + '|' + flip;
    let c = frameCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 16 * scale; c.height = 16 * scale;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.scale(scale, scale);
      if (flip) { g.translate(16, 0); g.scale(-1, 1); }
      drawKind(g, kind, frame, opts);
      frameCache.set(key, c);
    }
    return c;
  }

  /* Raised shield overlay, drawn in the hero's own 16x16 space. */
  function drawShieldRaised(ctx, dir) {
    let x, y, w, h;
    if (dir === 'up') { x = 3; y = 0; w = 10; h = 6; }
    else if (dir === 'left') { x = 0; y = 3; w = 6; h = 10; }
    else if (dir === 'right') { x = 10; y = 3; w = 6; h = 10; }
    else { x = 3; y = 9; w = 10; h = 6; }
    R(ctx, HP.ink, x, y, w, h);
    R(ctx, HP.shield, x + 1, y + 1, w - 2, h - 2);
    R(ctx, HP.shieldL, x + 1, y + 1, w - 2, 2);
    R(ctx, HP.shieldD, x + 1, y + h - 2, w - 2, 1);
    R(ctx, HP.trim, x + (w >> 1) - 1, y + (h >> 1) - 1, 2, 2);
    R(ctx, HP.ink, x, y, 1, 1); R(ctx, HP.ink, x + w - 1, y, 1, 1);
  }

  /* Draws a kind, centered and scaled into an arbitrary canvas (gallery). */
  function drawToCanvas(canvas, kind, frame, opts) {
    opts = opts || {};
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const fr = getFrame(kind, frame, { scale: opts.scale || 1, flip: !!opts.flip });
    const sx = Math.floor((canvas.width - fr.width) / 2);
    const sy = Math.floor((canvas.height - fr.height) / 2);
    g.drawImage(fr, sx, sy);
  }

  SGB.Sprites = {
    drawHero: drawHero,
    drawNpc: drawNpc,
    drawEnemy: (ctx, kind, frame) => { (enemyDrawers[kind] || drawStalfos)(ctx, frame | 0); },
    getFrame: getFrame,
    drawToCanvas: drawToCanvas,
    drawShieldRaised: drawShieldRaised,
    hasEnemy: (kind) => !!enemyDrawers[kind],
    hasNpc: (kind) => !!npcDrawers[kind],
    heroColors: HP
  };
})();

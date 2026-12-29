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

  function drawBat(ctx, f) {
    const ink = '#15111f', wing = '#4a2a72', wingD = '#2e1a48', wingL = '#8a5cc4';
    const body = '#3b2558', belly = '#6b4b98', eye = '#ffd34d', fang = '#f8f0dc';
    const fr = ((f | 0) % 4 + 4) % 4;
    const shapes = [
      [[2, 2, 4], [3, 1, 5], [4, 0, 5], [5, 0, 5], [6, 1, 5], [7, 2, 5]],
      [[3, 1, 4], [4, 0, 5], [5, 0, 5], [6, 0, 5], [7, 1, 5], [8, 2, 5]],
      [[4, 1, 4], [5, 0, 5], [6, 0, 5], [7, 0, 5], [8, 0, 5], [9, 1, 5], [10, 2, 4]],
      [[4, 2, 4], [5, 1, 5], [6, 0, 5], [7, 0, 5], [8, 0, 5], [9, 1, 5]]
    ];
    const rows = shapes[fr];
    for (const side of [-1, 1]) {
      for (const [y, x0, x1] of rows) {
        const rx0 = side < 0 ? x0 : 15 - x1;
        R(ctx, ink, rx0, y, x1 - x0 + 1, 1);
      }
      for (let i = 1; i < rows.length - 1; i++) {
        const [y, x0, x1] = rows[i];
        const rx0 = side < 0 ? x0 + 1 : 16 - x1;
        const rx1 = side < 0 ? x1 - 1 : 14 - x0;
        if (rx1 >= rx0) R(ctx, wing, rx0, y, rx1 - rx0 + 1, 1);
      }
    }
    R(ctx, wingL, 2, rows[1][0], 1, 1);
    R(ctx, wingL, 13, rows[1][0], 1, 1);
    R(ctx, wingD, 1, rows[rows.length - 2][0], 1, 1);
    R(ctx, wingD, 14, rows[rows.length - 2][0], 1, 1);
    // ears
    R(ctx, ink, 5, 2, 2, 2); R(ctx, '#6b4b98', 5, 2, 1, 1);
    R(ctx, ink, 9, 2, 2, 2); R(ctx, '#6b4b98', 10, 2, 1, 1);
    // head and body
    R(ctx, ink, 5, 4, 6, 8);
    R(ctx, body, 6, 4, 4, 7);
    R(ctx, wingD, 6, 4, 1, 5);
    R(ctx, belly, 7, 8, 2, 3);
    // face
    R(ctx, ink, 5, 5, 2, 2); R(ctx, ink, 9, 5, 2, 2);
    R(ctx, eye, 6, 6, 1, 1); R(ctx, eye, 9, 6, 1, 1);
    R(ctx, fang, 6, 8, 1, 1); R(ctx, fang, 9, 8, 1, 1);
    R(ctx, ink, 7, 8, 2, 1);
    // feet
    R(ctx, ink, 6, 11, 2, 1); R(ctx, ink, 8, 11, 2, 1);
  }

  function drawArmoredKnight(ctx, f) {
    const ink = '#13101d', steel = '#9aa8c0', steelL = '#dfe8f5', steelD = '#556178';
    const gold = '#f4c84e', goldD = '#a87c1c', plume = '#c53b45', plumeD = '#7d1f2c';
    const visor = '#161224', eye = '#ffcf4a', blade = '#eef3fb', bladeD = '#9fb1c7', leather = '#5b3a2a';
    const fr = ((f | 0) % 4 + 4) % 4;
    const bob = fr === 1 || fr === 3 ? -1 : 0;
    const liftL = fr === 1, liftR = fr === 3;
    const sway = [0, -1, 1, 0][fr];
    // legs and sabatons
    const ly = liftL ? 14 : 13, ry = liftR ? 14 : 13;
    R(ctx, ink, 4, ly, 4, 16 - ly); R(ctx, steelD, 5, ly, 2, Math.max(1, 15 - ly)); R(ctx, steelL, 5, ly, 1, 1);
    R(ctx, ink, 8, ry, 4, 16 - ry); R(ctx, steelD, 9, ry, 2, Math.max(1, 15 - ry)); R(ctx, steelL, 9, ry, 1, 1);
    // cuirass
    R(ctx, ink, 4, 7 + bob, 8, 6);
    R(ctx, steel, 5, 8 + bob, 6, 4);
    R(ctx, steelL, 5, 8 + bob, 3, 1);
    R(ctx, steelD, 9, 9 + bob, 2, 3);
    R(ctx, gold, 7, 9 + bob, 2, 2);
    R(ctx, leather, 5, 12 + bob, 6, 1);
    R(ctx, gold, 5, 12 + bob, 2, 1); R(ctx, gold, 9, 12 + bob, 2, 1);
    // pauldrons
    R(ctx, ink, 1, 7 + bob, 4, 3); R(ctx, steel, 2, 7 + bob, 2, 2); R(ctx, steelL, 2, 7 + bob, 1, 1); R(ctx, gold, 2, 9 + bob, 2, 1);
    R(ctx, ink, 11, 7 + bob, 4, 3); R(ctx, steel, 12, 7 + bob, 2, 2); R(ctx, steelL, 12, 7 + bob, 1, 1); R(ctx, gold, 12, 9 + bob, 2, 1);
    // arms
    R(ctx, ink, 2, 10 + bob, 3, 4); R(ctx, steelD, 2, 10 + bob, 2, 3); R(ctx, steel, 3, 11 + bob, 1, 1);
    R(ctx, ink, 11, 10 + bob, 3, 4); R(ctx, steelD, 11, 10 + bob, 2, 3);
    // short sword
    R(ctx, ink, 13, 2 + bob + (sway < 0 ? -1 : 0), 3, 9);
    R(ctx, blade, 14, 3 + bob + (sway < 0 ? -1 : 0), 1, 6);
    R(ctx, bladeD, 15, 3 + bob + (sway < 0 ? -1 : 0), 1, 6);
    R(ctx, gold, 13, 11 + bob + (sway < 0 ? -1 : 0), 3, 1);
    R(ctx, leather, 14, 12 + bob + (sway < 0 ? -1 : 0), 1, 2);
    // helmet
    R(ctx, ink, 4, 2, 8, 6);
    R(ctx, steel, 5, 3, 6, 4);
    R(ctx, steelL, 5, 3, 3, 1);
    R(ctx, steelD, 9, 4, 2, 3);
    R(ctx, visor, 5, 5, 6, 2);
    if (fr === 3) { R(ctx, eye, 6, 5, 2, 1); R(ctx, eye, 9, 5, 1, 1); }
    else { R(ctx, eye, 6, 5, 1, 1); R(ctx, eye, 9, 5, 1, 1); }
    R(ctx, gold, 5, 3, 6, 1);
    R(ctx, goldD, 7, 2, 2, 1);
    // plume
    R(ctx, ink, 6 + sway, 1, 4, 2);
    R(ctx, plume, 7 + sway, 1, 2, 1);
    R(ctx, plumeD, 6 + sway, 2, 1, 1);
    R(ctx, plumeD, 10 + sway, 2, 1, 1);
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
    bat: drawBat,
    armoredknight: drawArmoredKnight,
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

  function drawNpcShopkeeper(ctx, f) {
    const p = { ink: '#171326', cap: '#2f8a77', capD: '#1a5c4f', capL: '#7fe0c8', hair: '#6b4423', hairD: '#442a12', skin: '#f0c090', shade: '#c78f62', tunic: '#d9a441', tunicD: '#8a5f1c', tunicL: '#ffe08a', apron: '#f3ead6', apronD: '#c9bca0', coin: '#ffcf4a', coinL: '#fff3a8', boot: '#5e3418' };
    const bob = f === 1 ? -1 : 0;
    // legs and boots
    R(ctx, p.ink, 5, 13, 3, 3); R(ctx, p.boot, 5, 14, 2, 2);
    R(ctx, p.ink, 9, 13, 3, 3); R(ctx, p.boot, 9, 14, 2, 2);
    // tunic and apron
    R(ctx, p.ink, 4, 7 + bob, 8, 7);
    R(ctx, p.tunicD, 5, 8 + bob, 6, 5);
    R(ctx, p.tunic, 6, 8 + bob, 4, 4);
    R(ctx, p.tunicL, 6, 8 + bob, 2, 2);
    R(ctx, p.apron, 6, 10 + bob, 4, 4);
    R(ctx, p.apronD, 6, 13 + bob, 4, 1);
    R(ctx, p.apronD, 9, 10 + bob, 1, 3);
    // arms and coin
    R(ctx, p.ink, 2, 8 + bob, 3, 5); R(ctx, p.tunicD, 3, 9 + bob, 2, 3);
    R(ctx, p.ink, 11, 8 + bob, 3, 5); R(ctx, p.tunicD, 12, 9 + bob, 2, 3);
    R(ctx, p.skin, 12, 11 + bob, 2, 2);
    R(ctx, p.ink, 12, 9 + bob, 3, 3);
    R(ctx, p.coin, 13, 9 + bob, 1, 1); R(ctx, p.coinL, 13, 10 + bob, 1, 1);
    // cap, hair and face
    const hy = 1 + bob;
    R(ctx, p.ink, 5, hy, 6, 1);
    R(ctx, p.ink, 4, hy + 1, 8, 5);
    R(ctx, p.cap, 5, hy + 1, 6, 2);
    R(ctx, p.capL, 6, hy + 1, 3, 1);
    R(ctx, p.capD, 4, hy + 3, 8, 1);
    R(ctx, p.skin, 5, hy + 4, 6, 3);
    R(ctx, p.shade, 5, hy + 6, 6, 1);
    R(ctx, p.ink, 6, hy + 4, 1, 2); R(ctx, p.ink, 9, hy + 4, 1, 2);
    R(ctx, p.hair, 4, hy + 4, 1, 2); R(ctx, p.hair, 11, hy + 4, 1, 2);
    R(ctx, p.hairD, 7, hy + 7, 2, 1);
  }

  const npcDrawers = {
    elder: drawNpcElder,
    child: drawNpcChild,
    scholar: drawNpcScholar,
    guard: drawNpcGuard,
    shopkeeper: drawNpcShopkeeper
  };

  function drawNpc(ctx, kind, frame) {
    (npcDrawers[kind] || drawNpcElder)(ctx, ((frame | 0) % 4 + 4) % 4);
  }

  /* ------------------------------------------------------- keys (pickups) */
  const KEY_PALETTES = {
    red: { base: '#e0473f', light: '#ff9a8a', dark: '#7a1c1c' },
    blue: { base: '#3f7ee8', light: '#9cc2ff', dark: '#1c3a82' },
    green: { base: '#3fbf68', light: '#9af5b2', dark: '#1a6b36' },
    yellow: { base: '#f0c43a', light: '#fff29a', dark: '#8a6512' }
  };
  function drawKeyIcon(ctx, color, frame) {
    const p = KEY_PALETTES[color] || KEY_PALETTES.yellow;
    const ink = '#171326', hole = '#0b0918';
    // ring
    R(ctx, ink, 5, 1, 6, 1);
    R(ctx, ink, 3, 2, 10, 1);
    R(ctx, ink, 2, 3, 2, 5);
    R(ctx, ink, 12, 3, 2, 5);
    R(ctx, ink, 3, 8, 10, 1);
    R(ctx, ink, 5, 9, 6, 1);
    R(ctx, p.base, 5, 2, 6, 1);
    R(ctx, p.base, 4, 3, 2, 5);
    R(ctx, p.base, 10, 3, 2, 5);
    R(ctx, p.base, 5, 8, 6, 1);
    R(ctx, p.light, 5, 2, 3, 1);
    R(ctx, p.light, 4, 3, 1, 3);
    R(ctx, p.dark, 4, 6, 2, 2);
    R(ctx, p.dark, 10, 6, 2, 2);
    R(ctx, p.dark, 9, 8, 2, 1);
    R(ctx, ink, 6, 4, 4, 3);
    R(ctx, hole, 7, 5, 2, 1);
    // shaft
    R(ctx, ink, 6, 10, 4, 5);
    R(ctx, p.base, 7, 10, 2, 4);
    R(ctx, p.light, 7, 10, 1, 3);
    R(ctx, p.dark, 8, 10, 1, 4);
    R(ctx, ink, 6, 14, 4, 1);
    // teeth
    R(ctx, ink, 9, 11, 5, 1);
    R(ctx, ink, 13, 11, 1, 3);
    R(ctx, ink, 9, 13, 5, 1);
    R(ctx, p.base, 10, 12, 3, 1);
    R(ctx, p.light, 10, 12, 1, 1);
    // glint
    if ((frame | 0) % 2 === 0) { R(ctx, p.light, 13, 2, 1, 1); R(ctx, p.light, 2, 11, 1, 1); }
    else { R(ctx, '#ffffff', 14, 1, 1, 1); R(ctx, p.light, 12, 9, 1, 1); }
  }
  function drawBossKeyItem(ctx, frame) {
    const f = ((frame | 0) % 2 + 2) % 2;
    const ink = '#1a1220', gold = '#ffcf4a', goldL = '#fff3a8', goldD = '#a06a14', gem = '#ff4d6d', gemL = '#ffd0d8';
    // ornate bow ring
    R(ctx, ink, 5, 1, 6, 1); R(ctx, ink, 3, 2, 2, 2); R(ctx, ink, 11, 2, 2, 2);
    R(ctx, ink, 2, 4, 2, 4); R(ctx, ink, 12, 4, 2, 4); R(ctx, ink, 3, 8, 2, 1); R(ctx, ink, 11, 8, 2, 1);
    R(ctx, gold, 5, 2, 6, 1); R(ctx, gold, 4, 3, 2, 2); R(ctx, gold, 10, 3, 2, 2);
    R(ctx, gold, 3, 5, 2, 3); R(ctx, gold, 11, 5, 2, 3);
    R(ctx, goldL, 5, 2, 3, 1); R(ctx, goldL, 4, 3, 1, 2); R(ctx, goldD, 11, 5, 1, 3);
    // crimson gem in the bow
    R(ctx, ink, 6, 4, 4, 3); R(ctx, gem, 7, 5, 2, 1); R(ctx, gemL, 7, 4, 1, 1); R(ctx, gold, 8, 5, 2, 1);
    // shaft and ornate teeth
    R(ctx, ink, 7, 9, 2, 6); R(ctx, gold, 7, 9, 1, 5); R(ctx, goldD, 8, 10, 1, 4);
    R(ctx, ink, 9, 9, 5, 1); R(ctx, ink, 9, 12, 5, 1); R(ctx, ink, 13, 10, 1, 3);
    R(ctx, gold, 9, 10, 3, 1); R(ctx, goldL, 9, 10, 2, 1); R(ctx, gold, 10, 13, 3, 1);
    if (f) { R(ctx, '#ffffff', 12, 2, 1, 1); R(ctx, goldL, 2, 10, 1, 1); }
    else { R(ctx, '#ffffff', 3, 2, 1, 1); R(ctx, goldL, 13, 9, 1, 1); }
  }
  let miniBossKeyCv = null;
  function getMiniBossKey() {
    if (miniBossKeyCv) return miniBossKeyCv;
    const c = document.createElement('canvas'); c.width = 12; c.height = 12;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const ink = '#171326', gold = '#ffcf4a', goldL = '#fff3a8', goldD = '#a06a14', gem = '#ff4d6d', gemL = '#ffd0d8';
    const F = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    F(ink, 2, 1, 5, 1); F(ink, 1, 2, 1, 5); F(ink, 2, 7, 1, 2); F(ink, 6, 2, 1, 2); F(ink, 6, 5, 1, 3);
    F(gold, 3, 2, 3, 1); F(gold, 2, 3, 1, 4); F(gold, 3, 6, 2, 1); F(goldL, 3, 2, 2, 1); F(gold, 5, 3, 1, 3);
    F(ink, 3, 3, 2, 2); F(gem, 4, 3, 1, 1); F(gemL, 3, 4, 1, 1);
    F(ink, 7, 4, 4, 1); F(ink, 7, 7, 4, 1); F(ink, 10, 4, 1, 4);
    F(gold, 7, 5, 3, 2); F(goldL, 7, 5, 2, 1); F(goldD, 9, 6, 1, 1);
    F(goldL, 10, 2, 1, 1);
    miniBossKeyCv = c;
    return c;
  }
  const miniKeyCache = new Map();
  function getMiniKey(color) {
    let c = miniKeyCache.get(color);
    if (c) return c;
    c = document.createElement('canvas'); c.width = 12; c.height = 12;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const p = KEY_PALETTES[color] || KEY_PALETTES.yellow;
    const ink = '#171326';
    const F = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    // ring / bow
    F(ink, 2, 3, 4, 1); F(ink, 1, 4, 1, 4); F(ink, 6, 4, 1, 4); F(ink, 2, 8, 4, 1);
    F(p.base, 2, 4, 4, 4);
    F(p.light, 2, 4, 2, 1); F(p.light, 2, 5, 1, 1);
    F(p.dark, 4, 7, 2, 1); F(p.dark, 5, 5, 1, 2);
    F(ink, 3, 5, 2, 2);
    // shaft pointing right
    F(ink, 7, 4, 5, 1); F(ink, 7, 7, 5, 1); F(ink, 11, 4, 1, 4);
    F(p.base, 7, 5, 4, 2);
    F(p.light, 7, 5, 3, 1);
    F(p.dark, 9, 6, 2, 1);
    // teeth
    F(ink, 8, 8, 2, 2); F(p.base, 8, 8, 1, 1);
    F(ink, 10, 8, 2, 2); F(p.light, 10, 8, 1, 1);
    miniKeyCache.set(color, c);
    return c;
  }

  /* ------------------------------------------------------------ rupees */
  const RUPEE_PALETTES = {
    green: { base: '#3fbf68', light: '#b8ffd0', dark: '#1a6b36' },
    blue: { base: '#3f7ee8', light: '#aad4ff', dark: '#1c3a82' },
    red: { base: '#e0473f', light: '#ffb0a6', dark: '#7a1c1c' }
  };
  function drawRupeeIcon(ctx, kind, frame) {
    const p = RUPEE_PALETTES[kind] || RUPEE_PALETTES.green;
    const ink = '#122018';
    const silhouette = [[2, 6, 9], [3, 5, 10], [4, 4, 11], [5, 3, 12], [6, 3, 12], [7, 3, 12], [8, 3, 12], [9, 3, 12], [10, 3, 12], [11, 4, 11], [12, 5, 10], [13, 6, 9]];
    for (const [y, x0, x1] of silhouette) R(ctx, ink, x0, y, x1 - x0 + 1, 1);
    const fill = [[3, 6, 9], [4, 5, 10], [5, 4, 11], [6, 4, 11], [7, 4, 11], [8, 4, 11], [9, 4, 11], [10, 4, 11], [11, 5, 10], [12, 6, 9]];
    for (const [y, x0, x1] of fill) R(ctx, p.base, x0, y, x1 - x0 + 1, 1);
    R(ctx, p.light, 5, 4, 3, 1); R(ctx, p.light, 4, 5, 2, 3); R(ctx, p.light, 5, 6, 1, 1);
    R(ctx, '#ffffff', 5, 4, 1, 1);
    R(ctx, p.dark, 10, 5, 1, 5); R(ctx, p.dark, 9, 10, 1, 1); R(ctx, p.dark, 9, 6, 1, 3);
    R(ctx, p.dark, 7, 5, 2, 1); R(ctx, p.dark, 7, 10, 2, 1);
    if ((frame | 0) % 2 === 0) { R(ctx, p.light, 11, 3, 1, 1); R(ctx, p.light, 4, 11, 1, 1); }
    else { R(ctx, '#ffffff', 12, 3, 1, 1); R(ctx, p.light, 11, 10, 1, 1); }
  }
  const miniRupeeCache = new Map();
  function getMiniRupee(kind) {
    let c = miniRupeeCache.get(kind);
    if (c) return c;
    c = document.createElement('canvas'); c.width = 9; c.height = 9;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const p = RUPEE_PALETTES[kind] || RUPEE_PALETTES.green;
    const ink = '#122018';
    const F = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    F(ink, 3, 0, 3, 1); F(ink, 2, 1, 5, 1); F(ink, 1, 2, 7, 1);
    F(ink, 0, 3, 9, 3);
    F(ink, 1, 6, 7, 1); F(ink, 2, 7, 5, 1); F(ink, 3, 8, 3, 1);
    F(p.base, 3, 1, 3, 1); F(p.base, 2, 2, 5, 1); F(p.base, 1, 3, 7, 3); F(p.base, 2, 6, 5, 1); F(p.base, 3, 7, 3, 1);
    F(p.light, 2, 2, 2, 1); F(p.light, 1, 3, 2, 2); F('#ffffff', 2, 2, 1, 1);
    F(p.dark, 6, 3, 1, 3); F(p.dark, 5, 6, 2, 1); F(p.dark, 4, 4, 1, 2);
    miniRupeeCache.set(kind, c);
    return c;
  }

  /* -------------------------------------------- shop & ware icons */
  const SHOP_HEART_ROWS = [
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
  function drawHeartItem(ctx, frame) {
    const pal = { O: '#4a1030', L: '#ffe1e6', R: '#ff4d6d', D: '#c92a4d' };
    for (let r = 0; r < SHOP_HEART_ROWS.length; r++) {
      const row = SHOP_HEART_ROWS[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row.charAt(c)];
        if (col) R(ctx, col, 1 + c, 2 + r, 1, 1);
      }
    }
    if ((frame | 0) % 2 === 0) R(ctx, '#ffffff', 13, 3, 1, 1); else R(ctx, '#ffe1e6', 2, 11, 1, 1);
  }
  function drawMapCharm(ctx, frame) {
    const ink = '#1c1424', paper = '#f0d9a0', paperL = '#fff2c8', paperD = '#b8965a', rollD = '#7a5228', ribbon = '#c53b45', gold = '#ffcf4a', goldL = '#fff3a8';
    R(ctx, ink, 2, 4, 12, 9);
    R(ctx, paper, 3, 5, 10, 7);
    R(ctx, paperL, 3, 5, 10, 1);
    R(ctx, paperD, 3, 10, 10, 2);
    R(ctx, ink, 1, 3, 14, 2); R(ctx, rollD, 2, 3, 12, 1);
    R(ctx, ink, 1, 12, 14, 2); R(ctx, rollD, 2, 13, 12, 1);
    R(ctx, paperD, 5, 8, 2, 1); R(ctx, paperD, 7, 7, 2, 1); R(ctx, paperD, 9, 6, 1, 1);
    R(ctx, gold, 7, 6, 2, 2); R(ctx, goldL, 7, 6, 1, 1);
    R(ctx, ribbon, 6, 13, 4, 2); R(ctx, '#ff9a8a', 7, 13, 1, 1);
    if ((frame | 0) % 2) R(ctx, '#ffffff', 12, 5, 1, 1); else R(ctx, goldL, 3, 6, 1, 1);
  }
  function drawCoinPurse(ctx, frame) {
    const ink = '#1a1420', leather = '#a5673a', leatherL = '#d99b62', leatherD = '#5e3418', gold = '#ffcf4a', goldL = '#fff3a8', gem = '#3fbf68', gemL = '#b8ffd0';
    R(ctx, ink, 4, 5, 8, 9);
    R(ctx, ink, 3, 7, 10, 5);
    R(ctx, leather, 5, 6, 6, 7);
    R(ctx, leather, 4, 8, 8, 3);
    R(ctx, leatherL, 5, 7, 2, 2);
    R(ctx, leatherL, 4, 8, 2, 1);
    R(ctx, leatherD, 9, 10, 3, 3);
    R(ctx, leatherD, 5, 12, 6, 1);
    R(ctx, ink, 5, 3, 6, 3);
    R(ctx, leather, 6, 4, 4, 2);
    R(ctx, gold, 5, 5, 6, 1); R(ctx, goldL, 6, 5, 2, 1);
    R(ctx, ink, 7, 8, 3, 3);
    R(ctx, gem, 7, 8, 2, 2);
    R(ctx, gemL, 7, 8, 1, 1);
    if ((frame | 0) % 2) R(ctx, '#ffffff', 11, 4, 1, 1); else R(ctx, goldL, 11, 5, 1, 1);
  }
  function drawShop(ctx, frame) {
    const ink = '#1a1420', wood = '#8a5a2b', woodL = '#c98f58', woodD = '#57341a', red = '#c53b45', redL = '#f07a80', cream = '#f0e2c4', gold = '#ffcf4a', goldL = '#fff3a8';
    R(ctx, ink, 1, 1, 14, 6);
    for (let x = 2; x < 14; x++) {
      const stripe = Math.floor((x - 2) / 2) % 2 === 0;
      R(ctx, stripe ? red : cream, x, 2, 1, 3);
      if (stripe) R(ctx, redL, x, 2, 1, 1);
    }
    for (let x = 2; x < 14; x += 2) {
      R(ctx, (Math.floor((x - 2) / 2) % 2 === 0) ? red : cream, x, 5, 1, 1);
      R(ctx, ink, x + 1, 5, 1, 1);
    }
    R(ctx, ink, 2, 6, 2, 8); R(ctx, ink, 12, 6, 2, 8);
    R(ctx, wood, 2, 7, 1, 6); R(ctx, wood, 12, 7, 1, 6);
    R(ctx, woodL, 2, 7, 1, 2);
    R(ctx, ink, 3, 10, 10, 5);
    R(ctx, wood, 4, 11, 8, 3);
    R(ctx, woodL, 4, 11, 8, 1);
    R(ctx, woodD, 4, 13, 8, 1);
    R(ctx, wood, 5, 13, 1, 2); R(ctx, wood, 10, 13, 1, 2);
    R(ctx, ink, 5, 8, 2, 2); R(ctx, gold, 5, 8, 1, 1);
    R(ctx, ink, 8, 8, 3, 2); R(ctx, red, 8, 8, 1, 2);
    R(ctx, ink, 7, 6, 2, 3); R(ctx, gold, 7, 6, 1, 2);
    R(ctx, (frame | 0) % 2 ? '#ffffff' : goldL, 7, 6, 1, 1);
  }

  /* ------------------------------------------------------- magic compass */
  function drawCompassItem(ctx, frame) {
    const ink = '#241a12', brass = '#d9a441', brassL = '#ffe08a', brassD = '#8a5f1c';
    const face = '#f6edd6', faceD = '#cdbf9c', red = '#e0473f', redL = '#ff9a8a', sky = '#8fe0ff', skyD = '#3f8fd0';
    const cx = 7.5, cy = 7.5;
    for (let y = 1; y <= 14; y++) {
      for (let x = 1; x <= 14; x++) {
        const dx = x - cx, dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 7.2) continue;
        let col;
        if (d > 6.0) col = ink;
        else if (d > 4.5) col = (dx + dy < -2) ? brassL : (dx + dy > 2.5 ? brassD : brass);
        else col = (dy < 0) ? face : faceD;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = brassD;
    ctx.fillRect(7, 2, 2, 1); ctx.fillRect(7, 13, 2, 1);
    ctx.fillRect(2, 7, 1, 2); ctx.fillRect(13, 7, 1, 2);
    for (let y = 3; y <= 12; y++) {
      for (let x = 3; x <= 12; x++) {
        const dx = x - cx, dy = y - cy;
        const d = Math.abs(dx) + Math.abs(dy);
        if (d > 3.6) continue;
        if (dy < -0.5) ctx.fillStyle = (dx < -0.5 && dy < -1.5) ? redL : red;
        else ctx.fillStyle = (dx > 0.5 && dy < 1.5) ? sky : skyD;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = ink; ctx.fillRect(7, 7, 2, 2);
    ctx.fillStyle = (frame | 0) % 2 ? '#ffffff' : brassL;
    ctx.fillRect(4, 3, 1, 1); ctx.fillRect(11, 11, 1, 1);
  }

  /* --------------------------------------------- spell & potion pickups */
  function drawFireballItem(ctx, frame) {
    const f = frame | 0;
    const ink = '#2a1020', d = '#7a1c0c', o = '#ff6d1e', y = '#ffb43a', c = '#fff3a8';
    R(ctx, ink, 5, 5, 6, 1);
    R(ctx, ink, 4, 6, 8, 1);
    R(ctx, ink, 3, 7, 2, 4);
    R(ctx, ink, 11, 7, 2, 4);
    R(ctx, ink, 4, 11, 8, 1);
    R(ctx, ink, 5, 12, 6, 1);
    R(ctx, d, 5, 6, 6, 1);
    R(ctx, d, 4, 7, 8, 4);
    R(ctx, d, 5, 11, 6, 1);
    R(ctx, o, 5, 7, 6, 4);
    R(ctx, o, 6, 6, 4, 1);
    R(ctx, y, 6, 7, 4, 3);
    R(ctx, y, 7, 6, 2, 1);
    R(ctx, c, 7, 7, 2, 2);
    R(ctx, '#ffffff', 7, 7, 1, 1);
    const sw = f % 2 ? 1 : -1;
    R(ctx, d, 7, 4, 2, 1);
    R(ctx, o, 7 + sw, 2, 2, 2);
    R(ctx, y, 8 + sw, 2, 1, 1);
    R(ctx, o, 4, 5, 1, 1);
    R(ctx, o, 11, 5, 1, 1);
    if (f % 2 === 0) { R(ctx, c, 2, 9, 1, 1); R(ctx, y, 13, 8, 1, 1); }
    else { R(ctx, y, 2, 8, 1, 1); R(ctx, c, 13, 9, 1, 1); }
  }
  function drawPotionItem(ctx, frame) {
    const f = frame | 0;
    const ink = '#1c1430', glass = '#bfeaff', glassD = '#5d9cc4', liquid = '#2f7ae8', liquidL = '#8fd8ff', cork = '#b07a3a', corkD = '#6b431b';
    R(ctx, ink, 6, 1, 4, 1);
    R(ctx, ink, 5, 2, 6, 2);
    R(ctx, cork, 6, 2, 4, 1); R(ctx, corkD, 6, 3, 4, 1);
    R(ctx, ink, 6, 4, 4, 2);
    R(ctx, glass, 7, 4, 2, 2);
    R(ctx, ink, 5, 6, 6, 1);
    R(ctx, ink, 4, 7, 8, 1);
    R(ctx, ink, 3, 8, 2, 5);
    R(ctx, ink, 11, 8, 2, 5);
    R(ctx, ink, 4, 13, 8, 1);
    R(ctx, ink, 5, 14, 6, 1);
    R(ctx, glass, 5, 7, 6, 1);
    R(ctx, glass, 4, 8, 8, 5);
    R(ctx, glass, 5, 13, 6, 1);
    R(ctx, liquid, 4, 10, 8, 3);
    R(ctx, liquid, 5, 13, 6, 1);
    R(ctx, liquidL, 5, 10, 2, 2);
    R(ctx, glassD, 10, 10, 2, 3);
    R(ctx, '#ffffff', 4, 8, 1, 2);
    const b = f % 2;
    R(ctx, liquidL, 7 + b, 11, 1, 1);
    R(ctx, glass, 6 + (1 - b), 9, 1, 1);
    if (b) { R(ctx, '#ffffff', 13, 5, 1, 1); R(ctx, '#9ae8ff', 2, 7, 1, 1); }
    else { R(ctx, '#9ae8ff', 13, 6, 1, 1); R(ctx, '#ffffff', 2, 6, 1, 1); }
  }
  function drawLanternItem(ctx, frame) {
    const f = ((frame | 0) % 2 + 2) % 2;
    const ink = '#1b1428', metal = '#7d6a4e', metalL = '#c7b38a', metalD = '#44382a', glass = '#ffcf5a', glassL = '#fff3a8', glassD = '#e38a2a';
    // handle ring and cap
    R(ctx, ink, 6, 1, 4, 1); R(ctx, ink, 5, 2, 1, 2); R(ctx, ink, 10, 2, 1, 2);
    R(ctx, metalL, 7, 1, 2, 1);
    R(ctx, ink, 4, 3, 8, 2);
    R(ctx, metal, 5, 3, 6, 1); R(ctx, metalD, 4, 4, 8, 1);
    // glass body
    R(ctx, ink, 4, 5, 8, 8); R(ctx, ink, 3, 6, 1, 6); R(ctx, ink, 12, 6, 1, 6);
    R(ctx, glass, 5, 5, 6, 8);
    R(ctx, glassL, 6, 6, 2, 4);
    R(ctx, glassD, 5, 11, 6, 2);
    R(ctx, glass, 11, 6, 1, 5);
    // flame flicker
    R(ctx, '#ffffff', 7, 7 + (f ? 1 : 0), 2, 3 - (f ? 1 : 0));
    R(ctx, '#ffe680', 8, 8, 1, 3);
    // base and sparks
    R(ctx, ink, 4, 13, 8, 2);
    R(ctx, metal, 5, 13, 6, 1); R(ctx, metalD, 4, 14, 8, 1);
    if (f) { R(ctx, glassL, 2, 8, 1, 1); R(ctx, glassL, 13, 7, 1, 1); }
    else { R(ctx, glassL, 2, 7, 1, 1); R(ctx, glassL, 13, 9, 1, 1); }
  }

  /* ------------------------------------------- inventory & puzzle objects */
  function drawWateringCan(ctx, full) {
    const ink = '#1a1428', metal = '#7f9bb8', light = '#cfe4f7', dark = '#3f5874', water = '#3f8cff', wl = '#9ae8ff';
    R(ctx, ink, 3, 3, 6, 1); R(ctx, ink, 3, 4, 1, 2); R(ctx, ink, 8, 4, 1, 2);
    R(ctx, ink, 3, 6, 8, 8);
    R(ctx, metal, 4, 7, 6, 6); R(ctx, light, 4, 7, 2, 5); R(ctx, dark, 8, 8, 2, 5); R(ctx, dark, 4, 12, 6, 1);
    if (full) { R(ctx, water, 5, 8, 5, 2); R(ctx, wl, 6, 8, 2, 1); }
    else { R(ctx, '#2a3448', 5, 8, 5, 2); }
    R(ctx, ink, 11, 9, 4, 2); R(ctx, metal, 11, 10, 4, 1);
    R(ctx, ink, 12, 8, 3, 2); R(ctx, light, 13, 8, 1, 1);
    if (full) { R(ctx, wl, 14, 12, 1, 1); R(ctx, water, 13, 13, 1, 1); }
  }
  function drawSpring(ctx, frame) {
    const ink = '#1a2030', stone = '#8b90a2', stoneL = '#b9bfce', stoneD = '#555b6e', water = '#2f7ae8', wl = '#8fd8ff', w = '#ffffff';
    R(ctx, ink, 2, 5, 12, 9);
    R(ctx, stone, 3, 6, 10, 7); R(ctx, stoneL, 3, 6, 10, 1); R(ctx, stoneD, 3, 12, 10, 1); R(ctx, stoneD, 12, 7, 1, 5);
    R(ctx, ink, 4, 8, 8, 4); R(ctx, water, 5, 8, 6, 3); R(ctx, wl, 6, 8, 3, 1); R(ctx, w, 7, 8, 1, 1);
    const b = frame % 2;
    R(ctx, wl, 6 + b, 9, 1, 1); R(ctx, w, 9 - b, 10, 1, 1);
    R(ctx, ink, 7, 3, 2, 3); R(ctx, stoneL, 7, 3, 1, 2); R(ctx, water, 8, 4, 1, 2);
    if (b) { R(ctx, w, 2, 3, 1, 1); R(ctx, wl, 13, 4, 1, 1); } else { R(ctx, wl, 13, 3, 1, 1); R(ctx, w, 2, 4, 1, 1); }
  }
  function drawSapling(ctx, frame) {
    const soil = '#5a3a22', soilD = '#3a2414', stem = '#6b4423', leaf = '#3fbf68', leafL = '#8be698', leafD = '#237c40', ink = '#173a1f';
    R(ctx, soilD, 4, 13, 8, 1); R(ctx, soil, 5, 12, 6, 1);
    R(ctx, ink, 7, 7, 2, 5); R(ctx, stem, 7, 8, 1, 4);
    R(ctx, ink, 4, 7, 4, 2); R(ctx, ink, 8, 6, 4, 2);
    R(ctx, leaf, 5, 7, 3, 1); R(ctx, leaf, 9, 6, 2, 1); R(ctx, leafL, 5, 7, 1, 1);
    R(ctx, leafD, 4, 11, 3, 1); R(ctx, leafD, 9, 11, 3, 1);
    R(ctx, leafL, 7, 5 + (frame % 2), 2, 2);
  }
  function drawAppleTree(ctx) {
    const ink = '#174425', leaf = '#2b8a49', leafL = '#35a257', leafH = '#59c56c', leafW = '#7bdd87', trunk = '#3e2612', trunkL = '#6b4423', trunkH = '#8a5a2f';
    R(ctx, ink, 5, 1, 6, 1); R(ctx, ink, 3, 2, 10, 1); R(ctx, ink, 2, 3, 12, 6); R(ctx, ink, 3, 9, 10, 2); R(ctx, ink, 5, 11, 6, 1);
    R(ctx, leaf, 4, 3, 9, 6); R(ctx, leafL, 3, 4, 11, 4); R(ctx, leafH, 5, 3, 4, 3); R(ctx, leafW, 6, 3, 2, 2);
    R(ctx, ink, 7, 10, 4, 5); R(ctx, trunk, 7, 10, 2, 4); R(ctx, trunkL, 7, 10, 1, 4); R(ctx, trunkH, 8, 11, 1, 2);
    R(ctx, '#ffe9a8', 5, 7, 1, 1); R(ctx, '#ffd0d8', 10, 6, 1, 1);
  }
  function drawApple(ctx, frame) {
    const ink = '#2a0f16', red = '#e5394f', redL = '#ff8fa0', redD = '#9e1c31', stem = '#6b4423', leaf = '#3fbf68';
    R(ctx, ink, 5, 5, 6, 1); R(ctx, ink, 4, 6, 8, 1); R(ctx, ink, 3, 7, 2, 4); R(ctx, ink, 11, 7, 2, 4); R(ctx, ink, 4, 11, 8, 1); R(ctx, ink, 5, 12, 6, 1);
    R(ctx, red, 5, 6, 6, 1); R(ctx, red, 4, 7, 8, 4); R(ctx, red, 5, 11, 6, 1);
    R(ctx, redL, 5, 7, 2, 3); R(ctx, '#ffd0d8', 5, 7, 1, 1); R(ctx, redD, 9, 9, 3, 2); R(ctx, redD, 6, 11, 4, 1);
    R(ctx, stem, 7, 3, 1, 3); R(ctx, leaf, 8, 3, 2, 1); R(ctx, '#8be698', 9, 3, 1, 1);
    if (frame % 2) R(ctx, '#ffffff', 12, 5, 1, 1); else R(ctx, '#ffffff', 3, 5, 1, 1);
  }

  /* --------------------------------------------- bow, arrow & boomerang */
  function drawBowItem(ctx) {
    const ink = '#1c1428', wood = '#b0723a', woodL = '#e0a266', woodD = '#6b421e', string = '#e8e2d6', tip = '#d9b26f';
    // curved bow with string
    R(ctx, ink, 4, 2, 2, 2); R(ctx, ink, 3, 4, 2, 3); R(ctx, ink, 2, 7, 2, 2); R(ctx, ink, 3, 9, 2, 3); R(ctx, ink, 4, 12, 2, 2);
    R(ctx, wood, 5, 2, 1, 2); R(ctx, wood, 4, 4, 1, 3); R(ctx, wood, 3, 7, 1, 2); R(ctx, wood, 4, 9, 1, 3); R(ctx, wood, 5, 12, 1, 2);
    R(ctx, woodL, 5, 2, 1, 1); R(ctx, woodL, 4, 4, 1, 1); R(ctx, woodD, 4, 10, 1, 2);
    R(ctx, tip, 6, 2, 1, 1); R(ctx, tip, 6, 13, 1, 1);
    R(ctx, string, 6, 3, 1, 10);
    // arrow pointing right
    R(ctx, ink, 7, 8, 6, 1); R(ctx, '#c98f58', 8, 8, 4, 1); R(ctx, ink, 11, 7, 2, 3); R(ctx, '#e8edf5', 12, 8, 1, 1); R(ctx, '#ff6d6d', 7, 8, 1, 1);
  }
  function drawBoomerangItem(ctx, frame) {
    const ink = '#1a1428', wood = '#d9a441', woodL = '#ffe08a', woodD = '#8a5f1c';
    const f = ((frame | 0) % 4 + 4) % 4;
    // L-shaped boomerang rotated per frame (crisp 90° turns)
    const seg = (x, y, w, h) => {
      let rx = x, ry = y, rw = w, rh = h;
      if (f === 1) { rx = 15 - y - h + 1; ry = x; rw = h; rh = w; } // 90°
      else if (f === 2) { rx = 15 - x - w + 1; ry = 15 - y - h + 1; }
      else if (f === 3) { rx = y; ry = 15 - x - w + 1; rw = h; rh = w; }
      R(ctx, wood, rx + 1, ry + 1, Math.max(1, rw - 2), Math.max(1, rh - 2));
      R(ctx, ink, rx, ry, rw, 1); R(ctx, ink, rx, ry + rh - 1, rw, 1);
      R(ctx, ink, rx, ry, 1, rh); R(ctx, ink, rx + rw - 1, ry, 1, rh);
    };
    // base boomerang in 16x16: vertical arm and horizontal arm meeting bottom-left
    seg(3, 2, 4, 11);
    seg(3, 9, 11, 4);
    if (f === 1) { R(ctx, woodL, 10, 3, 2, 2); }
    else if (f === 2) { R(ctx, woodL, 11, 10, 2, 2); }
    else if (f === 3) { R(ctx, woodL, 3, 11, 2, 2); }
    else { R(ctx, woodL, 4, 3, 2, 2); }
    R(ctx, woodD, f === 1 ? 3 : f === 2 ? 11 : f === 3 ? 12 : 4, f === 1 ? 12 : f === 2 ? 3 : f === 3 ? 3 : 12, 2, 2);
  }
  function drawArrowShot(ctx) {
    const ink = '#241a14', shaft = '#d9b26f', tip = '#eef3fb', fletch = '#e64b5f';
    R(ctx, ink, 2, 7, 11, 2);
    R(ctx, shaft, 3, 8, 9, 1);
    R(ctx, ink, 12, 6, 2, 4); R(ctx, tip, 13, 7, 2, 2); R(ctx, '#ffffff', 14, 7, 1, 1);
    R(ctx, fletch, 2, 6, 2, 2); R(ctx, fletch, 2, 10, 2, 2); R(ctx, ink, 1, 7, 1, 3);
  }

  /* --------------------------------------------------- axe & pickaxe items */
  function drawAxeItem(ctx) {
    const ink = '#1c1428', wood = '#a86b3a', woodL = '#d99b62', woodD = '#6b421e', steel = '#b9c2d6', steelL = '#eef3fb', steelD = '#6b7389';
    // diagonal handle
    R(ctx, ink, 4, 10, 2, 3); R(ctx, ink, 5, 8, 2, 3); R(ctx, ink, 6, 6, 2, 3); R(ctx, ink, 7, 4, 2, 3); R(ctx, ink, 8, 2, 2, 3);
    R(ctx, wood, 6, 8, 1, 2); R(ctx, wood, 7, 6, 1, 2); R(ctx, wood, 8, 4, 1, 2); R(ctx, wood, 9, 2, 1, 2);
    R(ctx, woodL, 6, 8, 1, 1); R(ctx, woodL, 8, 4, 1, 1); R(ctx, woodD, 5, 10, 1, 2);
    // axe head at upper left
    R(ctx, ink, 2, 2, 5, 1); R(ctx, ink, 1, 3, 2, 5); R(ctx, ink, 3, 7, 4, 1); R(ctx, ink, 5, 4, 2, 3);
    R(ctx, steel, 2, 3, 2, 4); R(ctx, steel, 3, 3, 2, 3); R(ctx, steelL, 2, 3, 1, 3); R(ctx, steelD, 3, 6, 2, 1);
  }
  function drawPickaxeItem(ctx) {
    const ink = '#1c1428', wood = '#a86b3a', woodL = '#d99b62', woodD = '#6b421e', steel = '#b9c2d6', steelL = '#eef3fb', steelD = '#6b7389';
    // vertical handle
    R(ctx, ink, 7, 4, 2, 11);
    R(ctx, wood, 7, 5, 1, 9); R(ctx, woodL, 7, 5, 1, 5); R(ctx, woodD, 8, 7, 1, 7);
    // curved pick head across top
    R(ctx, ink, 3, 2, 10, 2); R(ctx, ink, 1, 3, 2, 3); R(ctx, ink, 13, 3, 2, 3);
    R(ctx, ink, 2, 5, 2, 2); R(ctx, ink, 12, 5, 2, 2);
    R(ctx, steel, 4, 2, 8, 1); R(ctx, steel, 2, 3, 2, 2); R(ctx, steel, 12, 3, 2, 2);
    R(ctx, steelL, 4, 2, 5, 1); R(ctx, steelL, 2, 3, 1, 1); R(ctx, steelL, 12, 3, 1, 1);
    R(ctx, steelD, 2, 4, 2, 1); R(ctx, steelD, 12, 4, 2, 1); R(ctx, steelD, 6, 3, 4, 1);
  }

  /* ------------------------------------------------------------- bomb item */
  function drawBombItem(ctx, frame) {
    const ink = '#14101f', body = '#302e48', bodyL = '#5a5678', bodyD = '#1b192b', cap = '#8d95ab', capL = '#dfe6f4', capD = '#4c5368', fuse = '#d9b26f';
    const f = ((frame | 0) % 2 + 2) % 2;
    // round bomb body
    R(ctx, ink, 5, 5, 6, 1); R(ctx, ink, 4, 6, 8, 1); R(ctx, ink, 3, 7, 2, 5); R(ctx, ink, 11, 7, 2, 5);
    R(ctx, ink, 4, 12, 8, 1); R(ctx, ink, 5, 13, 6, 1);
    R(ctx, body, 5, 6, 6, 1); R(ctx, body, 4, 7, 8, 5); R(ctx, body, 5, 12, 6, 1);
    R(ctx, bodyL, 5, 7, 2, 3); R(ctx, bodyL, 6, 7, 1, 1); R(ctx, '#8a86ad', 5, 7, 1, 2);
    R(ctx, bodyD, 9, 9, 3, 3); R(ctx, bodyD, 6, 12, 4, 1);
    // metal cap
    R(ctx, ink, 6, 3, 4, 2); R(ctx, cap, 7, 3, 2, 2);
    R(ctx, capL, 7, 3, 1, 1); R(ctx, capD, 8, 4, 1, 1);
    // lit fuse and spark
    R(ctx, ink, 9, 2, 2, 1); R(ctx, fuse, 10, 1, 2, 1); R(ctx, fuse, 11, 0, 1, 1);
    R(ctx, f ? '#ffe680' : '#ff9d2e', 12, 0, 2, 2);
    R(ctx, '#ffffff', f ? 12 : 13, f ? 0 : 1, 1, 1);
  }

  /* ------------------------------------------------ switch objects (2 states) */
  function drawSwitch(ctx, color, pressed) {
    const p = KEY_PALETTES[color] || KEY_PALETTES.yellow;
    const ink = '#1a1428', base = '#7a8296', baseL = '#bcc5d8', baseD = '#4b5368';
    R(ctx, ink, 2, 8, 12, 6);
    R(ctx, base, 3, 9, 10, 4); R(ctx, baseL, 3, 9, 10, 1); R(ctx, baseD, 3, 12, 10, 1); R(ctx, baseD, 11, 10, 2, 2);
    R(ctx, '#ffcf4a', 4, 10, 1, 1); R(ctx, '#ffcf4a', 11, 10, 1, 1);
    if (!pressed) {
      R(ctx, ink, 5, 3, 6, 6);
      R(ctx, p.dark, 6, 4, 4, 4);
      R(ctx, p.base, 6, 4, 4, 3);
      R(ctx, p.light, 6, 4, 2, 1);
      R(ctx, '#ffffff', 7, 4, 1, 1);
    } else {
      R(ctx, ink, 4, 8, 8, 3);
      R(ctx, p.dark, 5, 8, 6, 2);
      R(ctx, p.base, 6, 8, 4, 1);
      R(ctx, p.light, 6, 8, 1, 1);
      R(ctx, p.light, 3, 5, 1, 1); R(ctx, p.light, 12, 5, 1, 1); R(ctx, '#ffe9a8', 7, 5, 2, 1);
    }
  }

  /* --------------------------------------- pushable blocks & plates */
  function drawStoneBlock(ctx) {
    const ink = '#121019';
    R(ctx, ink, 4, 1, 8, 1); R(ctx, ink, 2, 2, 12, 1); R(ctx, ink, 1, 3, 14, 10);
    R(ctx, ink, 2, 13, 12, 1); R(ctx, ink, 4, 14, 8, 1);
    R(ctx, '#565d72', 4, 2, 8, 1); R(ctx, '#565d72', 2, 3, 12, 1); R(ctx, '#3e4458', 1, 4, 14, 8);
    R(ctx, '#3e4458', 2, 12, 12, 1); R(ctx, '#565d72', 4, 13, 8, 1);
    R(ctx, '#7b8398', 3, 3, 10, 9);
    R(ctx, '#9aa3b8', 3, 3, 10, 2);
    R(ctx, '#b7c0d4', 4, 3, 5, 1);
    R(ctx, '#666e83', 3, 11, 10, 1);
    R(ctx, '#4c5368', 11, 5, 2, 6);
    R(ctx, '#555c72', 5, 6, 6, 1); R(ctx, '#555c72', 5, 9, 6, 1);
    R(ctx, '#3f4559', 7, 6, 2, 1); R(ctx, '#3f4559', 7, 9, 2, 1);
    R(ctx, '#adb6ca', 4, 4, 1, 1); R(ctx, '#adb6ca', 11, 4, 1, 1);
    R(ctx, '#444b5f', 4, 10, 2, 1);
  }
  function drawPressurePlate(ctx, color, pressed) {
    const p = KEY_PALETTES[color] || KEY_PALETTES.yellow;
    const ink = '#14111f';
    R(ctx, ink, 4, 0, 8, 1); R(ctx, ink, 2, 1, 12, 1); R(ctx, ink, 1, 2, 14, 1);
    R(ctx, ink, 0, 3, 16, 10);
    R(ctx, ink, 1, 13, 14, 1); R(ctx, ink, 2, 14, 12, 1); R(ctx, ink, 4, 15, 8, 1);
    R(ctx, '#3a4052', 3, 1, 10, 1); R(ctx, '#3a4052', 2, 2, 12, 1); R(ctx, '#4a5166', 1, 3, 14, 10);
    R(ctx, '#4a5166', 2, 13, 12, 1); R(ctx, '#3a4052', 3, 14, 10, 1);
    R(ctx, '#7d8599', 2, 3, 12, 2); R(ctx, '#9aa2b6', 3, 3, 6, 1);
    R(ctx, '#2c3142', 2, 11, 12, 2);
    R(ctx, p.dark, 4, 4, 8, 8);
    R(ctx, p.base, 4, 4, 8, 1); R(ctx, p.base, 4, 11, 8, 1); R(ctx, p.base, 4, 4, 1, 8); R(ctx, p.base, 11, 4, 1, 8);
    if (!pressed) {
      R(ctx, '#6b7286', 5, 5, 6, 6);
      R(ctx, '#8f97ab', 5, 5, 6, 2);
      R(ctx, '#565d72', 5, 10, 6, 1);
      R(ctx, p.base, 6, 6, 4, 4);
      R(ctx, p.light, 6, 6, 4, 1); R(ctx, p.light, 6, 6, 1, 2);
      R(ctx, p.dark, 7, 9, 2, 1); R(ctx, '#ffffff', 6, 6, 1, 1);
    } else {
      R(ctx, '#30364a', 5, 5, 6, 6);
      R(ctx, p.dark, 5, 5, 6, 6);
      R(ctx, p.base, 6, 6, 4, 4);
      R(ctx, p.light, 6, 6, 4, 1); R(ctx, p.light, 6, 6, 1, 4);
      R(ctx, '#ffffff', 7, 7, 2, 2);
      R(ctx, p.light, 3, 2, 1, 1); R(ctx, p.light, 12, 2, 1, 1); R(ctx, p.light, 3, 13, 1, 1); R(ctx, p.light, 12, 13, 1, 1);
    }
  }

  /* ------------------------------------------------ treasure chests (3 states) */
  function drawChest(ctx, state, frame) {
    const ink = '#2a1810', wood = '#b56a30', woodL = '#d98d4a', woodD = '#7a4420';
    const gold = '#f0c24f', goldL = '#ffe9a0', goldD = '#8a5c14', dark = '#1a0f12';
    if (state === 0) {
      R(ctx, ink, 3, 3, 10, 2); R(ctx, ink, 2, 4, 12, 3); R(ctx, ink, 1, 6, 14, 8); R(ctx, ink, 2, 14, 12, 1);
      R(ctx, woodD, 3, 4, 10, 1); R(ctx, wood, 3, 5, 10, 2); R(ctx, woodL, 4, 4, 8, 1);
      R(ctx, woodD, 2, 7, 12, 7); R(ctx, wood, 3, 7, 10, 7);
      R(ctx, woodL, 3, 7, 10, 1); R(ctx, woodL, 4, 8, 2, 4); R(ctx, woodD, 10, 8, 2, 4);
      R(ctx, gold, 2, 6, 12, 1); R(ctx, gold, 3, 13, 10, 1);
      R(ctx, gold, 4, 5, 1, 9); R(ctx, gold, 11, 5, 1, 9); R(ctx, goldD, 3, 8, 1, 5); R(ctx, goldD, 12, 8, 1, 5);
      R(ctx, goldL, 4, 5, 1, 2);
      R(ctx, ink, 7, 8, 2, 3); R(ctx, gold, 7, 9, 2, 2); R(ctx, goldD, 8, 10, 1, 1); R(ctx, goldL, 7, 9, 1, 1);
      if ((frame | 0) % 2 === 0) R(ctx, '#fff7c2', 4, 4, 1, 1);
      else { R(ctx, '#fff7c2', 11, 6, 1, 1); R(ctx, goldL, 10, 3, 1, 1); }
    } else if (state === 1) {
      R(ctx, ink, 3, 2, 10, 2); R(ctx, ink, 2, 3, 12, 2);
      R(ctx, woodD, 4, 2, 8, 2); R(ctx, wood, 5, 2, 6, 1); R(ctx, gold, 4, 4, 8, 1);
      R(ctx, ink, 1, 6, 14, 8); R(ctx, ink, 2, 5, 12, 1);
      R(ctx, woodD, 2, 6, 12, 8); R(ctx, wood, 3, 7, 10, 7);
      R(ctx, dark, 4, 5, 8, 3); R(ctx, '#3a1d14', 4, 7, 8, 1);
      R(ctx, gold, 3, 7, 1, 7); R(ctx, gold, 12, 7, 1, 7); R(ctx, gold, 3, 13, 10, 1);
      R(ctx, gold, 5, 8, 2, 2); R(ctx, goldL, 5, 8, 1, 1);
      R(ctx, '#fff7c2', 8, 8, 1, 1); R(ctx, '#ff4d6d', 10, 8, 1, 1);
      R(ctx, goldD, 7, 11, 2, 2);
      if ((frame | 0) % 2 === 0) R(ctx, goldL, 3, 1, 1, 1);
    } else {
      R(ctx, ink, 3, 0, 10, 2); R(ctx, ink, 2, 1, 12, 3);
      R(ctx, woodD, 4, 1, 8, 2); R(ctx, wood, 5, 1, 6, 1); R(ctx, woodL, 5, 1, 3, 1);
      R(ctx, gold, 3, 4, 10, 1); R(ctx, goldD, 4, 3, 8, 1);
      R(ctx, ink, 1, 6, 14, 8); R(ctx, ink, 2, 5, 12, 1);
      R(ctx, woodD, 2, 6, 12, 8); R(ctx, wood, 3, 6, 10, 8);
      R(ctx, dark, 4, 6, 8, 4); R(ctx, '#3a1d14', 4, 9, 8, 1);
      R(ctx, gold, 5, 7, 2, 2); R(ctx, goldL, 5, 7, 1, 1);
      R(ctx, gold, 8, 7, 2, 2); R(ctx, goldL, 9, 7, 1, 1);
      R(ctx, '#ff4d6d', 7, 8, 1, 1); R(ctx, '#8fe0ff', 10, 8, 1, 1); R(ctx, '#fff7c2', 6, 8, 1, 1);
      R(ctx, gold, 3, 10, 1, 4); R(ctx, gold, 12, 10, 1, 4); R(ctx, gold, 3, 13, 10, 1);
      R(ctx, goldD, 7, 11, 2, 2); R(ctx, goldL, 7, 11, 1, 1);
      R(ctx, ink, 4, 14, 8, 1);
    }
  }

  /* -------------------------------------------------- warp stairways */
  function drawWarpStairs(ctx, frame) {
    const f = ((frame | 0) % 2 + 2) % 2;
    const ink = '#12111f', dark = '#2a3147', base = '#4c5874', baseL = '#8d9ab7';
    const glow = f ? '#a8f1ff' : '#68d4ff', glowD = f ? '#4fbce8' : '#328ec4';
    R(ctx, ink, 2, 1, 12, 14); R(ctx, ink, 1, 2, 14, 12);
    R(ctx, dark, 2, 2, 12, 12);
    for (let i = 0; i < 6; i++) {
      const y = 2 + i * 2;
      R(ctx, base, 2, y, 12, 2);
      R(ctx, baseL, 3, y, 10, 1);
      R(ctx, '#343c54', 3, y + 1, 10, 1);
      R(ctx, dark, 2, y, 1, 2); R(ctx, dark, 13, y, 1, 2);
    }
    R(ctx, glowD, 7, 3, 2, 3);
    R(ctx, glow, 6, 6, 4, 2);
    R(ctx, glow, 5, 8, 6, 2);
    R(ctx, glowD, 6, 11, 4, 1);
    R(ctx, '#ffffff', 7, 4, 2, 2);
    if (f) {
      R(ctx, glow, 3, 2, 1, 1); R(ctx, glow, 12, 2, 1, 1);
      R(ctx, glow, 3, 13, 1, 1); R(ctx, glow, 12, 13, 1, 1);
    } else {
      R(ctx, glowD, 4, 1, 1, 1); R(ctx, glowD, 11, 1, 1, 1);
      R(ctx, glow, 7, 9, 2, 1);
    }
  }

  /* -------------------------------------------------------- heart pieces */
  function drawHeartPiece(ctx, frame) {
    const ink = '#341026', red = '#ff4d6d', redL = '#ffd0d8', redD = '#c92a4d', gold = '#ffcf4a', goldL = '#fff3a8';
    R(ctx, ink, 5, 3, 2, 1); R(ctx, ink, 9, 3, 2, 1);
    R(ctx, ink, 4, 4, 8, 1);
    R(ctx, ink, 3, 5, 10, 4);
    R(ctx, ink, 4, 9, 8, 1);
    R(ctx, ink, 5, 10, 6, 1);
    R(ctx, ink, 6, 11, 4, 1);
    R(ctx, ink, 7, 12, 2, 1);
    R(ctx, red, 5, 4, 2, 1); R(ctx, red, 9, 4, 2, 1);
    R(ctx, red, 4, 5, 8, 3);
    R(ctx, red, 5, 8, 6, 1);
    R(ctx, red, 6, 9, 4, 1);
    R(ctx, red, 7, 10, 2, 1);
    R(ctx, redL, 5, 5, 2, 2); R(ctx, '#ffffff', 5, 5, 1, 1);
    R(ctx, redD, 9, 6, 2, 2); R(ctx, redD, 6, 9, 4, 1);
    R(ctx, gold, 7, 4, 2, 4); R(ctx, gold, 6, 5, 4, 2); R(ctx, goldL, 7, 5, 1, 1);
    if (frame % 2) { R(ctx, goldL, 13, 3, 1, 1); R(ctx, gold, 2, 8, 1, 1); }
    else { R(ctx, gold, 13, 4, 1, 1); R(ctx, goldL, 2, 7, 1, 1); }
  }

  /* ------------------------------------------------------------ dispatch */
  const frameCache = new Map();

  function drawKind(ctx, kind, frame, opts) {
    if (kind.indexOf('hero:') === 0) {
      drawHero(ctx, frame, kind.slice(5), opts);
    } else if (kind.indexOf('npc:') === 0) {
      drawNpc(ctx, kind.slice(4), frame);
    } else if (kind.indexOf('key:') === 0) {
      drawKeyIcon(ctx, kind.slice(4), frame);
    } else if (kind === 'bosskey') {
      drawBossKeyItem(ctx, frame);
    } else if (kind.indexOf('rupee:') === 0) {
      drawRupeeIcon(ctx, kind.slice(6), frame);
    } else if (kind === 'heart') {
      drawHeartItem(ctx, frame);
    } else if (kind === 'mapcharm') {
      drawMapCharm(ctx, frame);
    } else if (kind === 'coinpurse') {
      drawCoinPurse(ctx, frame);
    } else if (kind === 'shop') {
      drawShop(ctx, frame);
    } else if (kind === 'fireball') {
      drawFireballItem(ctx, frame);
    } else if (kind === 'potion') {
      drawPotionItem(ctx, frame);
    } else if (kind === 'lantern') {
      drawLanternItem(ctx, frame);
    } else if (kind === 'compass') {
      drawCompassItem(ctx, frame);
    } else if (kind === 'wateringcan') {
      drawWateringCan(ctx, false);
    } else if (kind === 'wateringcan_full') {
      drawWateringCan(ctx, true);
    } else if (kind === 'spring') {
      drawSpring(ctx, frame);
    } else if (kind === 'sapling') {
      drawSapling(ctx, frame);
    } else if (kind === 'appletree') {
      drawAppleTree(ctx);
    } else if (kind === 'apple') {
      drawApple(ctx, frame);
    } else if (kind === 'bow') {
      drawBowItem(ctx);
    } else if (kind === 'boomerang') {
      drawBoomerangItem(ctx, frame);
    } else if (kind === 'arrow') {
      drawArrowShot(ctx);
    } else if (kind === 'axe') {
      drawAxeItem(ctx);
    } else if (kind === 'pickaxe') {
      drawPickaxeItem(ctx);
    } else if (kind === 'bomb') {
      drawBombItem(ctx, frame);
    } else if (kind === 'heartpiece') {
      drawHeartPiece(ctx, frame);
    } else if (kind === 'stoneblock') {
      drawStoneBlock(ctx, frame);
    } else if (kind === 'chest') {
      drawChest(ctx, 0, frame);
    } else if (kind === 'chest_opening') {
      drawChest(ctx, 1, frame);
    } else if (kind === 'chest_open') {
      drawChest(ctx, 2, frame);
    } else if (kind === 'warp') {
      drawWarpStairs(ctx, frame);
    } else if (kind.indexOf('plate_on:') === 0) {
      drawPressurePlate(ctx, kind.slice(9), true);
    } else if (kind.indexOf('plate:') === 0) {
      drawPressurePlate(ctx, kind.slice(6), false);
    } else if (kind.indexOf('switch_on:') === 0) {
      drawSwitch(ctx, kind.slice(10), true);
    } else if (kind.indexOf('switch:') === 0) {
      drawSwitch(ctx, kind.slice(7), false);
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
    getMiniKey: getMiniKey,
    getMiniBossKey: getMiniBossKey,
    getMiniRupee: getMiniRupee,
    hasEnemy: (kind) => !!enemyDrawers[kind],
    hasNpc: (kind) => !!npcDrawers[kind],
    heroColors: HP
  };
})();

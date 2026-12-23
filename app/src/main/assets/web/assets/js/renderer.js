/**
 * Kitty Tiptoe: Bridge Balance — High-Craft HTML5 2D Canvas Renderer
 * Renders icy river, drifting ice floes, aurora sky, wooden suspension bridge,
 * planks (normal, cracked, ice, trap, checkpoint), cozy finish cabin, particles,
 * weather effects, and the expressive animated Kitty character.
 */
(function (global) {
  'use strict';

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawScene(ctx, state) {
    const W = state.viewW;
    const H = state.viewH;
    const level = state.level;
    const ch = level.chapter;
    const time = state.time;
    const camY = state.cameraY;

    // World-to-screen helpers: worldY grows upward along bridge!
    // Screen X=0 is center of bridge (W/2)
    const centerX = W * 0.5 + state.shakeX;
    const baseScreenY = H * 0.72 + state.shakeY;

    function toScreenY(worldY) {
      return baseScreenY - (worldY - camY);
    }

    ctx.save();

    // 1. Freezing River Backdrop Gradient
    const riverGrad = ctx.createLinearGradient(0, 0, 0, H);
    riverGrad.addColorStop(0, ch.riverTop);
    riverGrad.addColorStop(0.55, ch.riverMid);
    riverGrad.addColorStop(1, ch.riverBot);
    ctx.fillStyle = riverGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle Aurora Borealis reflection on river in Chapters 3-5
    if (ch.aurora) {
      drawAuroraReflection(ctx, W, H, time, ch.auroraColors);
    }

    // 3. Flowing River Currents & Sparkling Frost Ripples
    drawRiverCurrents(ctx, W, H, time, camY);

    // 4. Drifting Ice Floes
    drawIceFloes(ctx, W, H, state.iceFloes, toScreenY, ch.iceColor);

    // 5. Snowy Side Canyon Banks (visible on wide 16:9 desktop screens for rich framing!)
    drawCanyonBanks(ctx, W, H, camY, ch);

    // 6. South Start Pier & North Cozy Cabin Finish Dock
    drawStartPier(ctx, centerX, toScreenY(0), ch);
    drawFinishCabin(ctx, centerX, toScreenY(level.bridgeEndY), time, ch);

    // 7. Bridge Side Suspension Ropes & Shadow beneath planks
    drawBridgeRopes(ctx, state, centerX, toScreenY, true);

    // 8. Individual Wooden Planks
    for (let i = 0; i < level.planks.length; i++) {
      const p = level.planks[i];
      const sy = toScreenY(p.worldY);
      if (sy < -100 || sy > H + 100) continue;
      if (p.broken) continue;
      const px = centerX + state.getPlankCenterX(p);
      drawPlank(ctx, p, px, sy, time, ch, i === level.checkpointIndex && state.checkpointReached);
    }

    // 9. Upper side rope handrails & posts
    drawBridgeRopes(ctx, state, centerX, toScreenY, false);

    // 10. Golden Fish Collectibles
    for (let i = 0; i < level.fishes.length; i++) {
      const f = level.fishes[i];
      if (f.collected) continue;
      const plank = level.planks[f.plankIndex];
      if (!plank || plank.broken) continue;
      const sy = toScreenY(f.worldY);
      if (sy < -60 || sy > H + 60) continue;
      const fx = centerX + state.getPlankCenterX(plank) + f.localOffsetX;
      drawFish(ctx, fx, sy - 6 + Math.sin(time * 4.2 + f.bobPhase) * 5, time + f.bobPhase);
    }

    // 11. Water Splash Ripples (underneath falling kitty)
    drawParticles(ctx, state.particles, centerX, toScreenY, 'under');

    // 12. Kitty Character (with balance halo & touch indicator)
    const kittyScreenX = centerX + state.kitty.x;
    const kittyScreenY = toScreenY(state.kitty.y);

    // Subtle touch guide ring ONLY when using touchscreen drag (shows the 55px upward offset cleanly)
    if (state.inputMode === 'touch' && state.pointerActive && state.phase === 'playing') {
      drawTouchGuide(ctx, state.pointerScreenX, state.pointerScreenY, kittyScreenX, kittyScreenY);
    }

    drawKitty(ctx, state.kitty, kittyScreenX, kittyScreenY, time, state.skin, state.windForce, state.phase);

    // 13. Foreground Particles (splinters, sparkles, fish bursts, confetti)
    drawParticles(ctx, state.particles, centerX, toScreenY, 'over');

    // 14. Weather Overlays (Wind Ribbons, Snow/Blizzard, Quake Warning Tint)
    drawWeather(ctx, W, H, state, time);

    ctx.restore();
  }

  function drawAuroraReflection(ctx, W, H, time, colors) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let band = 0; band < 2; band++) {
      const grad = ctx.createLinearGradient(0, 0, W, H * 0.65);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.35, colors[band] + '26');
      grad.addColorStop(0.65, colors[(band + 1) % 2] + '1c');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const baseY = H * (0.14 + band * 0.22);
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= W; x += 60) {
        const y = baseY + Math.sin(x * 0.008 + time * (0.7 + band * 0.35) + band) * 34;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, baseY + 140);
      ctx.lineTo(0, baseY + 140);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRiverCurrents(ctx, W, H, time, camY) {
    ctx.save();
    ctx.lineCap = 'round';
    const rowSpacing = 44;
    const startRow = Math.floor(camY / rowSpacing) - 2;
    const rowsVisible = Math.ceil(H / rowSpacing) + 5;

    for (let r = startRow; r < startRow + rowsVisible; r++) {
      const worldRowY = r * rowSpacing;
      const sy = H * 0.72 - (worldRowY - camY);
      if (sy < -20 || sy > H + 20) continue;

      const speed = 42 + ((r * 37) & 31);
      const offset = ((time * speed + r * 173) % (W + 240)) - 120;

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.11)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(offset, sy);
      ctx.quadraticCurveTo(offset + 42, sy - 5, offset + 88, sy);
      ctx.stroke();

      const offset2 = ((time * (speed * 0.75) + r * 317 + 420) % (W + 240)) - 120;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.08)';
      ctx.beginPath();
      ctx.moveTo(offset2, sy + 14);
      ctx.quadraticCurveTo(offset2 + 30, sy + 18, offset2 + 64, sy + 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawIceFloes(ctx, W, H, floes, toScreenY, iceColor) {
    ctx.save();
    for (let i = 0; i < floes.length; i++) {
      const floe = floes[i];
      const sy = toScreenY(floe.worldY);
      if (sy < -80 || sy > H + 80) continue;
      const sx = floe.x;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(floe.rot);

      // Underwater ice shadow
      ctx.fillStyle = 'rgba(3, 18, 32, 0.28)';
      ctx.beginPath();
      for (let v = 0; v < floe.verts.length; v++) {
        const pt = floe.verts[v];
        if (v === 0) ctx.moveTo(pt.x, pt.y + 7);
        else ctx.lineTo(pt.x, pt.y + 7);
      }
      ctx.closePath();
      ctx.fill();

      // Ice thickness rim
      ctx.fillStyle = '#7dd3fc';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      for (let v = 0; v < floe.verts.length; v++) {
        const pt = floe.verts[v];
        if (v === 0) ctx.moveTo(pt.x, pt.y + 4);
        else ctx.lineTo(pt.x, pt.y + 4);
      }
      ctx.closePath();
      ctx.fill();

      // Top frosty slab
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = iceColor;
      ctx.beginPath();
      for (let v = 0; v < floe.verts.length; v++) {
        const pt = floe.verts[v];
        if (v === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCanyonBanks(ctx, W, H, camY, ch) {
    // Only render side snowy pine silhouettes when viewport is wide enough (landscape 16:9)
    const bankWidth = Math.max(0, (W - 640) * 0.28);
    if (bankWidth < 34) return;

    ctx.save();
    // Left bank
    const leftGrad = ctx.createLinearGradient(0, 0, bankWidth + 24, 0);
    leftGrad.addColorStop(0, ch.pineColor);
    leftGrad.addColorStop(0.75, '#1e3a52');
    leftGrad.addColorStop(1, 'rgba(30, 58, 82, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, bankWidth + 24, H);

    // Right bank
    const rightGrad = ctx.createLinearGradient(W, 0, W - bankWidth - 24, 0);
    rightGrad.addColorStop(0, ch.pineColor);
    rightGrad.addColorStop(0.75, '#1e3a52');
    rightGrad.addColorStop(1, 'rgba(30, 58, 82, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(W - bankWidth - 24, 0, bankWidth + 24, H);

    // Snowy stylized pine trees scrolling along outer edges
    const spacing = 135;
    const firstTree = Math.floor(camY / spacing) - 2;
    const treeCount = Math.ceil(H / spacing) + 5;

    for (let t = firstTree; t < firstTree + treeCount; t++) {
      const ty = H * 0.72 - (t * spacing - camY);
      const jitter = Math.sin(t * 2.7) * 14;
      drawPineTree(ctx, Math.max(24, bankWidth * 0.45 + jitter), ty, 24 + (Math.abs(t * 7) % 10), ch.pineColor, ch.snowTint);
      drawPineTree(ctx, W - Math.max(24, bankWidth * 0.45 - jitter), ty + 55, 22 + (Math.abs(t * 11) % 12), ch.pineColor, ch.snowTint);
    }
    ctx.restore();
  }

  function drawPineTree(ctx, x, y, r, pineColor, snowTint) {
    ctx.save();
    ctx.translate(x, y);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(4, 6, r * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Dark pine foliage
    ctx.fillStyle = pineColor;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Inner snow-dusted crown
    ctx.fillStyle = snowTint;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(-r * 0.14, -r * 0.14, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStartPier(ctx, cx, sy, ch) {
    if (sy < -160 || sy > ctx.canvas.height + 260) return;
    ctx.save();
    // Snowy riverbank mound at bottom
    ctx.fillStyle = ch.snowTint;
    ctx.beginPath();
    ctx.ellipse(cx, sy + 105, 300, 120, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden dock platform
    const w = 224;
    const h = 112;
    ctx.fillStyle = 'rgba(4, 15, 28, 0.38)';
    roundRectPath(ctx, cx - w * 0.5, sy - 64 + 10, w, h, 14);
    ctx.fill();

    ctx.fillStyle = ch.woodDark;
    roundRectPath(ctx, cx - w * 0.5, sy - 64, w, h, 14);
    ctx.fill();

    // Pier planks
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? ch.woodBase : ch.woodLight;
      roundRectPath(ctx, cx - w * 0.5 + 6, sy - 58 + i * 25, w - 12, 21, 5);
      ctx.fill();
    }

    // Corner wooden posts
    drawWoodenPost(ctx, cx - w * 0.5 + 10, sy - 54);
    drawWoodenPost(ctx, cx + w * 0.5 - 10, sy - 54);
    ctx.restore();
  }

  function drawFinishCabin(ctx, cx, sy, time, ch) {
    if (sy < -260 || sy > ctx.canvas.height + 200) return;
    ctx.save();

    // Warm welcoming cabin glow on snow
    const glow = ctx.createRadialGradient(cx, sy - 30, 12, cx, sy - 30, 175);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, sy - 30, 175, 0, Math.PI * 2);
    ctx.fill();

    // Far snowy bank
    ctx.fillStyle = ch.snowTint;
    ctx.beginPath();
    ctx.ellipse(cx, sy - 95, 320, 125, 0, 0, Math.PI * 2);
    ctx.fill();

    // Arrival wooden dock
    const w = 232;
    const h = 88;
    ctx.fillStyle = 'rgba(4, 15, 28, 0.36)';
    roundRectPath(ctx, cx - w * 0.5, sy - 34 + 10, w, h, 14);
    ctx.fill();

    ctx.fillStyle = ch.woodDark;
    roundRectPath(ctx, cx - w * 0.5, sy - 34, w, h, 14);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 === 0 ? ch.woodLight : ch.woodBase;
      roundRectPath(ctx, cx - w * 0.5 + 6, sy - 28 + i * 26, w - 12, 22, 5);
      ctx.fill();
    }

    // Golden welcome mat
    ctx.fillStyle = '#f59e0b';
    roundRectPath(ctx, cx - 44, sy - 16, 88, 32, 8);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cozy snow-topped cabin roof above dock
    ctx.fillStyle = '#5c3317';
    roundRectPath(ctx, cx - 84, sy - 118, 168, 76, 12);
    ctx.fill();

    // Snow roof layer
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, cx - 90, sy - 124, 180, 44, 14);
    ctx.fill();
    ctx.fillStyle = '#dbeafe';
    roundRectPath(ctx, cx - 84, sy - 90, 168, 12, 6);
    ctx.fill();

    // Warm lit cabin windows
    const flicker = 0.88 + Math.sin(time * 7) * 0.12;
    ctx.fillStyle = 'rgba(253, 224, 71, ' + flicker.toFixed(2) + ')';
    roundRectPath(ctx, cx - 58, sy - 74, 30, 22, 4);
    ctx.fill();
    roundRectPath(ctx, cx + 28, sy - 74, 30, 22, 4);
    ctx.fill();

    // Cabin door
    ctx.fillStyle = '#92400e';
    roundRectPath(ctx, cx - 16, sy - 74, 32, 32, 5);
    ctx.fill();

    // Goal dock lantern posts
    drawLanternPost(ctx, cx - w * 0.5 + 12, sy + 36, time, true);
    drawLanternPost(ctx, cx + w * 0.5 - 12, sy + 36, time, true);

    ctx.restore();
  }

  function drawWoodenPost(ctx, x, y) {
    ctx.fillStyle = '#3b210e';
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8c5a32';
    ctx.beginPath();
    ctx.arc(x - 1, y - 1, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLanternPost(ctx, x, y, time, lit) {
    drawWoodenPost(ctx, x, y);
    if (!lit) return;
    const pulse = 0.82 + Math.sin(time * 5.2 + x) * 0.18;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 36 * pulse);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    grad.addColorStop(0.4, 'rgba(251, 191, 36, 0.42)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 36 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBridgeRopes(ctx, state, centerX, toScreenY, isShadow) {
    const planks = state.level.planks;
    if (planks.length === 0) return;

    ctx.save();
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      const startY = toScreenY(60);
      ctx.moveTo(centerX + side * 102, isShadow ? startY + 14 : startY);

      for (let i = 0; i < planks.length; i++) {
        const p = planks[i];
        const px = centerX + state.getPlankCenterX(p) + side * (p.width * 0.5 + 8);
        const py = toScreenY(p.worldY);
        ctx.lineTo(px, isShadow ? py + 14 : py);
      }

      const endY = toScreenY(state.level.bridgeEndY - 22);
      ctx.lineTo(centerX + side * 104, isShadow ? endY + 14 : endY);

      if (isShadow) {
        ctx.strokeStyle = 'rgba(3, 15, 28, 0.34)';
        ctx.lineWidth = 7;
      } else {
        ctx.strokeStyle = '#d6b07c';
        ctx.lineWidth = 4.2;
      }
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (!isShadow) {
        ctx.strokeStyle = '#8c6239';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  function drawPlank(ctx, p, cx, sy, time, ch, checkpointLit) {
    ctx.save();

    let shakeX = 0;
    let shakeY = 0;
    let alpha = 1;

    if (p.crumbling) {
      const ratio = p.crumbleTimer / p.crumbleDuration;
      const mag = 2 + ratio * 5.5;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag * 0.5;
      if (ratio > 0.72) alpha = Math.max(0.3, 1 - (ratio - 0.72) * 2.4);
    } else if (p.type === 'trap' && p.trapState === 'warning') {
      shakeX = Math.sin(time * 48) * 2.6;
    }

    ctx.globalAlpha = alpha;
    ctx.translate(cx + shakeX, sy + shakeY);

    const w = p.width;
    const h = p.depth;

    // Trap open state: plank swings split open revealing freezing river!
    if (p.type === 'trap' && p.trapState === 'open') {
      ctx.fillStyle = 'rgba(4, 15, 28, 0.25)';
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);

      // Left & right hinged flaps open outward
      ctx.fillStyle = '#5c341d';
      roundRectPath(ctx, -w * 0.5 - 6, -h * 0.5 + 4, 16, h - 8, 4);
      ctx.fill();
      roundRectPath(ctx, w * 0.5 - 10, -h * 0.5 + 4, 16, h - 8, 4);
      ctx.fill();

      // Danger X glow
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(14, 10);
      ctx.moveTo(14, -10);
      ctx.lineTo(-14, 10);
      ctx.stroke();

      ctx.restore();
      return;
    }

    // Water shadow below plank
    ctx.fillStyle = 'rgba(3, 15, 28, 0.36)';
    roundRectPath(ctx, -w * 0.5, -h * 0.5 + 9, w, h, 8);
    ctx.fill();

    // Plank thickness base
    let topColor = ch.woodBase;
    let edgeColor = ch.woodDark;
    if (p.type === 'ice') {
      topColor = '#7dd3fc';
      edgeColor = '#0284c7';
    } else if (p.type === 'cracked') {
      topColor = '#784829';
      edgeColor = '#3f2210';
    } else if (p.type === 'checkpoint') {
      topColor = '#b47438';
      edgeColor = '#6b3e16';
    } else if (p.type === 'trap') {
      topColor = p.trapState === 'warning' ? '#b45309' : '#7c4a2b';
      edgeColor = '#451a03';
    } else if (p.type === 'narrow') {
      topColor = ch.woodLight;
      edgeColor = ch.woodDark;
    }

    // Bottom edge bevel
    ctx.fillStyle = edgeColor;
    roundRectPath(ctx, -w * 0.5, -h * 0.5 + 4, w, h, 7);
    ctx.fill();

    // Main plank top surface
    ctx.fillStyle = topColor;
    roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h - 3, 7);
    ctx.fill();

    // Subtle wood grain or frost glaze
    if (p.type === 'ice') {
      const iceGrad = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
      iceGrad.addColorStop(0, 'rgba(240, 249, 255, 0.85)');
      iceGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.45)');
      iceGrad.addColorStop(1, 'rgba(224, 242, 254, 0.82)');
      ctx.fillStyle = iceGrad;
      roundRectPath(ctx, -w * 0.5 + 2, -h * 0.5 + 2, w - 4, h - 7, 6);
      ctx.fill();

      // Diagonal ice shine streaks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.25, -h * 0.34);
      ctx.lineTo(-w * 0.08, h * 0.22);
      ctx.moveTo(w * 0.1, -h * 0.34);
      ctx.lineTo(w * 0.24, h * 0.16);
      ctx.stroke();
    } else {
      // Wood highlight & plank grooves
      ctx.strokeStyle = 'rgba(255, 236, 210, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, -h * 0.22);
      ctx.lineTo(w * 0.45, -h * 0.22);
      ctx.moveTo(-w * 0.42, h * 0.14);
      ctx.lineTo(w * 0.42, h * 0.14);
      ctx.stroke();

      // Nail heads near rope ties
      ctx.fillStyle = 'rgba(28, 18, 10, 0.65)';
      ctx.beginPath();
      ctx.arc(-w * 0.5 + 10, -h * 0.2, 2.5, 0, Math.PI * 2);
      ctx.arc(-w * 0.5 + 10, h * 0.18, 2.5, 0, Math.PI * 2);
      ctx.arc(w * 0.5 - 10, -h * 0.2, 2.5, 0, Math.PI * 2);
      ctx.arc(w * 0.5 - 10, h * 0.18, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cracked plank fissures + warning progress
    if (p.type === 'cracked') {
      ctx.strokeStyle = p.crumbling ? '#fde047' : '#291206';
      ctx.lineWidth = p.crumbling ? 2.8 : 2.2;
      ctx.beginPath();
      ctx.moveTo(-14, -h * 0.48);
      ctx.lineTo(-3, -6);
      ctx.lineTo(8, 4);
      ctx.lineTo(-2, h * 0.44);
      ctx.moveTo(-3, -6);
      ctx.lineTo(15, -14);
      ctx.stroke();
    }

    // Trap plank brass latch & amber warning
    if (p.type === 'trap') {
      const warn = p.trapState === 'warning';
      ctx.strokeStyle = warn ? '#fef08a' : '#f59e0b';
      ctx.lineWidth = warn ? 3 : 2;
      roundRectPath(ctx, -w * 0.34, -h * 0.34, w * 0.68, h * 0.62, 5);
      ctx.stroke();

      // Center seam line
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.45);
      ctx.lineTo(0, h * 0.42);
      ctx.stroke();

      if (warn) {
        const pulse = 0.35 + Math.abs(Math.sin(time * 24)) * 0.45;
        ctx.fillStyle = 'rgba(251, 191, 36, ' + pulse.toFixed(2) + ')';
        roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h - 3, 7);
        ctx.fill();
      }
    }

    // Checkpoint safe emblem & lanterns
    if (p.type === 'checkpoint') {
      ctx.strokeStyle = checkpointLit ? '#fde047' : 'rgba(254, 240, 138, 0.5)';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, -w * 0.46, -h * 0.42, w * 0.92, h * 0.78, 6);
      ctx.stroke();

      drawLanternPost(ctx, -w * 0.5 - 6, 0, time, checkpointLit);
      drawLanternPost(ctx, w * 0.5 + 6, 0, time, checkpointLit);
    }

    ctx.restore();
  }

  function drawFish(ctx, x, y, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(phase * 1.4) * 0.14);

    // Warm golden aura
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // Tail fin
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-17, -7);
    ctx.lineTo(-17, 7);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(1, 0, 12, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Eye
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(6.5, -1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTouchGuide(ctx, tx, ty, kx, ky) {
    ctx.save();
    // Dashed subtle tether from finger to kitty (clearly shows 55px upward touch offset!)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(kx, ky + 14);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawKitty(ctx, kitty, x, y, time, skin, windForce, phase) {
    ctx.save();
    ctx.translate(x, y);

    const fallScale = kitty.falling ? Math.max(0.28, 1 - kitty.fallTimer * 1.15) : 1;
    const fallAlpha = kitty.falling ? Math.max(0, 1 - kitty.fallTimer * 1.25) : 1;
    ctx.globalAlpha = fallAlpha;

    // Balance warning arc directly underneath Kitty
    if (!kitty.falling && phase === 'playing') {
      const danger = Math.abs(kitty.balance);
      const radius = 29;
      ctx.save();
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 4, radius, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      const arcColor = danger > 0.72 ? '#fb7185' : (danger > 0.45 ? '#fbbf24' : '#34d399');
      ctx.strokeStyle = arcColor;
      const centerAngle = Math.PI * 0.5;
      const tiltAngle = centerAngle - kitty.balance * (Math.PI * 0.34);
      ctx.beginPath();
      ctx.arc(0, 4, radius, Math.min(centerAngle, tiltAngle), Math.max(centerAngle, tiltAngle));
      ctx.stroke();

      // Tiny glowing balance dot
      ctx.fillStyle = arcColor;
      ctx.beginPath();
      ctx.arc(Math.cos(tiltAngle) * radius, 4 + Math.sin(tiltAngle) * radius, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.scale(fallScale, fallScale);

    // Shadow on plank
    if (!kitty.falling) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 11, kitty.bracing ? 20 : 17, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Body lean & tiptoe bob
    const lean = kitty.falling
      ? kitty.fallSpin
      : (kitty.balance * 0.32 + Math.sin(kitty.stepPhase) * 0.055);
    const bob = kitty.falling ? 0 : Math.abs(Math.sin(kitty.stepPhase)) * -3.8;
    const crouchScaleY = kitty.bracing ? 0.86 : 1.0;

    ctx.translate(0, bob);
    ctx.rotate(lean);
    ctx.scale(kitty.bracing ? 1.08 : 1.0, crouchScaleY);

    // 1. Animated Counter-Balance Tail (swings opposite to lean!)
    ctx.save();
    const tailWag = -kitty.balance * 1.15 + Math.sin(time * 5.2 + kitty.stepPhase) * 0.25;
    ctx.strokeStyle = skin.furDark;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(tailWag * 14, 24, tailWag * 22, 34);
    ctx.stroke();

    ctx.strokeStyle = skin.fur;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(tailWag * 14, 24, tailWag * 22, 34);
    ctx.stroke();

    // White tail tip
    ctx.fillStyle = skin.belly;
    ctx.beginPath();
    ctx.arc(tailWag * 22, 34, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Tiptoeing Paws
    const leftPawY = -10 + Math.sin(kitty.stepPhase) * 5.5;
    const rightPawY = -10 - Math.sin(kitty.stepPhase) * 5.5;
    ctx.fillStyle = skin.belly;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;

    // Front paws
    ctx.beginPath();
    ctx.ellipse(-9, leftPawY, 5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(9, rightPawY, 5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Back paws
    ctx.beginPath();
    ctx.ellipse(-9, 10 - Math.sin(kitty.stepPhase) * 3.5, 4.8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(9, 10 + Math.sin(kitty.stepPhase) * 3.5, 4.8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Cute Chubby Body
    ctx.fillStyle = skin.fur;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 15, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tabby back stripes
    ctx.strokeStyle = skin.furDark;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(6, 4);
    ctx.moveTo(-4, 9);
    ctx.lineTo(4, 9);
    ctx.stroke();

    // 4. Cozy Knitted Scarf (tails flutter in wind!)
    const scarfFlutter = (windForce * 0.14) + Math.sin(time * 9) * 3;
    ctx.fillStyle = skin.scarf;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    // Scarf tail
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.quadraticCurveTo(18 + scarfFlutter * 0.5, 2, 22 + scarfFlutter, 11);
    ctx.lineTo(15 + scarfFlutter * 0.8, 15);
    ctx.quadraticCurveTo(11 + scarfFlutter * 0.4, 5, 4, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Scarf collar wrap
    roundRectPath(ctx, -14, -10, 28, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.scarfStripe;
    ctx.fillRect(-5, -9, 3, 6.5);
    ctx.fillRect(3, -9, 3, 6.5);

    // 5. Adorable Cat Head
    ctx.fillStyle = skin.fur;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -16, 15.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    // Left ear
    ctx.fillStyle = skin.fur;
    ctx.beginPath();
    ctx.moveTo(-13, -22);
    ctx.lineTo(-15, -34);
    ctx.lineTo(-4, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.moveTo(-11.5, -24);
    ctx.lineTo(-13, -31);
    ctx.lineTo(-6.5, -26.5);
    ctx.closePath();
    ctx.fill();

    // Right ear
    ctx.fillStyle = skin.fur;
    ctx.beginPath();
    ctx.moveTo(13, -22);
    ctx.lineTo(15, -34);
    ctx.lineTo(4, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.moveTo(11.5, -24);
    ctx.lineTo(13, -31);
    ctx.lineTo(6.5, -26.5);
    ctx.closePath();
    ctx.fill();

    // Forehead stripes
    ctx.strokeStyle = skin.furDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, -23);
    ctx.moveTo(-4, -27);
    ctx.lineTo(-3, -23.5);
    ctx.moveTo(4, -27);
    ctx.lineTo(3, -23.5);
    ctx.stroke();

    // Cheek muzzle
    ctx.fillStyle = skin.belly;
    ctx.beginPath();
    ctx.ellipse(0, -12, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Eyes (normal, panicked wobble, or joyful victory!)
    const worried = Math.abs(kitty.balance) > 0.68 || kitty.falling;
    if (phase === 'victory') {
      // Happy ^ ^ closed eyes
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-5.5, -16, 3.2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5.5, -16, 3.2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      const eyeR = worried ? 3.8 : 3.0;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-5.8, -16.5, eyeR, 0, Math.PI * 2);
      ctx.arc(5.8, -16.5, eyeR, 0, Math.PI * 2);
      ctx.fill();

      // Eye shine highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6.8, -17.6, worried ? 1.5 : 1.2, 0, Math.PI * 2);
      ctx.arc(4.8, -17.6, worried ? 1.5 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little pink nose
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(0, -13.5, 2, 0, Math.PI * 2);
    ctx.fill();

    // Whiskers
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -13); ctx.lineTo(-19, -14.5);
    ctx.moveTo(-11, -11); ctx.lineTo(-18.5, -10.5);
    ctx.moveTo(11, -13); ctx.lineTo(19, -14.5);
    ctx.moveTo(11, -11); ctx.lineTo(18.5, -10.5);
    ctx.stroke();

    // Bracing shield shimmer when Shift / Crouch is active
    if (kitty.bracing && !kitty.falling) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -8, 25, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawParticles(ctx, particles, centerX, toScreenY, layer) {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      if (pt.layer !== layer) continue;
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      const sx = centerX + pt.x;
      const sy = toScreenY(pt.y);

      ctx.globalAlpha = alpha;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5 * alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, pt.size + (1 - alpha) * 34, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'splinter') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size, -pt.size * 0.35, pt.size * 2, pt.size * 0.7);
        ctx.restore();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(sx, sy, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawWeather(ctx, W, H, state, time) {
    const level = state.level;

    // 1. Snow & Blizzard flakes
    ctx.save();
    ctx.fillStyle = level.chapter.snowTint;
    const windDrift = state.windForce * 0.9;
    for (let i = 0; i < state.snowflakes.length; i++) {
      const f = state.snowflakes[i];
      ctx.globalAlpha = f.alpha;
      if (Math.abs(windDrift) > 45 || level.blizzardIntensity > 0.5) {
        // Driving blizzard streak
        ctx.strokeStyle = level.chapter.snowTint;
        ctx.lineWidth = f.r;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x - windDrift * 0.14, f.y - f.vy * 0.08);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. Visible Wind Gust Ribbons when crosswind is active
    if (Math.abs(state.windForce) > 18) {
      const dir = state.windForce > 0 ? 1 : -1;
      const strengthNorm = Math.min(1, Math.abs(state.windForce) / 140);
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, ' + (0.14 + strengthNorm * 0.28).toFixed(2) + ')';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';

      for (let i = 0; i < 6; i++) {
        const yPos = ((i * 137 + 90) % (H - 120)) + 60;
        const span = 120 + strengthNorm * 110;
        const speed = (320 + strengthNorm * 420) * dir;
        let xStart = ((time * speed + i * 263) % (W + 300));
        if (xStart < -150) xStart += W + 300;
        xStart -= 150;

        ctx.beginPath();
        ctx.moveTo(xStart, yPos);
        ctx.bezierCurveTo(
          xStart + span * 0.33 * dir, yPos - 14,
          xStart + span * 0.66 * dir, yPos + 14,
          xStart + span * dir, yPos
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Quake Warning Vignette Pulse
    if (state.quakeWarning > 0 || state.quakeActive > 0) {
      const intensity = state.quakeActive > 0 ? 0.24 : 0.14 * Math.abs(Math.sin(time * 16));
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(251, 146, 60, ' + intensity.toFixed(2) + ')');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }
  }

  global.KittyRenderer = {
    drawScene: drawScene
  };
})(window);

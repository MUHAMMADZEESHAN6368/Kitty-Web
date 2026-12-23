package com.example.game

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

@Composable
fun KittyBridgeCanvas(
  vm: KittyGameViewModel,
  modifier: Modifier = Modifier
) {
  // Read frameTick so Canvas redraws smoothly every frame
  val tick = vm.frameTick

  Canvas(
    modifier = modifier
      .fillMaxSize()
      .onSizeChanged { sz ->
        vm.onViewportResize(sz.width.toFloat(), sz.height.toFloat())
      }
      .pointerInput(vm) {
        awaitEachGesture {
          val down = awaitFirstDown(requireUnconsumed = false)
          if (vm.phase != GamePhase.PLAYING) return@awaitEachGesture
          val isTouch = down.type != PointerType.Mouse
          vm.pointerIsTouch = isTouch
          vm.pointerActive = true
          vm.pointerLogicalX = (down.position.x / size.width.coerceAtLeast(1)) * vm.viewW
          vm.pointerLogicalY = (down.position.y / size.height.coerceAtLeast(1)) * vm.viewH

          while (true) {
            val event = awaitPointerEvent()
            val change = event.changes.firstOrNull { it.id == down.id } ?: break
            if (!change.pressed) {
              vm.pointerActive = false
              break
            }
            vm.pointerLogicalX = (change.position.x / size.width.coerceAtLeast(1)) * vm.viewW
            vm.pointerLogicalY = (change.position.y / size.height.coerceAtLeast(1)) * vm.viewH
            change.consume()
          }
          vm.pointerActive = false
        }
      }
  ) {
    // Use tick to keep Compose snapshot dependency active
    if (tick < 0) return@Canvas

    val scaleX = size.width / vm.viewW
    val scaleY = size.height / vm.viewH

    scale(scaleX = scaleX, scaleY = scaleY, pivot = Offset.Zero) {
      drawWorldScene(vm)
    }
  }
}

private fun DrawScope.drawWorldScene(vm: KittyGameViewModel) {
  val w = vm.viewW
  val h = vm.viewH
  val lv = vm.level
  val ch = lv.chapter
  val time = vm.time
  val camY = vm.cameraY
  val centerX = w * 0.5f + vm.shakeX
  val baseScreenY = h * 0.72f + vm.shakeY

  fun toScreenY(worldY: Float): Float = baseScreenY - (worldY - camY)

  // 1. Freezing river backdrop
  drawRect(
    brush = Brush.verticalGradient(listOf(ch.riverTop, ch.riverMid, ch.riverBot)),
    topLeft = Offset.Zero,
    size = Size(w, h)
  )

  // 2. Aurora reflection (Chapters 3-5)
  if (ch.hasAurora) {
    drawRect(
      brush = Brush.linearGradient(
        colors = listOf(Color.Transparent, ch.auroraPrimary.copy(alpha = 0.16f), ch.auroraSecondary.copy(alpha = 0.12f), Color.Transparent),
        start = Offset(0f, h * 0.05f),
        end = Offset(w, h * 0.55f)
      ),
      size = Size(w, h * 0.6f)
    )
  }

  // 3. Flowing river currents
  val rowSpacing = 48f
  val firstRow = (camY / rowSpacing).toInt() - 2
  val visibleRows = (h / rowSpacing).toInt() + 5
  for (r in firstRow until firstRow + visibleRows) {
    val sy = toScreenY(r * rowSpacing)
    if (sy < -20f || sy > h + 20f) continue
    val speed = 42f + ((r * 37) and 31)
    val ox = ((time * speed + r * 173f) % (w + 200f)) - 100f
    drawLine(
      color = Color(0xFFBAE6FD).copy(alpha = 0.14f),
      start = Offset(ox, sy),
      end = Offset(ox + 72f, sy),
      strokeWidth = 2.2f,
      cap = StrokeCap.Round
    )
  }

  // 4. Drifting ice floes
  for (floe in vm.iceFloes) {
    val sy = toScreenY(floe.worldY)
    if (sy < -70f || sy > h + 70f) continue
    translate(floe.x, sy) {
      rotate(floe.rot * 57.3f, pivot = Offset.Zero) {
        drawOval(
          color = Color(0xFF031220).copy(alpha = 0.25f),
          topLeft = Offset(-floe.radius, -floe.radius * 0.55f + 6f),
          size = Size(floe.radius * 2f, floe.radius * 1.1f)
        )
        drawOval(
          color = ch.iceColor.copy(alpha = 0.72f),
          topLeft = Offset(-floe.radius, -floe.radius * 0.55f),
          size = Size(floe.radius * 2f, floe.radius * 1.1f)
        )
      }
    }
  }

  // 5. Snowy pine canyon banks on wide screens
  val bankW = ((w - 620f) * 0.28f).coerceAtLeast(0f)
  if (bankW > 32f) {
    drawRect(
      brush = Brush.horizontalGradient(listOf(ch.pineColor, Color.Transparent), 0f, bankW + 24f),
      size = Size(bankW + 24f, h)
    )
    drawRect(
      brush = Brush.horizontalGradient(listOf(Color.Transparent, ch.pineColor), w - bankW - 24f, w),
      topLeft = Offset(w - bankW - 24f, 0f),
      size = Size(bankW + 24f, h)
    )
  }

  // 6. Start Pier & Finish Cabin
  drawStartPier(centerX, toScreenY(0f), ch)
  drawFinishCabin(centerX, toScreenY(lv.bridgeEndY), time, ch)

  // 7. Bridge side suspension ropes (shadow)
  drawRopes(vm, centerX, ::toScreenY, shadow = true)

  // 8. Planks
  for (p in lv.planks) {
    if (p.broken) continue
    val sy = toScreenY(p.worldY)
    if (sy < -90f || sy > h + 90f) continue
    val px = centerX + vm.getPlankCenterX(p)
    drawPlank(p, px, sy, time, ch, p.index == lv.checkpointIndex && vm.checkpointReached)
  }

  // 9. Bridge upper handrails
  drawRopes(vm, centerX, ::toScreenY, shadow = false)

  // 10. Golden Fish collectibles
  for (f in lv.fishes) {
    if (f.collected) continue
    val p = lv.planks.getOrNull(f.plankIndex) ?: continue
    if (p.broken) continue
    val sy = toScreenY(f.worldY)
    if (sy < -50f || sy > h + 50f) continue
    val fx = centerX + vm.getPlankCenterX(p) + f.localOffsetX
    val bob = sin(time * 4.2f + f.bobPhase) * 5f
    drawFish(fx, sy - 6f + bob)
  }

  // 11. Touch guide ring ONLY when touchscreen is actively dragging
  val kx = centerX + vm.kittyX
  val ky = toScreenY(vm.kittyY)
  if (vm.pointerActive && vm.pointerIsTouch && vm.phase == GamePhase.PLAYING) {
    drawLine(
      color = Color.White.copy(alpha = 0.25f),
      start = Offset(vm.pointerLogicalX, vm.pointerLogicalY),
      end = Offset(kx, ky + 14f),
      strokeWidth = 2f
    )
    drawCircle(
      color = Color.White.copy(alpha = 0.34f),
      radius = 15f,
      center = Offset(vm.pointerLogicalX, vm.pointerLogicalY),
      style = Stroke(width = 2f)
    )
  }

  // 12. Kitty Character
  drawKitty(vm, kx, ky, time)

  // 13. Particles
  for (pt in vm.particles) {
    val alpha = (pt.life / pt.maxLife).coerceIn(0f, 1f)
    val sx = centerX + pt.x
    val sy = toScreenY(pt.y)
    if (pt.isRing) {
      drawCircle(
        color = pt.color.copy(alpha = alpha),
        radius = pt.size + (1f - alpha) * 34f,
        center = Offset(sx, sy),
        style = Stroke(width = 2.5f * alpha)
      )
    } else {
      drawCircle(
        color = pt.color.copy(alpha = alpha),
        radius = pt.size * (0.4f + alpha * 0.6f),
        center = Offset(sx, sy)
      )
    }
  }

  // 14. Snow & Wind Ribbons
  for (s in vm.snowflakes) {
    drawCircle(
      color = ch.snowTint.copy(alpha = s.alpha),
      radius = s.r,
      center = Offset(s.x, s.y)
    )
  }
  if (abs(vm.windForce) > 18f) {
    val dir = if (vm.windForce > 0f) 1f else -1f
    val str = (abs(vm.windForce) / 140f).coerceIn(0f, 1f)
    for (i in 0 until 5) {
      val yPos = ((i * 145f + 90f) % (h - 100f)) + 50f
      val span = 110f + str * 90f
      var xStart = ((time * (320f + str * 360f) * dir + i * 240f) % (w + 260f))
      if (xStart < -130f) xStart += w + 260f
      xStart -= 130f
      drawLine(
        color = Color(0xFFE0F2FE).copy(alpha = 0.18f + str * 0.28f),
        start = Offset(xStart, yPos),
        end = Offset(xStart + span * dir, yPos + 5f),
        strokeWidth = 2.5f,
        cap = StrokeCap.Round
      )
    }
  }

  // 15. Quake Warning Vignette
  if (vm.quakeWarning > 0f || vm.quakeActive > 0f) {
    val a = if (vm.quakeActive > 0f) 0.24f else 0.14f * abs(sin(time * 16f))
    drawRect(
      brush = Brush.radialGradient(
        colors = listOf(Color.Transparent, Color(0xFFFB923C).copy(alpha = a)),
        center = Offset(w * 0.5f, h * 0.5f),
        radius = maxOf(w, h) * 0.65f
      ),
      size = Size(w, h)
    )
  }
}

private fun DrawScope.drawStartPier(cx: Float, sy: Float, ch: ChapterTheme) {
  drawOval(ch.snowTint, Offset(cx - 260f, sy + 10f), Size(520f, 190f))
  drawRoundRect(Color(0xFF040F1C).copy(alpha = 0.35f), Offset(cx - 112f, sy - 54f), Size(224f, 110f), CornerRadius(14f, 14f))
  drawRoundRect(ch.woodDark, Offset(cx - 112f, sy - 64f), Size(224f, 110f), CornerRadius(14f, 14f))
  for (i in 0..3) {
    drawRoundRect(
      color = if (i % 2 == 0) ch.woodBase else ch.woodLight,
      topLeft = Offset(cx - 106f, sy - 58f + i * 25f),
      size = Size(212f, 21f),
      cornerRadius = CornerRadius(5f, 5f)
    )
  }
}

private fun DrawScope.drawFinishCabin(cx: Float, sy: Float, time: Float, ch: ChapterTheme) {
  drawCircle(
    brush = Brush.radialGradient(
      listOf(Color(0xFFFBBF24).copy(alpha = 0.38f), Color.Transparent),
      center = Offset(cx, sy - 30f),
      radius = 165f
    ),
    radius = 165f,
    center = Offset(cx, sy - 30f)
  )
  drawOval(ch.snowTint, Offset(cx - 280f, sy - 190f), Size(560f, 195f))
  drawRoundRect(ch.woodDark, Offset(cx - 116f, sy - 34f), Size(232f, 88f), CornerRadius(14f, 14f))
  for (i in 0..2) {
    drawRoundRect(
      color = if (i % 2 == 0) ch.woodLight else ch.woodBase,
      topLeft = Offset(cx - 110f, sy - 28f + i * 26f),
      size = Size(220f, 22f),
      cornerRadius = CornerRadius(5f, 5f)
    )
  }
  // Golden welcome mat
  drawRoundRect(Color(0xFFF59E0B), Offset(cx - 44f, sy - 16f), Size(88f, 32f), CornerRadius(8f, 8f))
  // Cozy cabin
  drawRoundRect(Color(0xFF5C3317), Offset(cx - 84f, sy - 118f), Size(168f, 76f), CornerRadius(12f, 12f))
  drawRoundRect(Color.White, Offset(cx - 90f, sy - 124f), Size(180f, 44f), CornerRadius(14f, 14f))
  val flicker = 0.86f + sin(time * 7f) * 0.14f
  drawRoundRect(Color(0xFFFDE047).copy(alpha = flicker), Offset(cx - 58f, sy - 74f), Size(30f, 22f), CornerRadius(4f, 4f))
  drawRoundRect(Color(0xFFFDE047).copy(alpha = flicker), Offset(cx + 28f, sy - 74f), Size(30f, 22f), CornerRadius(4f, 4f))
  drawRoundRect(Color(0xFF92400E), Offset(cx - 16f, sy - 74f), Size(32f, 32f), CornerRadius(5f, 5f))
}

private fun DrawScope.drawRopes(
  vm: KittyGameViewModel,
  centerX: Float,
  toScreenY: (Float) -> Float,
  shadow: Boolean
) {
  val planks = vm.level.planks
  if (planks.isEmpty()) return
  val dy = if (shadow) 14f else 0f
  for (side in listOf(-1f, 1f)) {
    val path = Path()
    path.moveTo(centerX + side * 102f, toScreenY(60f) + dy)
    for (p in planks) {
      val px = centerX + vm.getPlankCenterX(p) + side * (p.width * 0.5f + 8f)
      path.lineTo(px, toScreenY(p.worldY) + dy)
    }
    path.lineTo(centerX + side * 104f, toScreenY(vm.level.bridgeEndY - 22f) + dy)
    drawPath(
      path = path,
      color = if (shadow) Color(0xFF030F1C).copy(alpha = 0.34f) else Color(0xFFD6B07C),
      style = Stroke(width = if (shadow) 7f else 4f, cap = StrokeCap.Round)
    )
  }
}

private fun DrawScope.drawPlank(
  p: PlankData,
  cx: Float,
  sy: Float,
  time: Float,
  ch: ChapterTheme,
  checkpointLit: Boolean
) {
  var jx = 0f
  var jy = 0f
  var alpha = 1f
  if (p.crumbling) {
    val ratio = p.crumbleTimer / p.crumbleDuration
    val mag = 2f + ratio * 5.5f
    jx = (Random.nextFloat() - 0.5f) * mag
    jy = (Random.nextFloat() - 0.5f) * mag * 0.5f
    if (ratio > 0.72f) alpha = (1f - (ratio - 0.72f) * 2.4f).coerceAtLeast(0.3f)
  } else if (p.type == PlankType.TRAP && p.trapState == TrapState.WARNING) {
    jx = sin(time * 48f) * 2.6f
  }

  val x = cx + jx
  val y = sy + jy
  val w = p.width
  val h = p.depth

  if (p.type == PlankType.TRAP && p.trapState == TrapState.OPEN) {
    drawRect(Color(0xFF040F1C).copy(alpha = 0.25f), Offset(x - w * 0.5f, y - h * 0.5f), Size(w, h))
    drawRoundRect(Color(0xFF5C341D), Offset(x - w * 0.5f - 6f, y - h * 0.5f + 4f), Size(16f, h - 8f), CornerRadius(4f, 4f))
    drawRoundRect(Color(0xFF5C341D), Offset(x + w * 0.5f - 10f, y - h * 0.5f + 4f), Size(16f, h - 8f), CornerRadius(4f, 4f))
    drawLine(Color(0xFFF87171).copy(alpha = 0.8f), Offset(x - 14f, y - 10f), Offset(x + 14f, y + 10f), strokeWidth = 2.6f)
    drawLine(Color(0xFFF87171).copy(alpha = 0.8f), Offset(x + 14f, y - 10f), Offset(x - 14f, y + 10f), strokeWidth = 2.6f)
    return
  }

  val topColor = when (p.type) {
    PlankType.ICE -> Color(0xFF7DD3FC)
    PlankType.CRACKED -> Color(0xFF784829)
    PlankType.CHECKPOINT -> Color(0xFFB47438)
    PlankType.TRAP -> if (p.trapState == TrapState.WARNING) Color(0xFFB45309) else Color(0xFF7C4A2B)
    PlankType.NARROW -> ch.woodLight
    PlankType.NORMAL -> ch.woodBase
  }
  val edgeColor = when (p.type) {
    PlankType.ICE -> Color(0xFF0284C7)
    PlankType.CRACKED -> Color(0xFF3F2210)
    PlankType.CHECKPOINT -> Color(0xFF6B3E16)
    PlankType.TRAP -> Color(0xFF451A03)
    else -> ch.woodDark
  }

  // Drop shadow
  drawRoundRect(Color(0xFF030F1C).copy(alpha = 0.35f * alpha), Offset(x - w * 0.5f, y - h * 0.5f + 9f), Size(w, h), CornerRadius(8f, 8f))
  // Edge bevel
  drawRoundRect(edgeColor.copy(alpha = alpha), Offset(x - w * 0.5f, y - h * 0.5f + 4f), Size(w, h), CornerRadius(7f, 7f))
  // Top plank
  drawRoundRect(topColor.copy(alpha = alpha), Offset(x - w * 0.5f, y - h * 0.5f), Size(w, h - 3f), CornerRadius(7f, 7f))

  if (p.type == PlankType.ICE) {
    drawLine(Color.White.copy(alpha = 0.7f), Offset(x - w * 0.25f, y - h * 0.3f), Offset(x - w * 0.08f, y + h * 0.2f), strokeWidth = 2.5f)
    drawLine(Color.White.copy(alpha = 0.7f), Offset(x + w * 0.1f, y - h * 0.3f), Offset(x + w * 0.24f, y + h * 0.16f), strokeWidth = 2.5f)
  } else if (p.type == PlankType.CRACKED) {
    val crackColor = if (p.crumbling) Color(0xFFFDE047) else Color(0xFF291206)
    drawLine(crackColor, Offset(x - 12f, y - h * 0.45f), Offset(x + 4f, y + 2f), strokeWidth = 2.5f)
    drawLine(crackColor, Offset(x + 4f, y + 2f), Offset(x - 4f, y + h * 0.42f), strokeWidth = 2.5f)
  } else if (p.type == PlankType.TRAP) {
    val warn = p.trapState == TrapState.WARNING
    drawRoundRect(
      color = if (warn) Color(0xFFFEF08A) else Color(0xFFF59E0B),
      topLeft = Offset(x - w * 0.34f, y - h * 0.32f),
      size = Size(w * 0.68f, h * 0.6f),
      cornerRadius = CornerRadius(5f, 5f),
      style = Stroke(width = if (warn) 3f else 2f)
    )
    drawLine(if (warn) Color(0xFFFEF08A) else Color(0xFFF59E0B), Offset(x, y - h * 0.44f), Offset(x, y + h * 0.4f), strokeWidth = 2f)
  } else if (p.type == PlankType.CHECKPOINT) {
    drawRoundRect(
      color = if (checkpointLit) Color(0xFFFDE047) else Color(0xFFFEF08A).copy(alpha = 0.45f),
      topLeft = Offset(x - w * 0.45f, y - h * 0.4f),
      size = Size(w * 0.9f, h * 0.76f),
      cornerRadius = CornerRadius(6f, 6f),
      style = Stroke(width = 2.5f)
    )
    if (checkpointLit) {
      val pulse = 26f + sin(time * 5.2f) * 5f
      drawCircle(Color(0xFFFDE047).copy(alpha = 0.45f), pulse, Offset(x - w * 0.5f - 6f, y))
      drawCircle(Color(0xFFFDE047).copy(alpha = 0.45f), pulse, Offset(x + w * 0.5f + 6f, y))
    }
    drawCircle(Color(0xFFFEF08A), 5.5f, Offset(x - w * 0.5f - 6f, y))
    drawCircle(Color(0xFFFEF08A), 5.5f, Offset(x + w * 0.5f + 6f, y))
  }
}

private fun DrawScope.drawFish(x: Float, y: Float) {
  drawCircle(
    brush = Brush.radialGradient(listOf(Color(0xFFFDE047).copy(alpha = 0.68f), Color.Transparent), Offset(x, y), 22f),
    radius = 22f,
    center = Offset(x, y)
  )
  val tail = Path().apply {
    moveTo(x - 9f, y)
    lineTo(x - 17f, y - 7f)
    lineTo(x - 17f, y + 7f)
    close()
  }
  drawPath(tail, Color(0xFFF59E0B))
  drawOval(Color(0xFFFDE047), Offset(x - 11f, y - 7.5f), Size(24f, 15f))
  drawOval(Color(0xFFB45309), Offset(x - 11f, y - 7.5f), Size(24f, 15f), style = Stroke(width = 1.6f))
  drawCircle(Color(0xFF1E293B), 1.8f, Offset(x + 6.5f, y - 1.5f))
}

private fun DrawScope.drawKitty(vm: KittyGameViewModel, x: Float, y: Float, time: Float) {
  val skin = vm.activeSkin
  val fallScale = if (vm.kittyFalling) (1f - vm.kittyFallTimer * 1.15f).coerceAtLeast(0.28f) else 1f
  val fallAlpha = if (vm.kittyFalling) (1f - vm.kittyFallTimer * 1.25f).coerceIn(0f, 1f) else 1f

  translate(x, y) {
    // Balance warning arc underneath Kitty
    if (!vm.kittyFalling && vm.phase == GamePhase.PLAYING) {
      val danger = abs(vm.kittyBalance)
      val arcColor = when {
        danger > 0.72f -> Color(0xFFFB7185)
        danger > 0.45f -> Color(0xFFFBBF24)
        else -> Color(0xFF34D399)
      }
      drawArc(
        color = Color(0xFF0F172A).copy(alpha = 0.45f),
        startAngle = 25f,
        sweepAngle = 130f,
        useCenter = false,
        topLeft = Offset(-29f, -25f),
        size = Size(58f, 58f),
        style = Stroke(width = 4f, cap = StrokeCap.Round)
      )
      val sweep = (-vm.kittyBalance * 60f).coerceIn(-62f, 62f)
      drawArc(
        color = arcColor,
        startAngle = 90f,
        sweepAngle = sweep,
        useCenter = false,
        topLeft = Offset(-29f, -25f),
        size = Size(58f, 58f),
        style = Stroke(width = 4.4f, cap = StrokeCap.Round)
      )
    }

    scale(fallScale, fallScale, pivot = Offset.Zero) {
      if (!vm.kittyFalling) {
        drawOval(Color.Black.copy(alpha = 0.28f), Offset(-18f, 2f), Size(36f, 18f))
      }

      val leanDeg = if (vm.kittyFalling) {
        vm.kittyFallSpin * 57.3f
      } else {
        (vm.kittyBalance * 0.32f + sin(vm.kittyStepPhase) * 0.055f) * 57.3f
      }
      val bob = if (vm.kittyFalling) 0f else abs(sin(vm.kittyStepPhase)) * -3.8f

      translate(0f, bob) {
        rotate(leanDeg, pivot = Offset.Zero) {
          // Tail
          val tailWag = -vm.kittyBalance * 1.15f + sin(time * 5.2f + vm.kittyStepPhase) * 0.25f
          val tailPath = Path().apply {
            moveTo(0f, 12f)
            quadraticTo(tailWag * 14f, 24f, tailWag * 22f, 34f)
          }
          drawPath(tailPath, skin.furDark.copy(alpha = fallAlpha), style = Stroke(width = 8f, cap = StrokeCap.Round))
          drawPath(tailPath, skin.fur.copy(alpha = fallAlpha), style = Stroke(width = 5.5f, cap = StrokeCap.Round))
          drawCircle(skin.belly.copy(alpha = fallAlpha), 3.3f, Offset(tailWag * 22f, 34f))

          // Paws
          val lpY = -10f + sin(vm.kittyStepPhase) * 5.5f
          val rpY = -10f - sin(vm.kittyStepPhase) * 5.5f
          drawCircle(skin.belly.copy(alpha = fallAlpha), 4.8f, Offset(-9f, lpY))
          drawCircle(skin.belly.copy(alpha = fallAlpha), 4.8f, Offset(9f, rpY))
          drawCircle(skin.belly.copy(alpha = fallAlpha), 4.5f, Offset(-9f, 10f))
          drawCircle(skin.belly.copy(alpha = fallAlpha), 4.5f, Offset(9f, 10f))

          // Body
          drawOval(skin.fur.copy(alpha = fallAlpha), Offset(-15f, -11.5f), Size(30f, 27f))
          drawOval(Color(0xFF1E293B).copy(alpha = fallAlpha), Offset(-15f, -11.5f), Size(30f, 27f), style = Stroke(width = 2f))

          // Scarf
          val flutter = vm.windForce * 0.14f + sin(time * 9f) * 3f
          val scarfTail = Path().apply {
            moveTo(8f, -4f)
            lineTo(22f + flutter, 11f)
            lineTo(15f + flutter * 0.8f, 15f)
            lineTo(4f, -1f)
            close()
          }
          drawPath(scarfTail, skin.scarf.copy(alpha = fallAlpha))
          drawRoundRect(skin.scarf.copy(alpha = fallAlpha), Offset(-14f, -10f), Size(28f, 8.5f), CornerRadius(4f, 4f))
          drawRect(skin.scarfStripe.copy(alpha = fallAlpha), Offset(-5f, -9f), Size(3f, 6.5f))
          drawRect(skin.scarfStripe.copy(alpha = fallAlpha), Offset(3f, -9f), Size(3f, 6.5f))

          // Head
          drawOval(skin.fur.copy(alpha = fallAlpha), Offset(-15.5f, -29f), Size(31f, 26f))
          drawOval(Color(0xFF1E293B).copy(alpha = fallAlpha), Offset(-15.5f, -29f), Size(31f, 26f), style = Stroke(width = 2f))

          // Ears
          val leftEar = Path().apply {
            moveTo(-13f, -22f); lineTo(-15f, -34f); lineTo(-4f, -27f); close()
          }
          val rightEar = Path().apply {
            moveTo(13f, -22f); lineTo(15f, -34f); lineTo(4f, -27f); close()
          }
          drawPath(leftEar, skin.fur.copy(alpha = fallAlpha))
          drawPath(leftEar, Color(0xFF1E293B).copy(alpha = fallAlpha), style = Stroke(width = 1.8f))
          drawPath(rightEar, skin.fur.copy(alpha = fallAlpha))
          drawPath(rightEar, Color(0xFF1E293B).copy(alpha = fallAlpha), style = Stroke(width = 1.8f))

          // Muzzle
          drawOval(skin.belly.copy(alpha = fallAlpha), Offset(-7.5f, -17f), Size(15f, 10f))

          // Eyes
          val worried = abs(vm.kittyBalance) > 0.68f || vm.kittyFalling
          val eyeR = if (worried) 3.7f else 3.0f
          drawCircle(Color(0xFF0F172A).copy(alpha = fallAlpha), eyeR, Offset(-5.8f, -16.5f))
          drawCircle(Color(0xFF0F172A).copy(alpha = fallAlpha), eyeR, Offset(5.8f, -16.5f))
          drawCircle(Color.White.copy(alpha = fallAlpha), 1.3f, Offset(-6.8f, -17.5f))
          drawCircle(Color.White.copy(alpha = fallAlpha), 1.3f, Offset(4.8f, -17.5f))

          // Nose
          drawCircle(Color(0xFFFB7185).copy(alpha = fallAlpha), 2.1f, Offset(0f, -13.5f))

          // Bracing halo
          if (vm.kittyBracing && !vm.kittyFalling) {
            drawCircle(Color(0xFF38BDF8).copy(alpha = 0.72f), 25f, Offset(0f, -8f), style = Stroke(width = 2.4f))
          }
        }
      }
    }
  }
}

package com.example.game

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.AndroidViewModel
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

class IceFloe(
  var x: Float,
  val worldY: Float,
  val speed: Float,
  var rot: Float,
  val rotSpeed: Float,
  val radius: Float
)

class Snowflake(
  var x: Float,
  var y: Float,
  val r: Float,
  val vy: Float,
  val vx: Float,
  val alpha: Float
)

class FxParticle(
  var x: Float,
  var y: Float,
  val vx: Float,
  val vy: Float,
  val size: Float,
  var life: Float,
  val maxLife: Float,
  val color: Color,
  val isRing: Boolean = false
)

data class VictorySummary(
  val levelNum: Int,
  val levelName: String,
  val score: Int,
  val stars: Int,
  val fishCollected: Int,
  val totalFish: Int,
  val timeSec: Float,
  val isNewBest: Boolean
)

class KittyGameViewModel(app: Application) : AndroidViewModel(app) {
  private val storage = KittyLocalStorage(app)
  val audio = KittySynthAudio()

  var saveData by mutableStateOf(storage.load())
    private set
  var phase by mutableStateOf(GamePhase.MENU)
    private set
  var level by mutableStateOf(KittyCatalog.buildLevel(saveData.unlockedLevel))
    private set
  var selectedChapter by mutableIntStateOf(level.chapter.id)

  // Live HUD state
  var frameTick by mutableIntStateOf(0)
    private set
  var progressPct by mutableIntStateOf(0)
    private set
  var score by mutableIntStateOf(0)
    private set
  var fishCollected by mutableIntStateOf(0)
    private set
  var checkpointReached by mutableStateOf(false)
    private set
  var reviveUsed by mutableStateOf(false)
    private set
  var reviveReady by mutableStateOf(false)
    private set
  var fallReason by mutableStateOf("")
    private set
  var hazardBannerText by mutableStateOf<String?>(null)
    private set
  var hazardBannerKind by mutableStateOf("none") // "wind" | "quake" | "checkpoint" | "none"
    private set
  var victorySummary by mutableStateOf<VictorySummary?>(null)
    private set

  // Canvas logical coordinate state
  var viewW: Float = 460f
  var viewH: Float = 820f
  var time: Float = 0f
  var runTime: Float = 0f
  var cameraY: Float = 0f

  // Environment forces
  var windForce: Float = 0f
  private var windTarget: Float = 0f
  private var quakeTimer: Float = 999f
  var quakeWarning: Float = 0f
  var quakeActive: Float = 0f
  var shakeX: Float = 0f
  var shakeY: Float = 0f
  private var checkpointBannerTimer: Float = 0f
  private var reviveCooldown: Float = 0f

  // Kitty physics
  var kittyX: Float = 0f
  var kittyY: Float = 26f
  var kittyVx: Float = 0f
  var kittyVy: Float = 0f
  var kittyBalance: Float = 0f
  var kittyStepPhase: Float = 0f
  var kittyBracing: Boolean = false
  var kittyFalling: Boolean = false
  var kittyFallTimer: Float = 0f
  var kittyFallSpin: Float = 0f
  private var nervousCooldown: Float = 0f
  private var splashPlayed: Boolean = false

  // Unified input: Touch (+55dp offset), Mouse (0 offset), Keyboard (Arrows/WASD/Space/Shift)
  var pointerActive: Boolean = false
  var pointerIsTouch: Boolean = true
  var pointerLogicalX: Float = 0f
  var pointerLogicalY: Float = 0f
  var keyLeft: Boolean = false
  var keyRight: Boolean = false
  var keyUp: Boolean = false
  var keyDown: Boolean = false
  var keyBrace: Boolean = false

  // Scene props
  val iceFloes = mutableListOf<IceFloe>()
  val snowflakes = mutableListOf<Snowflake>()
  val particles = mutableListOf<FxParticle>()

  val activeSkin: CoatSkin get() = KittyCatalog.skinById(saveData.selectedSkin)

  init {
    audio.muted = saveData.muted
    initSceneProps()
  }

  fun onViewportResize(canvasPxW: Float, canvasPxH: Float) {
    if (canvasPxW <= 1f || canvasPxH <= 1f) return
    val isLandscape = canvasPxW >= canvasPxH * 1.1f
    if (isLandscape) {
      viewH = 720f
      viewW = (720f * (canvasPxW / canvasPxH)).coerceIn(800f, 1600f)
    } else {
      viewW = 460f
      viewH = (460f * (canvasPxH / canvasPxW)).coerceIn(580f, 1100f)
    }
    if (snowflakes.isEmpty()) initSceneProps()
  }

  private fun initSceneProps() {
    iceFloes.clear()
    val maxY = level.bridgeEndY + 420f
    repeat(22) {
      iceFloes.add(
        IceFloe(
          x = Random.nextFloat() * (viewW + 180f) - 90f,
          worldY = -140f + Random.nextFloat() * maxY,
          speed = 14f + Random.nextFloat() * 24f,
          rot = Random.nextFloat() * (PI.toFloat() * 2f),
          rotSpeed = (Random.nextFloat() - 0.5f) * 0.2f,
          radius = 18f + Random.nextFloat() * 22f
        )
      )
    }
    snowflakes.clear()
    repeat(level.snowCount.coerceIn(30, 120)) {
      snowflakes.add(
        Snowflake(
          x = Random.nextFloat() * viewW,
          y = Random.nextFloat() * viewH,
          r = 1.4f + Random.nextFloat() * 2.5f,
          vy = 36f + Random.nextFloat() * 64f,
          vx = (Random.nextFloat() - 0.5f) * 22f,
          alpha = 0.35f + Random.nextFloat() * 0.55f
        )
      )
    }
  }

  fun getPlankCenterX(plank: PlankData): Float {
    val midFactor = sin(((plank.index + 1f) / (level.plankCount + 1f)) * PI.toFloat())
    val naturalSway = sin(time * level.swayFreq + plank.phase) * level.swayAmp * (0.38f + 0.62f * midFactor)
    val windBend = (windForce * 0.24f) * midFactor
    val quakeJolt = if (quakeActive > 0f) {
      sin(time * 32f + plank.index * 1.3f) * 14f * level.quakeStrength * midFactor
    } else 0f
    return plank.baseOffsetX + naturalSway + windBend + quakeJolt
  }

  fun updateUsername(newName: String) {
    val clean = newName.trim().take(16).ifEmpty { "Whiskers" }
    saveData = saveData.copy(username = clean)
    storage.save(saveData)
  }

  fun selectSkin(skinId: String) {
    val skin = KittyCatalog.skinById(skinId)
    if (saveData.totalStars < skin.unlockStars) return
    audio.playClick()
    saveData = saveData.copy(selectedSkin = skin.id)
    storage.save(saveData)
  }

  fun toggleMute() {
    val nextMuted = !saveData.muted
    audio.muted = nextMuted
    saveData = saveData.copy(muted = nextMuted)
    storage.save(saveData)
    if (!nextMuted) audio.playClick()
  }

  fun openMenu() {
    audio.playClick()
    phase = GamePhase.MENU
    pointerActive = false
  }

  fun openLevels() {
    audio.playClick()
    selectedChapter = level.chapter.id
    phase = GamePhase.LEVELS
    pointerActive = false
  }

  fun pauseGame() {
    if (phase == GamePhase.PLAYING) {
      audio.playClick()
      phase = GamePhase.PAUSED
      pointerActive = false
    }
  }

  fun resumeGame() {
    if (phase == GamePhase.PAUSED) {
      audio.playClick()
      phase = GamePhase.PLAYING
    }
  }

  fun startLevel(levelNum: Int) {
    val clamped = levelNum.coerceIn(1, KittyCatalog.TOTAL_LEVELS)
    level = KittyCatalog.buildLevel(clamped)
    selectedChapter = level.chapter.id
    resetRun(fromCheckpoint = false)
    initSceneProps()
    audio.playMeow("happy")
    phase = GamePhase.PLAYING
  }

  fun restartLevel() {
    audio.playClick()
    resetRun(fromCheckpoint = false)
    audio.playMeow("happy")
    phase = GamePhase.PLAYING
  }

  fun useFreeRevive() {
    if (!checkpointReached || reviveUsed || !reviveReady) return
    audio.playCheckpoint()
    resetRun(fromCheckpoint = true)
    phase = GamePhase.PLAYING
  }

  private fun resetRun(fromCheckpoint: Boolean) {
    if (!fromCheckpoint) {
      runTime = 0f
      score = 0
      fishCollected = 0
      checkpointReached = false
      reviveUsed = false
      level.fishes.forEach { it.collected = false }
    } else {
      reviveUsed = true
    }

    windForce = 0f
    windTarget = 0f
    quakeTimer = if (level.quakeEnabled) level.quakeInterval * 0.55f else 999f
    quakeWarning = 0f
    quakeActive = 0f
    shakeX = 0f
    shakeY = 0f
    checkpointBannerTimer = 0f
    particles.clear()
    pointerActive = false

    level.planks.forEach {
      it.crumbling = false
      it.crumbleTimer = 0f
      it.broken = false
    }

    val cpPlank = level.planks.getOrNull(level.checkpointIndex)
    if (fromCheckpoint && cpPlank != null) {
      kittyX = getPlankCenterX(cpPlank)
      kittyY = cpPlank.worldY
    } else {
      kittyX = 0f
      kittyY = 26f
    }

    kittyVx = 0f
    kittyVy = 0f
    kittyBalance = 0f
    kittyStepPhase = 0f
    kittyBracing = false
    kittyFalling = false
    kittyFallTimer = 0f
    kittyFallSpin = 0f
    nervousCooldown = 0f
    splashPlayed = false
    cameraY = max(0f, kittyY - 40f)
    progressPct = ((kittyY / level.bridgeEndY) * 100f).roundToInt().coerceIn(0, 100)
    hazardBannerText = null
    hazardBannerKind = "none"
  }

  fun stepFrame(dtRaw: Float) {
    val dt = dtRaw.coerceIn(0.001f, 0.05f)
    time += dt

    // Update ambient ice floes
    for (f in iceFloes) {
      f.x += f.speed * dt
      f.rot += f.rotSpeed * dt
      if (f.x > viewW + 90f) f.x = -90f
    }

    // Update snow
    for (s in snowflakes) {
      s.y += s.vy * (1f + level.blizzardIntensity * 0.75f) * dt
      s.x += (s.vx + windForce * 1.65f) * dt
      if (s.y > viewH + 10f) {
        s.y = -10f
        s.x = Random.nextFloat() * viewW
      }
      if (s.x > viewW + 10f) s.x = -10f
      if (s.x < -10f) s.x = viewW + 10f
    }

    // Update FX particles
    val iter = particles.iterator()
    while (iter.hasNext()) {
      val pt = iter.next()
      pt.life -= dt
      pt.x += pt.vx * dt
      pt.y += pt.vy * dt
      if (pt.life <= 0f) iter.remove()
    }

    if (phase == GamePhase.FALLEN && reviveCooldown > 0f) {
      reviveCooldown = max(0f, reviveCooldown - dt)
      if (reviveCooldown <= 0f) reviveReady = true
    }

    if (phase != GamePhase.PLAYING) {
      if (phase == GamePhase.MENU) {
        cameraY = 120f + sin(time * 0.35f) * 45f
      }
      frameTick++
      return
    }

    runTime += dt
    if (checkpointBannerTimer > 0f) checkpointBannerTimer -= dt
    if (nervousCooldown > 0f) nervousCooldown -= dt

    // Wind cycle
    if (level.windEnabled) {
      val cyclePos = (runTime % level.windCycle) / level.windCycle
      windTarget = if (cyclePos in 0.25f..0.78f) {
        val gustIdx = (runTime / level.windCycle).toInt()
        (if (gustIdx % 2 == 0) 1f else -1f) * level.windStrength
      } else 0f
      windForce += (windTarget - windForce) * min(1f, dt * 3.1f)
    } else {
      windForce = 0f
    }

    // Quake cycle
    if (level.quakeEnabled) {
      quakeTimer -= dt
      when {
        quakeTimer in 0f..1.0f -> {
          quakeWarning = 1f
          quakeActive = 0f
        }
        quakeTimer in -1.8f..0f -> {
          quakeWarning = 0f
          quakeActive = level.quakeStrength
        }
        quakeTimer < -1.8f -> {
          quakeWarning = 0f
          quakeActive = 0f
          quakeTimer = level.quakeInterval
        }
        else -> {
          quakeWarning = 0f
          quakeActive = 0f
        }
      }
    }

    if (quakeActive > 0f) {
      shakeX = (Random.nextFloat() - 0.5f) * 10f * quakeActive
      shakeY = (Random.nextFloat() - 0.5f) * 6f * quakeActive
    } else {
      shakeX *= 0.8f
      shakeY *= 0.8f
    }

    // Planks update
    for (p in level.planks) {
      if (p.type == PlankType.TRAP) {
        val tCycle = (time + p.trapPhase) % p.trapPeriod
        p.trapState = when {
          tCycle < p.trapPeriod - 1.55f -> TrapState.SAFE
          tCycle < p.trapPeriod - 0.85f -> TrapState.WARNING
          else -> TrapState.OPEN
        }
      }
      if (p.crumbling && !p.broken) {
        p.crumbleTimer += dt
        if (p.crumbleTimer >= p.crumbleDuration) {
          p.broken = true
          audio.playCrack()
          spawnBurst(getPlankCenterX(p), p.worldY, 10, Color(0xFFA97042))
        }
      }
    }

    // Falling sequence
    if (kittyFalling) {
      kittyFallTimer += dt
      kittyFallSpin += (if (kittyBalance >= 0f) 4.8f else -4.8f) * dt
      kittyY -= 18f * dt
      if (!splashPlayed && kittyFallTimer >= 0.22f) {
        splashPlayed = true
        audio.playSplash()
        spawnBurst(kittyX, kittyY, 14, Color(0xFFBAE6FD))
        particles.add(FxParticle(kittyX, kittyY, 0f, 0f, 16f, 0.8f, 0.8f, Color(0xFFE0F2FE), isRing = true))
      }
      if (kittyFallTimer >= 0.88f) {
        phase = GamePhase.FALLEN
        if (checkpointReached && !reviveUsed) {
          reviveReady = false
          reviveCooldown = 1.1f
        }
      }
      frameTick++
      return
    }

    // Surface check
    val onStartPier = kittyY < 94f
    val onFinishDock = kittyY >= level.bridgeEndY - 22f
    val activePlank = if (!onStartPier && !onFinishDock) findPlankUnder(kittyY) else null
    val isIce = activePlank?.type == PlankType.ICE

    // Movement input
    kittyBracing = keyBrace
    val maxForward = if (kittyBracing) 95f else 195f
    val maxBack = 115f
    val maxStrafe = if (kittyBracing) 135f else 260f

    var desiredVx = 0f
    var desiredVy = 0f

    if (pointerActive) {
      val centerX = viewW * 0.5f
      val baseScreenY = viewH * 0.72f
      // Apply +55px visibility offset ONLY on touch pointers, NEVER on mouse cursors
      val touchOffset = if (pointerIsTouch) 55f else 0f
      val targetWorldX = pointerLogicalX - centerX
      val targetWorldY = cameraY + (baseScreenY - (pointerLogicalY - touchOffset))
      val dx = targetWorldX - kittyX
      val dy = targetWorldY - kittyY
      desiredVx = if (abs(dx) < 3f) 0f else (dx * 6.4f).coerceIn(-maxStrafe, maxStrafe)
      desiredVy = if (abs(dy) < 4f) 0f else (dy * 4.2f).coerceIn(-maxBack, maxForward)
    } else {
      val kx = (if (keyRight) 1f else 0f) - (if (keyLeft) 1f else 0f)
      val ky = (if (keyUp) 1f else 0f) - (if (keyDown) 1f else 0f)
      desiredVx = kx * maxStrafe
      desiredVy = if (ky > 0f) maxForward else if (ky < 0f) -maxBack else 0f
    }

    val grip = if (isIce) 2.8f else 11.5f
    kittyVx += (desiredVx - kittyVx) * min(1f, dt * grip)
    kittyVy += (desiredVy - kittyVy) * min(1f, dt * if (isIce) 6.0f else 12.0f)

    if (!onStartPier && !onFinishDock) {
      val braceDamp = if (kittyBracing) 0.36f else 1f
      val iceBoost = if (isIce) 1.38f else 1f
      val windPush = windForce * 0.62f * braceDamp * iceBoost
      val quakePush = if (quakeActive > 0f) sin(time * 27f) * 85f * quakeActive * braceDamp else 0f
      kittyX += (kittyVx + windPush + quakePush) * dt
    } else {
      kittyX += kittyVx * dt
    }

    kittyY = max(8f, kittyY + kittyVy * dt)

    val spd = hypot(kittyVx, kittyVy)
    if (spd > 16f) {
      kittyStepPhase += dt * min(16f, spd * 0.085f)
      audio.playStep(isIce)
    }

    val ratio = (kittyY / level.bridgeEndY).coerceIn(0f, 1f)
    progressPct = (ratio * 100f).roundToInt()
    score = max(score, (ratio * 500f).toInt() + fishCollected * 180)

    // Footing & hazard checks
    when {
      onFinishDock -> {
        kittyBalance *= 0.85f
        kittyX = kittyX.coerceIn(-105f, 105f)
        if (kittyY >= level.bridgeEndY + 12f) {
          completeLevel()
          frameTick++
          return
        }
      }
      onStartPier -> {
        kittyBalance *= 0.85f
        kittyX = kittyX.coerceIn(-102f, 102f)
      }
      else -> {
        if (activePlank == null || activePlank.broken) {
          triggerFall("A cracked plank collapsed beneath Kitty's paws!")
          frameTick++
          return
        }
        if (activePlank.type == PlankType.TRAP && activePlank.trapState == TrapState.OPEN) {
          triggerFall("Kitty stepped onto an open spring trap plank!")
          frameTick++
          return
        }

        val pCenter = getPlankCenterX(activePlank)
        val relX = kittyX - pCenter
        val halfW = activePlank.width * 0.5f
        val edgeRatio = relX / max(24f, halfW)

        val windTilt = (windForce / 170f) * if (kittyBracing) 0.35f else 0.65f
        val targetBal = (edgeRatio * 0.92f + windTilt).coerceIn(-1.2f, 1.2f)
        kittyBalance += (targetBal - kittyBalance) * min(1f, dt * 8.5f)

        if (activePlank.type == PlankType.CRACKED && !activePlank.crumbling) {
          activePlank.crumbling = true
          audio.playCreak()
        }
        if (abs(kittyBalance) > 0.55f || quakeActive > 0f) {
          audio.playCreak()
        }
        if (abs(kittyBalance) > 0.78f && nervousCooldown <= 0f) {
          audio.playMeow("nervous")
          nervousCooldown = 2.4f
        }
        if (activePlank.type == PlankType.CHECKPOINT && !checkpointReached) {
          checkpointReached = true
          checkpointBannerTimer = 2.1f
          audio.playCheckpoint()
          spawnBurst(pCenter, activePlank.worldY, 16, Color(0xFFFDE047))
        }
        if (abs(relX) > halfW + 10f) {
          triggerFall(
            if (abs(windForce) > 45f) "A howling crosswind blew Kitty off the bridge!"
            else "Kitty lost balance on the edge of the plank!"
          )
          frameTick++
          return
        }
      }
    }

    // Golden fish pickup
    for (f in level.fishes) {
      if (f.collected) continue
      val p = level.planks.getOrNull(f.plankIndex) ?: continue
      if (p.broken) continue
      val fx = getPlankCenterX(p) + f.localOffsetX
      if (hypot(kittyX - fx, kittyY - f.worldY) < 30f) {
        f.collected = true
        fishCollected++
        score += 180
        audio.playFish()
        spawnBurst(fx, f.worldY, 14, Color(0xFFFDE047))
      }
    }

    // Smooth camera follow
    val desiredCamY = (kittyY - 32f).coerceIn(0f, max(0f, level.bridgeEndY - 120f))
    cameraY += (desiredCamY - cameraY) * min(1f, dt * 6.5f)

    // Contextual hazard banner
    when {
      checkpointBannerTimer > 0f -> {
        hazardBannerText = "CHECKPOINT SAVED!"
        hazardBannerKind = "checkpoint"
      }
      quakeActive > 0f -> {
        hazardBannerText = "BRIDGE QUAKE!"
        hazardBannerKind = "quake"
      }
      quakeWarning > 0f -> {
        hazardBannerText = "TREMOR INCOMING..."
        hazardBannerKind = "quake"
      }
      abs(windForce) > 36f -> {
        hazardBannerText = if (windForce > 0f) "STRONG EAST GUST →" else "← STRONG WEST GUST"
        hazardBannerKind = "wind"
      }
      else -> {
        hazardBannerText = null
        hazardBannerKind = "none"
      }
    }

    frameTick++
  }

  private fun findPlankUnder(y: Float): PlankData? {
    var best: PlankData? = null
    var bestDist = Float.MAX_VALUE
    for (p in level.planks) {
      val d = abs(y - p.worldY)
      if (d < bestDist) {
        bestDist = d
        best = p
      }
    }
    return if (bestDist <= 34f) best else null
  }

  private fun triggerFall(reason: String) {
    if (kittyFalling) return
    kittyFalling = true
    kittyFallTimer = 0f
    kittyFallSpin = if (kittyBalance >= 0f) 0.5f else -0.5f
    fallReason = reason
    audio.playMeow("fall")
  }

  private fun completeLevel() {
    audio.playMeow("win")
    spawnBurst(kittyX, kittyY + 10f, 30, Color(0xFFFDE047))

    val timeBonus = max(0, ((level.parTime * 1.5f - runTime) * 35f).roundToInt())
    val fishBonus = fishCollected * 180
    val cleanBonus = if (reviveUsed) 0 else 250
    val finalScore = 500 + level.number * 40 + timeBonus + fishBonus + cleanBonus
    score = finalScore

    val fishRatio = if (level.fishes.isNotEmpty()) fishCollected.toFloat() / level.fishes.size else 1f
    var stars = 1
    if (fishRatio >= 0.5f || runTime <= level.parTime * 1.25f) stars = 2
    if ((fishRatio >= 0.8f && runTime <= level.parTime * 1.15f && !reviveUsed) || (fishRatio >= 1f && !reviveUsed)) {
      stars = 3
    }

    val (updatedSave, isNewBest) = storage.recordWin(saveData, level.number, finalScore, stars, runTime, fishCollected)
    saveData = updatedSave
    victorySummary = VictorySummary(
      levelNum = level.number,
      levelName = level.name,
      score = finalScore,
      stars = stars,
      fishCollected = fishCollected,
      totalFish = level.fishes.size,
      timeSec = runTime,
      isNewBest = isNewBest
    )
    phase = GamePhase.VICTORY
  }

  private fun spawnBurst(x: Float, y: Float, count: Int, color: Color) {
    repeat(count) {
      val ang = Random.nextFloat() * (PI.toFloat() * 2f)
      val spd = 35f + Random.nextFloat() * 115f
      particles.add(
        FxParticle(
          x = x,
          y = y,
          vx = cos(ang) * spd,
          vy = sin(ang) * spd,
          size = 3f + Random.nextFloat() * 4f,
          life = 0.72f,
          maxLife = 0.72f,
          color = color
        )
      )
    }
  }

  override fun onCleared() {
    super.onCleared()
    audio.release()
  }
}

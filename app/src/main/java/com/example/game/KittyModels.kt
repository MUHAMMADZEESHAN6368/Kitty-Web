package com.example.game

import androidx.compose.ui.graphics.Color
import kotlin.math.PI
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

enum class GamePhase { MENU, LEVELS, PLAYING, PAUSED, FALLEN, VICTORY }

enum class PlankType { NORMAL, NARROW, CRACKED, ICE, TRAP, CHECKPOINT }

enum class TrapState { SAFE, WARNING, OPEN }

data class ChapterTheme(
  val id: Int,
  val name: String,
  val subtitle: String,
  val startLevel: Int,
  val endLevel: Int,
  val badgeColor: Color,
  val riverTop: Color,
  val riverMid: Color,
  val riverBot: Color,
  val iceColor: Color,
  val snowTint: Color,
  val hasAurora: Boolean,
  val auroraPrimary: Color,
  val auroraSecondary: Color,
  val woodBase: Color,
  val woodLight: Color,
  val woodDark: Color,
  val pineColor: Color
)

data class CoatSkin(
  val id: String,
  val name: String,
  val unlockStars: Int,
  val fur: Color,
  val furDark: Color,
  val belly: Color,
  val scarf: Color,
  val scarfStripe: Color
)

data class LevelRecord(
  val bestScore: Int = 0,
  val stars: Int = 0,
  val bestTime: Float = 0f
)

data class SaveData(
  val username: String = "Whiskers",
  val unlockedLevel: Int = 1,
  val selectedSkin: String = "tabby",
  val muted: Boolean = false,
  val totalFish: Int = 0,
  val levels: Map<Int, LevelRecord> = emptyMap()
) {
  val totalStars: Int get() = levels.values.sumOf { it.stars }
  val totalBestScore: Int get() = levels.values.sumOf { it.bestScore }
}

class PlankData(
  val index: Int,
  val worldY: Float,
  val baseOffsetX: Float,
  val width: Float,
  val depth: Float,
  val type: PlankType,
  val phase: Float,
  val crumbleDuration: Float,
  val trapPeriod: Float,
  val trapPhase: Float,
  var crumbling: Boolean = false,
  var crumbleTimer: Float = 0f,
  var broken: Boolean = false,
  var trapState: TrapState = TrapState.SAFE
)

class FishData(
  val id: Int,
  val plankIndex: Int,
  val localOffsetX: Float,
  val worldY: Float,
  val bobPhase: Float,
  var collected: Boolean = false
)

class LevelSpec(
  val number: Int,
  val name: String,
  val chapter: ChapterTheme,
  val tip: String,
  val plankCount: Int,
  val bridgeEndY: Float,
  val checkpointIndex: Int,
  val planks: List<PlankData>,
  val fishes: List<FishData>,
  val swayAmp: Float,
  val swayFreq: Float,
  val windEnabled: Boolean,
  val windStrength: Float,
  val windCycle: Float,
  val quakeEnabled: Boolean,
  val quakeStrength: Float,
  val quakeInterval: Float,
  val snowCount: Int,
  val blizzardIntensity: Float,
  val parTime: Int
)

object KittyCatalog {
  const val TOTAL_LEVELS = 50

  val skins = listOf(
    CoatSkin("tabby", "Marmalade", 0, Color(0xFFF59E42), Color(0xFFC96F1D), Color(0xFFFFF1DC), Color(0xFFE63946), Color(0xFFFFB703)),
    CoatSkin("tuxedo", "Snowbell", 12, Color(0xFF2B3445), Color(0xFF161C26), Color(0xFFF8FAFC), Color(0xFF38BDF8), Color(0xFFE0F2FE)),
    CoatSkin("calico", "Mochi", 30, Color(0xFFFFF7ED), Color(0xFFEA580C), Color(0xFFFFFFFF), Color(0xFF10B981), Color(0xFFFEF08A)),
    CoatSkin("aurora", "Frostbite", 60, Color(0xFF7DD3FC), Color(0xFF0284C7), Color(0xFFF0F9FF), Color(0xFFA855F7), Color(0xFFF0ABFC)),
    CoatSkin("golden", "Sunpaw", 100, Color(0xFFFBBF24), Color(0xFFB45309), Color(0xFFFEF9C3), Color(0xFFF43F5E), Color(0xFFFDE047))
  )

  val chapters = listOf(
    ChapterTheme(
      id = 1, name = "Frosty Dawn", subtitle = "Gentle sway & wooden creaks", startLevel = 1, endLevel = 10,
      badgeColor = Color(0xFF38BDF8), riverTop = Color(0xFF0D3B5C), riverMid = Color(0xFF12547D), riverBot = Color(0xFF092A42),
      iceColor = Color(0xFFD9F2FF), snowTint = Color(0xFFEEF8FF), hasAurora = false,
      auroraPrimary = Color(0xFF38BDF8), auroraSecondary = Color(0xFF818CF8),
      woodBase = Color(0xFF8C5A32), woodLight = Color(0xFFA97042), woodDark = Color(0xFF5B371B), pineColor = Color(0xFF17404F)
    ),
    ChapterTheme(
      id = 2, name = "Howling Gusts", subtitle = "Shifting canyon crosswinds", startLevel = 11, endLevel = 20,
      badgeColor = Color(0xFF2DD4BF), riverTop = Color(0xFF0B364D), riverMid = Color(0xFF0F4C63), riverBot = Color(0xFF082536),
      iceColor = Color(0xFFCCFBF1), snowTint = Color(0xFFE6FFFB), hasAurora = false,
      auroraPrimary = Color(0xFF2DD4BF), auroraSecondary = Color(0xFF38BDF8),
      woodBase = Color(0xFF7C5333), woodLight = Color(0xFF9C6A43), woodDark = Color(0xFF4F321C), pineColor = Color(0xFF133A44)
    ),
    ChapterTheme(
      id = 3, name = "Tremor Gorge", subtitle = "Seismic quakes & crumbling boards", startLevel = 21, endLevel = 30,
      badgeColor = Color(0xFFA78BFA), riverTop = Color(0xFF16254A), riverMid = Color(0xFF1E3666), riverBot = Color(0xFF0D1730),
      iceColor = Color(0xFFE0E7FF), snowTint = Color(0xFFEEF2FF), hasAurora = true,
      auroraPrimary = Color(0xFF818CF8), auroraSecondary = Color(0xFF38BDF8),
      woodBase = Color(0xFF734B36), woodLight = Color(0xFF916249), woodDark = Color(0xFF472C1E), pineColor = Color(0xFF1E2749)
    ),
    ChapterTheme(
      id = 4, name = "Blizzard Night", subtitle = "Slick black ice & snap traps", startLevel = 31, endLevel = 40,
      badgeColor = Color(0xFF34D399), riverTop = Color(0xFF071C2E), riverMid = Color(0xFF0D2E47), riverBot = Color(0xFF041220),
      iceColor = Color(0xFFCFFAFE), snowTint = Color(0xFFF0FDFA), hasAurora = true,
      auroraPrimary = Color(0xFF34D399), auroraSecondary = Color(0xFF22D3EE),
      woodBase = Color(0xFF63483B), woodLight = Color(0xFF805F4F), woodDark = Color(0xFF3D2A22), pineColor = Color(0xFF0C2838)
    ),
    ChapterTheme(
      id = 5, name = "Glacial Gauntlet", subtitle = "Master crossing under crimson aurora", startLevel = 41, endLevel = 50,
      badgeColor = Color(0xFFFB7185), riverTop = Color(0xFF1C122E), riverMid = Color(0xFF2A1D42), riverBot = Color(0xFF100A1C),
      iceColor = Color(0xFFFCE7F3), snowTint = Color(0xFFFFF1F2), hasAurora = true,
      auroraPrimary = Color(0xFFFB7185), auroraSecondary = Color(0xFFFBBF24),
      woodBase = Color(0xFF6D4434), woodLight = Color(0xFF8D5945), woodDark = Color(0xFF42261B), pineColor = Color(0xFF231636)
    )
  )

  private val levelNames = listOf(
    "First Pawsteps", "Morning Mist", "Cedar Crossing", "Creaky Planks", "River Bend",
    "Loose Nails", "Narrow Footing", "Frosty Timber", "Twin Sway", "Dawn Overlook",
    "Canyon Breeze", "Whistling Rope", "Sidewind Alley", "Gale Warning", "Drifting Planks",
    "Gust & Crackle", "Windward Lean", "Stormy Span", "Crosswind Zigzag", "Summit Zephyr",
    "First Rumble", "Shaky Timber", "Faultline Walk", "Crumble Run", "Aftershock",
    "Swaying Chasm", "Seismic Rhythm", "Rattling Bridge", "Deep Tremor", "Gorge Finale",
    "Glazed Frost", "Black Ice Drift", "Snap Latch", "Aurora Gale", "Slippery Slope",
    "Trapdoor Run", "Whiteout Steps", "Frozen Springs", "Midnight Flurry", "Blizzard Peak",
    "Crimson Sky", "Ice & Tremor", "Razor Planks", "Tempest Traps", "Shattered Span",
    "Cyclone Sway", "Glacier Fury", "Nine-Lives Trial", "Frostbite Finale", "The Aurora Crossing"
  )

  fun chapterForLevel(levelNum: Int): ChapterTheme {
    val idx = ((levelNum - 1) / 10).coerceIn(0, 4)
    return chapters[idx]
  }

  fun skinById(id: String): CoatSkin = skins.firstOrNull { it.id == id } ?: skins.first()

  private class SeededRng(seed: Int) {
    private var state: Long = seed.toLong() and 0xFFFFFFFFL
    fun nextFloat(): Float {
      state = (state * 1664525L + 1013904223L) and 0xFFFFFFFFL
      return state.toFloat() / 4294967296f
    }
  }

  fun buildLevel(levelNum: Int): LevelSpec {
    val num = levelNum.coerceIn(1, TOTAL_LEVELS)
    val chapter = chapterForLevel(num)
    val chapterIdx = chapter.id - 1
    val inChapter = (num - 1) % 10
    val progress = (num - 1) / 49f
    val rng = SeededRng(num * 7919 + 1337)

    val plankCount = (14f + progress * 22f + if (inChapter == 9) 3f else 0f).roundToInt()
    val plankStepY = 58f
    val plankDepth = 50f
    val baseWidth = (166f - progress * 54f - if (inChapter == 9) 6f else 0f).roundToInt().toFloat()

    val swayAmp = 16f + progress * 44f + if (chapterIdx >= 1) 8f else 0f
    val swayFreq = 0.72f + progress * 0.75f

    val windEnabled = num >= 9
    val windStrength = when {
      !windEnabled -> 0f
      num < 11 -> 38f
      else -> 62f + progress * 115f + if (chapterIdx == 1) 22f else 0f
    }
    val windCycle = max(3.2f, 6.2f - progress * 2.2f)

    val quakeEnabled = num >= 21
    val quakeStrength = if (!quakeEnabled) 0f else 0.48f + progress * 0.65f + if (chapterIdx == 2) 0.16f else 0f
    val quakeInterval = max(4.4f, 7.6f - progress * 2.4f)

    val snowCount = (35f + chapterIdx * 24f + inChapter * 3f).roundToInt()
    val blizzardIntensity = if (chapterIdx >= 3) 0.55f + (num - 31) / 40f else chapterIdx * 0.15f
    val crumbleDuration = max(0.56f, 0.92f - progress * 0.34f)

    val crackedChance = if (num < 4) 0f else min(0.32f, 0.08f + progress * 0.24f + if (chapterIdx == 2) 0.07f else 0f)
    val iceChance = if (num < 16) 0f else min(0.30f, (if (chapterIdx >= 3) 0.19f else 0.08f) + progress * 0.12f)
    val trapChance = if (num < 26) 0f else min(0.24f, (if (chapterIdx >= 3) 0.12f else 0.07f) + progress * 0.12f)
    val narrowChance = if (num < 6) 0f else min(0.28f, 0.08f + progress * 0.20f)

    val checkpointIndex = plankCount / 2
    val planks = mutableListOf<PlankData>()
    val fishes = mutableListOf<FishData>()

    var prevOffsetX = 0f
    var consecutiveHazards = 0
    var lastWasTrap = false
    val fishTarget = 3 + min(4, num / 11)
    val fishSpacing = max(3, (plankCount - 4) / fishTarget)

    for (i in 0 until plankCount) {
      val worldY = 120f + i * plankStepY
      val isEdgeSafe = i == 0 || i == 1 || i == plankCount - 1
      val isCheckpoint = i == checkpointIndex

      val curveMax = min(95f, 18f + progress * 82f)
      val waveOffset = sin(i * (0.34f + progress * 0.16f) + num * 0.9f) * curveMax * 0.58f
      val jitter = (rng.nextFloat() - 0.5f) * if (isEdgeSafe || isCheckpoint) 8f else (22f + progress * 34f)
      var offsetX = (prevOffsetX * 0.55f + (waveOffset + jitter) * 0.45f).coerceIn(-curveMax, curveMax)
      val maxDelta = max(30f, baseWidth * 0.34f)
      offsetX = offsetX.coerceIn(prevOffsetX - maxDelta, prevOffsetX + maxDelta)
      prevOffsetX = offsetX

      var type = PlankType.NORMAL
      var width = baseWidth

      if (isCheckpoint) {
        type = PlankType.CHECKPOINT
        width = max(baseWidth + 32f, 162f)
        consecutiveHazards = 0
        lastWasTrap = false
      } else if (isEdgeSafe) {
        type = PlankType.NORMAL
        width = max(baseWidth + 16f, 150f)
        consecutiveHazards = 0
        lastWasTrap = false
      } else {
        val roll = rng.nextFloat()
        when {
          consecutiveHazards >= 2 -> {
            type = PlankType.NORMAL
            consecutiveHazards = 0
            lastWasTrap = false
          }
          !lastWasTrap && roll < trapChance -> {
            type = PlankType.TRAP
            width = baseWidth * 0.95f
            consecutiveHazards++
            lastWasTrap = true
          }
          roll < trapChance + iceChance -> {
            type = PlankType.ICE
            width = baseWidth * (0.94f + rng.nextFloat() * 0.12f)
            consecutiveHazards++
            lastWasTrap = false
          }
          roll < trapChance + iceChance + crackedChance -> {
            type = PlankType.CRACKED
            width = baseWidth * (0.90f + rng.nextFloat() * 0.10f)
            consecutiveHazards++
            lastWasTrap = false
          }
          roll < trapChance + iceChance + crackedChance + narrowChance -> {
            type = PlankType.NARROW
            width = max(76f, baseWidth * (0.66f + rng.nextFloat() * 0.08f))
            consecutiveHazards++
            lastWasTrap = false
          }
          else -> {
            type = PlankType.NORMAL
            width = baseWidth * (0.96f + rng.nextFloat() * 0.12f)
            consecutiveHazards = 0
            lastWasTrap = false
          }
        }
      }

      planks.add(
        PlankData(
          index = i,
          worldY = worldY,
          baseOffsetX = offsetX,
          width = width,
          depth = plankDepth,
          type = type,
          phase = i * 0.42f + rng.nextFloat() * 0.5f,
          crumbleDuration = crumbleDuration,
          trapPeriod = 2.8f + rng.nextFloat() * 1.1f,
          trapPhase = rng.nextFloat() * 3.5f
        )
      )

      if (!isEdgeSafe && !isCheckpoint && fishes.size < fishTarget && i >= 2 && (i - 2) % fishSpacing == 0) {
        fishes.add(
          FishData(
            id = fishes.size,
            plankIndex = i,
            localOffsetX = (rng.nextFloat() - 0.5f) * max(12f, width * 0.34f),
            worldY = worldY,
            bobPhase = rng.nextFloat() * (PI.toFloat() * 2f)
          )
        )
      }
    }

    val bridgeEndY = 120f + plankCount * plankStepY + 34f
    val parTime = (plankCount * 0.72f + (if (windEnabled) 2.5f else 0f) + (if (quakeEnabled) 2.5f else 0f)).roundToInt()

    val tip = when {
      num == 1 -> "Drag smoothly (or use Arrow / WASD keys) to tiptoe across!"
      num == 4 -> "Cracked planks collapse fast — keep moving across them!"
      num == 9 || num == 11 -> "Watch crosswind arrows & counter-steer into gusts!"
      num == 16 -> "Frosted blue planks are slippery — make gentle corrections!"
      num == 21 -> "Bridge quakes shake the planks! Hold steady until tremors pass."
      num == 26 -> "Brass trap planks snap open on a timer — watch the amber flash!"
      num == 31 -> "Blizzard Night: stay centered through snow & slick black ice!"
      num == 41 -> "Glacial Gauntlet: master wind, quakes, ice & traps!"
      num == 50 -> "Final Level! Cross the Aurora Bridge to the Grand Cabin!"
      else -> "Keep Kitty balanced on the swaying wooden planks."
    }

    return LevelSpec(
      number = num,
      name = levelNames.getOrElse(num - 1) { "Bridge $num" },
      chapter = chapter,
      tip = tip,
      plankCount = plankCount,
      bridgeEndY = bridgeEndY,
      checkpointIndex = checkpointIndex,
      planks = planks,
      fishes = fishes,
      swayAmp = swayAmp,
      swayFreq = swayFreq,
      windEnabled = windEnabled,
      windStrength = windStrength,
      windCycle = windCycle,
      quakeEnabled = quakeEnabled,
      quakeStrength = quakeStrength,
      quakeInterval = quakeInterval,
      snowCount = snowCount,
      blizzardIntensity = blizzardIntensity,
      parTime = parTime
    )
  }
}

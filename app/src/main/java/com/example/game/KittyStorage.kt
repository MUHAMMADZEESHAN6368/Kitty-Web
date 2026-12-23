package com.example.game

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.min

class KittyLocalStorage(context: Context) {
  private val prefs: SharedPreferences =
    context.applicationContext.getSharedPreferences("kitty_tiptoe_local_v1", Context.MODE_PRIVATE)

  fun load(): SaveData {
    val raw = prefs.getString(KEY_SAVE, null) ?: return SaveData()
    return try {
      val json = JSONObject(raw)
      val name = json.optString("username", "Whiskers").trim().take(16).ifEmpty { "Whiskers" }
      val unlocked = json.optInt("unlockedLevel", 1).coerceIn(1, KittyCatalog.TOTAL_LEVELS)
      val skin = json.optString("selectedSkin", "tabby")
      val muted = json.optBoolean("muted", false)
      val totalFish = max(0, json.optInt("totalFish", 0))
      val levelsMap = mutableMapOf<Int, LevelRecord>()
      val levelsObj = json.optJSONObject("levels")
      if (levelsObj != null) {
        for (i in 1..KittyCatalog.TOTAL_LEVELS) {
          val recObj = levelsObj.optJSONObject(i.toString())
          if (recObj != null) {
            levelsMap[i] = LevelRecord(
              bestScore = max(0, recObj.optInt("bestScore", 0)),
              stars = recObj.optInt("stars", 0).coerceIn(0, 3),
              bestTime = max(0f, recObj.optDouble("bestTime", 0.0).toFloat())
            )
          }
        }
      }
      SaveData(
        username = name,
        unlockedLevel = unlocked,
        selectedSkin = KittyCatalog.skinById(skin).id,
        muted = muted,
        totalFish = totalFish,
        levels = levelsMap
      )
    } catch (_: Exception) {
      SaveData()
    }
  }

  fun save(data: SaveData) {
    try {
      val json = JSONObject()
      json.put("username", data.username.trim().take(16).ifEmpty { "Whiskers" })
      json.put("unlockedLevel", data.unlockedLevel.coerceIn(1, KittyCatalog.TOTAL_LEVELS))
      json.put("selectedSkin", data.selectedSkin)
      json.put("muted", data.muted)
      json.put("totalFish", max(0, data.totalFish))
      val levelsObj = JSONObject()
      data.levels.forEach { (lvl, rec) ->
        val recObj = JSONObject()
        recObj.put("bestScore", rec.bestScore)
        recObj.put("stars", rec.stars)
        recObj.put("bestTime", rec.bestTime.toDouble())
        levelsObj.put(lvl.toString(), recObj)
      }
      json.put("levels", levelsObj)
      prefs.edit().putString(KEY_SAVE, json.toString()).apply()
    } catch (_: Exception) {
      // Safe local fallback
    }
  }

  fun recordWin(current: SaveData, levelNum: Int, score: Int, stars: Int, timeSec: Float, fish: Int): Pair<SaveData, Boolean> {
    val prev = current.levels[levelNum] ?: LevelRecord()
    val isNewBest = score > prev.bestScore
    val updatedRec = LevelRecord(
      bestScore = max(prev.bestScore, score),
      stars = max(prev.stars, stars.coerceIn(1, 3)),
      bestTime = if (prev.bestTime <= 0f) timeSec else min(prev.bestTime, timeSec)
    )
    val nextLevels = current.levels.toMutableMap()
    nextLevels[levelNum] = updatedRec
    val nextUnlocked = if (levelNum < KittyCatalog.TOTAL_LEVELS && current.unlockedLevel <= levelNum) {
      levelNum + 1
    } else {
      current.unlockedLevel
    }
    val next = current.copy(
      unlockedLevel = nextUnlocked,
      totalFish = current.totalFish + max(0, fish),
      levels = nextLevels
    )
    save(next)
    return next to isNewBest
  }

  companion object {
    private const val KEY_SAVE = "save_json"
  }
}

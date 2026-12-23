package com.example.game

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

/**
 * Lightweight zero-asset procedural PCM synthesizer for Kitty Tiptoe sound effects
 * (meows, wooden creaks, cracks, water splash, paw taps, fish chimes, victory fanfare).
 * Runs asynchronously on a single background executor and gracefully ignores missing audio devices.
 */
class KittySynthAudio {
  @Volatile var muted: Boolean = false
  @Volatile private var released: Boolean = false

  private val executor = Executors.newSingleThreadExecutor()
  private val sampleRate = 22050
  private var lastStepMs = 0L
  private var lastCreakMs = 0L

  fun playMeow(mood: String) {
    if (muted || released) return
    val pcm = when (mood) {
      "fall" -> synthesizeGlide(660f, 320f, 0.42f, 0.28f, harmonic = true)
      "nervous" -> synthesizeGlide(580f, 760f, 0.20f, 0.20f, harmonic = true)
      "win" -> synthesizeChord(floatArrayOf(523.25f, 659.25f, 783.99f, 1046.5f), 0.08f, 0.22f)
      else -> synthesizeGlide(520f, 790f, 0.22f, 0.22f, harmonic = true)
    }
    playBuffer(pcm)
  }

  fun playStep(isIce: Boolean) {
    val now = System.currentTimeMillis()
    if (muted || released || now - lastStepMs < 130L) return
    lastStepMs = now
    val startF = if (isIce) 920f else 210f
    playBuffer(synthesizeGlide(startF, startF * 0.48f, 0.045f, if (isIce) 0.08f else 0.11f, harmonic = false))
  }

  fun playCreak() {
    val now = System.currentTimeMillis()
    if (muted || released || now - lastCreakMs < 280L) return
    lastCreakMs = now
    playBuffer(synthesizeGlide(145f, 95f, 0.18f, 0.14f, harmonic = false))
  }

  fun playCrack() {
    if (muted || released) return
    playBuffer(synthesizeNoiseBurst(0.14f, 0.28f, sharp = true))
  }

  fun playSplash() {
    if (muted || released) return
    playBuffer(synthesizeNoiseBurst(0.45f, 0.34f, sharp = false))
  }

  fun playFish() {
    if (muted || released) return
    playBuffer(synthesizeChord(floatArrayOf(659.25f, 880f, 1174.66f), 0.055f, 0.22f))
  }

  fun playCheckpoint() {
    if (muted || released) return
    playBuffer(synthesizeChord(floatArrayOf(523.25f, 659.25f, 783.99f, 1046.5f), 0.06f, 0.22f))
  }

  fun playClick() {
    if (muted || released) return
    playBuffer(synthesizeGlide(540f, 760f, 0.045f, 0.11f, harmonic = false))
  }

  private fun synthesizeGlide(fStart: Float, fEnd: Float, durSec: Float, amp: Float, harmonic: Boolean): ShortArray {
    val count = (sampleRate * durSec).toInt().coerceAtLeast(1)
    val out = ShortArray(count)
    var phase = 0.0
    var phase2 = 0.0
    for (i in 0 until count) {
      val t = i.toFloat() / count
      val freq = fStart + (fEnd - fStart) * t
      val env = sin(PI * t).toFloat() * exp(-t * 1.4f)
      phase += 2.0 * PI * freq / sampleRate
      phase2 += 2.0 * PI * (freq * 2.0) / sampleRate
      val wave = if (harmonic) {
        (sin(phase) * 0.72 + sin(phase2) * 0.28).toFloat()
      } else {
        sin(phase).toFloat()
      }
      out[i] = (wave * env * amp * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
    }
    return out
  }

  private fun synthesizeChord(notes: FloatArray, stepSec: Float, amp: Float): ShortArray {
    val noteDur = 0.16f
    val totalDur = notes.size * stepSec + noteDur
    val count = (sampleRate * totalDur).toInt().coerceAtLeast(1)
    val mix = FloatArray(count)
    notes.forEachIndexed { idx, freq ->
      val startSample = (idx * stepSec * sampleRate).toInt()
      val len = (noteDur * sampleRate).toInt()
      for (j in 0 until len) {
        val pos = startSample + j
        if (pos >= count) break
        val t = j.toFloat() / len
        val env = exp(-t * 4.2f)
        val wave = sin(2.0 * PI * freq * j / sampleRate).toFloat()
        mix[pos] += wave * env * amp
      }
    }
    return ShortArray(count) { i ->
      (mix[i].coerceIn(-0.95f, 0.95f) * Short.MAX_VALUE).toInt().toShort()
    }
  }

  private fun synthesizeNoiseBurst(durSec: Float, amp: Float, sharp: Boolean): ShortArray {
    val count = (sampleRate * durSec).toInt().coerceAtLeast(1)
    val out = ShortArray(count)
    var lp = 0f
    val alpha = if (sharp) 0.55f else 0.18f
    for (i in 0 until count) {
      val t = i.toFloat() / count
      val env = exp(-t * if (sharp) 9f else 3.8f)
      val white = Random.nextFloat() * 2f - 1f
      lp += alpha * (white - lp)
      out[i] = (lp * env * amp * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
    }
    return out
  }

  private fun playBuffer(pcm: ShortArray) {
    if (muted || released) return
    try {
      executor.execute {
        if (muted || released) return@execute
        var track: AudioTrack? = null
        try {
          val byteLen = pcm.size * 2
          track = AudioTrack.Builder()
            .setAudioAttributes(
              AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            )
            .setAudioFormat(
              AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build()
            )
            .setBufferSizeInBytes(byteLen.coerceAtLeast(2048))
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()
          track.write(pcm, 0, pcm.size)
          track.play()
          Thread.sleep(((pcm.size.toFloat() / sampleRate) * 1000L).toLong().coerceAtLeast(40L))
        } catch (_: Exception) {
          // Ignore safely if emulator audio sink is unavailable
        } finally {
          try {
            track?.stop()
            track?.release()
          } catch (_: Exception) {}
        }
      }
    } catch (_: Exception) {
      // Executor shut down
    }
  }

  fun release() {
    released = true
    executor.shutdownNow()
  }
}

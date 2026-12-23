package com.example

import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.game.FallenDialogOverlay
import com.example.game.GamePhase
import com.example.game.InGameHudOverlay
import com.example.game.KittyBridgeCanvas
import com.example.game.KittyGameViewModel
import com.example.game.LevelsSelectOverlay
import com.example.game.MainMenuOverlay
import com.example.game.PauseDialogOverlay
import com.example.game.VictoryDialogOverlay
import com.example.ui.theme.MyApplicationTheme

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT)
    )
    setContent {
      MyApplicationTheme {
        KittyTiptoeApp(onExit = { finish() })
      }
    }
  }
}

@Composable
fun KittyTiptoeApp(
  onExit: () -> Unit,
  vm: KittyGameViewModel = viewModel()
) {
  val focusRequester = remember { FocusRequester() }

  // Smooth 60 FPS frame loop
  LaunchedEffect(vm) {
    var prevNanos = 0L
    while (true) {
      withFrameNanos { now ->
        if (prevNanos != 0L) {
          val dt = (now - prevNanos) / 1_000_000_000f
          vm.stepFrame(dt)
        }
        prevNanos = now
      }
    }
  }

  LaunchedEffect(vm.phase) {
    if (vm.phase == GamePhase.PLAYING) {
      try {
        focusRequester.requestFocus()
      } catch (_: Exception) {
      }
    }
  }

  BackHandler {
    when (vm.phase) {
      GamePhase.PLAYING -> vm.pauseGame()
      GamePhase.PAUSED -> vm.resumeGame()
      GamePhase.LEVELS, GamePhase.FALLEN, GamePhase.VICTORY -> vm.openMenu()
      GamePhase.MENU -> onExit()
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(Color(0xFF07192B))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .focusRequester(focusRequester)
      .focusable()
      .onPreviewKeyEvent { event ->
        val down = event.type == KeyEventType.KeyDown
        val up = event.type == KeyEventType.KeyUp
        if (!down && !up) return@onPreviewKeyEvent false

        when (event.key) {
          Key.DirectionLeft, Key.A -> {
            vm.keyLeft = down
            true
          }
          Key.DirectionRight, Key.D -> {
            vm.keyRight = down
            true
          }
          Key.DirectionUp, Key.W, Key.Spacebar -> {
            vm.keyUp = down
            true
          }
          Key.DirectionDown, Key.S -> {
            vm.keyDown = down
            true
          }
          Key.ShiftLeft, Key.ShiftRight -> {
            vm.keyBrace = down
            true
          }
          Key.R -> {
            if (down && (vm.phase == GamePhase.PLAYING || vm.phase == GamePhase.FALLEN || vm.phase == GamePhase.PAUSED)) {
              vm.restartLevel()
              true
            } else false
          }
          Key.Escape, Key.P -> {
            if (down) {
              if (vm.phase == GamePhase.PLAYING) vm.pauseGame()
              else if (vm.phase == GamePhase.PAUSED) vm.resumeGame()
              true
            } else false
          }
          else -> false
        }
      }
  ) {
    // Live animated Arctic river & wooden suspension bridge canvas
    KittyBridgeCanvas(vm = vm)

    // In-game HUD
    if (vm.phase != GamePhase.MENU && vm.phase != GamePhase.LEVELS) {
      InGameHudOverlay(vm = vm)
    }

    // Active screen overlay
    when (vm.phase) {
      GamePhase.MENU -> MainMenuOverlay(vm = vm)
      GamePhase.LEVELS -> LevelsSelectOverlay(vm = vm)
      GamePhase.PAUSED -> PauseDialogOverlay(vm = vm)
      GamePhase.FALLEN -> FallenDialogOverlay(vm = vm)
      GamePhase.VICTORY -> VictoryDialogOverlay(vm = vm)
      GamePhase.PLAYING -> Unit
    }
  }
}

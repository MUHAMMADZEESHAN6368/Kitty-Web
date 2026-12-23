package com.example.game

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val CardBgTop = Color(0xF2102A43)
private val CardBgBot = Color(0xFA09192A)
private val FrostBorder = Color(0x527DD3FC)
private val GoldAccent = Color(0xFFFBBF24)
private val GoldBright = Color(0xFFFDE047)
private val EmeraldRevive = Color(0xFF10B981)
private val IceText = Color(0xFFBAE6FD)

@Composable
fun InGameHudOverlay(vm: KittyGameViewModel, modifier: Modifier = Modifier) {
  Box(modifier = modifier.fillMaxSize().padding(horizontal = 10.dp, vertical = 8.dp)) {
    // Top HUD row
    Row(
      modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically
    ) {
      Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        HudIconBox(
          testTag = "btn_hud_menu",
          contentDesc = "Open Level Select",
          onClick = { vm.openLevels() }
        ) {
          Icon(Icons.Filled.Menu, contentDescription = "Levels", tint = Color.White, modifier = Modifier.size(20.dp))
        }

        Surface(
          shape = RoundedCornerShape(999.dp),
          color = Color(0xCC08192B),
          border = BorderStroke(1.dp, Color(0x3DBAE6FD))
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
          ) {
            Box(
              modifier = Modifier
                .clip(RoundedCornerShape(999.dp))
                .background(Color(0xFF38BDF8))
                .padding(horizontal = 6.dp, vertical = 2.dp)
            ) {
              Text("LV ${vm.level.number}", color = Color(0xFF041322), fontSize = 11.sp, fontWeight = FontWeight.Black)
            }
            Text(
              text = vm.level.name,
              color = Color.White,
              fontSize = 12.sp,
              fontWeight = FontWeight.Bold,
              maxLines = 1,
              overflow = TextOverflow.Ellipsis,
              modifier = Modifier.widthIn(max = 110.dp)
            )
            Text("${vm.progressPct}%", color = IceText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
          }
        }
      }

      Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        Surface(
          shape = RoundedCornerShape(999.dp),
          color = Color(0xCC08192B),
          border = BorderStroke(1.dp, Color(0x3DBAE6FD))
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Text("${vm.fishCollected}/${vm.level.fishes.size}", color = GoldBright, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Text("★ ${vm.score}", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
          }
        }

        HudIconBox(
          testTag = "btn_hud_pause",
          contentDesc = "Pause Game",
          onClick = { vm.pauseGame() }
        ) {
          Text("II", color = Color.White, fontWeight = FontWeight.Black, fontSize = 14.sp)
        }
      }
    }

    // Center hazard/checkpoint alert pill
    val banner = vm.hazardBannerText
    if (banner != null && vm.phase == GamePhase.PLAYING) {
      val bg = when (vm.hazardBannerKind) {
        "wind" -> Color(0xE60284C7)
        "checkpoint" -> Color(0xEB10B981)
        else -> Color(0xE6EA580C)
      }
      Surface(
        modifier = Modifier.align(Alignment.TopCenter).padding(top = 56.dp),
        shape = RoundedCornerShape(999.dp),
        color = bg,
        border = BorderStroke(1.5.dp, GoldBright)
      ) {
        Text(
          text = banner,
          color = Color.White,
          fontSize = 12.sp,
          fontWeight = FontWeight.Black,
          letterSpacing = 1.sp,
          modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
        )
      }
    }

    // Bottom subtle tip pill while playing
    if (vm.phase == GamePhase.PLAYING) {
      Surface(
        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp),
        shape = RoundedCornerShape(999.dp),
        color = Color(0xB808192B),
        border = BorderStroke(1.dp, Color(0x33BAE6FD))
      ) {
        Text(
          text = vm.level.tip,
          color = IceText,
          fontSize = 12.sp,
          fontWeight = FontWeight.SemiBold,
          textAlign = TextAlign.Center,
          modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
        )
      }
    }
  }
}

@Composable
private fun HudIconBox(
  testTag: String,
  contentDesc: String,
  onClick: () -> Unit,
  content: @Composable () -> Unit
) {
  IconButton(
    onClick = onClick,
    modifier = Modifier.testTag(testTag)
  ) {
    Box(
      modifier = Modifier
        .size(38.dp)
        .clip(RoundedCornerShape(11.dp))
        .background(Color(0xD808192B))
        .border(1.dp, Color(0x47BAE6FD), RoundedCornerShape(11.dp)),
      contentAlignment = Alignment.Center
    ) {
      content()
    }
  }
}

@Composable
fun MainMenuOverlay(vm: KittyGameViewModel) {
  val save = vm.saveData
  var nameInput by remember(save.username) { mutableStateOf(save.username) }

  OverlayBackdrop {
    ArcticCard(modifier = Modifier.widthIn(max = 460.dp)) {
      Column(
        modifier = Modifier.verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp)
      ) {
        Box(
          modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(Brush.horizontalGradient(listOf(Color(0xFF7DD3FC), GoldBright)))
            .padding(horizontal = 12.dp, vertical = 4.dp)
        ) {
          Text("50 ARCTIC LEVELS", color = Color(0xFF082F49), fontSize = 11.sp, fontWeight = FontWeight.Black, letterSpacing = 1.2.sp)
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
          Text("KITTY TIPTOE", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Black, letterSpacing = 1.5.sp)
          Text("BRIDGE BALANCE", color = GoldAccent, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 4.sp)
        }

        // Player Name + Stats strip
        Surface(
          shape = RoundedCornerShape(14.dp),
          color = Color(0x8F05111E),
          border = BorderStroke(1.dp, Color(0x2E94D2FF)),
          modifier = Modifier.fillMaxWidth()
        ) {
          Row(
            modifier = Modifier.padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
          ) {
            OutlinedTextField(
              value = nameInput,
              onValueChange = {
                nameInput = it.take(16)
                vm.updateUsername(nameInput)
              },
              label = { Text("PLAYER", fontSize = 10.sp, color = Color(0xFF7DD3FC)) },
              singleLine = true,
              modifier = Modifier.weight(1f).testTag("username_input"),
              colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White,
                unfocusedTextColor = Color.White,
                focusedBorderColor = GoldBright,
                unfocusedBorderColor = Color(0x557DD3FC)
              )
            )
            Column(horizontalAlignment = Alignment.End) {
              Text("★ ${save.totalStars}/150", color = GoldBright, fontWeight = FontWeight.Black, fontSize = 14.sp)
              Text("${save.totalBestScore} PTS", color = IceText, fontWeight = FontWeight.Bold, fontSize = 11.sp)
            }
          }
        }

        // Kitty Coat Selector
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
          KittyCatalog.skins.forEach { skin ->
            val unlocked = save.totalStars >= skin.unlockStars
            val active = save.selectedSkin == skin.id
            Surface(
              onClick = { if (unlocked) vm.selectSkin(skin.id) },
              shape = RoundedCornerShape(12.dp),
              color = if (active) Color(0x2EFBBF24) else Color(0xB8071626),
              border = BorderStroke(1.5.dp, if (active) GoldBright else Color(0x3394D2FF)),
              modifier = Modifier.weight(1f).height(62.dp).testTag("skin_${skin.id}")
            ) {
              Column(
                modifier = Modifier.fillMaxSize().padding(4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
              ) {
                Box(
                  modifier = Modifier
                    .size(22.dp)
                    .clip(CircleShape)
                    .background(skin.fur)
                    .border(2.dp, skin.scarf, CircleShape)
                )
                Spacer(Modifier.height(3.dp))
                Text(
                  text = if (unlocked) skin.name else "★${skin.unlockStars}",
                  color = if (unlocked) Color.White else GoldAccent,
                  fontSize = 9.5.sp,
                  fontWeight = FontWeight.Bold,
                  maxLines = 1
                )
              }
            }
          }
        }

        // Primary PLAY button
        Button(
          onClick = { vm.startLevel(save.unlockedLevel) },
          modifier = Modifier.fillMaxWidth().height(54.dp).testTag("play_button"),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(containerColor = GoldAccent, contentColor = Color(0xFF1C1003))
        ) {
          Icon(Icons.Filled.PlayArrow, contentDescription = null)
          Spacer(Modifier.width(6.dp))
          Text("PLAY LEVEL ${save.unlockedLevel}", fontWeight = FontWeight.Black, fontSize = 16.sp)
        }

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          OutlinedButton(
            onClick = { vm.openLevels() },
            modifier = Modifier.weight(1f).height(48.dp).testTag("levels_button"),
            shape = RoundedCornerShape(13.dp),
            border = BorderStroke(1.5.dp, FrostBorder),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = IceText)
          ) {
            Text("50 LEVELS", fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
          }
          OutlinedButton(
            onClick = { vm.toggleMute() },
            modifier = Modifier.weight(1f).height(48.dp).testTag("mute_button"),
            shape = RoundedCornerShape(13.dp),
            border = BorderStroke(1.5.dp, FrostBorder),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = IceText)
          ) {
            Text(if (save.muted) "SOUND: OFF" else "SOUND: ON", fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
          }
        }

        Text(
          text = "Drag smoothly to tiptoe & balance (+55px touch offset) • Keyboard: WASD / Arrows + Shift",
          color = Color(0xFF94A3B8),
          fontSize = 11.sp,
          textAlign = TextAlign.Center
        )
      }
    }
  }
}

@Composable
fun LevelsSelectOverlay(vm: KittyGameViewModel) {
  val save = vm.saveData
  val activeChapter = KittyCatalog.chapters[(vm.selectedChapter - 1).coerceIn(0, 4)]

  OverlayBackdrop {
    ArcticCard(modifier = Modifier.widthIn(max = 560.dp)) {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically
        ) {
          Column {
            Text("SELECT BRIDGE", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Black)
            Text("5 Arctic Chapters • 50 Levels", color = Color(0xFF94A3B8), fontSize = 12.sp)
          }
          IconButton(onClick = { vm.openMenu() }, modifier = Modifier.testTag("close_levels_button")) {
            Icon(Icons.Filled.Close, contentDescription = "Close", tint = Color.White)
          }
        }

        // Chapter tabs
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
          KittyCatalog.chapters.forEach { ch ->
            val selected = vm.selectedChapter == ch.id
            Surface(
              onClick = {
                vm.audio.playClick()
                vm.selectedChapter = ch.id
              },
              shape = RoundedCornerShape(10.dp),
              color = if (selected) Color(0x3838BDF8) else Color(0xC7071626),
              border = BorderStroke(1.2.dp, if (selected) Color(0xFF7DD3FC) else Color(0x3894D2FF)),
              modifier = Modifier.weight(1f).height(48.dp).testTag("chapter_tab_${ch.id}")
            ) {
              Box(contentAlignment = Alignment.Center) {
                Text(
                  text = "CH ${ch.id}\n${ch.startLevel}-${ch.endLevel}",
                  color = if (selected) Color.White else Color(0xFFCBD5E1),
                  fontSize = 10.sp,
                  fontWeight = FontWeight.Bold,
                  textAlign = TextAlign.Center,
                  lineHeight = 13.sp
                )
              }
            }
          }
        }

        Surface(
          shape = RoundedCornerShape(10.dp),
          color = Color(0xA604111E),
          border = BorderStroke(1.dp, activeChapter.badgeColor.copy(alpha = 0.55f)),
          modifier = Modifier.fillMaxWidth()
        ) {
          Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
            Text("Chapter ${activeChapter.id}: ${activeChapter.name}", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
            Text(activeChapter.subtitle, color = Color(0xFF94A3B8), fontSize = 11.5.sp)
          }
        }

        val levelNums = (activeChapter.startLevel..activeChapter.endLevel).toList()
        LazyVerticalGrid(
          columns = GridCells.Adaptive(minSize = 86.dp),
          modifier = Modifier.fillMaxWidth().height(230.dp),
          contentPadding = PaddingValues(2.dp),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          items(levelNums) { num ->
            val locked = num > save.unlockedLevel
            val rec = save.levels[num]
            val stars = rec?.stars ?: 0
            Surface(
              onClick = { if (!locked) vm.startLevel(num) },
              shape = RoundedCornerShape(13.dp),
              color = if (locked) Color(0xB8081624) else Color(0xE6163654),
              border = BorderStroke(
                1.5.dp,
                if (num == save.unlockedLevel) GoldAccent else Color(0x477DD3FC)
              ),
              modifier = Modifier.height(74.dp).testTag("level_tile_$num")
            ) {
              Column(
                modifier = Modifier.fillMaxSize().padding(6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
              ) {
                Text(
                  text = if (locked) "LOCKED" else "$num",
                  color = if (locked) Color(0xFF64748B) else Color.White,
                  fontSize = if (locked) 11.sp else 18.sp,
                  fontWeight = FontWeight.Black
                )
                Row {
                  for (s in 1..3) {
                    Icon(
                      Icons.Filled.Star,
                      contentDescription = null,
                      tint = if (s <= stars) GoldBright else Color(0x4494A3B8),
                      modifier = Modifier.size(13.dp)
                    )
                  }
                }
                if (rec != null && rec.bestScore > 0) {
                  Text("${rec.bestScore}", color = IceText, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
fun PauseDialogOverlay(vm: KittyGameViewModel) {
  OverlayBackdrop {
    ArcticCard(modifier = Modifier.widthIn(max = 360.dp)) {
      Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("PAUSED", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Black)
        Text("Level ${vm.level.number} — ${vm.level.name}", color = IceText, fontSize = 13.sp)
        Button(
          onClick = { vm.resumeGame() },
          modifier = Modifier.fillMaxWidth().height(50.dp).testTag("resume_button"),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(containerColor = GoldAccent, contentColor = Color(0xFF1C1003))
        ) {
          Text("RESUME", fontWeight = FontWeight.Black)
        }
        OutlinedButton(
          onClick = { vm.restartLevel() },
          modifier = Modifier.fillMaxWidth().height(48.dp).testTag("pause_restart_button"),
          shape = RoundedCornerShape(13.dp),
          border = BorderStroke(1.5.dp, FrostBorder)
        ) {
          Text("RESTART LEVEL", color = IceText, fontWeight = FontWeight.Bold)
        }
        OutlinedButton(
          onClick = { vm.openLevels() },
          modifier = Modifier.fillMaxWidth().height(48.dp).testTag("pause_levels_button"),
          shape = RoundedCornerShape(13.dp),
          border = BorderStroke(1.5.dp, FrostBorder)
        ) {
          Text("LEVEL SELECT", color = IceText, fontWeight = FontWeight.Bold)
        }
        TextButton(onClick = { vm.openMenu() }, modifier = Modifier.height(48.dp).testTag("pause_menu_button")) {
          Text("MAIN MENU", color = Color(0xFF94A3B8), fontWeight = FontWeight.Bold)
        }
      }
    }
  }
}

@Composable
fun FallenDialogOverlay(vm: KittyGameViewModel) {
  val canRevive = vm.checkpointReached && !vm.reviveUsed
  OverlayBackdrop {
    ArcticCard(modifier = Modifier.widthIn(max = 370.dp)) {
      Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(11.dp)) {
        Text("BRRR! ICY SPLASH!", color = Color.White, fontSize = 23.sp, fontWeight = FontWeight.Black)
        Text(vm.fallReason, color = IceText, fontSize = 13.sp, textAlign = TextAlign.Center)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          StatPillBox("PROGRESS", "${vm.progressPct}%", Modifier.weight(1f))
          StatPillBox("SCORE", "${vm.score}", Modifier.weight(1f))
        }

        if (canRevive) {
          Button(
            onClick = { vm.useFreeRevive() },
            enabled = vm.reviveReady,
            modifier = Modifier.fillMaxWidth().height(50.dp).testTag("free_revive_button"),
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = EmeraldRevive, contentColor = Color(0xFF022C22))
          ) {
            Text(
              if (vm.reviveReady) "NINE-LIVES REVIVE (FREE)" else "NINE-LIVES READYING...",
              fontWeight = FontWeight.Black
            )
          }
        }

        Button(
          onClick = { vm.restartLevel() },
          modifier = Modifier.fillMaxWidth().height(50.dp).testTag("retry_button"),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(containerColor = GoldAccent, contentColor = Color(0xFF1C1003))
        ) {
          Icon(Icons.Filled.Refresh, contentDescription = null)
          Spacer(Modifier.width(6.dp))
          Text("TRY AGAIN", fontWeight = FontWeight.Black)
        }

        OutlinedButton(
          onClick = { vm.openLevels() },
          modifier = Modifier.fillMaxWidth().height(48.dp).testTag("fallen_levels_button"),
          shape = RoundedCornerShape(13.dp),
          border = BorderStroke(1.5.dp, FrostBorder)
        ) {
          Text("LEVELS", color = IceText, fontWeight = FontWeight.Bold)
        }
      }
    }
  }
}

@Composable
fun VictoryDialogOverlay(vm: KittyGameViewModel) {
  val summary = vm.victorySummary ?: return
  OverlayBackdrop {
    ArcticCard(modifier = Modifier.widthIn(max = 380.dp)) {
      Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(11.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          for (s in 1..3) {
            Icon(
              Icons.Filled.Star,
              contentDescription = null,
              tint = if (s <= summary.stars) GoldBright else Color(0x4494A3B8),
              modifier = Modifier.size(38.dp)
            )
          }
        }
        Text(
          text = if (summary.levelNum >= 50) "AURORA CHAMPION!" else "SAFE AT THE CABIN!",
          color = Color.White,
          fontSize = 23.sp,
          fontWeight = FontWeight.Black
        )
        Text("Level ${summary.levelNum} — ${summary.levelName}", color = IceText, fontSize = 13.sp)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          StatPillBox("SCORE", "${summary.score}", Modifier.weight(1f))
          StatPillBox("FISH", "${summary.fishCollected}/${summary.totalFish}", Modifier.weight(1f))
          StatPillBox("TIME", String.format("%.1fs", summary.timeSec), Modifier.weight(1f))
        }

        if (summary.isNewBest) {
          Surface(
            shape = RoundedCornerShape(999.dp),
            color = Color(0x33FBBF24),
            border = BorderStroke(1.dp, GoldAccent)
          ) {
            Text(
              "NEW PERSONAL BEST!",
              color = GoldBright,
              fontSize = 12.sp,
              fontWeight = FontWeight.Black,
              modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
            )
          }
        }

        val nextNum = if (summary.levelNum >= 50) 1 else summary.levelNum + 1
        Button(
          onClick = { vm.startLevel(nextNum) },
          modifier = Modifier.fillMaxWidth().height(52.dp).testTag("next_level_button"),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(containerColor = GoldAccent, contentColor = Color(0xFF1C1003))
        ) {
          Text(
            if (summary.levelNum >= 50) "PLAY LEVEL 1 AGAIN" else "NEXT BRIDGE (LV $nextNum)",
            fontWeight = FontWeight.Black
          )
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedButton(
            onClick = { vm.restartLevel() },
            modifier = Modifier.weight(1f).height(48.dp).testTag("victory_replay_button"),
            shape = RoundedCornerShape(13.dp),
            border = BorderStroke(1.5.dp, FrostBorder)
          ) {
            Text("REPLAY", color = IceText, fontWeight = FontWeight.Bold)
          }
          OutlinedButton(
            onClick = { vm.openLevels() },
            modifier = Modifier.weight(1f).height(48.dp).testTag("victory_levels_button"),
            shape = RoundedCornerShape(13.dp),
            border = BorderStroke(1.5.dp, FrostBorder)
          ) {
            Text("LEVELS", color = IceText, fontWeight = FontWeight.Bold)
          }
        }
      }
    }
  }
}

@Composable
private fun StatPillBox(label: String, value: String, modifier: Modifier = Modifier) {
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(12.dp),
    color = Color(0xA604101D),
    border = BorderStroke(1.dp, Color(0x2E94D2FF))
  ) {
    Column(
      modifier = Modifier.padding(vertical = 8.dp, horizontal = 6.dp),
      horizontalAlignment = Alignment.CenterHorizontally
    ) {
      Text(label, color = Color(0xFF94A3B8), fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
      Text(value, color = GoldBright, fontSize = 17.sp, fontWeight = FontWeight.Black)
    }
  }
}

@Composable
private fun OverlayBackdrop(content: @Composable () -> Unit) {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(Color(0xAD040F1C))
      .padding(14.dp),
    contentAlignment = Alignment.Center
  ) {
    content()
  }
}

@Composable
private fun ArcticCard(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
  Box(
    modifier = modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(22.dp))
      .background(Brush.verticalGradient(listOf(CardBgTop, CardBgBot)))
      .border(1.5.dp, FrostBorder, RoundedCornerShape(22.dp))
      .padding(20.dp)
  ) {
    content()
  }
}

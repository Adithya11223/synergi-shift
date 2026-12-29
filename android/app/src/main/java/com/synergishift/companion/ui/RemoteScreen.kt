package com.synergishift.companion.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.outlined.VolumeDown
import androidx.compose.material.icons.automirrored.outlined.VolumeUp
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject

/**
 * Exact match for Stitch `SynergiMobileRemote.html`:
 * Mode switcher pill (Trackpad / Media / Slides), large frosted touchpad area,
 * Left & Right Click buttons, quick media & volume strip, and keyboard modal.
 */
@Composable
fun RemoteScreen(
    computerName: String,
    pcStatsLabel: String = "",
    onBack: () -> Unit,
    onSendCommand: (JSONObject) -> Unit,
    onPcPower: (String) -> Unit = {},
) {
    var mode by remember { mutableStateOf("Trackpad") }
    var showKeyboardDialog by remember { mutableStateOf(false) }
    var textDraft by remember { mutableStateOf("") }
    var accumX by remember { mutableStateOf(0f) }
    var accumY by remember { mutableStateOf(0f) }
    var lastSentMs by remember { mutableStateOf(0L) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        BackHeaderBar(
            title = "Remote Trackpad",
            subtitle = "$computerName • Live",
            onBack = onBack,
            trailing = {
                CircleIconButton(
                    icon = Icons.Outlined.Keyboard,
                    contentDescription = "Send Text",
                    tint = SynergiColors.Primary,
                    onClick = { showKeyboardDialog = true },
                )
            },
        )

        // Mode Switcher Pill
        Surface(
            shape = CircleShape,
            color = SynergiColors.SurfaceLow,
            border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(modifier = Modifier.padding(4.dp)) {
                listOf("Trackpad", "Media", "Slides").forEach { tab ->
                    val active = mode == tab
                    Surface(
                        onClick = { mode = tab },
                        shape = CircleShape,
                        color = if (active) SynergiColors.Primary else Color.Transparent,
                        modifier = Modifier.weight(1f),
                    ) {
                        Text(
                            text = tab,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) Color.White else SynergiColors.InkMuted,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.padding(vertical = 8.dp),
                        )
                    }
                }
            }
        }

        when (mode) {
            "Trackpad" -> {
                // Large Frosted Touchpad Surface
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.Primary.copy(alpha = 0.30f)),
                    shadowElevation = 3.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .pointerInput(Unit) {
                            detectTapGestures(
                                onTap = {
                                    onSendCommand(JSONObject().put("action", "click").put("button", "left"))
                                },
                                onDoubleTap = {
                                    onSendCommand(JSONObject().put("action", "click").put("button", "double"))
                                },
                            )
                        }
                        .pointerInput(Unit) {
                            detectDragGestures(
                                onDragEnd = {
                                    accumX = 0f
                                    accumY = 0f
                                },
                            ) { change, dragAmount ->
                                change.consume()
                                accumX += dragAmount.x
                                accumY += dragAmount.y
                                val now = System.currentTimeMillis()
                                if (now - lastSentMs >= 16 && (kotlin.math.abs(accumX) >= 1f || kotlin.math.abs(accumY) >= 1f)) {
                                    lastSentMs = now
                                    onSendCommand(
                                        JSONObject()
                                            .put("action", "move")
                                            .put("dx", (accumX * 1.65f).toInt())
                                            .put("dy", (accumY * 1.65f).toInt())
                                    )
                                    accumX = 0f
                                    accumY = 0f
                                }
                            }
                        },
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(52.dp)
                                .clip(CircleShape)
                                .background(SynergiColors.SurfaceLow),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                Icons.Outlined.TouchApp,
                                contentDescription = null,
                                tint = SynergiColors.Primary,
                                modifier = Modifier.size(26.dp),
                            )
                        }
                        Text(
                            "Drag to move cursor",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.Ink,
                        )
                        Text(
                            "Tap to click • Double-tap to open",
                            fontSize = 12.5.sp,
                            color = SynergiColors.InkMuted,
                        )
                    }
                }

                // Left & Right Mouse Buttons
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Surface(
                        onClick = { onSendCommand(JSONObject().put("action", "click").put("button", "left")) },
                        shape = RoundedCornerShape(16.dp),
                        color = SynergiColors.SurfaceCard,
                        border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                        modifier = Modifier.weight(1f),
                    ) {
                        Text(
                            "Left Click",
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.Ink,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.padding(vertical = 16.dp),
                        )
                    }
                    Surface(
                        onClick = { onSendCommand(JSONObject().put("action", "click").put("button", "right")) },
                        shape = RoundedCornerShape(16.dp),
                        color = SynergiColors.SurfaceCard,
                        border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                        modifier = Modifier.weight(1f),
                    ) {
                        Text(
                            "Right Click",
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.Ink,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.padding(vertical = 16.dp),
                        )
                    }
                }
            }

            "Slides" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Surface(
                        onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "slide_prev")) },
                        shape = RoundedCornerShape(20.dp),
                        color = SynergiColors.SurfaceCard,
                        border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
                        ) {
                            Icon(Icons.AutoMirrored.Outlined.KeyboardArrowLeft, contentDescription = null, tint = SynergiColors.Ink, modifier = Modifier.size(38.dp))
                            Text("Previous", fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                        }
                    }
                    Surface(
                        onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "slide_next")) },
                        shape = RoundedCornerShape(20.dp),
                        color = SynergiColors.Primary,
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
                        ) {
                            Icon(Icons.AutoMirrored.Outlined.KeyboardArrowRight, contentDescription = null, tint = Color.White, modifier = Modifier.size(38.dp))
                            Text("Next Slide", fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }
            }

            else -> {
                // Media mode big controller
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(22.dp, Alignment.CenterVertically),
                    ) {
                        Text("Media Controls", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = SynergiColors.Ink)
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(18.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            CircleIconButton(
                                icon = Icons.Outlined.SkipPrevious,
                                contentDescription = "Previous",
                                onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "prev")) },
                            )
                            Surface(
                                onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "play_pause")) },
                                shape = CircleShape,
                                color = SynergiColors.Primary,
                                modifier = Modifier.size(72.dp),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Icons.Outlined.PlayArrow, contentDescription = "Play/Pause", tint = Color.White, modifier = Modifier.size(34.dp))
                                }
                            }
                            CircleIconButton(
                                icon = Icons.Outlined.SkipNext,
                                contentDescription = "Next",
                                onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "next")) },
                            )
                        }
                    }
                }
            }
        }

        // Quick Media & Volume Strip
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = SynergiColors.SurfaceCard,
            border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                IconButton(onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "prev")) }) {
                    Icon(Icons.Outlined.SkipPrevious, contentDescription = "Previous Track", tint = SynergiColors.Ink)
                }
                Surface(
                    onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "play_pause")) },
                    shape = CircleShape,
                    color = SynergiColors.Primary,
                    modifier = Modifier.size(46.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.PlayArrow, contentDescription = "Play or Pause", tint = Color.White)
                    }
                }
                IconButton(onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "next")) }) {
                    Icon(Icons.Outlined.SkipNext, contentDescription = "Next Track", tint = SynergiColors.Ink)
                }
                Box(
                    modifier = Modifier
                        .width(1.dp)
                        .height(24.dp)
                        .background(SynergiColors.OutlineVariant),
                )
                IconButton(onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "vol_down")) }) {
                    Icon(Icons.AutoMirrored.Outlined.VolumeDown, contentDescription = "Volume Down", tint = SynergiColors.Ink)
                }
                IconButton(onClick = { onSendCommand(JSONObject().put("action", "command").put("command", "vol_up")) }) {
                    Icon(Icons.AutoMirrored.Outlined.VolumeUp, contentDescription = "Volume Up", tint = SynergiColors.Ink)
                }
            }
        }

        // Laptop System Stats & Power Strip
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = SynergiColors.SurfaceCard,
            border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                    Text(
                        text = computerName,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.Ink,
                        maxLines = 1,
                    )
                    Text(
                        text = pcStatsLabel.ifBlank { "Live PC control" },
                        fontSize = 11.sp,
                        color = SynergiColors.InkMuted,
                        maxLines = 1,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = { onPcPower("lock") },
                        shape = CircleShape,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier.height(34.dp),
                    ) {
                        Text("Lock", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                    }
                    OutlinedButton(
                        onClick = { onPcPower("sleep") },
                        shape = CircleShape,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier.height(34.dp),
                    ) {
                        Text("Sleep", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Error)
                    }
                }
            }
        }
    }

    if (showKeyboardDialog) {
        AlertDialog(
            onDismissRequest = { showKeyboardDialog = false },
            title = { Text("Send Text to PC") },
            text = {
                OutlinedTextField(
                    value = textDraft,
                    onValueChange = { textDraft = it },
                    placeholder = { Text("Type or paste text...") },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (textDraft.isNotBlank()) {
                            onSendCommand(JSONObject().put("action", "text").put("text", textDraft))
                            textDraft = ""
                        }
                        showKeyboardDialog = false
                    },
                    shape = CircleShape,
                ) {
                    Text("Send")
                }
            },
            dismissButton = {
                TextButton(onClick = { showKeyboardDialog = false }) { Text("Cancel") }
            },
        )
    }
}

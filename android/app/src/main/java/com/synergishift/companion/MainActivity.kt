package com.synergishift.companion

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

// Exact Frosted Azure & Mint Liquid Glass tokens from Stitch DESIGN.md
private val MistBg = Color(0xFFF2F5FB)
private val WellBg = Color(0xFFE8EEF7)
private val GlassCard = Color(0xFFFFFFFF)
private val Ink = Color(0xFF0B1C30)
private val Muted = Color(0xFF414753)
private val Hairline = Color(0xFFC1C6D5)
private val Azure = Color(0xFF0066CC)
private val Mint = Color(0xFF006C4A)
private val MintBg = Color(0xFF82F5C1)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Azure,
                    onPrimary = Color.White,
                    secondary = Mint,
                    background = MistBg,
                    surface = GlassCard,
                    onSurface = Ink,
                )
            ) {
                SynergiCompanionApp()
            }
        }
    }
}

@Composable
private fun SynergiCompanionApp() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()

    var hostUrl by remember { mutableStateOf(SessionStore.getHostUrl(ctx)) }
    var deviceName by remember { mutableStateOf(SessionStore.getDeviceName(ctx)) }
    var pin by remember { mutableStateOf("") }
    var token by remember { mutableStateOf(SessionStore.getToken(ctx)) }
    var status by remember { mutableStateOf("") }
    var notifSync by remember { mutableStateOf(SessionStore.isNotifSyncEnabled(ctx)) }

    var clipText by remember { mutableStateOf("") }
    var noteTitle by remember { mutableStateOf("") }
    var noteBody by remember { mutableStateOf("") }

    val filePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        val t = token ?: return@rememberLauncherForActivityResult
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val resolver = ctx.contentResolver
            val mime = resolver.getType(uri) ?: "application/octet-stream"
            var fileName = "shared_${System.currentTimeMillis()}"
            resolver.query(uri, null, null, null, null)?.use { cursor ->
                val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0 && cursor.moveToFirst()) fileName = cursor.getString(idx)
            }
            val bytes = resolver.openInputStream(uri)?.use { it.readBytes() } ?: return@launch
            status = "Uploading $fileName..."
            val res = SynergiApi.uploadFile(hostUrl, t, fileName, mime, bytes) { pct, speed ->
                DynamicIslandOverlayService.updateProgress(
                    ctx = ctx,
                    direction = "sending",
                    fileName = fileName,
                    pct = pct,
                    speedMbPs = speed,
                    status = if (pct >= 100) "completed" else "active",
                )
            }
            if (!res.ok) {
                DynamicIslandOverlayService.updateProgress(ctx, "sending", fileName, 0, 0, "error")
            }
            status = if (res.ok) "Sent $fileName to laptop!" else (res.error ?: "Upload failed")
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MistBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Header Brand Card
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = GlassCard,
            border = BorderStroke(1.dp, Hairline),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (token != null) MintBg else WellBg)
                        .padding(horizontal = 12.dp, vertical = 5.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(if (token != null) Mint else Muted),
                    )
                    Text(
                        text = if (token != null) "Connected • Wi-Fi LAN" else "Not Paired",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (token != null) Color(0xFF004B32) else Muted,
                    )
                }
                Text("SYNERGi Shift", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Ink)
                Text(
                    "Pair with your Windows or macOS laptop for instant file sharing, clipboard sync, notes, and notification mirroring.",
                    fontSize = 13.sp,
                    color = Muted,
                )
            }
        }

        if (token == null) {
            // Pairing Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Pair with Laptop", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    OutlinedTextField(
                        value = hostUrl,
                        onValueChange = { hostUrl = it },
                        label = { Text("Laptop URL (from QR code)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = deviceName,
                        onValueChange = { deviceName = it },
                        label = { Text("Device Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = pin,
                        onValueChange = { pin = it },
                        label = { Text("6-Digit Pairing PIN") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                status = "Pairing..."
                                val res = SynergiApi.pair(hostUrl, pin, deviceName)
                                val tok = res.body?.optString("token").orEmpty()
                                if (res.ok && tok.isNotEmpty()) {
                                    SessionStore.saveSession(ctx, hostUrl, tok, deviceName)
                                    token = tok
                                    status = "Paired with ${res.body?.optString("hostname") ?: "Laptop"}!"
                                    ctx.startService(Intent(ctx, SynergiForegroundService::class.java))
                                    // Request overlay permission automatically ONLY on Dynamic Island-capable phones
                                    if (DynamicIslandProfiles.resolve(deviceName) != null && !Settings.canDrawOverlays(ctx)) {
                                        ctx.startActivity(
                                            Intent(
                                                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                                Uri.parse("package:${ctx.packageName}"),
                                            )
                                        )
                                    }
                                } else {
                                    status = res.error ?: "Invalid PIN"
                                }
                            }
                        },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                    ) {
                        Text("Pair Now", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        } else {
            val activeToken = token!!

            // Quick Share & Actions
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Quick Share", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    Button(
                        onClick = { filePicker.launch("*/*") },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Outlined.UploadFile, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Send Photo or File to Laptop")
                    }
                    OutlinedButton(
                        onClick = {
                            ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                        },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Outlined.Notifications, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Enable Notification Sync Permission")
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Forward Notifications", fontSize = 14.sp, color = Ink)
                        Switch(
                            checked = notifSync,
                            onCheckedChange = {
                                notifSync = it
                                SessionStore.setNotifSyncEnabled(ctx, it)
                            },
                        )
                    }
                }
            }

            // Clipboard Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Super Clipboard", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    OutlinedTextField(
                        value = clipText,
                        onValueChange = { clipText = it },
                        label = { Text("Text or URL to send") },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                val res = SynergiApi.sendClipboard(hostUrl, activeToken, clipText)
                                if (res.ok) {
                                    clipText = ""
                                    status = "Clipboard synced!"
                                } else status = res.error ?: "Failed"
                            }
                        },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Sync Clipboard")
                    }
                }
            }

            // Note Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Synced Notes", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    OutlinedTextField(
                        value = noteTitle,
                        onValueChange = { noteTitle = it },
                        label = { Text("Note title") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = noteBody,
                        onValueChange = { noteBody = it },
                        label = { Text("Write note...") },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                val res = SynergiApi.sendNote(hostUrl, activeToken, noteTitle, noteBody)
                                if (res.ok) {
                                    noteTitle = ""
                                    noteBody = ""
                                    status = "Note synced!"
                                } else status = res.error ?: "Failed"
                            }
                        },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Save Note on Laptop")
                    }
                }
            }

            OutlinedButton(
                onClick = {
                    SessionStore.clearSession(ctx)
                    token = null
                    ctx.stopService(Intent(ctx, SynergiForegroundService::class.java))
                    status = "Disconnected"
                },
                shape = CircleShape,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Disconnect", color = Color(0xFFBF0715))
            }
        }

        if (status.isNotBlank()) {
            Text(
                text = status,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = Mint,
                modifier = Modifier.padding(horizontal = 4.dp),
            )
        }
    }
}

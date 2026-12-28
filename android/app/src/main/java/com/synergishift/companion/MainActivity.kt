package com.synergishift.companion

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import kotlinx.coroutines.launch

// Exact Frosted Azure & Mint Liquid Glass tokens from Stitch DESIGN.md
private val MistBg = Color(0xFFF2F5FB)
private val WellBg = Color(0xFFE8EEF7)
private val GlassCard = Color(0xFFFFFFFF)
private val Ink = Color(0xFF0B1C30)
private val Muted = Color(0xFF414753)
private val Hairline = Color(0xFFC1C6D5)
private val Azure = Color(0xFF0066CC)
private val AzureDark = Color(0xFF004E9F)
private val Mint = Color(0xFF006C4A)
private val MintBg = Color(0xFF82F5C1)
private val ErrorInk = Color(0xFFBF0715)
private val ErrorBg = Color(0xFFFFDAD6)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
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
                    error = ErrorInk,
                )
            ) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MistBg,
                ) {
                    SynergiCompanionApp()
                }
            }
        }
    }
}

@Composable
private fun SynergiCompanionApp() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()

    val islandProfile = remember { DynamicIslandProfiles.resolve() }
    var hostUrl by remember { mutableStateOf(SessionStore.getHostUrl(ctx)) }
    var deviceName by remember { mutableStateOf(SessionStore.getDeviceName(ctx)) }
    var pin by remember { mutableStateOf("") }
    var token by remember { mutableStateOf(SessionStore.getToken(ctx)) }
    var status by remember { mutableStateOf("") }
    var statusIsError by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var notifSync by remember { mutableStateOf(SessionStore.isNotifSyncEnabled(ctx)) }

    var clipText by remember { mutableStateOf("") }
    var noteTitle by remember { mutableStateOf("") }
    var noteBody by remember { mutableStateOf("") }
    var updateInfo by remember { mutableStateOf<AndroidUpdateInfo?>(null) }

    LaunchedEffect(Unit) {
        updateInfo = UpdateChecker.checkLatest()
    }

    fun setMsg(msg: String, isError: Boolean = false) {
        status = msg
        statusIsError = isError
    }

    fun doPair(targetUrl: String, targetPin: String, name: String) {
        val cleanUrl = targetUrl.trim().trimEnd('/')
        val cleanPin = targetPin.filter { it.isDigit() }
        if (cleanUrl.isEmpty() || !cleanUrl.startsWith("http")) {
            setMsg("Scan the QR code or tap Auto-Find Laptop first.", true)
            return
        }
        if (cleanPin.length != 6) {
            setMsg("Enter the 6-digit PIN shown on your laptop.", true)
            return
        }
        scope.launch {
            busy = true
            setMsg("Connecting to $cleanUrl...")
            val res = SynergiApi.pair(cleanUrl, cleanPin, name)
            val tok = res.body?.optString("token").orEmpty()
            busy = false
            if (res.ok && tok.isNotEmpty()) {
                hostUrl = cleanUrl
                SessionStore.saveSession(ctx, cleanUrl, tok, name)
                token = tok
                setMsg("Paired with ${res.body?.optString("hostname") ?: "Laptop"}!")
                try {
                    ctx.startService(Intent(ctx, SynergiForegroundService::class.java))
                } catch (_: Exception) {
                }
                if (DynamicIslandProfiles.resolve(name) != null && !Settings.canDrawOverlays(ctx)) {
                    ctx.startActivity(
                        Intent(
                            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                            Uri.parse("package:${ctx.packageName}"),
                        )
                    )
                }
            } else {
                setMsg(res.error ?: "Could not connect. Check Wi-Fi & PIN.", true)
            }
        }
    }

    fun launchQrScanner() {
        val options = GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
            .enableAutoZoom()
            .build()
        val scanner = GmsBarcodeScanning.getClient(ctx, options)
        scanner.startScan()
            .addOnSuccessListener { barcode ->
                val raw = barcode.rawValue?.trim().orEmpty()
                if (raw.startsWith("http")) {
                    try {
                        val uri = Uri.parse(raw)
                        val base = "${uri.scheme}://${uri.host}${if (uri.port > 0) ":${uri.port}" else ""}"
                        val scannedPin = uri.getQueryParameter("pin").orEmpty().filter { it.isDigit() }
                        hostUrl = base
                        SessionStore.saveHostUrl(ctx, base)
                        if (scannedPin.length == 6) {
                            pin = scannedPin
                            doPair(base, scannedPin, deviceName)
                        } else {
                            setMsg("Found laptop at $base — enter the 6-digit PIN.")
                        }
                    } catch (_: Exception) {
                        setMsg("Invalid QR code format.", true)
                    }
                } else {
                    setMsg("Not a SYNERGi Shift QR code.", true)
                }
            }
            .addOnFailureListener { e ->
                setMsg("QR scanner unavailable: ${e.localizedMessage ?: "Use Auto-Find or enter IP"}", true)
            }
    }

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
            busy = true
            setMsg("Uploading $fileName...")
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
            busy = false
            if (res.ok) {
                setMsg("Sent $fileName to laptop!")
            } else {
                DynamicIslandOverlayService.updateProgress(ctx, "sending", fileName, 0, 0, "error")
                setMsg(res.error ?: "Upload failed", true)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MistBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Brand Header Card (cleanly below status bar & Dynamic Island cutout!)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = GlassCard,
            border = BorderStroke(1.dp, Hairline),
            shadowElevation = 2.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Azure),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.SyncAlt,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(22.dp),
                            )
                        }
                        Column {
                            Text("SYNERGi Shift", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Ink)
                            Text(
                                text = if (islandProfile != null) "${islandProfile.label} • Cutout Ready" else deviceName,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace,
                                color = Muted,
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(if (token != null) MintBg else WellBg)
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(if (token != null) Mint else Muted),
                        )
                        Text(
                            text = if (token != null) "Live" else "Offline",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (token != null) Color(0xFF004B32) else Muted,
                        )
                    }
                }
                Text(
                    "Connect over local Wi-Fi or hotspot for instant two-way file sharing, clipboard sync, notes, and notification mirroring.",
                    fontSize = 13.sp,
                    lineHeight = 18.sp,
                    color = Muted,
                )
            }
        }

        // OTA Update Banner (shows automatically when a newer GitHub Release exists)
        updateInfo?.let { upd ->
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = GlassCard,
                border = BorderStroke(1.5.dp, Azure),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Update Available: v${upd.version}", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = Ink)
                        Text("Tap to download the latest APK", fontSize = 12.sp, color = Muted)
                    }
                    Button(
                        onClick = {
                            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(upd.downloadUrl)))
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = Azure),
                    ) {
                        Text("Update", fontSize = 12.sp)
                    }
                }
            }
        }

        // Status / Error Banner
        if (status.isNotBlank()) {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = if (statusIsError) ErrorBg else MintBg.copy(alpha = 0.45f),
                border = BorderStroke(
                    1.dp,
                    if (statusIsError) ErrorInk.copy(alpha = 0.35f) else Mint.copy(alpha = 0.3f),
                ),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        imageVector = if (statusIsError) Icons.Outlined.ErrorOutline else Icons.Outlined.CheckCircle,
                        contentDescription = null,
                        tint = if (statusIsError) ErrorInk else Mint,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = status,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (statusIsError) ErrorInk else Color(0xFF004B32),
                    )
                }
            }
        }

        if (token == null) {
            // Fast 1-Tap Pairing Card (QR + Auto-Find)
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Quick Pair", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    Button(
                        onClick = { launchQrScanner() },
                        enabled = !busy,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = Azure),
                        modifier = Modifier.fillMaxWidth().height(50.dp),
                    ) {
                        Icon(Icons.Outlined.QrCodeScanner, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Scan Laptop QR Code", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    }
                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                busy = true
                                setMsg("Scanning Wi-Fi / hotspot for laptop...")
                                val found = NetworkDiscovery.findLaptop()
                                busy = false
                                if (found != null) {
                                    hostUrl = found
                                    SessionStore.saveHostUrl(ctx, found)
                                    setMsg("Found laptop at $found! Enter the 6-digit PIN below.")
                                } else {
                                    setMsg(
                                        "No laptop found on port 47820. Make sure SYNERGi Shift is open on the same Wi-Fi/hotspot.",
                                        true,
                                    )
                                }
                            }
                        },
                        enabled = !busy,
                        shape = CircleShape,
                        border = BorderStroke(1.dp, Hairline),
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                    ) {
                        Icon(Icons.Outlined.WifiFind, contentDescription = null, tint = AzureDark)
                        Spacer(Modifier.width(8.dp))
                        Text("Auto-Find Laptop", color = Ink, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            // Manual IP & PIN Card
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Enter Address & PIN", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    OutlinedTextField(
                        value = hostUrl,
                        onValueChange = { hostUrl = it },
                        label = { Text("Laptop URL") },
                        placeholder = { Text("http://10.43.106.39:47820") },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = deviceName,
                        onValueChange = { deviceName = it },
                        label = { Text("Device Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = pin,
                        onValueChange = { pin = it.filter { ch -> ch.isDigit() }.take(6) },
                        label = { Text("6-Digit Pairing PIN") },
                        placeholder = { Text("123456") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = { doPair(hostUrl, pin, deviceName) },
                        enabled = !busy,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = AzureDark),
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                    ) {
                        Text(if (busy) "Connecting..." else "Pair Now", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        } else {
            val activeToken = token!!

            // Quick Share & Permissions
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = GlassCard,
                border = BorderStroke(1.dp, Hairline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Quick Share", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Ink)
                    Button(
                        onClick = { filePicker.launch("*/*") },
                        enabled = !busy,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = Azure),
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                    ) {
                        Icon(Icons.Outlined.UploadFile, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Send Photo or File to Laptop", fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = {
                            ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                        },
                        shape = CircleShape,
                        border = BorderStroke(1.dp, Hairline),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Outlined.Notifications, contentDescription = null, tint = Azure)
                        Spacer(Modifier.width(8.dp))
                        Text("Notification Access Settings", color = Ink)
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
                            colors = SwitchDefaults.colors(checkedTrackColor = Mint),
                        )
                    }
                }
            }

            // Super Clipboard
            Surface(
                shape = RoundedCornerShape(20.dp),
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
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                val res = SynergiApi.sendClipboard(hostUrl, activeToken, clipText)
                                if (res.ok) {
                                    clipText = ""
                                    setMsg("Clipboard synced to laptop!")
                                } else setMsg(res.error ?: "Failed to sync clipboard", true)
                            }
                        },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Sync Clipboard")
                    }
                }
            }

            // Synced Notes
            Surface(
                shape = RoundedCornerShape(20.dp),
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
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = noteBody,
                        onValueChange = { noteBody = it },
                        label = { Text("Write note...") },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                val res = SynergiApi.sendNote(hostUrl, activeToken, noteTitle, noteBody)
                                if (res.ok) {
                                    noteTitle = ""
                                    noteBody = ""
                                    setMsg("Note synced to laptop!")
                                } else setMsg(res.error ?: "Failed to save note", true)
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
                    setMsg("Disconnected from laptop.")
                },
                shape = CircleShape,
                border = BorderStroke(1.dp, ErrorInk.copy(alpha = 0.4f)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Disconnect", color = ErrorInk, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

package com.synergishift.companion

import android.app.Activity
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.synergishift.companion.ui.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private enum class MobileRoute {
    Onboarding,
    Connect,
    QrScanner,
    PairingCode,
    Status,
    Transfer,
    Webcam,
    Remote,
    Notifications,
    Settings,
}

class MainActivity : ComponentActivity() {
    companion object {
        private val pendingSharedText = kotlinx.coroutines.flow.MutableStateFlow<String?>(null)
        private val pendingSharedUri = kotlinx.coroutines.flow.MutableStateFlow<Uri?>(null)
        private var lastAutoClip = ""
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        handleShareIntent(intent)
        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = SynergiColors.Primary,
                    onPrimary = Color.White,
                    secondary = SynergiColors.Secondary,
                    background = SynergiColors.Surface,
                    surface = SynergiColors.SurfaceCard,
                    onSurface = SynergiColors.Ink,
                    error = SynergiColors.Error,
                )
            ) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = SynergiColors.Surface,
                ) {
                    SynergiCompanionApp(
                        sharedTextFlow = pendingSharedText,
                        sharedUriFlow = pendingSharedUri,
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleShareIntent(intent)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (!hasFocus) return
        // Android 10-15 allows clipboard reading when the app gains foreground focus.
        // Auto-sync newly copied phone clipboard items straight to the laptop!
        val tok = SessionStore.getToken(this) ?: return
        val host = SessionStore.getHostUrl(this)
        if (host.isBlank()) return
        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = cm.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString()?.trim().orEmpty()
            if (clip.isNotEmpty() && clip != lastAutoClip) {
                lastAutoClip = clip
                Thread {
                    try {
                        val url = java.net.URL("${host.trimEnd('/')}/api/clipboard")
                        val conn = (url.openConnection() as java.net.HttpURLConnection).apply {
                            requestMethod = "POST"
                            connectTimeout = 4000
                            readTimeout = 4000
                            doOutput = true
                            setRequestProperty("Content-Type", "application/json")
                            setRequestProperty("x-synergi-token", tok)
                        }
                        val body = org.json.JSONObject().put("content", clip).toString().toByteArray(Charsets.UTF_8)
                        conn.outputStream.use { it.write(body) }
                        conn.responseCode
                        conn.disconnect()
                    } catch (_: Exception) {
                    }
                }.start()
            }
        } catch (_: Exception) {
        }
    }

    private fun handleShareIntent(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND) return
        val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()
        if (!text.isNullOrBlank()) {
            pendingSharedText.value = text
            return
        }
        val streamUri: Uri? = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
            @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_STREAM)
        }
        if (streamUri != null) {
            pendingSharedUri.value = streamUri
        }
    }
}

@Composable
private fun SynergiCompanionApp(
    sharedTextFlow: kotlinx.coroutines.flow.MutableStateFlow<String?>,
    sharedUriFlow: kotlinx.coroutines.flow.MutableStateFlow<Uri?>,
) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()

    val deviceName = remember { SessionStore.getDeviceName(ctx) }
    var hostUrl by remember { mutableStateOf(SessionStore.getHostUrl(ctx)) }
    var token by remember { mutableStateOf(SessionStore.getToken(ctx)) }
    var pairedComputer by remember { mutableStateOf(SessionStore.getPairedComputer(ctx)) }
    var discoveredIp by remember { mutableStateOf("") }

    var route by remember {
        mutableStateOf(
            when {
                SessionStore.getToken(ctx) != null -> MobileRoute.Status
                !SessionStore.isOnboardingDone(ctx) -> MobileRoute.Onboarding
                else -> MobileRoute.Connect
            }
        )
    }

    var busy by remember { mutableStateOf(false) }
    var discovering by remember { mutableStateOf(false) }
    var statusMsg by remember { mutableStateOf("") }
    var statusIsError by remember { mutableStateOf(false) }
    var updateInfo by remember { mutableStateOf<AndroidUpdateInfo?>(null) }

    val isMirroring by ScreenMirrorService.isMirroring.collectAsState()
    val mirrorFrames by ScreenMirrorService.framesSent.collectAsState()
    val mirrorError by ScreenMirrorService.lastError.collectAsState()
    val sseConnected by SynergiForegroundService.isConnected.collectAsState()
    val sseError by SynergiForegroundService.lastError.collectAsState()
    val fileServerRunning by PhoneFileServer.isRunning.collectAsState()
    val inputEnabled by SynergiInputService.enabled.collectAsState()
    val activeTransfer by TransferTracker.active.collectAsState()
    val transferHistory by TransferTracker.history.collectAsState()
    val incomingSharedText by sharedTextFlow.collectAsState()
    val incomingSharedUri by sharedUriFlow.collectAsState()

    val allFilesGranted = android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.R ||
        android.os.Environment.isExternalStorageManager()

    var batteryUnrestricted by remember {
        mutableStateOf(
            runCatching {
                val pm = ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
                pm.isIgnoringBatteryOptimizations(ctx.packageName)
            }.getOrDefault(true)
        )
    }
    var overlayGranted by remember {
        mutableStateOf(
            android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M ||
                Settings.canDrawOverlays(ctx)
        )
    }
    LaunchedEffect(route) {
        while (route == MobileRoute.Status) {
            batteryUnrestricted = runCatching {
                val pm = ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
                pm.isIgnoringBatteryOptimizations(ctx.packageName)
            }.getOrDefault(true)
            overlayGranted = android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M ||
                Settings.canDrawOverlays(ctx)
            delay(2500)
        }
    }

    fun setMsg(msg: String, isError: Boolean = false) {
        statusMsg = msg
        statusIsError = isError
    }

    fun clearMsg() {
        statusMsg = ""
        statusIsError = false
    }

    LaunchedEffect(mirrorError) {
        mirrorError?.let { setMsg(it, true) }
    }
    LaunchedEffect(sseError) {
        if (token != null && !sseConnected && !sseError.isNullOrBlank()) {
            setMsg("Sync paused: $sseError", true)
        }
    }

    fun startSyncService() {
        try {
            ContextCompat.startForegroundService(ctx, Intent(ctx, SynergiForegroundService::class.java))
        } catch (_: Exception) {
        }
    }

    // Load history, check OTA update, verify existing session if paired
    LaunchedEffect(Unit) {
        TransferTracker.ensureLoaded(ctx)
        updateInfo = UpdateChecker.checkLatest()
        val existingTok = token
        val existingHost = hostUrl
        if (!existingTok.isNullOrBlank() && existingHost.isNotBlank()) {
            val check = SynergiApi.checkSession(existingHost, existingTok)
            if (check.ok) {
                startSyncService()
            } else if (check.error?.contains("401") == true || check.error?.contains("Not paired") == true) {
                SessionStore.clearSession(ctx)
                token = null
                route = MobileRoute.Connect
            }
        }
    }

    // Auto-clear non-error status banners softly after 4s
    LaunchedEffect(statusMsg, statusIsError) {
        if (statusMsg.isNotBlank() && !statusIsError) {
            delay(4000)
            statusMsg = ""
        }
    }

    fun doPair(targetUrl: String, targetPin: String) {
        val cleanUrl = targetUrl.trim().trimEnd('/')
        val cleanPin = targetPin.filter { it.isDigit() }
        if (cleanPin.length != 6) {
            setMsg("Enter the 6-digit PIN shown on your laptop.", true)
            return
        }
        scope.launch {
            busy = true
            var resolvedUrl = cleanUrl
            if (resolvedUrl.isBlank()) {
                setMsg("Looking for your laptop on Wi-Fi...")
                resolvedUrl = NetworkDiscovery.findLaptop().orEmpty()
                if (resolvedUrl.isBlank()) {
                    busy = false
                    setMsg("Could not find your laptop. Enter its Local IP or scan the QR code.", true)
                    return@launch
                }
            } else if (!resolvedUrl.startsWith("http")) {
                resolvedUrl = if (resolvedUrl.contains(":")) "http://$resolvedUrl" else "http://$resolvedUrl:47820"
            }

            setMsg("Connecting to laptop...")
            val devId = SessionStore.getDeviceId(ctx)
            val bat = BatteryHelper.read(ctx)
            val res = SynergiApi.pair(resolvedUrl, cleanPin, deviceName, devId, bat.level, bat.charging, bat.signalBars ?: -1, bat.networkType)
            val tok = res.body?.optString("token").orEmpty()
            val pcHostname = res.body?.optString("hostname").orEmpty().ifBlank { "Desktop PC" }
            busy = false

            if (res.ok && tok.isNotEmpty()) {
                hostUrl = resolvedUrl
                token = tok
                SessionStore.saveSession(ctx, resolvedUrl, tok, deviceName, pcHostname)
                pairedComputer = SessionStore.getPairedComputer(ctx)
                startSyncService()
                clearMsg()
                route = MobileRoute.Status
                setMsg("Connected to $pcHostname! Open SYNERGi Shift whenever you want clipboard or screen sync.")
            } else {
                setMsg(res.error ?: "Could not connect. Check Wi-Fi & PIN.", true)
            }
        }
    }

    fun handleQrScanned(raw: String) {
        if (!raw.startsWith("http")) {
            setMsg("Not a valid SYNERGi Shift QR code.", true)
            route = MobileRoute.Connect
            return
        }
        try {
            val uri = Uri.parse(raw)
            val portPart = if (uri.port > 0) ":${uri.port}" else ""
            val base = "${uri.scheme}://${uri.host}$portPart"
            val scannedPin = uri.getQueryParameter("pin").orEmpty().filter { it.isDigit() }
            hostUrl = base
            discoveredIp = uri.host.orEmpty()
            SessionStore.saveHostUrl(ctx, base)
            if (scannedPin.length == 6) {
                doPair(base, scannedPin)
            } else {
                setMsg("Found laptop — enter the 6-digit PIN.")
                route = MobileRoute.PairingCode
            }
        } catch (_: Exception) {
            setMsg("Invalid QR code format.", true)
            route = MobileRoute.Connect
        }
    }

    // Real upload helper for both Photos and Files pickers
    fun sendUriToPc(uri: Uri) {
        val tok = token ?: return
        scope.launch {
            val resolver = ctx.contentResolver
            val mime = resolver.getType(uri) ?: "application/octet-stream"
            var fileName = "shared_${System.currentTimeMillis()}"
            resolver.query(uri, null, null, null, null)?.use { cursor ->
                val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0 && cursor.moveToFirst()) fileName = cursor.getString(idx)
            }
            val bytes = try {
                resolver.openInputStream(uri)?.use { it.readBytes() }
            } catch (_: Exception) {
                null
            }
            if (bytes == null) {
                setMsg("Could not read selected file.", true)
                return@launch
            }
            if (bytes.size > 35 * 1024 * 1024) {
                setMsg("File exceeds 35 MB LAN limit.", true)
                return@launch
            }

            busy = true
            clearMsg()
            val res = SynergiApi.uploadFile(hostUrl, tok, fileName, mime, bytes) { sent, total, pct, speed, eta ->
                val st = if (pct >= 100) "completed" else "active"
                TransferTracker.updateActive(
                    ActiveTransferState(
                        direction = "sending",
                        fileName = fileName,
                        transferredBytes = sent,
                        totalBytes = total,
                        pct = pct,
                        speedMbPs = speed,
                        etaSeconds = eta,
                        status = st,
                    )
                )
                DynamicIslandOverlayService.updateProgress(ctx, "sending", fileName, pct, speed, st)
                scope.launch {
                    SynergiApi.reportTransferProgress(hostUrl, tok, "sending", fileName, pct, speed, st)
                }
            }
            busy = false

            val hhmm = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
            if (res.ok) {
                TransferTracker.record(
                    ctx,
                    TransferRecord(
                        id = "tx-${System.currentTimeMillis()}",
                        fileName = fileName,
                        sizeBytes = bytes.size.toLong(),
                        direction = "sent",
                        timeLabel = hhmm,
                        status = "Sent",
                    ),
                )
                setMsg("Sent $fileName to ${pairedComputer?.name ?: "laptop"}!")
                delay(1500)
                TransferTracker.updateActive(null)
            } else {
                DynamicIslandOverlayService.updateProgress(ctx, "sending", fileName, 0, 0, "error")
                TransferTracker.updateActive(null)
                TransferTracker.record(
                    ctx,
                    TransferRecord(
                        id = "tx-err-${System.currentTimeMillis()}",
                        fileName = fileName,
                        sizeBytes = bytes.size.toLong(),
                        direction = "sent",
                        timeLabel = hhmm,
                        status = "Failed",
                    ),
                )
                setMsg(res.error ?: "Failed to send $fileName", true)
            }
        }
    }

    val photoPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) sendUriToPc(uri)
    }
    val filePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) sendUriToPc(uri)
    }

    // Handle Android Share Sheet (ACTION_SEND text / photos / files)
    LaunchedEffect(incomingSharedText, token) {
        val text = incomingSharedText ?: return@LaunchedEffect
        val tok = token
        if (tok == null) {
            setMsg("Pair with your laptop first to share text.", true)
            return@LaunchedEffect
        }
        sharedTextFlow.value = null
        val res = SynergiApi.sendClipboard(hostUrl, tok, text)
        if (res.ok) setMsg("Shared text copied to ${pairedComputer?.name ?: "laptop"}!")
        else setMsg(res.error ?: "Failed to share text.", true)
    }
    LaunchedEffect(incomingSharedUri, token) {
        val uri = incomingSharedUri ?: return@LaunchedEffect
        if (token == null) {
            setMsg("Pair with your laptop first to share files.", true)
            return@LaunchedEffect
        }
        sharedUriFlow.value = null
        route = MobileRoute.Transfer
        sendUriToPc(uri)
    }

    // Real MediaProjection launcher for live Android Screen Mirroring
    val mirrorLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            ScreenMirrorService.start(ctx, result.resultCode, result.data!!)
            setMsg("Live screen mirroring started!")
        } else {
            setMsg("Screen mirroring cancelled.", true)
        }
    }

    val bannerContent: (@Composable () -> Unit)? = if (statusMsg.isNotBlank()) {
        { StatusBanner(message = statusMsg, isError = statusIsError, onDismiss = { clearMsg() }) }
    } else null

    val updateBannerContent: (@Composable () -> Unit)? = updateInfo?.let { upd ->
        {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.5.dp, SynergiColors.Primary),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Update Available: v${upd.version}", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = SynergiColors.Ink)
                        Text("Tap to download latest APK", fontSize = 11.5.sp, color = SynergiColors.InkMuted)
                    }
                    Button(
                        onClick = {
                            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(upd.downloadUrl)))
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = SynergiColors.Primary),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp),
                    ) {
                        Text("Update", fontSize = 12.sp)
                    }
                }
            }
        }
    }

    val pcName = pairedComputer?.name ?: "Desktop PC"
    val pcIp = pairedComputer?.ip.orEmpty()

    BackHandler(enabled = route != MobileRoute.Connect && route != MobileRoute.Status && route != MobileRoute.Onboarding) {
        route = when (route) {
            MobileRoute.PairingCode -> MobileRoute.QrScanner
            MobileRoute.QrScanner -> MobileRoute.Connect
            MobileRoute.Settings -> if (token != null) MobileRoute.Status else MobileRoute.Connect
            MobileRoute.Transfer,
            MobileRoute.Webcam,
            MobileRoute.Remote,
            MobileRoute.Notifications -> if (token != null) MobileRoute.Status else MobileRoute.Connect
            else -> if (token != null) MobileRoute.Status else MobileRoute.Connect
        }
    }

    when (route) {
        MobileRoute.Onboarding -> OnboardingScreen(
            onDone = {
                SessionStore.setOnboardingDone(ctx, true)
                route = if (token != null) MobileRoute.Status else MobileRoute.Connect
            }
        )

        MobileRoute.Connect -> ConnectScreen(
            pairedComputer = pairedComputer,
            busy = busy,
            onOpenSettings = {
                clearMsg()
                route = MobileRoute.Settings
            },
            onScanQr = {
                clearMsg()
                route = MobileRoute.QrScanner
            },
            onReconnectPaired = { pc ->
                scope.launch {
                    busy = true
                    setMsg("Reconnecting to ${pc.name}...")
                    val devId = SessionStore.getDeviceId(ctx)
                    val bat = BatteryHelper.read(ctx)
                    // Known device auto-reconnect like Wi-Fi (no PIN needed until forgotten!)
                    val recon = SynergiApi.reconnect(pc.hostUrl, devId, deviceName, bat.level, bat.charging, bat.signalBars ?: -1, bat.networkType)
                    val reconTok = recon.body?.optString("token").orEmpty()
                    busy = false
                    if (recon.ok && reconTok.isNotEmpty()) {
                        hostUrl = pc.hostUrl
                        token = reconTok
                        val pcHostname = recon.body?.optString("hostname").orEmpty().ifBlank { pc.name }
                        SessionStore.saveSession(ctx, pc.hostUrl, reconTok, deviceName, pcHostname)
                        pairedComputer = SessionStore.getPairedComputer(ctx)
                        startSyncService()
                        clearMsg()
                        route = MobileRoute.Status
                    } else {
                        val ping = SynergiApi.ping(pc.hostUrl)
                        if (ping.ok) {
                            hostUrl = pc.hostUrl
                            discoveredIp = pc.ip
                            setMsg("Found ${pc.name}! Enter the 6-digit PIN to re-pair.")
                            route = MobileRoute.PairingCode
                        } else {
                            setMsg("${pc.name} is offline on Wi-Fi. Open SYNERGi Shift on your laptop or scan the QR code.", true)
                        }
                    }
                }
            },
            statusBanner = bannerContent,
            updateBanner = updateBannerContent,
        )

        MobileRoute.QrScanner -> QrScannerScreen(
            onBack = { route = MobileRoute.Connect },
            onEnterPairingCode = {
                clearMsg()
                route = MobileRoute.PairingCode
            },
            onQrDecoded = { handleQrScanned(it) },
        )

        MobileRoute.PairingCode -> PairingCodeScreen(
            initialIp = discoveredIp,
            busy = busy,
            discovering = discovering,
            onBack = {
                clearMsg()
                route = MobileRoute.QrScanner
            },
            onScanQrInstead = {
                clearMsg()
                route = MobileRoute.QrScanner
            },
            onAutoDiscover = {
                scope.launch {
                    discovering = true
                    setMsg("Scanning Wi-Fi for laptop...")
                    val found = NetworkDiscovery.findLaptop()
                    discovering = false
                    if (found != null) {
                        hostUrl = found
                        discoveredIp = try {
                            Uri.parse(found).host.orEmpty()
                        } catch (_: Exception) {
                            ""
                        }
                        SessionStore.saveHostUrl(ctx, found)
                        setMsg("Found laptop at $discoveredIp!")
                    } else {
                        setMsg("No laptop found on port 47820. Make sure both devices are on the same Wi-Fi.", true)
                    }
                }
            },
            onConnect = { pin, ipOrUrl -> doPair(ipOrUrl, pin) },
            statusBanner = bannerContent,
        )

        MobileRoute.Status -> StatusScreen(
            computerName = pcName,
            computerIp = pcIp,
            sseConnected = sseConnected,
            fileServerRunning = fileServerRunning,
            allFilesGranted = allFilesGranted,
            inputEnabled = inputEnabled,
            batteryUnrestricted = batteryUnrestricted,
            overlayGranted = overlayGranted,
            isMirroring = isMirroring,
            mirrorFramesSent = mirrorFrames,
            notifSyncEnabled = SessionStore.isNotifSyncEnabled(ctx),
            onOpenSettings = {
                clearMsg()
                route = MobileRoute.Settings
            },
            onOpenTransfer = {
                clearMsg()
                route = MobileRoute.Transfer
            },
            onRequestAllFiles = {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
                    try {
                        ctx.startActivity(
                            Intent(
                                Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                                Uri.parse("package:${ctx.packageName}"),
                            )
                        )
                    } catch (_: Exception) {
                        ctx.startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
                    }
                }
            },
            onRequestInputControl = {
                try {
                    ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    setMsg("Enable 'SYNERGi Shift' in Accessibility to allow laptop touch control.")
                } catch (_: Exception) {
                    setMsg("Open Settings → Accessibility → SYNERGi Shift.", true)
                }
            },
            onRequestBatteryUnrestricted = {
                try {
                    ctx.startActivity(
                        Intent(
                            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:${ctx.packageName}"),
                        )
                    )
                } catch (_: Exception) {
                    try {
                        ctx.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                    } catch (_: Exception) {
                        setMsg("Open Settings → Battery → SYNERGi Shift → Unrestricted.", true)
                    }
                }
            },
            onRequestOverlayPermission = {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
                    try {
                        ctx.startActivity(
                            Intent(
                                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                Uri.parse("package:${ctx.packageName}"),
                            )
                        )
                    } catch (_: Exception) {
                        setMsg("Open Settings → Apps → Special access → Display over other apps → SYNERGi Shift.", true)
                    }
                }
            },
            onToggleMirror = {
                if (isMirroring) {
                    ScreenMirrorService.stop(ctx)
                    setMsg("Screen mirroring stopped.")
                } else {
                    val mpm = ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                    // Android 14+ (iQOO 13): default straight to Entire Screen so ALL apps mirror cleanly!
                    val captureIntent = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        mpm.createScreenCaptureIntent(android.media.projection.MediaProjectionConfig.createConfigForDefaultDisplay())
                    } else {
                        mpm.createScreenCaptureIntent()
                    }
                    mirrorLauncher.launch(captureIntent)
                }
            },
            onOpenWebcam = {
                clearMsg()
                route = MobileRoute.Webcam
            },
            onOpenRemote = {
                clearMsg()
                route = MobileRoute.Remote
            },
            onOpenNotifications = {
                clearMsg()
                route = MobileRoute.Notifications
            },
            onPushClipboard = {
                val tok = token ?: return@StatusScreen
                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                val clipText = cm.primaryClip?.getItemAt(0)?.coerceToText(ctx)?.toString()?.trim().orEmpty()
                if (clipText.isBlank()) {
                    setMsg("Phone clipboard is empty.", true)
                } else {
                    scope.launch {
                        val res = SynergiApi.sendClipboard(hostUrl, tok, clipText)
                        if (res.ok) setMsg("Clipboard pushed to $pcName!")
                        else setMsg(res.error ?: "Clipboard sync failed.", true)
                    }
                }
            },
            onDisconnect = {
                if (isMirroring) ScreenMirrorService.stop(ctx)
                SessionStore.clearSession(ctx)
                token = null
                ctx.stopService(Intent(ctx, SynergiForegroundService::class.java))
                clearMsg()
                route = MobileRoute.Connect
            },
            statusBanner = bannerContent,
            updateBanner = updateBannerContent,
        )

        MobileRoute.Transfer -> TransferScreen(
            computerName = pcName,
            activeTransfer = activeTransfer,
            history = transferHistory,
            busy = busy,
            onBack = { route = MobileRoute.Status },
            onPickPhotos = { photoPicker.launch("image/*") },
            onPickFiles = { filePicker.launch("*/*") },
            statusBanner = bannerContent,
        )

        MobileRoute.Webcam -> {
            val tok = token
            if (tok == null) {
                LaunchedEffect(Unit) { route = MobileRoute.Connect }
            } else {
                WebcamScreen(
                    computerName = pcName,
                    hostUrl = hostUrl,
                    token = tok,
                    deviceName = deviceName,
                    onBack = { route = MobileRoute.Status },
                )
            }
        }

        MobileRoute.Remote -> RemoteScreen(
            computerName = pcName,
            onBack = { route = MobileRoute.Status },
            onSendCommand = { payload ->
                val tok = token ?: return@RemoteScreen
                scope.launch {
                    SynergiApi.sendRemote(hostUrl, tok, payload)
                }
            },
        )

        MobileRoute.Notifications -> NotificationsScreen(
            computerName = pcName,
            onBack = { route = MobileRoute.Status },
            onSendTestAlert = {
                val tok = token ?: return@NotificationsScreen
                scope.launch {
                    val res = SynergiApi.sendNotification(
                        hostUrl,
                        tok,
                        "Messages (SMS)",
                        deviceName,
                        "Test notification from SYNERGi Shift Android!",
                    )
                    if (res.ok) setMsg("Test alert sent to $pcName!")
                    else setMsg(res.error ?: "Failed to send test alert.", true)
                }
            },
            statusBanner = bannerContent,
        )

        MobileRoute.Settings -> SettingsScreen(
            deviceName = deviceName,
            isConnected = token != null,
            pairedComputer = pairedComputer,
            onBack = { route = if (token != null) MobileRoute.Status else MobileRoute.Connect },
            onManagePermissions = { route = MobileRoute.Onboarding },
            onForgetComputer = {
                if (isMirroring) ScreenMirrorService.stop(ctx)
                val oldTok = token
                val oldHost = hostUrl
                if (!oldTok.isNullOrBlank() && oldHost.isNotBlank()) {
                    scope.launch { SynergiApi.unpair(oldHost, oldTok) }
                }
                SessionStore.forgetPairedComputer(ctx)
                token = null
                hostUrl = ""
                discoveredIp = ""
                pairedComputer = null
                ctx.stopService(Intent(ctx, SynergiForegroundService::class.java))
                route = MobileRoute.Connect
            },
            updateBanner = updateBannerContent,
        )
    }
}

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
        enableEdgeToEdge(
            statusBarStyle = androidx.activity.SystemBarStyle.light(
                android.graphics.Color.TRANSPARENT,
                android.graphics.Color.TRANSPARENT,
            ),
            navigationBarStyle = androidx.activity.SystemBarStyle.light(
                android.graphics.Color.TRANSPARENT,
                android.graphics.Color.TRANSPARENT,
            ),
        )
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
    LaunchedEffect(route) {
        while (route == MobileRoute.Status) {
            batteryUnrestricted = runCatching {
                val pm = ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
                pm.isIgnoringBatteryOptimizations(ctx.packageName)
            }.getOrDefault(true)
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
                val pcServerId = res.body?.optString("serverId").orEmpty()
                SessionStore.saveSession(ctx, resolvedUrl, tok, deviceName, pcHostname, serverId = pcServerId)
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
            var fileSize = 0L
            resolver.query(uri, null, null, null, null)?.use { cursor ->
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (cursor.moveToFirst()) {
                    if (nameIdx >= 0) fileName = cursor.getString(nameIdx) ?: fileName
                    if (sizeIdx >= 0) fileSize = cursor.getLong(sizeIdx)
                }
            }

            busy = true
            clearMsg()
            // Zero-RAM raw binary streaming (supports 1 KB → 100 GB+ files!)
            val res = SynergiApi.uploadFileStream(hostUrl, tok, resolver, uri, fileName, mime, fileSize) { sent, total, pct, speed, eta ->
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
                SynergiNotifier.showTransferProgress(ctx, "sending", fileName, sent, total, pct, speed)
            }
            busy = false

            val hhmm = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
            if (res.ok) {
                TransferTracker.record(
                    ctx,
                    TransferRecord(
                        id = "tx-${System.currentTimeMillis()}",
                        fileName = fileName,
                        sizeBytes = fileSize,
                        direction = "sent",
                        timeLabel = hhmm,
                        status = "Sent",
                        localUri = uri.toString(),
                        mime = mime,
                    ),
                )
                val peer = pairedComputer?.name ?: "laptop"
                SynergiNotifier.showTransferComplete(ctx, "sent", fileName, fileSize, peer)
                setMsg("Sent $fileName to $peer!")
                delay(1500)
                TransferTracker.updateActive(null)
            } else {
                TransferTracker.updateActive(null)
                TransferTracker.record(
                    ctx,
                    TransferRecord(
                        id = "tx-err-${System.currentTimeMillis()}",
                        fileName = fileName,
                        sizeBytes = fileSize,
                        direction = "sent",
                        timeLabel = hhmm,
                        status = "Failed",
                    ),
                )
                SynergiNotifier.showTransferStatus(ctx, "Transfer Failed", fileName, ongoing = false)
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
        val trimmed = text.trim()
        if (trimmed.startsWith("http://", ignoreCase = true) || trimmed.startsWith("https://", ignoreCase = true)) {
            val openRes = SynergiApi.sendOpenUrl(hostUrl, tok, trimmed)
            SynergiApi.sendClipboard(hostUrl, tok, trimmed)
            if (openRes.ok) setMsg("Opened link on ${pairedComputer?.name ?: "laptop"}!")
            else setMsg("Copied link to ${pairedComputer?.name ?: "laptop"}!")
        } else {
            val res = SynergiApi.sendClipboard(hostUrl, tok, text)
            if (res.ok) setMsg("Shared text copied to ${pairedComputer?.name ?: "laptop"}!")
            else setMsg(res.error ?: "Failed to share text.", true)
        }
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

    var showSplash by remember { mutableStateOf(true) }
    if (showSplash) {
        SplashIntro(onFinished = { showSplash = false })
        return
    }

    var appUnlocked by remember { mutableStateOf(!SessionStore.isAppLockEnabled(ctx)) }
    val lockLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            appUnlocked = true
        }
    }
    LaunchedEffect(Unit) {
        if (SessionStore.isAppLockEnabled(ctx) && !appUnlocked) {
            val km = ctx.getSystemService(Context.KEYGUARD_SERVICE) as? android.app.KeyguardManager
            if (km?.isDeviceSecure == true) {
                @Suppress("DEPRECATION")
                val intent = km.createConfirmDeviceCredentialIntent("Unlock SYNERGi Shift", "Confirm your screen lock to continue")
                if (intent != null) lockLauncher.launch(intent) else appUnlocked = true
            } else {
                appUnlocked = true
            }
        }
    }

    if (!appUnlocked) {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier.fillMaxSize().padding(32.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text("SYNERGi Shift Locked", fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Spacer(modifier = Modifier.height(12.dp))
                Button(
                    onClick = {
                        val km = ctx.getSystemService(Context.KEYGUARD_SERVICE) as? android.app.KeyguardManager
                        @Suppress("DEPRECATION")
                        val intent = km?.createConfirmDeviceCredentialIntent("Unlock SYNERGi Shift", "Confirm your screen lock to continue")
                        if (intent != null) lockLauncher.launch(intent) else appUnlocked = true
                    },
                    shape = CircleShape,
                ) {
                    Text("Unlock")
                }
            }
        }
        return
    }

    var pcStatsLabel by remember { mutableStateOf("") }
    LaunchedEffect(route, token) {
        while (route == MobileRoute.Remote && !token.isNullOrBlank() && hostUrl.isNotBlank()) {
            val res = SynergiApi.getPcStats(hostUrl, token!!)
            if (res.ok && res.body != null) {
                val memUsed = res.body.optDouble("memUsedGb", 0.0)
                val memTot = res.body.optDouble("memTotalGb", 0.0)
                val memPct = res.body.optInt("memPct", 0)
                pcStatsLabel = String.format("RAM %.1f / %.1f GB (%d%%)", memUsed, memTot, memPct)
            }
            delay(5000)
        }
    }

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

    Box(modifier = Modifier.fillMaxSize()) {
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
                        val pcServerId = recon.body?.optString("serverId").orEmpty()
                        SessionStore.saveSession(ctx, pc.hostUrl, reconTok, deviceName, pcHostname, serverId = pcServerId)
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
            onOpenRecord = { rec ->
                val resolvedMime = rec.mime.ifBlank {
                    val lower = rec.fileName.lowercase()
                    when {
                        lower.endsWith(".mp4") || lower.endsWith(".mkv") || lower.endsWith(".mov") || lower.endsWith(".webm") -> "video/*"
                        lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".png") || lower.endsWith(".webp") || lower.endsWith(".gif") -> "image/*"
                        lower.endsWith(".mp3") || lower.endsWith(".m4a") || lower.endsWith(".wav") || lower.endsWith(".flac") -> "audio/*"
                        lower.endsWith(".pdf") -> "application/pdf"
                        else -> "*/*"
                    }
                }
                fun tryOpen(u: Uri): Boolean = runCatching {
                    val view = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(u, resolvedMime)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    ctx.startActivity(view)
                }.isSuccess

                var opened = false
                if (rec.localUri.isNotBlank()) {
                    opened = tryOpen(Uri.parse(rec.localUri))
                }
                if (!opened && android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                    runCatching {
                        ctx.contentResolver.query(
                            android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                            arrayOf(android.provider.MediaStore.MediaColumns._ID),
                            "${android.provider.MediaStore.MediaColumns.DISPLAY_NAME} = ?",
                            arrayOf(rec.fileName),
                            "${android.provider.MediaStore.MediaColumns.DATE_ADDED} DESC",
                        )?.use { c ->
                            if (c.moveToFirst()) {
                                val id = c.getLong(0)
                                val foundUri = android.content.ContentUris.withAppendedId(
                                    android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, id
                                )
                                opened = tryOpen(foundUri)
                            }
                        }
                    }
                }
                if (!opened) {
                    runCatching {
                        ctx.startActivity(Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        })
                    }
                    setMsg("Opened Downloads folder — look for ${rec.fileName}")
                }
            },
            onClearHistory = {
                TransferTracker.clearHistory(ctx)
                setMsg("Transfer history cleared.")
            },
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
            pcStatsLabel = pcStatsLabel,
            onBack = { route = MobileRoute.Status },
            onSendCommand = { payload ->
                val tok = token ?: return@RemoteScreen
                scope.launch {
                    SynergiApi.sendRemote(hostUrl, tok, payload)
                }
            },
            onPcPower = { action ->
                val tok = token ?: return@RemoteScreen
                scope.launch {
                    val res = SynergiApi.sendPcPower(hostUrl, tok, action)
                    if (res.ok) setMsg("Sent ${action.replaceFirstChar { it.uppercase() }} command to $pcName")
                    else setMsg(res.error ?: "Could not control $pcName", true)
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
    if ((busy || discovering) && route != MobileRoute.Transfer) {
        LoadingOverlay(
            message = when {
                discovering -> "Scanning Wi-Fi & Hotspot for your laptop..."
                statusMsg.isNotBlank() -> statusMsg
                else -> "Connecting..."
            }
        )
    }
    }
}

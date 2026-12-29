package com.synergishift.companion

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Environment
import android.os.IBinder
import android.os.PowerManager
import android.provider.MediaStore
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Keeps the phone connected to the laptop's live SSE stream (/api/phone-events)
 * so files, clipboard items, notes, and replies pushed from Windows/macOS arrive
 * in real time with standard Android transfer progress notifications.
 */
class SynergiForegroundService : Service() {
    companion object {
        private const val CHANNEL_ID = "synergi_shift_sync"
        private const val INBOX_CHANNEL_ID = "synergi_shift_inbox"
        private const val NOTIF_ID = 2401
        private var inboxNotifCounter = 2500

        private val _isConnected = MutableStateFlow(false)
        val isConnected = _isConnected.asStateFlow()

        private val _lastError = MutableStateFlow<String?>(null)
        val lastError = _lastError.asStateFlow()
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var sseJob: Job? = null
    private var batteryJob: Job? = null
    private var heartbeatJob: Job? = null
    private var lastConnectedFlag = false

    private fun playCue(type: String) {
        try {
            val tg = ToneGenerator(AudioManager.STREAM_NOTIFICATION, 42)
            when (type) {
                "connect" -> tg.startTone(ToneGenerator.TONE_PROP_ACK, 160)
                "disconnect" -> tg.startTone(ToneGenerator.TONE_PROP_NACK, 240)
                "success" -> tg.startTone(ToneGenerator.TONE_PROP_BEEP2, 180)
                "error" -> tg.startTone(ToneGenerator.TONE_SUP_ERROR, 260)
            }
            scope.launch {
                delay(400)
                try { tg.release() } catch (_: Exception) {}
            }
        } catch (_: Exception) {
        }
    }

    private fun setLinkState(connected: Boolean) {
        _isConnected.value = connected
        if (connected != lastConnectedFlag) {
            lastConnectedFlag = connected
            playCue(if (connected) "connect" else "disconnect")
        }
    }
    private var fileServer: PhoneFileServer? = null
    private var mediaWatcher: MediaCaptureWatcher? = null
    private var callManager: SynergiCallManager? = null
    private val transferControlMap = java.util.concurrent.ConcurrentHashMap<String, String>()
    private val pendingFileDownloads = java.util.concurrent.ConcurrentHashMap<String, Triple<String, String, Long>>()
    @Volatile private var torchOn = false
    private var wakeLock: PowerManager.WakeLock? = null
    private var wifiLock: WifiManager.WifiLock? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    private fun acquireKeepAliveLocks() {
        try {
            if (wakeLock == null) {
                val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SynergiShift::KeepAlive").apply {
                    setReferenceCounted(false)
                }
            }
            if (wakeLock?.isHeld == false) {
                // Keep CPU awake so 30s screen timeout never drops the live Wi-Fi link
                wakeLock?.acquire(6 * 60 * 60 * 1000L)
            }
        } catch (_: Exception) {
        }
        try {
            if (wifiLock == null) {
                val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
                val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                } else {
                    @Suppress("DEPRECATION")
                    WifiManager.WIFI_MODE_FULL_HIGH_PERF
                }
                wifiLock = wm.createWifiLock(mode, "SynergiShift::WifiKeepAlive").apply {
                    setReferenceCounted(false)
                }
            }
            if (wifiLock?.isHeld == false) {
                wifiLock?.acquire()
            }
        } catch (_: Exception) {
        }
    }

    private fun releaseKeepAliveLocks() {
        try { if (wakeLock?.isHeld == true) wakeLock?.release() } catch (_: Exception) {}
        wakeLock = null
        try { if (wifiLock?.isHeld == true) wifiLock?.release() } catch (_: Exception) {}
        wifiLock = null
    }

    private fun registerNetworkCallback() {
        if (networkCallback != null) return
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
            // Listen to ALL networks (Wi-Fi, Mobile Hotspot ap0/wlan1, USB tethering)
            val req = NetworkRequest.Builder()
                .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            val cb = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    if (!_isConnected.value) startSseLoop()
                }
                override fun onLost(network: Network) {
                    setLinkState(false)
                }
            }
            cm.registerNetworkCallback(req, cb)
            networkCallback = cb
        } catch (_: Exception) {
        }
    }

    private fun unregisterNetworkCallback() {
        val cb = networkCallback ?: return
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            cm?.unregisterNetworkCallback(cb)
        } catch (_: Exception) {
        }
        networkCallback = null
    }

    override fun onCreate() {
        super.onCreate()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "SYNERGi Shift Continuity", NotificationManager.IMPORTANCE_LOW)
            )
            nm.createNotificationChannel(
                NotificationChannel(INBOX_CHANNEL_ID, "SYNERGi Shift Received Items", NotificationManager.IMPORTANCE_DEFAULT)
            )
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val pcName = SessionStore.getPairedComputer(this)?.name ?: "your laptop"
        val notif: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SYNERGi Shift Connected")
            .setContentText("Live Wi-Fi sync active with $pcName.")
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setOngoing(true)
            .build()

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
            } else {
                startForeground(NOTIF_ID, notif)
            }
        } catch (e: Exception) {
            // Do not silently kill the SSE loop if an OEM restricts the typed FGS
            try {
                startForeground(NOTIF_ID, notif)
            } catch (inner: Exception) {
                _lastError.value = "Sync service restriction: ${inner.message ?: e.message}"
            }
        }

        if (fileServer == null) {
            fileServer = PhoneFileServer(this, PhoneFileServer.DEFAULT_PORT).also { it.start() }
        }
        if (mediaWatcher == null) {
            mediaWatcher = MediaCaptureWatcher(this, scope).also { it.start() }
        }
        if (callManager == null) {
            callManager = SynergiCallManager(this, scope).also { it.start() }
        }
        acquireKeepAliveLocks()
        registerNetworkCallback()
        BatteryHelper.startDisplayInfoWatcher(this)
        startSseLoop()
        startHeartbeatLoop()
        startBatteryHeartbeat()
        return START_STICKY
    }

    private fun startHeartbeatLoop() {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch {
            var missCount = 0
            while (isActive) {
                delay(4000)
                val host = SessionStore.getHostUrl(this@SynergiForegroundService)
                val token = SessionStore.getToken(this@SynergiForegroundService)
                if (host.isBlank() || token.isNullOrBlank()) {
                    missCount = 0
                    continue
                }
                val res = SynergiApi.heartbeat(host, token)
                if (res.ok) {
                    missCount = 0
                    if (!_isConnected.value) setLinkState(true)
                } else {
                    missCount++
                    if (missCount >= 2) {
                        missCount = 0
                        setLinkState(false)
                        // Force immediate re-discovery / reconnect so phone & PC never drift out of sync!
                        startSseLoop()
                    }
                }
            }
        }
    }

    private fun startBatteryHeartbeat() {
        batteryJob?.cancel()
        batteryJob = scope.launch {
            var lastLevel = -1
            var lastCharging = false
            var lastBars = -99
            var lastNet = ""
            while (isActive) {
                val host = SessionStore.getHostUrl(this@SynergiForegroundService)
                val token = SessionStore.getToken(this@SynergiForegroundService)
                if (host.isNotBlank() && !token.isNullOrBlank()) {
                    val snap = BatteryHelper.read(this@SynergiForegroundService)
                    val curBars = snap.signalBars ?: -1
                    if (snap.level > 0 && (snap.level != lastLevel || snap.charging != lastCharging || curBars != lastBars || snap.networkType != lastNet)) {
                        lastLevel = snap.level
                        lastCharging = snap.charging
                        lastBars = curBars
                        lastNet = snap.networkType
                        SynergiApi.reportBattery(
                            host, token, snap.level, snap.charging,
                            curBars, snap.networkType
                        )
                    }
                }
                delay(10000)
            }
        }
    }

    private fun startSseLoop() {
        sseJob?.cancel()
        sseJob = scope.launch {
            var consecutiveFailures = 0
            while (isActive) {
                val host = SessionStore.getHostUrl(this@SynergiForegroundService)
                val token = SessionStore.getToken(this@SynergiForegroundService)
                if (host.isBlank() || token.isNullOrBlank()) {
                    setLinkState(false)
                    delay(2000)
                    continue
                }
                var conn: HttpURLConnection? = null
                try {
                    val encoded = java.net.URLEncoder.encode(token, "UTF-8")
                    val url = URL("${host.trimEnd('/')}/api/phone-events?token=$encoded")
                    conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 5000
                        readTimeout = 22000
                        setRequestProperty("Accept", "text/event-stream")
                        setRequestProperty("Cache-Control", "no-cache")
                    }
                    val code = conn.responseCode
                    if (code == 200) {
                        consecutiveFailures = 0
                        setLinkState(true)
                        _lastError.value = null
                        // Advertise embedded phone file server port + immediate battery & 5G signal snapshot
                        scope.launch {
                            SynergiApi.registerFilePort(host, token, PhoneFileServer.DEFAULT_PORT)
                            val snap = BatteryHelper.read(this@SynergiForegroundService)
                            if (snap.level > 0) {
                                SynergiApi.reportBattery(
                                    host, token, snap.level, snap.charging,
                                    snap.signalBars ?: -1, snap.networkType
                                )
                            }
                        }
                        BufferedReader(InputStreamReader(conn.inputStream)).use { reader ->
                            var line: String?
                            while (isActive) {
                                line = reader.readLine()
                                if (line == null) break
                                if (line.startsWith("data:")) {
                                    val jsonStr = line.removePrefix("data:").trim()
                                    if (jsonStr.startsWith("{")) {
                                        handleIncomingEvent(host, token, JSONObject(jsonStr))
                                    }
                                }
                            }
                        }
                    } else if (code == 401) {
                        // Laptop app may have restarted (RAM tokens reset) — silent /api/reconnect FIRST!
                        val devId = SessionStore.getDeviceId(this@SynergiForegroundService)
                        val devName = SessionStore.getDeviceName(this@SynergiForegroundService)
                        val snap = BatteryHelper.read(this@SynergiForegroundService)
                        val recon = SynergiApi.reconnect(host, devId, devName, snap.level, snap.charging, snap.signalBars ?: -1, snap.networkType)
                        val newTok = recon.body?.optString("token").orEmpty()
                        if (recon.ok && newTok.isNotBlank()) {
                            val pcName = recon.body?.optString("hostname") ?: SessionStore.getPairedComputer(this@SynergiForegroundService)?.name ?: "Desktop PC"
                            SessionStore.saveSession(this@SynergiForegroundService, host, newTok, devName, pcName)
                            _lastError.value = null
                            consecutiveFailures = 0
                            delay(300)
                            continue
                        }
                        setLinkState(false)
                        _lastError.value = "Reconnecting to laptop..."
                        delay(2500)
                        continue
                    } else {
                        consecutiveFailures++
                        setLinkState(false)
                        _lastError.value = "Laptop returned HTTP $code"
                    }
                } catch (e: Exception) {
                    consecutiveFailures++
                    setLinkState(false)
                    _lastError.value = e.message ?: "Lost connection to laptop"
                } finally {
                    try {
                        conn?.disconnect()
                    } catch (_: Exception) {
                    }
                }

                // Strictly search ONLY for our exact paired laptop serverId (never connect to another user's laptop on shared Wi-Fi!)
                if (consecutiveFailures >= 2 && SessionStore.getPairedComputer(this@SynergiForegroundService) != null) {
                    _lastError.value = "Searching Wi-Fi & Hotspot for laptop..."
                    val expectedPcId = SessionStore.getPairedComputerId(this@SynergiForegroundService)
                    val discovered = NetworkDiscovery.findLaptop(expectedServerId = expectedPcId)
                    if (!discovered.isNullOrBlank()) {
                        val devId = SessionStore.getDeviceId(this@SynergiForegroundService)
                        val devName = SessionStore.getDeviceName(this@SynergiForegroundService)
                        val snap = BatteryHelper.read(this@SynergiForegroundService)
                        val recon = SynergiApi.reconnect(discovered, devId, devName, snap.level, snap.charging, snap.signalBars ?: -1, snap.networkType)
                        val newTok = recon.body?.optString("token").orEmpty()
                        if (recon.ok && newTok.isNotBlank()) {
                            val pcName = recon.body?.optString("hostname") ?: SessionStore.getPairedComputer(this@SynergiForegroundService)?.name ?: "Desktop PC"
                            val pcServerId = recon.body?.optString("serverId").orEmpty()
                            SessionStore.saveSession(this@SynergiForegroundService, discovered, newTok, devName, pcName, serverId = pcServerId)
                            consecutiveFailures = 0
                            _lastError.value = null
                            continue
                        }
                    }
                }
                delay(1200)
            }
        }
    }

    private suspend fun handleIncomingEvent(host: String, token: String, event: JSONObject) {
        val type = event.optString("type")
        val payload = event.optJSONObject("payload") ?: return

        when (type) {
            "clipboard" -> {
                val content = payload.optString("content").trim()
                if (content.isNotEmpty()) {
                    withContext(Dispatchers.Main) {
                        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("SYNERGi Shift", content))
                    }
                    notifyUser("Clipboard synced from PC", content.take(80))
                }
            }
            "note" -> {
                val title = payload.optString("title", "Note from PC")
                val body = payload.optString("body")
                val silent = payload.optBoolean("silent", false)
                if (!silent) {
                    notifyUser(title, body.take(100))
                }
            }
            "webcam-config" -> {
                val prev = WebcamConfigState.config.value
                WebcamConfigState.update(
                    WebcamConfig(
                        camera = if (payload.optString("camera", prev.camera) == "front") "front" else "back",
                        orientation = payload.optString("orientation", prev.orientation).takeIf { it in listOf("auto", "portrait", "landscape") } ?: prev.orientation,
                        resolution = payload.optInt("resolution", prev.resolution).takeIf { it in listOf(480, 720, 1080) } ?: prev.resolution,
                        fps = if (payload.optInt("fps", prev.fps) == 60) 60 else 30,
                        bitrate = payload.optString("bitrate", prev.bitrate).takeIf { it in listOf("low", "medium", "high") } ?: prev.bitrate,
                        mirror = payload.optBoolean("mirror", prev.mirror),
                    )
                )
            }
            "call-action" -> {
                val act = payload.optString("action")
                withContext(Dispatchers.Main) {
                    if (act == "answer") {
                        val ok = SynergiCallManager.answerCall(this@SynergiForegroundService)
                        if (!ok) notifyUser("Call Handoff", "Please answer the call on your phone (grant Phone permission to answer from PC).")
                    } else if (act == "hangup") {
                        val ok = SynergiCallManager.endCall(this@SynergiForegroundService)
                        if (!ok) notifyUser("Call Handoff", "Please end the call on your phone.")
                    }
                }
            }
            "open-hotspot-settings" -> {
                withContext(Dispatchers.Main) {
                    val opened = runCatching {
                        startActivity(
                            Intent().apply {
                                component = android.content.ComponentName(
                                    "com.android.settings",
                                    "com.android.settings.TetherSettings"
                                )
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                        )
                    }.isSuccess
                    if (!opened) {
                        runCatching {
                            startActivity(Intent(android.provider.Settings.ACTION_WIRELESS_SETTINGS).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            })
                        }
                    }
                }
            }
            "quick-control" -> {
                val ctl = payload.optString("control").trim().lowercase()
                withContext(Dispatchers.Main) {
                    when (ctl) {
                        "torch" -> {
                            runCatching {
                                val cm = getSystemService(Context.CAMERA_SERVICE) as android.hardware.camera2.CameraManager
                                val backId = cm.cameraIdList.firstOrNull { id ->
                                    cm.getCameraCharacteristics(id)
                                        .get(android.hardware.camera2.CameraCharacteristics.LENS_FACING) ==
                                        android.hardware.camera2.CameraCharacteristics.LENS_FACING_BACK
                                } ?: cm.cameraIdList.firstOrNull()
                                if (backId != null) {
                                    torchOn = !torchOn
                                    cm.setTorchMode(backId, torchOn)
                                    SynergiNotifier.showActivity(this@SynergiForegroundService, "Flashlight", if (torchOn) "Turned ON from laptop" else "Turned OFF from laptop")
                                }
                            }.onFailure {
                                SynergiNotifier.showActivity(this@SynergiForegroundService, "Flashlight", "Could not toggle flashlight on this device.")
                            }
                        }
                        "ringer" -> {
                            runCatching {
                                val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                                val next = when (am.ringerMode) {
                                    AudioManager.RINGER_MODE_NORMAL -> AudioManager.RINGER_MODE_VIBRATE
                                    AudioManager.RINGER_MODE_VIBRATE -> AudioManager.RINGER_MODE_SILENT
                                    else -> AudioManager.RINGER_MODE_NORMAL
                                }
                                am.ringerMode = next
                                val label = when (next) {
                                    AudioManager.RINGER_MODE_NORMAL -> "Ring"
                                    AudioManager.RINGER_MODE_VIBRATE -> "Vibrate"
                                    else -> "Silent"
                                }
                                notifyUser("Sound Mode", "Switched to $label")
                            }.onFailure {
                                runCatching {
                                    startActivity(Intent(android.provider.Settings.ACTION_SOUND_SETTINGS).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    })
                                }
                            }
                        }
                        "vol-up" -> runCatching {
                            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                            am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                        }
                        "vol-down" -> runCatching {
                            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                            am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                        }
                        "find-phone" -> {
                            scope.launch {
                                runCatching {
                                    val tg = ToneGenerator(AudioManager.STREAM_ALARM, 95)
                                    repeat(3) {
                                        tg.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 420)
                                        delay(620)
                                    }
                                    tg.release()
                                }
                            }
                            notifyUser("Find My Phone", "Ringing from your laptop!")
                        }
                        "quick-settings" -> {
                            val ok = SynergiInputService.performNav("quick-settings")
                            if (!ok) notifyUser("Quick Settings", "Enable Laptop Touch Control in Accessibility to pull down the shade.")
                        }
                        "wifi" -> openPanelOrSetting(
                            panel = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) android.provider.Settings.Panel.ACTION_WIFI else null,
                            fallback = android.provider.Settings.ACTION_WIFI_SETTINGS,
                        )
                        "mobile-data" -> openPanelOrSetting(
                            panel = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) android.provider.Settings.Panel.ACTION_INTERNET_CONNECTIVITY else null,
                            fallback = android.provider.Settings.ACTION_DATA_ROAMING_SETTINGS,
                        )
                        "bluetooth" -> openPanelOrSetting(null, android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)
                        "location" -> openPanelOrSetting(null, android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS)
                        "airplane" -> openPanelOrSetting(null, android.provider.Settings.ACTION_AIRPLANE_MODE_SETTINGS)
                        "dnd" -> openPanelOrSetting(null, android.provider.Settings.ACTION_SOUND_SETTINGS)
                        "hotspot" -> {
                            val opened = runCatching {
                                startActivity(Intent().apply {
                                    component = android.content.ComponentName("com.android.settings", "com.android.settings.TetherSettings")
                                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                })
                            }.isSuccess
                            if (!opened) openPanelOrSetting(null, android.provider.Settings.ACTION_WIRELESS_SETTINGS)
                        }
                    }
                }
            }
            "launch-app" -> {
                val pkg = payload.optString("packageName").trim()
                val appName = payload.optString("appName").ifBlank { pkg }
                withContext(Dispatchers.Main) {
                    val intent: Intent? = when (pkg) {
                        "camera" -> Intent(android.provider.MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
                        "phone" -> Intent(Intent.ACTION_DIAL)
                        "messages" -> Intent(Intent.ACTION_MAIN).apply { addCategory(Intent.CATEGORY_APP_MESSAGING) }
                        else -> packageManager.getLaunchIntentForPackage(pkg)
                    }
                    if (intent != null) {
                        val launched = runCatching {
                            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            startActivity(intent)
                        }.isSuccess
                        if (!launched) {
                            notifyUser("Launch Failed", "Could not open $appName on your phone.")
                        }
                    } else {
                        notifyUser("App Not Installed", "$appName was not found on your phone.")
                    }
                }
            }
            "reply" -> {
                val text = payload.optString("text").trim()
                val notifKey = payload.optString("notifKey").trim()
                if (text.isNotEmpty() && notifKey.isNotEmpty()) {
                    val sent = SynergiNotificationListener.sendDirectReply(this, notifKey, text)
                    if (!sent) {
                        notifyUser("Could not send reply", "Notification expired or app does not support quick reply.")
                    }
                } else if (text.isNotEmpty()) {
                    notifyUser("Reply received from PC", text.take(100))
                }
            }
            "info" -> {
                val text = payload.optString("text")
                if (text.isNotEmpty()) notifyUser("Message from PC", text.take(100))
            }
            "mirror-config" -> {
                val fps = payload.optInt("targetFps", 0).takeIf { it > 0 }
                val q = payload.optString("quality").takeIf { it.isNotBlank() }
                ScreenMirrorService.updateConfig(fps, q)
            }
            "mirror-audio" -> {
                val mode = payload.optString("mode", "laptop")
                val muted = payload.optBoolean("muted", false)
                ScreenMirrorService.setAudioRouting(this, mode, muted)
            }
            "input" -> {
                val action = payload.optString("action")
                withContext(Dispatchers.Main) {
                    when (action) {
                        "tap" -> SynergiInputService.performTap(
                            payload.optDouble("xNorm", 0.5).toFloat(),
                            payload.optDouble("yNorm", 0.5).toFloat(),
                        )
                        "swipe" -> SynergiInputService.performSwipe(
                            payload.optDouble("x1Norm", 0.5).toFloat(),
                            payload.optDouble("y1Norm", 0.5).toFloat(),
                            payload.optDouble("x2Norm", 0.5).toFloat(),
                            payload.optDouble("y2Norm", 0.5).toFloat(),
                            payload.optLong("durationMs", 220L),
                        )
                        "nav" -> SynergiInputService.performNav(payload.optString("key"))
                    }
                }
            }
            "transfer-control" -> {
                val fileName = payload.optString("fileName").trim()
                val action = payload.optString("action").trim()
                if (fileName.isNotEmpty()) {
                    when (action) {
                        "pause" -> {
                            transferControlMap[fileName] = "paused"
                            SynergiNotifier.showTransferStatus(this, "Paused: $fileName", "Tap Resume on your laptop to continue", ongoing = false)
                        }
                        "cancel" -> {
                            transferControlMap[fileName] = "cancelled"
                            pendingFileDownloads.remove(fileName)
                            val safeTmpName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                            runCatching { File(File(cacheDir, "synergi_incoming"), safeTmpName).delete() }
                            SynergiNotifier.showTransferStatus(this, "Transfer Cancelled", fileName, ongoing = false)
                            TransferTracker.updateActive(null)
                        }
                        "resume" -> {
                            transferControlMap[fileName] = "active"
                            val meta = pendingFileDownloads[fileName]
                            if (meta != null) {
                                scope.launch {
                                    startIncomingFileDownload(host, token, fileName, meta.first, meta.second, meta.third)
                                }
                            }
                        }
                    }
                }
            }
            "file" -> {
                val fileName = payload.optString("name", "shared_file")
                val mime = payload.optString("mime", "application/octet-stream")
                val dlUrl = payload.optString("downloadUrl")
                val expectedBytes = payload.optLong("sizeBytes", 0L)
                if (dlUrl.isBlank()) return
                transferControlMap[fileName] = "active"
                pendingFileDownloads[fileName] = Triple(mime, dlUrl, expectedBytes)
                scope.launch {
                    startIncomingFileDownload(host, token, fileName, mime, dlUrl, expectedBytes)
                }
            }
        }
    }

    private suspend fun startIncomingFileDownload(
        host: String,
        token: String,
        fileName: String,
        mime: String,
        dlUrl: String,
        expectedBytes: Long,
    ) {
        TransferTracker.ensureLoaded(this)
        val tmpDir = File(cacheDir, "synergi_incoming").apply { mkdirs() }
        val safeTmpName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val tmpFile = File(tmpDir, safeTmpName)
        if (tmpFile.exists() && expectedBytes > 0 && tmpFile.length() > expectedBytes) {
            tmpFile.delete()
        }

        var lastPcReport = 0L
        var lastPct = 0
        val result = SynergiApi.downloadFileToFile(
            baseUrl = host,
            token = token,
            downloadUrl = dlUrl,
            expectedBytes = expectedBytes,
            destFile = tmpFile,
            shouldStop = { transferControlMap[fileName] ?: "active" },
        ) { got, total, pct, speed, eta ->
            lastPct = pct
            val status = if (pct >= 100) "completed" else "active"
            TransferTracker.updateActive(
                ActiveTransferState(
                    direction = "receiving",
                    fileName = fileName,
                    transferredBytes = got,
                    totalBytes = total,
                    pct = pct,
                    speedMbPs = speed,
                    etaSeconds = eta,
                    status = status,
                )
            )
            SynergiNotifier.showTransferProgress(this, "receiving", fileName, got, total, pct, speed)
            val now = System.currentTimeMillis()
            if (now - lastPcReport > 450 || pct >= 100) {
                lastPcReport = now
                scope.launch {
                    SynergiApi.reportTransferProgress(host, token, "sending", fileName, pct, speed, status)
                }
            }
        }

        when (result) {
            "completed" -> {
                pendingFileDownloads.remove(fileName)
                transferControlMap.remove(fileName)
                val savedSize = tmpFile.length()
                val savedUri = saveStreamToDownloads(fileName, mime, tmpFile)
                try { tmpFile.delete() } catch (_: Exception) {}
                playCue("success")
                val hhmm = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
                TransferTracker.record(
                    this,
                    TransferRecord(
                        id = "rx-${System.currentTimeMillis()}",
                        fileName = fileName,
                        sizeBytes = savedSize,
                        direction = "received",
                        timeLabel = hhmm,
                        status = "Received",
                        localUri = savedUri?.toString().orEmpty(),
                        mime = mime,
                    ),
                )
                val peer = SessionStore.getPairedComputer(this)?.name ?: "Computer"
                SynergiNotifier.showTransferComplete(this, "received", fileName, savedSize, peer)
                delay(1800)
                TransferTracker.updateActive(null)
            }
            "paused" -> {
                scope.launch {
                    SynergiApi.reportTransferProgress(host, token, "sending", fileName, lastPct, 0, "paused")
                }
            }
            "cancelled" -> {
                pendingFileDownloads.remove(fileName)
                transferControlMap.remove(fileName)
                try { tmpFile.delete() } catch (_: Exception) {}
                TransferTracker.updateActive(null)
            }
            else -> {
                playCue("error")
                scope.launch {
                    SynergiApi.reportTransferProgress(host, token, "sending", fileName, lastPct, 0, "error")
                }
                TransferTracker.updateActive(null)
            }
        }
    }

    private fun openPanelOrSetting(panel: String?, fallback: String) {
        val openedPanel = if (!panel.isNullOrBlank()) {
            runCatching {
                startActivity(Intent(panel).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
            }.isSuccess
        } else false
        if (!openedPanel) {
            runCatching {
                startActivity(Intent(fallback).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
            }
        }
    }

    private fun saveStreamToDownloads(fileName: String, mime: String, srcFile: File): android.net.Uri? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/SYNERGi Shift")
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return null
                contentResolver.openOutputStream(uri)?.use { os ->
                    java.io.FileInputStream(srcFile).use { ins ->
                        ins.copyTo(os, bufferSize = 64 * 1024)
                    }
                }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                contentResolver.update(uri, values, null, null)
                uri
            } else {
                val dir = File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "SYNERGi Shift")
                dir.mkdirs()
                val dest = File(dir, fileName)
                java.io.FileInputStream(srcFile).use { ins ->
                    java.io.FileOutputStream(dest).use { os ->
                        ins.copyTo(os, bufferSize = 64 * 1024)
                    }
                }
                android.net.Uri.fromFile(dest)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun saveToDownloads(fileName: String, mime: String, bytes: ByteArray) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/SYNERGi Shift")
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            } else {
                val dir = File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "SYNERGi Shift")
                dir.mkdirs()
                File(dir, fileName).writeBytes(bytes)
            }
        } catch (_: Exception) {
        }
    }

    private fun notifyUser(title: String, text: String) {
        try {
            val nm = getSystemService(NotificationManager::class.java)
            val n = NotificationCompat.Builder(this, INBOX_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(text)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .build()
            nm.notify(inboxNotifCounter++, n)
        } catch (_: Exception) {
        }
    }

    override fun onDestroy() {
        _isConnected.value = false
        heartbeatJob?.cancel()
        unregisterNetworkCallback()
        releaseKeepAliveLocks()
        batteryJob?.cancel()
        callManager?.stop()
        callManager = null
        mediaWatcher?.stop()
        mediaWatcher = null
        fileServer?.stop()
        fileServer = null
        sseJob?.cancel()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}

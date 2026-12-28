package com.synergishift.companion

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.io.DataOutputStream
import java.net.Socket
import java.util.concurrent.atomic.AtomicBoolean

/**
 * High-speed Android MediaProjection foreground service:
 *  - Persistent raw TCP video socket (port 47822, TCP_NODELAY) — near-zero latency!
 *  - Dynamic target FPS (30 / 60 / 90 / 120) AND Quality (SD 480p / HD 720p / FHD 1080p).
 *  - Automatic portrait <-> landscape VirtualDisplay resize on phone rotation.
 *  - Internal AudioPlaybackCapture (Android 10+) streamed over TCP 47822, cleanly
 *    saving/muting/restoring phone media volume when routing audio to Laptop.
 */
class ScreenMirrorService : Service() {
    companion object {
        const val ACTION_START = "com.synergishift.companion.MIRROR_START"
        const val ACTION_STOP = "com.synergishift.companion.MIRROR_STOP"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        const val STREAM_TCP_PORT = 47822
        private const val CHANNEL_ID = "synergi_screen_mirror"
        private const val NOTIF_ID = 2405

        private val _isMirroring = MutableStateFlow(false)
        val isMirroring = _isMirroring.asStateFlow()

        private val _framesSent = MutableStateFlow(0)
        val framesSent = _framesSent.asStateFlow()

        private val _targetFps = MutableStateFlow(60)
        val targetFps = _targetFps.asStateFlow()

        private val _quality = MutableStateFlow("hd") // "sd" | "hd" | "fhd"
        val quality = _quality.asStateFlow()

        private val _audioMode = MutableStateFlow("laptop") // "laptop" | "phone" | "both"
        private val _audioMuted = MutableStateFlow(false)

        private val _lastError = MutableStateFlow<String?>(null)
        val lastError = _lastError.asStateFlow()

        @Volatile
        private var activeInstance: ScreenMirrorService? = null

        fun updateConfig(fps: Int?, nextQuality: String?) {
            var needsResize = false
            if (fps != null && fps > 0) {
                _targetFps.value = fps.coerceIn(15, 120)
            }
            if (nextQuality != null && nextQuality in listOf("sd", "hd", "fhd") && nextQuality != _quality.value) {
                _quality.value = nextQuality
                needsResize = true
            }
            val inst = activeInstance ?: return
            if (needsResize) {
                inst.resizeVirtualDisplay()
            } else {
                inst.pushMirrorStatus()
            }
        }

        fun setAudioRouting(ctx: Context, mode: String, muted: Boolean) {
            _audioMode.value = mode
            _audioMuted.value = muted
            val inst = activeInstance ?: return
            inst.applyPhoneMuteState(ctx, mode, muted)
            if ((mode == "laptop" || mode == "both") && !muted) {
                inst.ensureAudioCaptureRunning()
            }
            inst.pushMirrorStatus()
        }

        fun start(ctx: Context, resultCode: Int, data: Intent) {
            _lastError.value = null
            _framesSent.value = 0
            val intent = Intent(ctx, ScreenMirrorService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_RESULT_CODE, resultCode)
                putExtra(EXTRA_RESULT_DATA, data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(intent)
            } else {
                ctx.startService(intent)
            }
        }

        fun stop(ctx: Context) {
            ctx.startService(Intent(ctx, ScreenMirrorService::class.java).apply {
                action = ACTION_STOP
            })
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val uploading = AtomicBoolean(false)
    private var lastSentMs = 0L

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var bgThread: HandlerThread? = null
    private var bgHandler: Handler? = null

    private var currentW = 480
    private var currentH = 1056
    private var videoSocket: Socket? = null
    private var videoOut: DataOutputStream? = null
    private var audioJob: Job? = null
    private var muteEnforceJob: Job? = null
    private var audioRecord: AudioRecord? = null
    private var savedMusicVolume: Int? = null
    @Volatile
    private var audioCapturing = false
    @Volatile
    private var audioErrorMsg = ""

    private fun pushMirrorStatus() {
        val host = SessionStore.getHostUrl(this)
        val tok = SessionStore.getToken(this)
        if (host.isBlank() || tok.isNullOrBlank()) return
        scope.launch {
            SynergiApi.reportMirrorStatus(
                baseUrl = host,
                token = tok,
                width = currentW,
                height = currentH,
                targetFps = _targetFps.value,
                quality = _quality.value,
                audioMode = _audioMode.value,
                audioCapturing = audioCapturing,
                audioError = audioErrorMsg,
            )
        }
    }

    private fun ensureAudioCaptureRunning() {
        val proj = mediaProjection ?: return
        if (audioCapturing && audioJob?.isActive == true) return
        val host = SessionStore.getHostUrl(this)
        val tok = SessionStore.getToken(this)
        if (host.isNotBlank() && !tok.isNullOrBlank()) {
            startAudioCapture(proj, host, tok)
        }
    }

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            stopMirroring()
            stopSelf()
        }
    }

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "SYNERGi Shift Screen Mirror",
                NotificationManager.IMPORTANCE_LOW,
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (_isMirroring.value) {
            resizeVirtualDisplay()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopMirroring()
                stopSelf()
            }
            ACTION_START -> {
                if (!startForegroundCompat()) {
                    stopSelf()
                    return START_NOT_STICKY
                }
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
                val data: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION") intent.getParcelableExtra(EXTRA_RESULT_DATA)
                }
                if (resultCode == Activity.RESULT_OK && data != null) {
                    beginCapture(resultCode, data)
                } else {
                    _lastError.value = "Screen capture permission was not granted."
                    stopSelf()
                }
            }
        }
        return START_NOT_STICKY
    }

    private fun computeCaptureSize(): Triple<Int, Int, Int> {
        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val dm = DisplayMetrics()
        @Suppress("DEPRECATION")
        wm.defaultDisplay.getRealMetrics(dm)
        val realW = dm.widthPixels.coerceAtLeast(360)
        val realH = dm.heightPixels.coerceAtLeast(360)
        val shortEdge = minOf(realW, realH).toFloat()
        val targetShort = when (_quality.value) {
            "fhd" -> 1080f
            "hd" -> 720f
            else -> 480f
        }
        val scale = (targetShort / shortEdge).coerceAtMost(1f)
        val outW = ((realW * scale).toInt().coerceAtLeast(240) / 2) * 2
        val outH = ((realH * scale).toInt().coerceAtLeast(240) / 2) * 2
        return Triple(outW, outH, dm.densityDpi.coerceAtLeast(160))
    }

    private fun resizeVirtualDisplay() {
        val vd = virtualDisplay ?: return
        val handler = bgHandler ?: return
        handler.post {
            val (w, h, dpi) = computeCaptureSize()
            if (w == currentW && h == currentH) {
                pushMirrorStatus()
                return@post
            }
            currentW = w
            currentH = h
            try {
                val oldReader = imageReader
                val newReader = createConfiguredReader(w, h, handler)
                vd.surface = null
                imageReader = newReader
                vd.resize(w, h, dpi)
                vd.surface = newReader.surface
                oldReader?.close()
                pushMirrorStatus()
            } catch (e: Exception) {
                _lastError.value = "Resize error: ${e.message}"
                pushMirrorStatus()
            }
        }
    }

    private fun startForegroundCompat(): Boolean {
        val stopPending = PendingIntent.getService(
            this,
            10,
            Intent(this, ScreenMirrorService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notif: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SYNERGi Shift Mirroring Live")
            .setContentText("Sharing screen & audio with your laptop over Wi-Fi.")
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setOngoing(true)
            .addAction(0, "Stop", stopPending)
            .build()

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
            } else {
                startForeground(NOTIF_ID, notif)
            }
            true
        } catch (e: Exception) {
            _lastError.value = "Mirror service blocked by Android: ${e.message}"
            false
        }
    }

    private fun ensureVideoSocket(hostUrl: String, token: String): DataOutputStream? {
        val existing = videoOut
        if (existing != null && videoSocket?.isConnected == true && videoSocket?.isClosed == false) {
            return existing
        }
        closeVideoSocket()
        return try {
            val hostIp = Uri.parse(hostUrl).host ?: return null
            val sock = Socket(hostIp, STREAM_TCP_PORT).apply {
                tcpNoDelay = true
                sendBufferSize = 512 * 1024
                soTimeout = 4000
            }
            val dos = DataOutputStream(sock.getOutputStream())
            dos.write("SYNERGI-VIDEO $token screen\n".toByteArray(Charsets.UTF_8))
            dos.flush()
            videoSocket = sock
            videoOut = dos
            dos
        } catch (_: Exception) {
            null
        }
    }

    private fun closeVideoSocket() {
        try { videoOut?.close() } catch (_: Exception) {}
        videoOut = null
        try { videoSocket?.close() } catch (_: Exception) {}
        videoSocket = null
    }

    private fun applyPhoneMuteState(ctx: Context, mode: String, muted: Boolean) {
        muteEnforceJob?.cancel()
        muteEnforceJob = null
        try {
            val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val shouldMutePhone = mode == "laptop" && !muted
            if (shouldMutePhone) {
                val cur = am.getStreamVolume(AudioManager.STREAM_MUSIC)
                if (savedMusicVolume == null && cur > 0) {
                    savedMusicVolume = cur
                }
                am.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0)
                if (am.getStreamVolume(AudioManager.STREAM_MUSIC) > 0 && am.isVolumeFixed) {
                    audioErrorMsg = "Phone media volume is fixed by OS"
                } else {
                    audioErrorMsg = ""
                }
                // Keep phone speaker silent while in Laptop mode (some video apps re-raise volume on focus)
                muteEnforceJob = scope.launch {
                    while (isActive && _isMirroring.value && _audioMode.value == "laptop" && !_audioMuted.value) {
                        try {
                            if (am.getStreamVolume(AudioManager.STREAM_MUSIC) > 0) {
                                am.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0)
                            }
                        } catch (_: Exception) {}
                        kotlinx.coroutines.delay(500)
                    }
                }
            } else {
                audioErrorMsg = ""
                savedMusicVolume?.let { prev ->
                    am.setStreamVolume(AudioManager.STREAM_MUSIC, prev, 0)
                    savedMusicVolume = null
                }
            }
        } catch (e: Exception) {
            audioErrorMsg = "Mute blocked by Android: ${e.message}"
        }
    }

    private fun restorePhoneVolume() {
        muteEnforceJob?.cancel()
        muteEnforceJob = null
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            savedMusicVolume?.let { prev ->
                am.setStreamVolume(AudioManager.STREAM_MUSIC, prev, 0)
            }
        } catch (_: Exception) {}
        savedMusicVolume = null
    }

    @SuppressLint("MissingPermission")
    private fun startAudioCapture(projection: MediaProjection, hostUrl: String, token: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        val hasMicPerm = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (!hasMicPerm) {
            audioCapturing = false
            audioErrorMsg = "Grant Microphone permission on phone"
            _lastError.value = audioErrorMsg
            pushMirrorStatus()
            return
        }
        audioJob?.cancel()
        audioJob = scope.launch {
            val sampleRate = 24000
            val channelMask = AudioFormat.CHANNEL_IN_MONO
            val encoding = AudioFormat.ENCODING_PCM_16BIT
            val minBuf = AudioRecord.getMinBufferSize(sampleRate, channelMask, encoding).coerceAtLeast(4096)

            val config = AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()

            val record = try {
                AudioRecord.Builder()
                    .setAudioPlaybackCaptureConfig(config)
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(encoding)
                            .setSampleRate(sampleRate)
                            .setChannelMask(channelMask)
                            .build()
                    )
                    .setBufferSizeInBytes(minBuf * 2)
                    .build()
            } catch (e: Exception) {
                audioCapturing = false
                audioErrorMsg = "Audio capture unavailable: ${e.message}"
                _lastError.value = audioErrorMsg
                pushMirrorStatus()
                return@launch
            }
            audioRecord = record

            var sock: Socket? = null
            var dos: DataOutputStream? = null
            try {
                record.startRecording()
                audioCapturing = true
                audioErrorMsg = ""
                pushMirrorStatus()
                val pcmBuf = ByteArray(2048)
                val hostIp = Uri.parse(hostUrl).host ?: return@launch

                while (isActive && _isMirroring.value) {
                    val read = record.read(pcmBuf, 0, pcmBuf.size)
                    if (read <= 0) continue

                    val mode = _audioMode.value
                    val shouldSendToLaptop = (mode == "laptop" || mode == "both") && !_audioMuted.value
                    if (!shouldSendToLaptop) continue

                    if (dos == null || sock == null || sock.isClosed) {
                        try {
                            sock = Socket(hostIp, STREAM_TCP_PORT).apply {
                                tcpNoDelay = true
                                soTimeout = 4000
                            }
                            dos = DataOutputStream(sock.getOutputStream())
                            dos.write("SYNERGI-AUDIO $token\n".toByteArray(Charsets.UTF_8))
                            dos.flush()
                        } catch (_: Exception) {
                            sock = null
                            dos = null
                            continue
                        }
                    }

                    try {
                        dos.writeInt(read)
                        dos.write(pcmBuf, 0, read)
                        dos.flush()
                    } catch (_: Exception) {
                        try { sock?.close() } catch (_: Exception) {}
                        sock = null
                        dos = null
                    }
                }
            } catch (_: Exception) {
            } finally {
                audioCapturing = false
                try { record.stop() } catch (_: Exception) {}
                try { record.release() } catch (_: Exception) {}
                audioRecord = null
                try { dos?.close() } catch (_: Exception) {}
                try { sock?.close() } catch (_: Exception) {}
            }
        }
    }

    private fun createConfiguredReader(targetW: Int, targetH: Int, handler: Handler): ImageReader {
        val reader = ImageReader.newInstance(targetW, targetH, PixelFormat.RGBA_8888, 2)
        reader.setOnImageAvailableListener({ r ->
            val image = try {
                r.acquireLatestImage()
            } catch (_: Exception) {
                null
            } ?: return@setOnImageAvailableListener

            val now = System.currentTimeMillis()
            val minIntervalMs = (1000L / _targetFps.value.coerceIn(15, 120)).coerceAtLeast(8L)
            if (now - lastSentMs < minIntervalMs || !uploading.compareAndSet(false, true)) {
                image.close()
                return@setOnImageAvailableListener
            }
            lastSentMs = now

            val outW = image.width
            val outH = image.height
            val jpegBytes = try {
                val plane = image.planes[0]
                val buffer = plane.buffer
                buffer.rewind()
                val pixelStride = plane.pixelStride
                val rowStride = plane.rowStride
                val rowPadding = (rowStride - pixelStride * outW).coerceAtLeast(0)
                val paddedW = outW + (rowPadding / pixelStride)
                val bmp = Bitmap.createBitmap(paddedW, outH, Bitmap.Config.ARGB_8888)
                bmp.copyPixelsFromBuffer(buffer)
                val cropped = if (paddedW != outW) {
                    Bitmap.createBitmap(bmp, 0, 0, outW, outH).also { bmp.recycle() }
                } else bmp
                val jpegQ = when (_quality.value) {
                    "fhd" -> 74
                    "hd" -> 62
                    else -> 48
                }
                val baos = ByteArrayOutputStream()
                cropped.compress(Bitmap.CompressFormat.JPEG, jpegQ, baos)
                cropped.recycle()
                baos.toByteArray()
            } catch (e: Exception) {
                _lastError.value = "Frame capture error: ${e.message}"
                null
            } finally {
                image.close()
            }

            if (jpegBytes == null) {
                uploading.set(false)
                return@setOnImageAvailableListener
            }

            val host = SessionStore.getHostUrl(this)
            val tok = SessionStore.getToken(this)
            if (host.isBlank() || tok.isNullOrBlank()) {
                _lastError.value = "Not paired with laptop."
                uploading.set(false)
                return@setOnImageAvailableListener
            }

            scope.launch {
                try {
                    val dos = ensureVideoSocket(host, tok)
                    if (dos != null) {
                        try {
                            dos.writeInt(jpegBytes.size)
                            dos.writeShort(outW)
                            dos.writeShort(outH)
                            dos.write(jpegBytes)
                            dos.flush()
                            _framesSent.value = _framesSent.value + 1
                            _lastError.value = null
                            return@launch
                        } catch (_: Exception) {
                            closeVideoSocket()
                        }
                    }
                    val res = SynergiApi.sendStreamFrameRaw(host, tok, "screen", jpegBytes, outW, outH)
                    if (res.ok) {
                        _framesSent.value = _framesSent.value + 1
                        _lastError.value = null
                    } else {
                        _lastError.value = "Mirror upload failed: ${res.error}"
                    }
                } finally {
                    uploading.set(false)
                }
            }
        }, handler)
        return reader
    }

    private fun beginCapture(resultCode: Int, data: Intent) {
        stopMirroring()
        val (targetW, targetH, dpi) = computeCaptureSize()
        currentW = targetW
        currentH = targetH

        try {
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val projection = mpm.getMediaProjection(resultCode, data) ?: run {
                _lastError.value = "Android denied MediaProjection session."
                stopSelf()
                return
            }
            mediaProjection = projection
            projection.registerCallback(projectionCallback, Handler(Looper.getMainLooper()))

            val thread = HandlerThread("SynergiMirrorCapture").apply { start() }
            val handler = Handler(thread.looper)
            bgThread = thread
            bgHandler = handler

            val reader = createConfiguredReader(targetW, targetH, handler)
            imageReader = reader

            virtualDisplay = projection.createVirtualDisplay(
                "SynergiShiftMirror",
                targetW,
                targetH,
                dpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                reader.surface,
                null,
                handler,
            )
            _isMirroring.value = true
            _lastError.value = null

            val host = SessionStore.getHostUrl(this)
            val tok = SessionStore.getToken(this)
            if (host.isNotBlank() && !tok.isNullOrBlank()) {
                applyPhoneMuteState(this, _audioMode.value, _audioMuted.value)
                startAudioCapture(projection, host, tok)
                pushMirrorStatus()
            }
        } catch (e: Exception) {
            _lastError.value = "Mirror start failed: ${e.message}"
            stopMirroring()
            stopSelf()
        }
    }

    private fun stopMirroring() {
        val wasActive = _isMirroring.value
        _isMirroring.value = false
        audioJob?.cancel()
        audioJob = null
        restorePhoneVolume()
        closeVideoSocket()
        try { virtualDisplay?.release() } catch (_: Exception) {}
        virtualDisplay = null
        try { imageReader?.close() } catch (_: Exception) {}
        imageReader = null
        try {
            mediaProjection?.unregisterCallback(projectionCallback)
            mediaProjection?.stop()
        } catch (_: Exception) {}
        mediaProjection = null
        try { bgThread?.quitSafely() } catch (_: Exception) {}
        bgThread = null
        bgHandler = null

        if (wasActive) {
            val host = SessionStore.getHostUrl(this)
            val tok = SessionStore.getToken(this)
            if (host.isNotBlank() && !tok.isNullOrBlank()) {
                scope.launch { SynergiApi.stopStream(host, tok, "screen") }
            }
        }
    }

    override fun onDestroy() {
        activeInstance = null
        stopMirroring()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}

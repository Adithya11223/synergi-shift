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
 *  - Persistent raw TCP video socket (port 47822, TCP_NODELAY) — zero HTTP/Base64/JSON per frame!
 *  - Dynamic target FPS control (30 / 60 / 90 / 120 FPS) pushed live from desktop.
 *  - Internal AudioPlaybackCapture (Android 10+) streamed over persistent TCP (port 47822)
 *    with real Laptop / Phone / Both routing!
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

        private val _audioMode = MutableStateFlow("laptop") // "laptop" | "phone" | "both"
        private val _audioMuted = MutableStateFlow(false)

        private val _lastError = MutableStateFlow<String?>(null)
        val lastError = _lastError.asStateFlow()

        @Volatile
        private var activeInstance: ScreenMirrorService? = null

        fun setTargetFps(fps: Int) {
            _targetFps.value = fps.coerceIn(15, 120)
        }

        fun setAudioRouting(ctx: Context, mode: String, muted: Boolean) {
            _audioMode.value = mode
            _audioMuted.value = muted
            activeInstance?.applyPhoneMuteState(ctx, mode, muted)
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

    private var videoSocket: Socket? = null
    private var videoOut: DataOutputStream? = null
    private var audioJob: Job? = null
    private var audioRecord: AudioRecord? = null
    private var mutedByUs = false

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
                sendBufferSize = 256 * 1024
                soTimeout = 5000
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
        try {
            videoOut?.close()
        } catch (_: Exception) {
        }
        videoOut = null
        try {
            videoSocket?.close()
        } catch (_: Exception) {
        }
        videoSocket = null
    }

    private fun applyPhoneMuteState(ctx: Context, mode: String, muted: Boolean) {
        try {
            val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val shouldMutePhone = mode == "laptop" && !muted
            if (shouldMutePhone && !mutedByUs) {
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, 0)
                mutedByUs = true
            } else if (!shouldMutePhone && mutedByUs) {
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0)
                mutedByUs = false
            }
        } catch (_: Exception) {
        }
    }

    @SuppressLint("MissingPermission")
    private fun startAudioCapture(projection: MediaProjection, hostUrl: String, token: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        val hasMicPerm = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (!hasMicPerm) {
            _lastError.value = "Grant Microphone permission on phone to mirror screen audio."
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
                _lastError.value = "Audio capture unavailable: ${e.message}"
                return@launch
            }
            audioRecord = record

            var sock: Socket? = null
            var dos: DataOutputStream? = null
            try {
                record.startRecording()
                val pcmBuf = ByteArray(2048)
                val hostIp = Uri.parse(hostUrl).host ?: return@launch

                while (isActive && _isMirroring.value) {
                    val read = record.read(pcmBuf, 0, pcmBuf.size)
                    if (read <= 0) continue

                    val mode = _audioMode.value
                    val shouldSendToLaptop = (mode == "laptop" || mode == "both") && !_audioMuted.value
                    if (!shouldSendToLaptop) {
                        continue
                    }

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
                try { record.stop() } catch (_: Exception) {}
                try { record.release() } catch (_: Exception) {}
                audioRecord = null
                try { dos?.close() } catch (_: Exception) {}
                try { sock?.close() } catch (_: Exception) {}
            }
        }
    }

    private fun beginCapture(resultCode: Int, data: Intent) {
        stopMirroring()

        val metrics = resources.displayMetrics
        val srcW = metrics.widthPixels.coerceAtLeast(360)
        val srcH = metrics.heightPixels.coerceAtLeast(640)
        val maxW = if (_targetFps.value >= 90) 400f else 480f
        val scale = (maxW / srcW.toFloat()).coerceAtMost(1f)
        val targetW = ((srcW * scale).toInt().coerceAtLeast(240) / 2) * 2
        val targetH = ((srcH * scale).toInt().coerceAtLeast(320) / 2) * 2
        val dpi = metrics.densityDpi.coerceAtLeast(160)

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

            val reader = ImageReader.newInstance(targetW, targetH, PixelFormat.RGBA_8888, 3)
            imageReader = reader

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

                val jpegBytes = try {
                    val plane = image.planes[0]
                    val buffer = plane.buffer
                    buffer.rewind()
                    val pixelStride = plane.pixelStride
                    val rowStride = plane.rowStride
                    val rowPadding = (rowStride - pixelStride * image.width).coerceAtLeast(0)
                    val paddedW = image.width + (rowPadding / pixelStride)
                    val bmp = Bitmap.createBitmap(paddedW, image.height, Bitmap.Config.ARGB_8888)
                    bmp.copyPixelsFromBuffer(buffer)
                    val cropped = if (paddedW != image.width) {
                        Bitmap.createBitmap(bmp, 0, 0, image.width, image.height).also { bmp.recycle() }
                    } else bmp
                    val quality = if (_targetFps.value >= 90) 44 else 52
                    val baos = ByteArrayOutputStream()
                    cropped.compress(Bitmap.CompressFormat.JPEG, quality, baos)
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
                        // Primary: persistent TCP binary socket (zero HTTP overhead -> max FPS & lowest latency!)
                        val dos = ensureVideoSocket(host, tok)
                        if (dos != null) {
                            try {
                                dos.writeInt(jpegBytes.size)
                                dos.writeShort(targetW)
                                dos.writeShort(targetH)
                                dos.write(jpegBytes)
                                dos.flush()
                                _framesSent.value = _framesSent.value + 1
                                _lastError.value = null
                                return@launch
                            } catch (_: Exception) {
                                closeVideoSocket()
                            }
                        }
                        // Fallback: raw HTTP JPEG upload
                        val res = SynergiApi.sendStreamFrameRaw(host, tok, "screen", jpegBytes, targetW, targetH)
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
        if (mutedByUs) {
            try {
                val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0)
            } catch (_: Exception) {}
            mutedByUs = false
        }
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

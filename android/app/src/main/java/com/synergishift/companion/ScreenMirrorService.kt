package com.synergishift.companion

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Real Android MediaProjection foreground service that captures the live screen
 * and streams compressed JPEG frames to SYNERGi Shift Desktop (/api/stream/frame).
 * Properly follows Android 14/15 requirements:
 * 1) Calls startForeground with FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION first.
 * 2) Registers MediaProjection.Callback before createVirtualDisplay.
 * 3) Uses even dimensions and surfaces real errors via lastError StateFlow.
 */
class ScreenMirrorService : Service() {
    companion object {
        const val ACTION_START = "com.synergishift.companion.MIRROR_START"
        const val ACTION_STOP = "com.synergishift.companion.MIRROR_STOP"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        private const val CHANNEL_ID = "synergi_screen_mirror"
        private const val NOTIF_ID = 2405

        private val _isMirroring = MutableStateFlow(false)
        val isMirroring = _isMirroring.asStateFlow()

        private val _framesSent = MutableStateFlow(0)
        val framesSent = _framesSent.asStateFlow()

        private val _lastError = MutableStateFlow<String?>(null)
        val lastError = _lastError.asStateFlow()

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

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            stopMirroring()
            stopSelf()
        }
    }

    override fun onCreate() {
        super.onCreate()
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
            .setContentText("Sharing your phone screen with your laptop over Wi-Fi.")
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

    private fun beginCapture(resultCode: Int, data: Intent) {
        stopMirroring()

        val metrics = resources.displayMetrics
        val srcW = metrics.widthPixels.coerceAtLeast(360)
        val srcH = metrics.heightPixels.coerceAtLeast(640)
        val scale = (480f / srcW.toFloat()).coerceAtMost(1f)
        // Always round to even dimensions for GPU/ImageReader compatibility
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

            val reader = ImageReader.newInstance(targetW, targetH, PixelFormat.RGBA_8888, 2)
            imageReader = reader

            reader.setOnImageAvailableListener({ r ->
                val image = try {
                    r.acquireLatestImage()
                } catch (_: Exception) {
                    null
                } ?: return@setOnImageAvailableListener

                val now = System.currentTimeMillis()
                // ~22 FPS cap with backpressure gate — zero frame queue lag!
                if (now - lastSentMs < 45 || !uploading.compareAndSet(false, true)) {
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
                    val baos = ByteArrayOutputStream()
                    cropped.compress(Bitmap.CompressFormat.JPEG, 52, baos)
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
                val devName = SessionStore.getDeviceName(this)
                if (host.isBlank() || tok.isNullOrBlank()) {
                    _lastError.value = "Not paired with laptop."
                    uploading.set(false)
                    return@setOnImageAvailableListener
                }

                scope.launch {
                    try {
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
        } catch (e: Exception) {
            _lastError.value = "Mirror start failed: ${e.message}"
            stopMirroring()
            stopSelf()
        }
    }

    private fun stopMirroring() {
        val wasActive = _isMirroring.value
        _isMirroring.value = false
        try {
            virtualDisplay?.release()
        } catch (_: Exception) {
        }
        virtualDisplay = null
        try {
            imageReader?.close()
        } catch (_: Exception) {
        }
        imageReader = null
        try {
            mediaProjection?.unregisterCallback(projectionCallback)
            mediaProjection?.stop()
        } catch (_: Exception) {
        }
        mediaProjection = null
        try {
            bgThread?.quitSafely()
        } catch (_: Exception) {
        }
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
        stopMirroring()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}

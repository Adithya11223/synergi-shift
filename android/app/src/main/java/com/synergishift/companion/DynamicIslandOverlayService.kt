package com.synergishift.companion

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.core.app.NotificationCompat

/**
 * Automatically positions a sleek Dynamic Island transfer pill directly over
 * the connected Android device's exact camera cutout.
 *
 * - Activates ONLY when DynamicIslandProfiles.resolve() matches a supported model.
 * - Uses NO in-app configuration screen — exact dimensions are applied automatically.
 * - Falls back silently to the standard Android notification progress bar if the
 *   device does not support Dynamic Island or overlay permission is not granted.
 */
class DynamicIslandOverlayService : Service() {
    companion object {
        const val ACTION_UPDATE = "com.synergishift.companion.ISLAND_UPDATE"
        const val ACTION_HIDE = "com.synergishift.companion.ISLAND_HIDE"
        const val EXTRA_DIRECTION = "direction" // "sending" | "receiving"
        const val EXTRA_FILE = "file"
        const val EXTRA_PCT = "pct"
        const val EXTRA_SPEED = "speed"
        const val EXTRA_STATUS = "status" // "active" | "completed" | "paused" | "error"
        private const val FALLBACK_CHANNEL = "synergi_transfer_fallback"
        private const val FALLBACK_NOTIF_ID = 2409

        fun updateProgress(
            ctx: Context,
            direction: String,
            fileName: String,
            pct: Int,
            speedMbPs: Int,
            status: String = "active",
        ) {
            val intent = Intent(ctx, DynamicIslandOverlayService::class.java).apply {
                action = ACTION_UPDATE
                putExtra(EXTRA_DIRECTION, direction)
                putExtra(EXTRA_FILE, fileName)
                putExtra(EXTRA_PCT, pct.coerceIn(0, 100))
                putExtra(EXTRA_SPEED, speedMbPs)
                putExtra(EXTRA_STATUS, status)
            }
            ctx.startService(intent)
        }

        fun hide(ctx: Context) {
            ctx.startService(Intent(ctx, DynamicIslandOverlayService::class.java).apply {
                action = ACTION_HIDE
            })
        }
    }

    private var windowManager: WindowManager? = null
    private var pillView: LinearLayout? = null
    private var labelView: TextView? = null
    private var progressBar: ProgressBar? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var hideRunnable: Runnable? = null
    private var expanded = false

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                FALLBACK_CHANNEL,
                "SYNERGi Shift Transfers",
                NotificationManager.IMPORTANCE_LOW,
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_HIDE -> removeOverlay()
            ACTION_UPDATE -> {
                val direction = intent.getStringExtra(EXTRA_DIRECTION) ?: "sending"
                val fileName = intent.getStringExtra(EXTRA_FILE) ?: "Transfer"
                val pct = intent.getIntExtra(EXTRA_PCT, 0)
                val speed = intent.getIntExtra(EXTRA_SPEED, 0)
                val status = intent.getStringExtra(EXTRA_STATUS) ?: "active"

                val profile = DynamicIslandProfiles.resolve(SessionStore.getDeviceName(this))
                val canOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this)

                if (profile == null || !canOverlay) {
                    // Unsupported device (or no overlay permission) -> standard notification bar fallback
                    removeOverlay()
                    showFallbackNotification(direction, fileName, pct, speed, status)
                } else {
                    showOrUpdatePill(profile, direction, fileName, pct, speed, status)
                }
            }
        }
        return START_NOT_STICKY
    }

    private fun dp(value: Float): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, resources.displayMetrics).toInt()

    private fun showOrUpdatePill(
        profile: CutoutProfile,
        direction: String,
        fileName: String,
        pct: Int,
        speed: Int,
        status: String,
    ) {
        hideRunnable?.let { mainHandler.removeCallbacks(it) }

        if (pillView == null) {
            val container = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(12f), dp(4f), dp(12f), dp(4f))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#0B1C30"))
                    cornerRadius = dp(profile.cornerRadiusDp).toFloat()
                    setStroke(dp(1f), Color.parseColor("#2A3D56"))
                }
                setOnClickListener {
                    expanded = !expanded
                    updatePillDimensions(profile, if (expanded) 342f else profile.widthDp, if (expanded) 68f else profile.heightDp)
                }
            }

            val tv = TextView(this).apply {
                setTextColor(Color.WHITE)
                textSize = 11.5f
                gravity = Gravity.CENTER
                setSingleLine(true)
            }
            val bar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                max = 100
                progress = pct
                visibility = View.VISIBLE
            }
            container.addView(tv)
            container.addView(bar, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(3f)))

            val topPx = resolveCutoutTopPx(profile)
            val lp = WindowManager.LayoutParams(
                dp(profile.widthDp),
                dp(profile.heightDp),
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                else
                    @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT,
            ).apply {
                gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                x = dp(profile.xOffsetDp)
                y = topPx
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                }
            }

            windowManager?.addView(container, lp)
            pillView = container
            labelView = tv
            progressBar = bar
        }

        val arrow = if (direction == "receiving") "↓" else "↑"
        val text = when (status) {
            "completed" -> "✓ 100% ${if (direction == "receiving") "Received" else "Sent"}"
            "paused" -> "$arrow $pct% Paused"
            "error" -> "Reconnecting..."
            else -> if (expanded) "$arrow $pct% • $fileName • $speed MB/s" else "$arrow $pct%   $speed MB/s"
        }

        labelView?.text = text
        labelView?.setTextColor(
            if (status == "completed") Color.parseColor("#82F5C1") else Color.WHITE
        )
        progressBar?.progress = pct

        if (status == "completed") {
            val r = Runnable { removeOverlay() }
            hideRunnable = r
            mainHandler.postDelayed(r, 2600)
        }
    }

    private fun resolveCutoutTopPx(profile: CutoutProfile): Int {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val cutout = windowManager?.currentWindowMetrics?.windowInsets?.displayCutout
            val rect = cutout?.boundingRects?.firstOrNull()
            if (rect != null && rect.top >= 0) {
                return (rect.top - dp(4f)).coerceAtLeast(0)
            }
        }
        return dp(profile.topDp)
    }

    private fun updatePillDimensions(profile: CutoutProfile, wDp: Float, hDp: Float) {
        val v = pillView ?: return
        val lp = v.layoutParams as? WindowManager.LayoutParams ?: return
        lp.width = dp(wDp)
        lp.height = dp(hDp)
        lp.y = resolveCutoutTopPx(profile)
        windowManager?.updateViewLayout(v, lp)
    }

    private fun showFallbackNotification(
        direction: String,
        fileName: String,
        pct: Int,
        speed: Int,
        status: String,
    ) {
        val nm = getSystemService(NotificationManager::class.java)
        val title = when (status) {
            "completed" -> "Transfer Complete"
            "error" -> "Reconnecting to Laptop..."
            else -> if (direction == "receiving") "Receiving $fileName" else "Sending $fileName"
        }
        val content = if (status == "completed") "100% done" else "$pct% • $speed MB/s"
        val notif = NotificationCompat.Builder(this, FALLBACK_CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_upload_done)
            .setContentTitle("SYNERGi Shift • $title")
            .setContentText(content)
            .setProgress(100, pct, status == "error")
            .setOngoing(status == "active")
            .build()
        nm.notify(FALLBACK_NOTIF_ID, notif)
    }

    private fun removeOverlay() {
        pillView?.let {
            try {
                windowManager?.removeView(it)
            } catch (_: Exception) {
            }
        }
        pillView = null
        labelView = null
        progressBar = null
        expanded = false
    }

    override fun onDestroy() {
        removeOverlay()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}

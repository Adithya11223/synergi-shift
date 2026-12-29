package com.synergishift.companion

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Build
import android.view.accessibility.AccessibilityEvent
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Enables real laptop-to-phone touch input (tap, swipe, Back, Home, Recents)
 * during Screen Mirroring WITHOUT root or ADB, using Android's standard
 * AccessibilityService gesture API.
 */
class SynergiInputService : AccessibilityService() {
    companion object {
        @Volatile
        private var instance: SynergiInputService? = null

        private val _enabled = MutableStateFlow(false)
        val enabled = _enabled.asStateFlow()

        fun isReady(): Boolean = instance != null

        fun performTap(xNorm: Float, yNorm: Float): Boolean {
            val svc = instance ?: return false
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
            val metrics = svc.resources.displayMetrics
            val x = (xNorm.coerceIn(0.01f, 0.99f) * metrics.widthPixels)
            val y = (yNorm.coerceIn(0.01f, 0.99f) * metrics.heightPixels)
            val path = Path().apply { moveTo(x, y) }
            val stroke = GestureDescription.StrokeDescription(path, 0L, 45L)
            return svc.dispatchGesture(GestureDescription.Builder().addStroke(stroke).build(), null, null)
        }

        fun performSwipe(
            x1Norm: Float,
            y1Norm: Float,
            x2Norm: Float,
            y2Norm: Float,
            durationMs: Long = 220L,
        ): Boolean {
            val svc = instance ?: return false
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
            val metrics = svc.resources.displayMetrics
            val x1 = x1Norm.coerceIn(0.01f, 0.99f) * metrics.widthPixels
            val y1 = y1Norm.coerceIn(0.01f, 0.99f) * metrics.heightPixels
            val x2 = x2Norm.coerceIn(0.01f, 0.99f) * metrics.widthPixels
            val y2 = y2Norm.coerceIn(0.01f, 0.99f) * metrics.heightPixels
            val path = Path().apply {
                moveTo(x1, y1)
                lineTo(x2, y2)
            }
            val dur = durationMs.coerceIn(80L, 900L)
            val stroke = GestureDescription.StrokeDescription(path, 0L, dur)
            return svc.dispatchGesture(GestureDescription.Builder().addStroke(stroke).build(), null, null)
        }

        fun performNav(key: String): Boolean {
            val svc = instance ?: return false
            val action = when (key) {
                "back" -> GLOBAL_ACTION_BACK
                "home" -> GLOBAL_ACTION_HOME
                "recents" -> GLOBAL_ACTION_RECENTS
                "notifications" -> GLOBAL_ACTION_NOTIFICATIONS
                "quick-settings" -> GLOBAL_ACTION_QUICK_SETTINGS
                else -> return false
            }
            return svc.performGlobalAction(action)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        _enabled.value = true
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // No event reading required — gesture dispatch only.
    }

    override fun onInterrupt() {
        // Nothing to release.
    }

    override fun onDestroy() {
        instance = null
        _enabled.value = false
        super.onDestroy()
    }
}

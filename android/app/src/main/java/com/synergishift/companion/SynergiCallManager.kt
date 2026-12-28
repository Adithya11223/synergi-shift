package com.synergishift.companion

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.telecom.TelecomManager
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Monitors incoming, active, and ended phone calls and forwards Call Handoff
 * events to SYNERGi Shift Desktop. Supports answering & hanging up from the PC
 * using TelecomManager (with active call notification PendingIntent fallback).
 */
class SynergiCallManager(
    private val ctx: Context,
    private val scope: CoroutineScope,
) {
    private var telephonyCallback: Any? = null
    @Suppress("DEPRECATION")
    private var legacyListener: PhoneStateListener? = null
    private var lastState: String = "idle"

    fun start() {
        val hasPhoneState = ContextCompat.checkSelfPermission(
            ctx, Manifest.permission.READ_PHONE_STATE
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasPhoneState) return

        val tm = ctx.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (telephonyCallback != null) return
                val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
                    override fun onCallStateChanged(state: Int) {
                        handleState(state, "")
                    }
                }
                tm.registerTelephonyCallback(ctx.mainExecutor, cb)
                telephonyCallback = cb
            } else {
                if (legacyListener != null) return
                @Suppress("DEPRECATION")
                val l = object : PhoneStateListener() {
                    @Deprecated("Deprecated in Java")
                    override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                        handleState(state, phoneNumber.orEmpty())
                    }
                }
                @Suppress("DEPRECATION")
                tm.listen(l, PhoneStateListener.LISTEN_CALL_STATE)
                legacyListener = l
            }
        } catch (_: Exception) {
        }
    }

    fun stop() {
        val tm = ctx.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val cb = telephonyCallback as? TelephonyCallback
                if (cb != null) tm.unregisterTelephonyCallback(cb)
                telephonyCallback = null
            } else {
                @Suppress("DEPRECATION")
                val l = legacyListener
                @Suppress("DEPRECATION")
                if (l != null) tm.listen(l, PhoneStateListener.LISTEN_NONE)
                legacyListener = null
            }
        } catch (_: Exception) {
        }
    }

    private fun handleState(rawState: Int, number: String) {
        val mapped = when (rawState) {
            TelephonyManager.CALL_STATE_RINGING -> "ringing"
            TelephonyManager.CALL_STATE_OFFHOOK -> "active"
            else -> "idle"
        }
        if (mapped == lastState) return
        lastState = mapped

        val host = SessionStore.getHostUrl(ctx)
        val token = SessionStore.getToken(ctx)
        if (host.isBlank() || token.isNullOrBlank()) return

        val notifCaller = SynergiNotificationListener.latestCallerName.orEmpty()
        val caller = when {
            notifCaller.isNotBlank() -> notifCaller
            number.isNotBlank() -> number
            else -> "Incoming Call"
        }
        val cleanNum = if (number.isNotBlank()) number else SynergiNotificationListener.latestCallerNumber.orEmpty()

        scope.launch(Dispatchers.IO) {
            SynergiApi.sendCallState(host, token, mapped, caller, cleanNum, SessionStore.getDeviceName(ctx))
        }
    }

    companion object {
        fun answerCall(ctx: Context): Boolean {
            // Try TelecomManager first (official Android API with ANSWER_PHONE_CALLS)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.ANSWER_PHONE_CALLS) == PackageManager.PERMISSION_GRANTED
            ) {
                try {
                    val tm = ctx.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                    @Suppress("DEPRECATION")
                    tm?.acceptRingingCall()
                    return true
                } catch (_: Exception) {
                }
            }
            // Fallback: trigger the active call notification's Answer action button
            return SynergiNotificationListener.triggerCallAnswer()
        }

        fun endCall(ctx: Context): Boolean {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.ANSWER_PHONE_CALLS) == PackageManager.PERMISSION_GRANTED
            ) {
                try {
                    val tm = ctx.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                    @Suppress("DEPRECATION")
                    val ok = tm?.endCall() ?: false
                    if (ok) return true
                } catch (_: Exception) {
                }
            }
            return SynergiNotificationListener.triggerCallDecline()
        }
    }
}

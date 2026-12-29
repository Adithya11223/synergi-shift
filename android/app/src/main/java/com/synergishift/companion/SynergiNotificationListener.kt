package com.synergishift.companion

import android.app.Notification
import android.app.RemoteInput
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap

/**
 * Mirrors real phone notifications to SYNERGi Shift Desktop AND stores each
 * notification's real RemoteInput reply action so laptop replies send straight
 * back into WhatsApp, Messages (SMS), Telegram, Gmail, and Slack!
 */
class SynergiNotificationListener : NotificationListenerService() {
    data class ReplyHandle(
        val action: Notification.Action,
        val remoteInput: RemoteInput,
        val appLabel: String,
    )

    companion object {
        private val replyActions = ConcurrentHashMap<String, ReplyHandle>()
        private val recentDedup = ConcurrentHashMap<String, Long>()
        @Volatile var latestCallerName: String? = null
        @Volatile var latestCallerNumber: String? = null
        @Volatile private var callAnswerAction: Notification.Action? = null
        @Volatile private var callDeclineAction: Notification.Action? = null
        @Volatile private var activeCallKey: String? = null

        fun triggerCallAnswer(): Boolean = runCatching {
            val act = callAnswerAction ?: return false
            act.actionIntent.send()
            true
        }.getOrDefault(false)

        fun triggerCallDecline(): Boolean = runCatching {
            val act = callDeclineAction ?: return false
            act.actionIntent.send()
            true
        }.getOrDefault(false)

        fun sendDirectReply(ctx: Context, notifKey: String, replyText: String): Boolean {
            if (notifKey.isBlank() || replyText.isBlank()) return false
            val handle = replyActions[notifKey] ?: return false
            return try {
                val intent = Intent()
                val bundle = Bundle().apply {
                    putCharSequence(handle.remoteInput.resultKey, replyText)
                }
                RemoteInput.addResultsToIntent(arrayOf(handle.remoteInput), intent, bundle)
                handle.action.actionIntent.send(ctx, 0, intent)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!SessionStore.isNotifSyncEnabled(this)) return
        val token = SessionStore.getToken(this) ?: return
        val host = SessionStore.getHostUrl(this)
        if (host.isBlank() || sbn.packageName == packageName) return

        val n = sbn.notification ?: return
        // Skip group summary duplicates and noisy background foreground-service indicators
        if ((n.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val extras = n.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val text = (if (bigText.isNotEmpty()) bigText else extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty())

        // Detect live incoming/active call notifications (carrier + dialer + WhatsApp/VoIP calls)
        if (n.category == Notification.CATEGORY_CALL) {
            latestCallerName = title.ifBlank { "Incoming Call" }
            latestCallerNumber = text
            activeCallKey = sbn.key
            callAnswerAction = null
            callDeclineAction = null
            n.actions?.forEach { act ->
                val label = act.title?.toString()?.lowercase().orEmpty()
                if (label.contains("answer") || label.contains("accept") || label.contains("pick")) {
                    callAnswerAction = act
                } else if (label.contains("decline") || label.contains("hang") || label.contains("reject") || label.contains("end")) {
                    callDeclineAction = act
                }
            }
            val lowerText = text.lowercase()
            val callState = when {
                callAnswerAction != null || lowerText.contains("incoming") || lowerText.contains("ringing") -> "ringing"
                else -> "active"
            }
            scope.launch {
                SynergiApi.sendCallState(host, token, callState, latestCallerName ?: "Incoming Call", text, SessionStore.getDeviceName(this@SynergiNotificationListener))
            }
            return
        }

        if (n.category == Notification.CATEGORY_SERVICE || n.category == Notification.CATEGORY_TRANSPORT) return
        if (title.isEmpty() && text.isEmpty()) return

        // Skip noisy OS screen-recording indicator notifications for our own mirror session
        if (title.contains("SYNERGi Shift", ignoreCase = true) &&
            (title.contains("sharing", ignoreCase = true) || text.contains("sharing", ignoreCase = true))
        ) return

        val pkg = sbn.packageName.lowercase()
        val appLabel = when {
            pkg.contains("whatsapp") -> "WhatsApp"
            pkg.contains("telegram") -> "Messages (SMS)"
            pkg.contains("gm") || pkg.contains("mail") -> "Gmail"
            pkg.contains("slack") -> "Slack"
            pkg.contains("calendar") -> "Calendar"
            pkg.contains("messaging") || pkg.contains("sms") || pkg.contains("mms") || pkg.contains("telecom") || pkg.contains("dialer") -> "Messages (SMS)"
            else -> return // Ignore unrelated noisy background apps unless messaging/mail/calendar
        }

        if (!SessionStore.isAppAllowed(this, appLabel)) return

        // Short dedup window so WhatsApp message previews don't flood twice in 1 second
        val sig = "$appLabel|$title|$text"
        val now = System.currentTimeMillis()
        val prevTs = recentDedup[sig]
        if (prevTs != null && now - prevTs < 1800) return
        recentDedup[sig] = now
        if (recentDedup.size > 100) recentDedup.entries.removeIf { now - it.value > 15000 }

        // Extract real RemoteInput Direct Reply action (works with WhatsApp, SMS, Telegram, Slack, Gmail!)
        val replyAction = findReplyAction(n)
        val canReply = replyAction != null
        if (replyAction != null) {
            replyActions[sbn.key] = ReplyHandle(replyAction.first, replyAction.second, appLabel)
            if (replyActions.size > 80) {
                val oldestKey = replyActions.keys.firstOrNull()
                if (oldestKey != null) replyActions.remove(oldestKey)
            }
        }

        scope.launch {
            // Auto-detect OTP / verification codes strictly when keyword-matched
            val combined = "$title $text"
            val otpKeyword = Regex("\\b(otp|one[- ]time|verification|verify|passcode|security code|login code|auth code|cvv)\\b", RegexOption.IGNORE_CASE)
            if (otpKeyword.containsMatchIn(combined)) {
                val codeMatch = Regex("(?<!\\d)(\\d{4,8})(?!\\d)").find(text)
                    ?: Regex("(?<!\\d)(\\d{4,8})(?!\\d)").find(title)
                if (codeMatch != null) {
                    SynergiApi.sendOtp(host, token, codeMatch.groupValues[1], appLabel, title.ifEmpty { appLabel })
                }
            }
            SynergiApi.sendNotification(
                baseUrl = host,
                token = token,
                app = appLabel,
                title = title.ifEmpty { appLabel },
                body = text.ifEmpty { title },
                notifKey = sbn.key,
                canReply = canReply,
            )
        }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        replyActions.remove(sbn.key)
        if (sbn.key == activeCallKey) {
            activeCallKey = null
            callAnswerAction = null
            callDeclineAction = null
            latestCallerName = null
            latestCallerNumber = null
            val token = SessionStore.getToken(this)
            val host = SessionStore.getHostUrl(this)
            if (!token.isNullOrBlank() && host.isNotBlank()) {
                scope.launch {
                    SynergiApi.sendCallState(host, token, "idle", "", "", SessionStore.getDeviceName(this@SynergiNotificationListener))
                }
            }
        }
    }

    private fun findReplyAction(notification: Notification): Pair<Notification.Action, RemoteInput>? {
        val actions = notification.actions ?: return null
        for (action in actions) {
            val inputs = action.remoteInputs ?: continue
            for (input in inputs) {
                if (input.allowFreeFormInput && !input.resultKey.isNullOrBlank() && action.actionIntent != null) {
                    return action to input
                }
            }
        }
        return null
    }
}

package com.synergishift.companion

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class SynergiNotificationListener : NotificationListenerService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!SessionStore.isNotifSyncEnabled(this)) return
        val token = SessionStore.getToken(this) ?: return
        val host = SessionStore.getHostUrl(this)
        if (host.isBlank() || sbn.packageName == packageName) return

        val extras = sbn.notification.extras
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (title.isEmpty() && text.isEmpty()) return
        // Skip noisy OS screen-recording indicator notifications for our own mirror session
        if (title.contains("SYNERGi Shift", ignoreCase = true) &&
            (title.contains("sharing", ignoreCase = true) || text.contains("sharing", ignoreCase = true))
        ) return

        val pkg = sbn.packageName.lowercase()
        val appLabel = when {
            pkg.contains("whatsapp") -> "WhatsApp"
            pkg.contains("gm") || pkg.contains("mail") -> "Gmail"
            pkg.contains("slack") -> "Slack"
            pkg.contains("messaging") || pkg.contains("sms") || pkg.contains("mms") -> "Messages (SMS)"
            else -> "Messages (SMS)"
        }

        if (!SessionStore.isAppAllowed(this, appLabel)) return

        scope.launch {
            SynergiApi.sendNotification(
                baseUrl = host,
                token = token,
                app = appLabel,
                title = title.ifEmpty { appLabel },
                body = text.ifEmpty { title },
            )
        }
    }
}

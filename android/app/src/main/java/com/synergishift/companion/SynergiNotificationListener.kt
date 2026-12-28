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
        if (sbn.packageName == packageName) return

        val extras = sbn.notification.extras
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (title.isEmpty() && text.isEmpty()) return

        val appLabel = when {
            sbn.packageName.contains("whatsapp") -> "WhatsApp"
            sbn.packageName.contains("gm") || sbn.packageName.contains("mail") -> "Gmail"
            sbn.packageName.contains("calendar") -> "Calendar"
            sbn.packageName.contains("slack") -> "Slack"
            else -> "Messages (SMS)"
        }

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

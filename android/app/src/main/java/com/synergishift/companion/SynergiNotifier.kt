package com.synergishift.companion

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat

/**
 * Unified Android Notification Center hub for SYNERGi Shift.
 * Displays real-time progress bars for active transfers (sending & receiving),
 * batch completion counts (e.g. "5 files sent"), Camera Sharing status,
 * quick control feedback (Flashlight, Sound Mode, App Launch), and connection events.
 * Uses setOnlyAlertOnce(true) so live updates never spam sound or trigger OS silence prompts.
 */
object SynergiNotifier {
    const val CHANNEL_ACTIVITY = "synergi_shift_activity"
    const val CHANNEL_TRANSFER = "synergi_shift_transfers"
    private const val TRANSFER_NOTIF_ID = 2410
    private const val WEBCAM_NOTIF_ID = 2411
    private var eventCounter = 2600

    private var batchTotal = 0
    private var batchDone = 0
    private var batchDirection = "sent"
    private var lastBatchResetMs = 0L

    fun ensureChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_TRANSFER, "SYNERGi Shift File Transfers", NotificationManager.IMPORTANCE_LOW).apply {
                setShowBadge(false)
            }
        )
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_ACTIVITY, "SYNERGi Shift Activity", NotificationManager.IMPORTANCE_DEFAULT).apply {
                setShowBadge(true)
            }
        )
    }

    private fun openAppIntent(ctx: Context): PendingIntent {
        val intent = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        } else PendingIntent.FLAG_UPDATE_CURRENT
        return PendingIntent.getActivity(ctx, 0, intent, flags)
    }

    private fun fmtBytes(bytes: Long): String = when {
        bytes <= 0L -> ""
        bytes >= 1024L * 1024L * 1024L -> String.format("%.2f GB", bytes / (1024.0 * 1024.0 * 1024.0))
        bytes >= 1024L * 1024L -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
        else -> "${(bytes / 1024L).coerceAtLeast(1)} KB"
    }

    fun showTransferProgress(
        ctx: Context,
        direction: String,
        fileName: String,
        transferredBytes: Long,
        totalBytes: Long,
        pct: Int,
        speedMbPs: Int,
    ) {
        runCatching {
            ensureChannels(ctx)
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            val label = if (direction == "receiving") "Receiving" else "Sending"
            val sizePart = if (totalBytes > 0) "${fmtBytes(transferredBytes)} / ${fmtBytes(totalBytes)} • " else ""
            val speedPart = if (speedMbPs > 0) "$speedMbPs MB/s" else ""
            val notif = NotificationCompat.Builder(ctx, CHANNEL_TRANSFER)
                .setSmallIcon(
                    if (direction == "receiving") android.R.drawable.stat_sys_download
                    else android.R.drawable.stat_sys_upload
                )
                .setContentTitle("$label $fileName")
                .setContentText("$sizePart$pct% $speedPart".trim())
                .setProgress(100, pct.coerceIn(0, 100), pct <= 0 && totalBytes <= 0)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(openAppIntent(ctx))
                .build()
            nm.notify(TRANSFER_NOTIF_ID, notif)
        }
    }

    fun showTransferComplete(
        ctx: Context,
        direction: String,
        fileName: String,
        sizeBytes: Long,
        peerName: String,
    ) {
        runCatching {
            ensureChannels(ctx)
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            val now = System.currentTimeMillis()
            if (now - lastBatchResetMs > 30_000L || batchDirection != direction) {
                batchDone = 0
                batchDirection = direction
            }
            lastBatchResetMs = now
            batchDone += 1
            val isRx = direction == "received" || direction == "receiving"
            val verb = if (isRx) "Received" else "Sent"
            val prep = if (isRx) "from" else "to"
            val title = if (batchDone > 1) "$verb $batchDone files $prep $peerName" else "$verb $fileName"
            val text = if (batchDone > 1) "Latest: $fileName (${fmtBytes(sizeBytes)})" else "${fmtBytes(sizeBytes)} • Saved & ready"
            val notif = NotificationCompat.Builder(ctx, CHANNEL_ACTIVITY)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(text)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .setContentIntent(openAppIntent(ctx))
                .build()
            nm.notify(TRANSFER_NOTIF_ID, notif)
        }
    }

    fun showTransferStatus(ctx: Context, title: String, text: String, ongoing: Boolean = false) {
        runCatching {
            ensureChannels(ctx)
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            val notif = NotificationCompat.Builder(ctx, CHANNEL_TRANSFER)
                .setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(ongoing)
                .setOnlyAlertOnce(true)
                .setAutoCancel(!ongoing)
                .setContentIntent(openAppIntent(ctx))
                .build()
            nm.notify(TRANSFER_NOTIF_ID, notif)
        }
    }

    fun showWebcamActive(ctx: Context, pcName: String, active: Boolean) {
        runCatching {
            ensureChannels(ctx)
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            if (!active) {
                nm.cancel(WEBCAM_NOTIF_ID)
                return
            }
            val notif = NotificationCompat.Builder(ctx, CHANNEL_TRANSFER)
                .setSmallIcon(android.R.drawable.presence_video_online)
                .setContentTitle("Camera Sharing Live")
                .setContentText("Streaming phone camera to $pcName")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(openAppIntent(ctx))
                .build()
            nm.notify(WEBCAM_NOTIF_ID, notif)
        }
    }

    fun showActivity(ctx: Context, title: String, text: String) {
        runCatching {
            ensureChannels(ctx)
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            val notif = NotificationCompat.Builder(ctx, CHANNEL_TRANSFER)
                .setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
                .setContentTitle(title)
                .setContentText(text)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .setContentIntent(openAppIntent(ctx))
                .build()
            nm.notify(eventCounter++, notif)
            if (eventCounter > 2612) eventCounter = 2600
        }
    }
}

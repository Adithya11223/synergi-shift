package com.synergishift.companion

import android.content.Context
import android.os.Build
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject

data class PairedComputer(
    val hostUrl: String,
    val name: String,
    val ip: String,
    val lastConnectedMs: Long,
)

data class TransferRecord(
    val id: String,
    val fileName: String,
    val sizeBytes: Long,
    val direction: String, // "sent" | "received"
    val timeLabel: String,
    val status: String, // "Sent" | "Received" | "Failed"
    val localUri: String = "",
    val mime: String = "",
)

data class ActiveTransferState(
    val direction: String, // "sending" | "receiving"
    val fileName: String,
    val transferredBytes: Long,
    val totalBytes: Long,
    val pct: Int,
    val speedMbPs: Int,
    val etaSeconds: Int,
    val status: String, // "active" | "completed" | "error"
)

object TransferTracker {
    private val _active = MutableStateFlow<ActiveTransferState?>(null)
    val active = _active.asStateFlow()

    private val _history = MutableStateFlow<List<TransferRecord>>(emptyList())
    val history = _history.asStateFlow()

    private var loaded = false

    fun ensureLoaded(ctx: Context) {
        if (loaded) return
        loaded = true
        _history.value = SessionStore.getTransferHistory(ctx)
    }

    fun updateActive(state: ActiveTransferState?) {
        _active.value = state
    }

    fun record(ctx: Context, item: TransferRecord) {
        ensureLoaded(ctx)
        val updated = (listOf(item) + _history.value).take(100)
        _history.value = updated
        SessionStore.saveTransferHistory(ctx, updated)
    }

    fun clearHistory(ctx: Context) {
        loaded = true
        _history.value = emptyList()
        SessionStore.saveTransferHistory(ctx, emptyList())
    }
}

object SessionStore {
    private const val PREFS = "synergi_shift_prefs"
    private const val KEY_DEVICE_ID = "device_uid"
    private const val KEY_HOST = "host_url"
    private const val KEY_TOKEN = "token"
    private const val KEY_DEVICE = "device_name"
    private const val KEY_PC_NAME = "pc_name"
    private const val KEY_PC_ID = "pc_server_id"
    private const val KEY_PC_IP = "pc_ip"
    private const val KEY_PC_TIME = "pc_time"
    private const val KEY_NOTIF_SYNC = "notif_sync"
    private const val KEY_ALLOWED_APPS = "allowed_apps"
    private const val KEY_AUTO_CONNECT = "auto_connect"
    private const val KEY_BG_KEEP_ALIVE = "bg_keep_alive"
    private const val KEY_APP_LOCK = "app_lock"
    private const val KEY_ONBOARDING_DONE = "onboarding_done"
    private const val KEY_HISTORY = "transfer_history_v1"

    val DEFAULT_ALLOWED_APPS = setOf("WhatsApp", "Messages (SMS)", "Gmail")

    fun friendlyDeviceName(ctx: Context? = null): String {
        // 1. ALWAYS prefer the exact name the user set in Android Settings -> About Phone -> Device Name!
        if (ctx != null) {
            val candidates = listOfNotNull(
                runCatching {
                    android.provider.Settings.Global.getString(
                        ctx.contentResolver,
                        android.provider.Settings.Global.DEVICE_NAME
                    )
                }.getOrNull(),
                runCatching {
                    android.provider.Settings.Secure.getString(
                        ctx.contentResolver,
                        "bluetooth_name"
                    )
                }.getOrNull(),
                runCatching {
                    android.provider.Settings.System.getString(
                        ctx.contentResolver,
                        "device_name"
                    )
                }.getOrNull(),
            ).map { it.trim() }.filter { it.isNotEmpty() && !it.equals("null", ignoreCase = true) }

            if (candidates.isNotEmpty()) return candidates.first()
        }

        // 2. Fallback to Manufacturer + Model
        val model = Build.MODEL?.trim().orEmpty()
        val mfg = Build.MANUFACTURER?.trim().orEmpty()
        return when {
            model.isEmpty() -> "Android Phone"
            mfg.isNotEmpty() && !model.lowercase().startsWith(mfg.lowercase()) -> "$mfg $model"
            else -> model
        }
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun getDeviceId(ctx: Context): String {
        val p = prefs(ctx)
        val existing = p.getString(KEY_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) return existing
        val created = "dev-${java.util.UUID.randomUUID().toString().take(12)}"
        p.edit().putString(KEY_DEVICE_ID, created).apply()
        return created
    }

    fun getHostUrl(ctx: Context): String {
        val stored = prefs(ctx).getString(KEY_HOST, "") ?: ""
        return if (stored == "http://192.168.1.42:47820") "" else stored
    }

    fun getToken(ctx: Context): String? = prefs(ctx).getString(KEY_TOKEN, null)

    fun getDeviceName(ctx: Context): String {
        // Always re-read live About Phone name so renaming the phone immediately updates the PC!
        val live = friendlyDeviceName(ctx)
        if (live.isNotBlank() && live != "Android Phone") return live
        val stored = prefs(ctx).getString(KEY_DEVICE, null)
        return if (!stored.isNullOrBlank()) stored else live
    }

    fun getPairedComputer(ctx: Context): PairedComputer? {
        val host = getHostUrl(ctx)
        val name = prefs(ctx).getString(KEY_PC_NAME, null)
        if (host.isBlank() || name.isNullOrBlank()) return null
        val ip = prefs(ctx).getString(KEY_PC_IP, "") ?: ""
        val ts = prefs(ctx).getLong(KEY_PC_TIME, 0L)
        return PairedComputer(hostUrl = host, name = name, ip = ip, lastConnectedMs = ts)
    }

    fun getPairedComputerId(ctx: Context): String? =
        prefs(ctx).getString(KEY_PC_ID, null)?.takeIf { it.isNotBlank() }

    fun saveSession(
        ctx: Context,
        hostUrl: String,
        token: String,
        deviceName: String,
        computerName: String = "Desktop PC",
        computerIp: String = "",
        serverId: String = "",
    ) {
        val cleanHost = hostUrl.trimEnd('/')
        val extractedIp = computerIp.ifBlank {
            try {
                java.net.URI(cleanHost).host.orEmpty()
            } catch (_: Exception) {
                ""
            }
        }
        prefs(ctx).edit()
            .putString(KEY_HOST, cleanHost)
            .putString(KEY_TOKEN, token)
            .putString(KEY_DEVICE, deviceName)
            .putString(KEY_PC_NAME, computerName.ifBlank { "Desktop PC" })
            .putString(KEY_PC_IP, extractedIp)
            .putLong(KEY_PC_TIME, System.currentTimeMillis())
            .apply {
                if (serverId.isNotBlank()) putString(KEY_PC_ID, serverId.trim())
            }
            .apply()
    }

    fun saveHostUrl(ctx: Context, hostUrl: String) {
        prefs(ctx).edit().putString(KEY_HOST, hostUrl.trimEnd('/')).apply()
    }

    fun clearSession(ctx: Context) {
        prefs(ctx).edit().remove(KEY_TOKEN).apply()
    }

    fun forgetPairedComputer(ctx: Context) {
        prefs(ctx).edit()
            .remove(KEY_TOKEN)
            .remove(KEY_HOST)
            .remove(KEY_PC_NAME)
            .remove(KEY_PC_ID)
            .remove(KEY_PC_IP)
            .remove(KEY_PC_TIME)
            .apply()
    }

    fun isNotifSyncEnabled(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_NOTIF_SYNC, true)
    fun setNotifSyncEnabled(ctx: Context, enabled: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_NOTIF_SYNC, enabled).apply()
    }

    fun getAllowedApps(ctx: Context): Set<String> =
        prefs(ctx).getStringSet(KEY_ALLOWED_APPS, DEFAULT_ALLOWED_APPS)?.toSet() ?: DEFAULT_ALLOWED_APPS

    fun setAppAllowed(ctx: Context, appLabel: String, allowed: Boolean) {
        val next = getAllowedApps(ctx).toMutableSet()
        if (allowed) next.add(appLabel) else next.remove(appLabel)
        prefs(ctx).edit().putStringSet(KEY_ALLOWED_APPS, next).apply()
    }

    fun isAppAllowed(ctx: Context, appLabel: String): Boolean = getAllowedApps(ctx).contains(appLabel)

    fun isAutoConnectEnabled(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_AUTO_CONNECT, true)
    fun setAutoConnectEnabled(ctx: Context, enabled: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_AUTO_CONNECT, enabled).apply()
    }

    fun isBgKeepAliveEnabled(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_BG_KEEP_ALIVE, true)
    fun setBgKeepAliveEnabled(ctx: Context, enabled: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_BG_KEEP_ALIVE, enabled).apply()
    }

    fun isAppLockEnabled(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_APP_LOCK, false)
    fun setAppLockEnabled(ctx: Context, enabled: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_APP_LOCK, enabled).apply()
    }

    fun isOnboardingDone(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_ONBOARDING_DONE, false)
    fun setOnboardingDone(ctx: Context, done: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_ONBOARDING_DONE, done).apply()
    }

    fun getTransferHistory(ctx: Context): List<TransferRecord> {
        val raw = prefs(ctx).getString(KEY_HISTORY, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        TransferRecord(
                            id = o.optString("id"),
                            fileName = o.optString("fileName"),
                            sizeBytes = o.optLong("sizeBytes"),
                            direction = o.optString("direction", "sent"),
                            timeLabel = o.optString("timeLabel"),
                            status = o.optString("status", "Sent"),
                            localUri = o.optString("localUri", ""),
                            mime = o.optString("mime", ""),
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveTransferHistory(ctx: Context, items: List<TransferRecord>) {
        val arr = JSONArray()
        for (item in items) {
            arr.put(
                JSONObject()
                    .put("id", item.id)
                    .put("fileName", item.fileName)
                    .put("sizeBytes", item.sizeBytes)
                    .put("direction", item.direction)
                    .put("timeLabel", item.timeLabel)
                    .put("status", item.status)
                    .put("localUri", item.localUri)
                    .put("mime", item.mime)
            )
        }
        prefs(ctx).edit().putString(KEY_HISTORY, arr.toString()).apply()
    }
}

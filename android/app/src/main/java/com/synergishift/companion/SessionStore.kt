package com.synergishift.companion

import android.content.Context
import android.os.Build

object SessionStore {
    private const val PREFS = "synergi_shift_prefs"
    private const val KEY_HOST = "host_url"
    private const val KEY_TOKEN = "token"
    private const val KEY_DEVICE = "device_name"
    private const val KEY_NOTIF_SYNC = "notif_sync"

    fun friendlyDeviceName(): String {
        val profile = DynamicIslandProfiles.resolve()
        if (profile != null) return profile.label
        val model = Build.MODEL?.trim().orEmpty()
        val mfg = Build.MANUFACTURER?.trim().orEmpty()
        return when {
            model.isEmpty() -> "Android Phone"
            mfg.isNotEmpty() && !model.lowercase().startsWith(mfg.lowercase()) -> "$mfg $model"
            else -> model
        }
    }

    fun getHostUrl(ctx: Context): String {
        val stored = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_HOST, "") ?: ""
        return if (stored == "http://192.168.1.42:47820") "" else stored
    }

    fun getToken(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_TOKEN, null)

    fun getDeviceName(ctx: Context): String {
        val stored = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_DEVICE, null)
        // Automatically upgrade raw model codes like "I2401" to friendly name "iQOO 13"
        if (stored.isNullOrBlank() || stored.equals(Build.MODEL, ignoreCase = true)) {
            return friendlyDeviceName()
        }
        return stored
    }

    fun isNotifSyncEnabled(ctx: Context): Boolean =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getBoolean(KEY_NOTIF_SYNC, true)

    fun saveSession(ctx: Context, hostUrl: String, token: String, deviceName: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_HOST, hostUrl.trimEnd('/'))
            .putString(KEY_TOKEN, token)
            .putString(KEY_DEVICE, deviceName)
            .apply()
    }

    fun saveHostUrl(ctx: Context, hostUrl: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_HOST, hostUrl.trimEnd('/'))
            .apply()
    }

    fun setNotifSyncEnabled(ctx: Context, enabled: Boolean) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_NOTIF_SYNC, enabled)
            .apply()
    }

    fun clearSession(ctx: Context) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .remove(KEY_TOKEN)
            .apply()
    }
}

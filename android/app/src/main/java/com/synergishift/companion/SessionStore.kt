package com.synergishift.companion

import android.content.Context

object SessionStore {
    private const val PREFS = "synergi_shift_prefs"
    private const val KEY_HOST = "host_url"
    private const val KEY_TOKEN = "token"
    private const val KEY_DEVICE = "device_name"
    private const val KEY_NOTIF_SYNC = "notif_sync"

    fun getHostUrl(ctx: Context): String =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_HOST, "http://192.168.1.42:47820") ?: "http://192.168.1.42:47820"

    fun getToken(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_TOKEN, null)

    fun getDeviceName(ctx: Context): String =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_DEVICE, android.os.Build.MODEL ?: "Android Phone") ?: "Android Phone"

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

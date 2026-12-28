package com.synergishift.companion

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager

data class BatterySnapshot(val level: Int, val charging: Boolean)

object BatteryHelper {
    fun read(ctx: Context): BatterySnapshot {
        return try {
            val bm = ctx.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
            val cap = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            val intent = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
            val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL
            val fallbackLevel = if (cap in 0..100) {
                cap
            } else {
                val lvl = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
                val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
                if (lvl >= 0 && scale > 0) ((lvl * 100) / scale).coerceIn(0, 100) else 0
            }
            BatterySnapshot(level = fallbackLevel, charging = charging)
        } catch (_: Exception) {
            BatterySnapshot(level = 0, charging = false)
        }
    }
}

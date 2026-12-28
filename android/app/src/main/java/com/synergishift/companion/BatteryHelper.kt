package com.synergishift.companion

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.telephony.CellSignalStrengthLte
import android.telephony.CellSignalStrengthNr
import android.telephony.TelephonyManager

data class BatterySnapshot(
    val level: Int,
    val charging: Boolean,
    val signalBars: Int? = null, // 0..4, null when unavailable
    val networkType: String = "",
)

object BatteryHelper {
    fun read(ctx: Context): BatterySnapshot {
        val (level, charging) = try {
            val bm = ctx.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
            val cap = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            val intent = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
            val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL
            val fallbackLevel = if (cap in 0..100) {
                cap
            } else {
                val lvl = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
                val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
                if (lvl >= 0 && scale > 0) ((lvl * 100) / scale).coerceIn(0, 100) else 0
            }
            fallbackLevel to isCharging
        } catch (_: Exception) {
            0 to false
        }

        val (bars, netType) = readSignal(ctx)
        return BatterySnapshot(
            level = level,
            charging = charging,
            signalBars = bars,
            networkType = netType,
        )
    }

    private fun readSignal(ctx: Context): Pair<Int?, String> {
        var bestBars: Int? = null
        var netLabel = ""

        // 1. Real cellular signal (handles both 5G SA and 5G NSA + 4G LTE on Android 10–15!)
        try {
            val tm = ctx.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
            if (tm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val ss = tm.signalStrength
                if (ss != null) {
                    val lvl = ss.level.coerceIn(0, 4)
                    bestBars = lvl

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val nr = ss.getCellSignalStrengths(CellSignalStrengthNr::class.java).firstOrNull()
                        val lte = ss.getCellSignalStrengths(CellSignalStrengthLte::class.java).firstOrNull()
                        when {
                            nr != null -> {
                                netLabel = "5G"
                                bestBars = nr.level.coerceIn(0, 4).let { if (it == 0 && lvl > 0) lvl else it }
                            }
                            lte != null && bestBars == 0 -> {
                                bestBars = lte.level.coerceIn(0, 4)
                            }
                        }
                    }
                }

                if (netLabel.isEmpty() && tm.simState == TelephonyManager.SIM_STATE_READY) {
                    netLabel = when (tm.dataNetworkType) {
                        TelephonyManager.NETWORK_TYPE_NR -> "5G"
                        TelephonyManager.NETWORK_TYPE_LTE -> "4G"
                        TelephonyManager.NETWORK_TYPE_HSPAP,
                        TelephonyManager.NETWORK_TYPE_HSPA,
                        TelephonyManager.NETWORK_TYPE_UMTS -> "3G"
                        TelephonyManager.NETWORK_TYPE_EDGE,
                        TelephonyManager.NETWORK_TYPE_GPRS -> "2G"
                        else -> ""
                    }
                }

                // Fallback: if 5G NSA is active, many phones report NR in network voice/data type or display info
                if (netLabel == "4G" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && ss != null) {
                    val hasNr = ss.cellSignalStrengths.any { it is CellSignalStrengthNr }
                    if (hasNr) netLabel = "5G"
                }
            }
        } catch (_: Exception) {
            // SecurityException on restricted carrier ROMs — fall back below
        }

        if (bestBars != null && bestBars > 0 && netLabel.isNotEmpty()) {
            return bestBars to netLabel
        }

        // 2. Fallback: live Wi-Fi signal strength (0..4)
        try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            val caps = cm?.getNetworkCapabilities(cm.activeNetwork)
            if (caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true) {
                val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                @Suppress("DEPRECATION")
                val rssi = wm?.connectionInfo?.rssi ?: -100
                val wifiLevel = WifiManager.calculateSignalLevel(rssi, 5).coerceIn(1, 4)
                return (bestBars?.takeIf { it > 0 } ?: wifiLevel) to (netLabel.ifEmpty { "Wi-Fi" })
            }
        } catch (_: Exception) {
        }

        return bestBars to netLabel
    }
}

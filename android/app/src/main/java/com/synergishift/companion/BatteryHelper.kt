package com.synergishift.companion

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.telephony.CellSignalStrengthGsm
import android.telephony.CellSignalStrengthLte
import android.telephony.CellSignalStrengthNr
import android.telephony.CellSignalStrengthWcdma
import android.telephony.SignalStrength
import android.telephony.TelephonyCallback
import android.telephony.TelephonyDisplayInfo
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat

data class BatterySnapshot(
    val level: Int,
    val charging: Boolean,
    val signalBars: Int? = null, // 0..4, null when unavailable
    val networkType: String = "",
)

object BatteryHelper {
    @Volatile
    private var cachedBars: Int? = null

    @Volatile
    private var cachedNetType: String = ""

    @Volatile
    private var liveDisplayNetType: String = ""

    @Volatile
    private var displayInfoRegistered = false

    /**
     * Registers Android 12+ TelephonyDisplayInfo listener so 5G NSA / 5G+ networks
     * (which report NETWORK_TYPE_LTE under dataNetworkType on Jio/Airtel/iQOO 13!)
     * accurately show "5G" matching the phone's own status bar.
     */
    fun startDisplayInfoWatcher(ctx: Context) {
        if (displayInfoRegistered || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        try {
            val tm = ctx.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
            tm.registerTelephonyCallback(
                ContextCompat.getMainExecutor(ctx),
                object : TelephonyCallback(), TelephonyCallback.DisplayInfoListener {
                    override fun onDisplayInfoChanged(info: TelephonyDisplayInfo) {
                        val next = when (info.overrideNetworkType) {
                            TelephonyDisplayInfo.OVERRIDE_NETWORK_TYPE_NR_NSA,
                            TelephonyDisplayInfo.OVERRIDE_NETWORK_TYPE_NR_ADVANCED -> "5G"
                            else -> when (info.networkType) {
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
                        if (next.isNotEmpty()) {
                            liveDisplayNetType = next
                            cachedNetType = next
                        }
                    }
                }
            )
            displayInfoRegistered = true
        } catch (_: Exception) {
            // Permission not granted yet — fallback reads below continue safely
        }
    }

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
        if (bars != null && bars > 0) cachedBars = bars
        if (netType.isNotEmpty()) cachedNetType = netType
        val resolvedNet = liveDisplayNetType.ifEmpty { netType.ifEmpty { cachedNetType } }
        return BatterySnapshot(
            level = level,
            charging = charging,
            signalBars = bars ?: cachedBars,
            networkType = resolvedNet,
        )
    }

    private fun readSignal(ctx: Context): Pair<Int?, String> {
        var bestBars: Int? = null
        var netLabel = ""

        // 1. Real cellular signal (5G SA/NSA + 4G LTE + 3G + 2G)
        try {
            val tm = ctx.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
            if (tm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val ss: SignalStrength? = tm.signalStrength
                if (ss != null) {
                    val overall = ss.level.coerceIn(0, 4)
                    bestBars = overall

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val nrList = ss.getCellSignalStrengths(CellSignalStrengthNr::class.java)
                        val lteList = ss.getCellSignalStrengths(CellSignalStrengthLte::class.java)
                        val wcdmaList = ss.getCellSignalStrengths(CellSignalStrengthWcdma::class.java)
                        val gsmList = ss.getCellSignalStrengths(CellSignalStrengthGsm::class.java)
                        when {
                            nrList.isNotEmpty() -> {
                                netLabel = "5G"
                                val nrLvl = nrList.maxOf { it.level.coerceIn(0, 4) }
                                bestBars = if (nrLvl > 0) nrLvl else overall
                            }
                            lteList.isNotEmpty() -> {
                                netLabel = "4G"
                                val lteLvl = lteList.maxOf { it.level.coerceIn(0, 4) }
                                bestBars = if (lteLvl > 0) lteLvl else overall
                            }
                            wcdmaList.isNotEmpty() -> {
                                netLabel = "3G"
                                val wLvl = wcdmaList.maxOf { it.level.coerceIn(0, 4) }
                                bestBars = if (wLvl > 0) wLvl else overall
                            }
                            gsmList.isNotEmpty() -> {
                                netLabel = "2G"
                                val gLvl = gsmList.maxOf { it.level.coerceIn(0, 4) }
                                bestBars = if (gLvl > 0) gLvl else overall
                            }
                        }
                    }
                }

                // Override label with dataNetworkType if accessible (requires READ_PHONE_STATE on some OEM ROMs)
                if (netLabel.isEmpty() && tm.simState == TelephonyManager.SIM_STATE_READY) {
                    val typeInt = try {
                        tm.dataNetworkType
                    } catch (_: SecurityException) {
                        TelephonyManager.NETWORK_TYPE_UNKNOWN
                    }
                    netLabel = when (typeInt) {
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
            }
        } catch (_: Exception) {
            // Fall back to Wi-Fi bars below
        }

        val finalCellularBars = bestBars
        if (finalCellularBars != null && finalCellularBars > 0 && netLabel.isNotEmpty()) {
            return finalCellularBars to netLabel
        }

        // 2. Fallback: live Wi-Fi signal strength (0..4) when on Wi-Fi or when carrier blocks cellular read
        try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            val caps = cm?.getNetworkCapabilities(cm.activeNetwork)
            if (caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true) {
                val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                @Suppress("DEPRECATION")
                val rssi = wm?.connectionInfo?.rssi ?: -100
                val wifiLevel = WifiManager.calculateSignalLevel(rssi, 5).coerceIn(1, 4)
                val outBars = if (finalCellularBars != null && finalCellularBars > 0) finalCellularBars else wifiLevel
                return outBars to netLabel.ifEmpty { "Wi-Fi" }
            }
        } catch (_: Exception) {
        }

        return finalCellularBars to netLabel
    }
}

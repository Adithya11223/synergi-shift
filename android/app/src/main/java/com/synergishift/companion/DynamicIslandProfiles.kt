package com.synergishift.companion

import android.os.Build

data class CutoutProfile(
    val label: String,
    val widthDp: Float,
    val heightDp: Float,
    val topDp: Float,
    val cornerRadiusDp: Float,
    val holeMm: Float,
    val xOffsetDp: Float = 0f,
)

/**
 * Exact camera-cutout Dynamic Island dimensions for supported Android devices.
 * Returns null on unsupported devices so the app automatically falls back to
 * the standard Android notification progress bar — zero manual settings UI needed.
 */
object DynamicIslandProfiles {
    private val PROFILES: List<Pair<String, CutoutProfile>> = listOf(
        "iqoo 13" to CutoutProfile("iQOO 13", 186f, 34f, 11f, 17f, 4.2f),
        "i2401" to CutoutProfile("iQOO 13", 186f, 34f, 11f, 17f, 4.2f),
        "iqoo 12" to CutoutProfile("iQOO 12", 184f, 34f, 11f, 17f, 4.1f),
        "pixel 9 pro" to CutoutProfile("Pixel 9 Pro", 192f, 36f, 13f, 18f, 4.6f),
        "pixel 9" to CutoutProfile("Pixel 9", 190f, 35f, 12.5f, 17.5f, 4.5f),
        "pixel 8 pro" to CutoutProfile("Pixel 8 Pro", 188f, 35f, 12f, 17.5f, 4.4f),
        "galaxy s25 ultra" to CutoutProfile("Galaxy S25 Ultra", 180f, 32f, 10f, 16f, 3.8f),
        "sm-s938" to CutoutProfile("Galaxy S25 Ultra", 180f, 32f, 10f, 16f, 3.8f),
        "galaxy s24 ultra" to CutoutProfile("Galaxy S24 Ultra", 182f, 32f, 10f, 16f, 3.9f),
        "oneplus 13r" to CutoutProfile("OnePlus 13R", 184f, 34f, 11f, 17f, 4.1f),
        "oneplus 13" to CutoutProfile("OnePlus 13", 184f, 34f, 11f, 17f, 4.1f),
        "oneplus 12" to CutoutProfile("OnePlus 12", 184f, 34f, 11f, 17f, 4.1f),
        "xiaomi 15" to CutoutProfile("Xiaomi 15", 182f, 33f, 10.5f, 16.5f, 4.0f),
        "xiaomi 14" to CutoutProfile("Xiaomi 14", 182f, 33f, 10.5f, 16.5f, 4.0f),
        "realme gt 7 pro" to CutoutProfile("realme GT 7 Pro", 188f, 35f, 11.5f, 17.5f, 4.3f),
        "realme gt 6" to CutoutProfile("realme GT 6", 186f, 34f, 11f, 17f, 4.2f),
        "oppo find x8 pro" to CutoutProfile("OPPO Find X8 Pro", 186f, 34f, 11f, 17f, 4.2f),
        "vivo x200 pro" to CutoutProfile("vivo X200 Pro", 186f, 34f, 11f, 17f, 4.2f),
        "vivo x200" to CutoutProfile("vivo X200", 184f, 33f, 10.5f, 16.5f, 4.1f),
        "honor magic 7 pro" to CutoutProfile("Honor Magic 7 Pro", 196f, 36f, 12f, 18f, 4.6f),
        "nothing phone (2a)" to CutoutProfile("Nothing Phone (2a)", 186f, 34f, 11f, 17f, 4.2f),
    )

    /**
     * Resolves the exact Dynamic Island cutout profile for the current Android device
     * (or an explicit reported device name). Returns null if the phone is not supported.
     */
    fun resolve(reportedName: String? = null): CutoutProfile? {
        val haystack = "${reportedName.orEmpty()} ${Build.MANUFACTURER.orEmpty()} ${Build.MODEL.orEmpty()} ${Build.DEVICE.orEmpty()}".lowercase()
        for ((key, profile) in PROFILES) {
            if (haystack.contains(key)) return profile
        }
        return null
    }
}

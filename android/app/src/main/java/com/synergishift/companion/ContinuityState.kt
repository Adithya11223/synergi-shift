package com.synergishift.companion

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

data class WebcamConfig(
    val camera: String = "back",       // "back" | "front"
    val orientation: String = "landscape", // "auto" | "portrait" | "landscape"
    val resolution: Int = 720,         // 480 | 720 | 1080
    val fps: Int = 30,                 // 30 | 60
    val bitrate: String = "medium",    // "low" | "medium" | "high"
    val mirror: Boolean = false,
)

object WebcamConfigState {
    private val _config = MutableStateFlow(WebcamConfig())
    val config = _config.asStateFlow()

    fun update(next: WebcamConfig) {
        _config.value = next
    }
}

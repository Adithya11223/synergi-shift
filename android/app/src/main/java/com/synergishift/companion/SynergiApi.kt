package com.synergishift.companion

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object SynergiApi {
    data class ApiResult(val ok: Boolean, val body: JSONObject?, val error: String? = null)

    private suspend fun getJson(
        baseUrl: String,
        path: String,
        token: String? = null,
        timeoutMs: Int = 4000,
    ): ApiResult = withContext(Dispatchers.IO) {
        try {
            val conn = (URL("${baseUrl.trimEnd('/')}$path").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = timeoutMs
                readTimeout = timeoutMs
                if (!token.isNullOrBlank()) setRequestProperty("x-synergi-token", token)
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).readText() }.orEmpty()
            val json = if (text.startsWith("{")) JSONObject(text) else null
            conn.disconnect()
            if (code in 200..299) ApiResult(true, json)
            else ApiResult(false, json, json?.optString("error") ?: "HTTP $code")
        } catch (e: Exception) {
            ApiResult(false, null, e.message ?: "Network error")
        }
    }

    private suspend fun postJson(
        baseUrl: String,
        path: String,
        payload: JSONObject,
        token: String? = null,
        readTimeoutMs: Int = 25000,
    ): ApiResult = withContext(Dispatchers.IO) {
        try {
            val bytes = payload.toString().toByteArray(Charsets.UTF_8)
            val conn = (URL("${baseUrl.trimEnd('/')}$path").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = readTimeoutMs
                doOutput = true
                setFixedLengthStreamingMode(bytes.size)
                setRequestProperty("Content-Type", "application/json")
                if (!token.isNullOrBlank()) setRequestProperty("x-synergi-token", token)
            }
            conn.outputStream.use { it.write(bytes) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).readText() }.orEmpty()
            val json = if (text.startsWith("{")) JSONObject(text) else null
            conn.disconnect()
            if (code in 200..299) ApiResult(true, json)
            else ApiResult(false, json, json?.optString("error") ?: "HTTP $code")
        } catch (e: Exception) {
            ApiResult(false, null, e.message ?: "Network error")
        }
    }

    suspend fun ping(baseUrl: String): ApiResult = getJson(baseUrl, "/api/ping", timeoutMs = 2500)

    suspend fun checkSession(baseUrl: String, token: String): ApiResult =
        getJson(baseUrl, "/api/session", token = token, timeoutMs = 3500)

    suspend fun pair(
        baseUrl: String,
        pin: String,
        deviceName: String,
        deviceId: String = "",
        battery: Int? = null,
        charging: Boolean = false,
        signalBars: Int = 0,
        networkType: String = "Mobile",
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/pair",
            JSONObject()
                .put("pin", pin.filter { it.isDigit() })
                .put("deviceName", deviceName)
                .put("deviceModel", android.os.Build.MODEL.orEmpty())
                .put("manufacturer", android.os.Build.MANUFACTURER.orEmpty())
                .put("deviceId", deviceId)
                .put("filePort", PhoneFileServer.DEFAULT_PORT)
                .put("signalBars", signalBars.coerceIn(0, 4))
                .put("networkType", networkType)
                .apply {
                    if (battery != null && battery in 0..100) put("battery", battery)
                    put("charging", charging)
                },
        )

    suspend fun reconnect(
        baseUrl: String,
        deviceId: String,
        deviceName: String,
        battery: Int? = null,
        charging: Boolean = false,
        signalBars: Int = 0,
        networkType: String = "Mobile",
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/reconnect",
            JSONObject()
                .put("deviceId", deviceId)
                .put("deviceName", deviceName)
                .put("deviceModel", android.os.Build.MODEL.orEmpty())
                .put("manufacturer", android.os.Build.MANUFACTURER.orEmpty())
                .put("filePort", PhoneFileServer.DEFAULT_PORT)
                .put("signalBars", signalBars.coerceIn(0, 4))
                .put("networkType", networkType)
                .apply {
                    if (battery != null && battery in 0..100) put("battery", battery)
                    put("charging", charging)
                },
        )

    suspend fun reportBattery(
        baseUrl: String,
        token: String,
        level: Int,
        charging: Boolean,
        signalBars: Int = 0,
        networkType: String = "Mobile",
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/battery",
            JSONObject()
                .put("battery", level.coerceIn(0, 100))
                .put("charging", charging)
                .put("signalBars", signalBars.coerceIn(0, 4))
                .put("networkType", networkType),
            token,
            readTimeoutMs = 4000,
        )

    suspend fun registerFilePort(baseUrl: String, token: String, filePort: Int): ApiResult =
        postJson(
            baseUrl,
            "/api/phone-ready",
            JSONObject().put("filePort", filePort),
            token,
            readTimeoutMs = 4000,
        )

    suspend fun unpair(baseUrl: String, token: String): ApiResult =
        postJson(baseUrl, "/api/unpair", JSONObject(), token, readTimeoutMs = 3000)

    suspend fun sendClipboard(baseUrl: String, token: String, content: String): ApiResult =
        postJson(baseUrl, "/api/clipboard", JSONObject().put("content", content), token)

    suspend fun sendNote(baseUrl: String, token: String, title: String, body: String): ApiResult =
        postJson(baseUrl, "/api/note", JSONObject().put("title", title).put("body", body), token)

    suspend fun sendNotification(
        baseUrl: String,
        token: String,
        app: String,
        title: String,
        body: String,
        notifKey: String = "",
        canReply: Boolean = false,
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/notification",
            JSONObject()
                .put("app", app)
                .put("title", title)
                .put("body", body)
                .put("notifKey", notifKey)
                .put("canReply", canReply),
            token,
        )

    suspend fun reportMirrorStatus(
        baseUrl: String,
        token: String,
        width: Int,
        height: Int,
        targetFps: Int,
        quality: String,
        audioMode: String,
        audioCapturing: Boolean,
        audioError: String = "",
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/mirror-status",
            JSONObject()
                .put("width", width)
                .put("height", height)
                .put("targetFps", targetFps)
                .put("quality", quality)
                .put("audioMode", audioMode)
                .put("audioCapturing", audioCapturing)
                .put("audioError", audioError),
            token,
            readTimeoutMs = 4000,
        )

    suspend fun sendRemote(baseUrl: String, token: String, payload: JSONObject): ApiResult =
        postJson(baseUrl, "/api/remote", payload, token, readTimeoutMs = 4000)

    suspend fun reportTransferProgress(
        baseUrl: String,
        token: String,
        direction: String,
        fileName: String,
        pct: Int,
        speedMbPs: Int,
        status: String,
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/transfer/progress",
            JSONObject()
                .put("direction", direction)
                .put("fileName", fileName)
                .put("pct", pct)
                .put("speedMbPs", speedMbPs)
                .put("status", status),
            token,
            readTimeoutMs = 4000,
        )

    /**
     * Ultra-low-latency raw binary JPEG upload (no Base64, no JSON overhead).
     */
    suspend fun sendStreamFrameRaw(
        baseUrl: String,
        token: String,
        channel: String,
        jpegBytes: ByteArray,
        width: Int,
        height: Int,
    ): ApiResult = withContext(Dispatchers.IO) {
        try {
            val url = URL("${baseUrl.trimEnd('/')}/api/stream/raw?channel=$channel&w=$width&h=$height")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 2500
                readTimeout = 2500
                doOutput = true
                setFixedLengthStreamingMode(jpegBytes.size)
                setRequestProperty("Content-Type", "image/jpeg")
                setRequestProperty("Connection", "keep-alive")
                setRequestProperty("x-synergi-token", token)
            }
            conn.outputStream.use { it.write(jpegBytes) }
            val code = conn.responseCode
            conn.inputStream?.close()
            conn.disconnect()
            if (code in 200..299) ApiResult(true, null)
            else ApiResult(false, null, "HTTP $code")
        } catch (e: Exception) {
            ApiResult(false, null, e.message ?: "Stream error")
        }
    }

    suspend fun sendStreamFrame(
        baseUrl: String,
        token: String,
        channel: String,
        jpegBytes: ByteArray,
        width: Int,
        height: Int,
        deviceName: String,
    ): ApiResult = withContext(Dispatchers.IO) {
        val b64 = Base64.encodeToString(jpegBytes, Base64.NO_WRAP)
        val payload = JSONObject()
            .put("channel", channel)
            .put("dataUrl", "data:image/jpeg;base64,$b64")
            .put("width", width)
            .put("height", height)
            .put("deviceName", deviceName)
        postJson(baseUrl, "/api/stream/frame", payload, token, readTimeoutMs = 4000)
    }

    suspend fun stopStream(baseUrl: String, token: String, channel: String): ApiResult =
        postJson(baseUrl, "/api/stream/stop", JSONObject().put("channel", channel), token, readTimeoutMs = 3000)

    /**
     * Real chunked byte-by-byte upload progress (no fake percentages).
     */
    suspend fun uploadFile(
        baseUrl: String,
        token: String,
        name: String,
        mime: String,
        bytes: ByteArray,
        onProgress: (sentBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit = { _, _, _, _, _ -> },
    ): ApiResult = withContext(Dispatchers.IO) {
        val startMs = System.currentTimeMillis()
        try {
            val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
            val dataUrl = "data:$mime;base64,$b64"
            val payloadBytes = JSONObject()
                .put("name", name)
                .put("mime", mime)
                .put("sizeBytes", bytes.size)
                .put("dataUrl", dataUrl)
                .toString()
                .toByteArray(Charsets.UTF_8)

            val totalPayload = payloadBytes.size.toLong().coerceAtLeast(1L)
            val totalOrig = bytes.size.toLong().coerceAtLeast(1L)

            val conn = (URL("${baseUrl.trimEnd('/')}/api/file").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = 45000
                doOutput = true
                setFixedLengthStreamingMode(payloadBytes.size)
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("x-synergi-token", token)
            }

            var written = 0L
            var lastEmitMs = 0L
            val chunkSize = 32 * 1024
            conn.outputStream.use { os ->
                var offset = 0
                while (offset < payloadBytes.size) {
                    val len = minOf(chunkSize, payloadBytes.size - offset)
                    os.write(payloadBytes, offset, len)
                    offset += len
                    written += len
                    val now = System.currentTimeMillis()
                    if (now - lastEmitMs > 90 || offset >= payloadBytes.size) {
                        lastEmitMs = now
                        val elapsedSec = ((now - startMs).coerceAtLeast(120)) / 1000.0
                        val origSent = ((written.toDouble() / totalPayload) * totalOrig).toLong().coerceAtMost(totalOrig)
                        val pct = ((written * 100) / totalPayload).toInt().coerceIn(1, 99)
                        val speed = ((origSent / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                        val remBytes = (totalOrig - origSent).coerceAtLeast(0L)
                        val eta = if (speed > 0) (remBytes / (speed * 1024.0 * 1024.0)).toInt() else 0
                        onProgress(origSent, totalOrig, pct, speed, eta)
                    }
                }
                os.flush()
            }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).readText() }.orEmpty()
            val json = if (text.startsWith("{")) JSONObject(text) else null
            conn.disconnect()

            if (code in 200..299) {
                val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(120)) / 1000.0
                val finalSpeed = ((totalOrig / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                onProgress(totalOrig, totalOrig, 100, finalSpeed, 0)
                ApiResult(true, json)
            } else {
                ApiResult(false, json, json?.optString("error") ?: "HTTP $code")
            }
        } catch (e: Exception) {
            ApiResult(false, null, e.message ?: "Upload failed")
        }
    }

    suspend fun downloadFile(
        baseUrl: String,
        token: String,
        downloadUrl: String,
        onProgress: (gotBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit = { _, _, _, _, _ -> },
    ): ByteArray? = withContext(Dispatchers.IO) {
        val startMs = System.currentTimeMillis()
        try {
            val fullUrl = if (downloadUrl.startsWith("http")) downloadUrl else "${baseUrl.trimEnd('/')}$downloadUrl"
            val conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 45000
                setRequestProperty("x-synergi-token", token)
            }
            if (conn.responseCode !in 200..299) {
                conn.disconnect()
                return@withContext null
            }
            val total = conn.contentLengthLong.coerceAtLeast(1L)
            val out = ByteArrayOutputStream()
            val buf = ByteArray(16 * 1024)
            var got = 0L
            var lastEmit = 0L
            conn.inputStream.use { ins ->
                while (true) {
                    val read = ins.read(buf)
                    if (read <= 0) break
                    out.write(buf, 0, read)
                    got += read
                    val now = System.currentTimeMillis()
                    if (now - lastEmit > 120 || got >= total) {
                        lastEmit = now
                        val elapsedSec = ((now - startMs).coerceAtLeast(120)) / 1000.0
                        val pct = ((got * 100) / total).toInt().coerceIn(1, 99)
                        val speed = ((got / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                        val eta = if (speed > 0) ((total - got).coerceAtLeast(0L) / (speed * 1024.0 * 1024.0)).toInt() else 0
                        onProgress(got, total, pct, speed, eta)
                    }
                }
            }
            conn.disconnect()
            val bytes = out.toByteArray()
            val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(120)) / 1000.0
            val finalSpeed = ((bytes.size / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
            onProgress(bytes.size.toLong(), bytes.size.toLong(), 100, finalSpeed, 0)
            bytes
        } catch (_: Exception) {
            null
        }
    }
}

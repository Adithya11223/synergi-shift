package com.synergishift.companion

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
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

    suspend fun heartbeat(baseUrl: String, token: String): ApiResult =
        postJson(baseUrl, "/api/heartbeat", JSONObject(), token, readTimeoutMs = 3500)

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

    suspend fun sendNote(
        baseUrl: String,
        token: String,
        title: String,
        body: String,
        noteId: String = "",
        silent: Boolean = false,
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/note",
            JSONObject()
                .put("title", title)
                .put("body", body)
                .put("noteId", noteId)
                .put("silent", silent),
            token,
        )

    suspend fun sendCallState(
        baseUrl: String,
        token: String,
        state: String,
        caller: String,
        number: String,
        deviceName: String,
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/call-state",
            JSONObject()
                .put("state", state)
                .put("caller", caller)
                .put("number", number)
                .put("deviceName", deviceName),
            token,
            readTimeoutMs = 4000,
        )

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

    suspend fun sendOtp(baseUrl: String, token: String, code: String, app: String, title: String): ApiResult =
        postJson(
            baseUrl,
            "/api/otp",
            JSONObject().put("code", code).put("app", app).put("title", title),
            token,
            readTimeoutMs = 4000,
        )

    suspend fun sendOpenUrl(baseUrl: String, token: String, url: String): ApiResult =
        postJson(baseUrl, "/api/open-url", JSONObject().put("url", url), token, readTimeoutMs = 4000)

    suspend fun getPcStats(baseUrl: String, token: String): ApiResult =
        getJson(baseUrl, "/api/pc-stats", token = token, timeoutMs = 4000)

    suspend fun sendPcPower(baseUrl: String, token: String, action: String): ApiResult =
        postJson(baseUrl, "/api/pc-power", JSONObject().put("action", action), token, readTimeoutMs = 4000)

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
     * Real chunked byte-by-byte upload progress (no fake percentages) with
     * automatic retry on transient Wi-Fi / screen-lock drops so transfers continue.
     */
    suspend fun uploadFile(
        baseUrl: String,
        token: String,
        name: String,
        mime: String,
        bytes: ByteArray,
        onProgress: (sentBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit = { _, _, _, _, _ -> },
    ): ApiResult = withContext(Dispatchers.IO) {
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
        var lastError = "Upload failed"

        for (attempt in 1..3) {
            val startMs = System.currentTimeMillis()
            var conn: HttpURLConnection? = null
            try {
                conn = (URL("${baseUrl.trimEnd('/')}/api/file").openConnection() as HttpURLConnection).apply {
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

                if (code in 200..299) {
                    val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(120)) / 1000.0
                    val finalSpeed = ((totalOrig / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                    onProgress(totalOrig, totalOrig, 100, finalSpeed, 0)
                    return@withContext ApiResult(true, json)
                } else {
                    lastError = json?.optString("error") ?: "HTTP $code"
                    if (code == 400 || code == 403 || code == 413) {
                        return@withContext ApiResult(false, json, lastError)
                    }
                }
            } catch (e: Exception) {
                lastError = e.message ?: "Upload failed"
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
            }
            if (attempt < 3) delay(800L * attempt)
        }
        ApiResult(false, null, lastError)
    }

    /**
     * Streams any file (1 KB → 100 GB+) directly from Android ContentResolver -> TCP socket
     * using raw binary (ZERO Base64, ZERO RAM, 512 KB high-speed buffer!).
     */
    suspend fun uploadFileStream(
        baseUrl: String,
        token: String,
        resolver: android.content.ContentResolver,
        uri: android.net.Uri,
        name: String,
        mime: String,
        fileSize: Long,
        onProgress: (sentBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit = { _, _, _, _, _ -> },
    ): ApiResult = withContext(Dispatchers.IO) {
        val encName = java.net.URLEncoder.encode(name, "UTF-8")
        val encMime = java.net.URLEncoder.encode(mime, "UTF-8")
        val url = URL("${baseUrl.trimEnd('/')}/api/file/raw?name=$encName&mime=$encMime&size=$fileSize")
        val startMs = System.currentTimeMillis()
        var conn: HttpURLConnection? = null
        try {
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = 120000
                doOutput = true
                setRequestProperty("Content-Type", "application/octet-stream")
                setRequestProperty("x-synergi-token", token)
                if (fileSize > 0) setFixedLengthStreamingMode(fileSize)
                else setChunkedStreamingMode(512 * 1024)
            }

            val total = fileSize.coerceAtLeast(1L)
            val buf = ByteArray(512 * 1024)
            var sent = 0L
            var lastEmit = 0L
            resolver.openInputStream(uri)?.use { ins ->
                conn.outputStream.use { os ->
                    while (true) {
                        val read = ins.read(buf)
                        if (read <= 0) break
                        os.write(buf, 0, read)
                        sent += read
                        val now = System.currentTimeMillis()
                        if (now - lastEmit > 160 || sent >= total) {
                            lastEmit = now
                            val elapsedSec = ((now - startMs).coerceAtLeast(120)) / 1000.0
                            val pct = ((sent * 100) / total).toInt().coerceIn(0, 99)
                            val speed = ((sent / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                            val eta = if (speed > 0 && fileSize > 0) ((total - sent).coerceAtLeast(0L) / (speed * 1024.0 * 1024.0)).toInt() else 0
                            onProgress(sent, total, pct, speed, eta)
                        }
                    }
                    os.flush()
                }
            } ?: return@withContext ApiResult(false, null, "Could not open file stream")

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).readText() }.orEmpty()
            val json = if (text.startsWith("{")) JSONObject(text) else null
            if (code in 200..299) {
                val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(120)) / 1000.0
                val finalSpeed = ((sent / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                onProgress(sent, sent, 100, finalSpeed, 0)
                ApiResult(true, json)
            } else {
                ApiResult(false, json, json?.optString("error") ?: "HTTP $code")
            }
        } catch (e: Exception) {
            ApiResult(false, null, e.message ?: "Stream upload failed")
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    /**
     * Streams any file (including 3 GB – 100 GB movies!) directly to disk using:
     * - 4 parallel striped HTTP Range TCP connections for files >= 20 MB (saturates 100% Wi-Fi 6 / Hotspot / USB!)
     * - Fast 512 KB buffered single stream for small files < 20 MB
     * - Live Pause / Resume / Cancel support!
     */
    suspend fun downloadFileToFile(
        baseUrl: String,
        token: String,
        downloadUrl: String,
        expectedBytes: Long,
        destFile: java.io.File,
        shouldStop: () -> String = { "active" },
        onProgress: (gotBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit = { _, _, _, _, _ -> },
    ): String = withContext(Dispatchers.IO) {
        val fullUrl = if (downloadUrl.startsWith("http")) downloadUrl else "${baseUrl.trimEnd('/')}$downloadUrl"
        destFile.parentFile?.mkdirs()

        // Fast 4-stream parallel striped download for large fresh files (>= 20 MB)
        if (expectedBytes >= 20L * 1024L * 1024L && (!destFile.exists() || destFile.length() == 0L)) {
            val parallelRes = downloadParallel4(fullUrl, token, expectedBytes, destFile, shouldStop, onProgress)
            if (parallelRes == "completed" || parallelRes == "paused" || parallelRes == "cancelled") {
                return@withContext parallelRes
            }
        }

        // Single-stream HTTP Range resume path (used for <20 MB files or resuming paused downloads)
        for (attempt in 1..5) {
            val ctlBefore = shouldStop()
            if (ctlBefore == "paused" || ctlBefore == "cancelled") return@withContext ctlBefore
            val alreadyGot = if (destFile.exists()) destFile.length() else 0L
            if (expectedBytes > 0 && alreadyGot >= expectedBytes) {
                onProgress(alreadyGot, expectedBytes, 100, 0, 0)
                return@withContext "completed"
            }
            val startMs = System.currentTimeMillis()
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 30000
                    setRequestProperty("x-synergi-token", token)
                    if (alreadyGot > 0) setRequestProperty("Range", "bytes=$alreadyGot-")
                }
                val code = conn.responseCode
                if (code == 404 || code == 403) return@withContext "error"
                if (code !in 200..299 && code != 206) {
                    if (attempt < 5) delay(1000L * attempt)
                    continue
                }

                val resumeAllowed = code == 206 && alreadyGot > 0
                var got = if (resumeAllowed) alreadyGot else 0L
                val total = when {
                    expectedBytes > 0 -> expectedBytes
                    resumeAllowed && conn.contentLengthLong > 0 -> alreadyGot + conn.contentLengthLong
                    conn.contentLengthLong > 0 -> conn.contentLengthLong
                    else -> 1L
                }

                val buf = ByteArray(512 * 1024)
                var gotThisAttempt = 0L
                var lastEmit = 0L

                java.io.FileOutputStream(destFile, resumeAllowed).use { fos ->
                    conn.inputStream.use { ins ->
                        while (true) {
                            val ctl = shouldStop()
                            if (ctl == "paused" || ctl == "cancelled") {
                                fos.flush()
                                return@withContext ctl
                            }
                            val read = ins.read(buf)
                            if (read <= 0) break
                            fos.write(buf, 0, read)
                            got += read
                            gotThisAttempt += read
                            val now = System.currentTimeMillis()
                            if (now - lastEmit > 160 || got >= total) {
                                lastEmit = now
                                val elapsedSec = ((now - startMs).coerceAtLeast(120)) / 1000.0
                                val pct = ((got * 100) / total).toInt().coerceIn(0, 99)
                                val speed = ((gotThisAttempt / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                                val rem = (total - got).coerceAtLeast(0L)
                                val eta = if (speed > 0) (rem / (speed * 1024.0 * 1024.0)).toInt() else 0
                                onProgress(got, total, pct, speed, eta)
                            }
                        }
                    }
                    fos.flush()
                }

                if (expectedBytes <= 0 || got >= expectedBytes) {
                    val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(120)) / 1000.0
                    val finalSpeed = ((gotThisAttempt / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                    onProgress(got, if (expectedBytes > 0) expectedBytes else got, 100, finalSpeed, 0)
                    return@withContext "completed"
                }
            } catch (_: Exception) {
                val ctl = shouldStop()
                if (ctl == "paused" || ctl == "cancelled") return@withContext ctl
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
            }
            if (attempt < 5) delay(1000L * attempt)
        }
        "error"
    }

    private suspend fun downloadParallel4(
        fullUrl: String,
        token: String,
        totalBytes: Long,
        destFile: java.io.File,
        shouldStop: () -> String,
        onProgress: (gotBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit,
    ): String = withContext(Dispatchers.IO) {
        val streams = 4
        val chunkSize = totalBytes / streams
        val totalDone = java.util.concurrent.atomic.AtomicLong(0L)
        val lastEmit = java.util.concurrent.atomic.AtomicLong(0L)
        val startedMs = System.currentTimeMillis()
        val failed = java.util.concurrent.atomic.AtomicBoolean(false)

        try {
            java.io.RandomAccessFile(destFile, "rw").use { it.setLength(totalBytes) }
        } catch (_: Exception) {
            return@withContext "error"
        }

        coroutineScope {
            val jobs = (0 until streams).map { idx ->
                val rangeStart = idx * chunkSize
                val rangeEnd = if (idx == streams - 1) totalBytes - 1L else (rangeStart + chunkSize - 1L)
                async(Dispatchers.IO) {
                    var pos = rangeStart
                    var conn: HttpURLConnection? = null
                    try {
                        java.io.RandomAccessFile(destFile, "rw").use { raf ->
                            raf.seek(pos)
                            conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                                requestMethod = "GET"
                                connectTimeout = 8000
                                readTimeout = 30000
                                setRequestProperty("x-synergi-token", token)
                                setRequestProperty("Range", "bytes=$rangeStart-$rangeEnd")
                            }
                            if (conn!!.responseCode != 206) {
                                failed.set(true)
                                return@async
                            }
                            val buf = ByteArray(512 * 1024)
                            conn!!.inputStream.use { ins ->
                                while (pos <= rangeEnd) {
                                    val ctl = shouldStop()
                                    if (ctl == "paused" || ctl == "cancelled") return@async
                                    val toRead = minOf(buf.size.toLong(), rangeEnd - pos + 1L).toInt()
                                    val read = ins.read(buf, 0, toRead)
                                    if (read <= 0) break
                                    raf.write(buf, 0, read)
                                    pos += read
                                    val cur = totalDone.addAndGet(read.toLong())
                                    val now = System.currentTimeMillis()
                                    val prevEmit = lastEmit.get()
                                    if ((now - prevEmit > 180 || cur >= totalBytes) && lastEmit.compareAndSet(prevEmit, now)) {
                                        val elapsedSec = ((now - startedMs).coerceAtLeast(120)) / 1000.0
                                        val pct = ((cur * 100) / totalBytes).toInt().coerceIn(0, 99)
                                        val speed = ((cur / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                                        val rem = (totalBytes - cur).coerceAtLeast(0L)
                                        val eta = if (speed > 0) (rem / (speed * 1024.0 * 1024.0)).toInt() else 0
                                        onProgress(cur, totalBytes, pct, speed, eta)
                                    }
                                }
                            }
                        }
                        if (pos <= rangeEnd && shouldStop() == "active") failed.set(true)
                    } catch (_: Exception) {
                        if (shouldStop() == "active") failed.set(true)
                    } finally {
                        try { conn?.disconnect() } catch (_: Exception) {}
                    }
                }
            }
            jobs.forEach { it.await() }
        }

        val ctlFinal = shouldStop()
        if (ctlFinal == "paused" || ctlFinal == "cancelled") return@withContext ctlFinal
        if (failed.get()) {
            try { destFile.delete() } catch (_: Exception) {}
            return@withContext "error"
        }
        val elapsedSec = ((System.currentTimeMillis() - startedMs).coerceAtLeast(120)) / 1000.0
        val finalSpeed = ((totalBytes / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
        onProgress(totalBytes, totalBytes, 100, finalSpeed, 0)
        "completed"
    }

    suspend fun downloadFile(
        baseUrl: String,
        token: String,
        downloadUrl: String,
        onProgress: (gotBytes: Long, totalBytes: Long, pct: Int, speedMbPs: Int, etaSec: Int) -> Unit = { _, _, _, _, _ -> },
    ): ByteArray? = withContext(Dispatchers.IO) {
        val fullUrl = if (downloadUrl.startsWith("http")) downloadUrl else "${baseUrl.trimEnd('/')}$downloadUrl"
        for (attempt in 1..3) {
            val startMs = System.currentTimeMillis()
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 45000
                    setRequestProperty("x-synergi-token", token)
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    if (code == 404 || code == 403) return@withContext null
                } else {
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
                    val bytes = out.toByteArray()
                    val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(120)) / 1000.0
                    val finalSpeed = ((bytes.size / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
                    onProgress(bytes.size.toLong(), bytes.size.toLong(), 100, finalSpeed, 0)
                    return@withContext bytes
                }
            } catch (_: Exception) {
                // Retry on transient socket drop / screen sleep
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
            }
            if (attempt < 3) delay(800L * attempt)
        }
        null
    }
}

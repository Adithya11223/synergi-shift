package com.synergishift.companion

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object SynergiApi {
    data class ApiResult(val ok: Boolean, val body: JSONObject?, val error: String? = null)

    private suspend fun postJson(
        baseUrl: String,
        path: String,
        payload: JSONObject,
        token: String? = null,
    ): ApiResult = withContext(Dispatchers.IO) {
        try {
            val conn = (URL("${baseUrl.trimEnd('/')}$path").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = 20000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                if (!token.isNullOrBlank()) setRequestProperty("x-synergi-token", token)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(payload.toString())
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

    suspend fun pair(baseUrl: String, pin: String, deviceName: String): ApiResult =
        postJson(
            baseUrl,
            "/api/pair",
            JSONObject()
                .put("pin", pin.filter { it.isDigit() })
                .put("deviceName", deviceName),
        )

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
    ): ApiResult =
        postJson(
            baseUrl,
            "/api/notification",
            JSONObject().put("app", app).put("title", title).put("body", body),
            token,
        )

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
        )

    suspend fun uploadFile(
        baseUrl: String,
        token: String,
        name: String,
        mime: String,
        bytes: ByteArray,
        onProgress: (pct: Int, speedMbPs: Int) -> Unit = { _, _ -> },
    ): ApiResult = withContext(Dispatchers.IO) {
        val startMs = System.currentTimeMillis()
        onProgress(8, 24)
        val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
        val dataUrl = "data:$mime;base64,$b64"
        onProgress(55, 96)
        val res = postJson(
            baseUrl,
            "/api/file",
            JSONObject()
                .put("name", name)
                .put("mime", mime)
                .put("sizeBytes", bytes.size)
                .put("dataUrl", dataUrl),
            token,
        )
        val elapsedSec = ((System.currentTimeMillis() - startMs).coerceAtLeast(100)) / 1000.0
        val speed = ((bytes.size / (1024.0 * 1024.0)) / elapsedSec).toInt().coerceAtLeast(1)
        if (res.ok) onProgress(100, speed)
        res
    }
}

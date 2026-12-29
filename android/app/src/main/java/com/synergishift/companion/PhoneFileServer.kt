package com.synergishift.companion

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.ThumbnailUtils
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.provider.MediaStore
import android.util.Size
import android.webkit.MimeTypeMap
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.util.concurrent.Executors

/**
 * Lightweight authenticated HTTP/1.1 file server running directly on the Android phone
 * (port 47821). Gives SYNERGi Shift Desktop real vivo-Office-Kit-style access to:
 *  - Recent files, Images, Videos, Audio, Documents (via MediaStore)
 *  - WhatsApp Media, Telegram Media, & Phone Storage folder browser
 *  - Real JPEG thumbnails & full-size streaming downloads (no Base64 / 35 MB limit!)
 *  - Instant PC -> Phone uploads saved straight into Downloads/SYNERGi Shift/
 *
 * Protected by the active session token (`x-synergi-token` header or `?token=` query).
 */
class PhoneFileServer(private val ctx: Context, val port: Int = DEFAULT_PORT) {
    companion object {
        const val DEFAULT_PORT = 47821

        private val _isRunning = MutableStateFlow(false)
        val isRunning = _isRunning.asStateFlow()

        private val _lastError = MutableStateFlow<String?>(null)
        val lastError = _lastError.asStateFlow()
    }

    @Volatile
    private var running = false
    private var serverSocket: ServerSocket? = null
    private val pool = Executors.newCachedThreadPool()

    fun start() {
        if (running) return
        running = true
        pool.execute {
            try {
                val ss = ServerSocket().apply {
                    reuseAddress = true
                    bind(InetSocketAddress(InetAddress.getByName("0.0.0.0"), port), 64)
                }
                serverSocket = ss
                _isRunning.value = true
                _lastError.value = null
                while (running) {
                    val client = try {
                        ss.accept()
                    } catch (_: Exception) {
                        break
                    }
                    pool.execute { handleClient(client) }
                }
            } catch (e: Exception) {
                _lastError.value = e.message ?: "Could not bind port $port"
                running = false
            } finally {
                _isRunning.value = false
            }
        }
    }

    fun stop() {
        running = false
        _isRunning.value = false
        try {
            serverSocket?.close()
        } catch (_: Exception) {
        }
        serverSocket = null
    }

    private fun handleClient(socket: Socket) {
        socket.soTimeout = 30000
        try {
            val ins = BufferedInputStream(socket.getInputStream())
            val out = BufferedOutputStream(socket.getOutputStream())

            val requestLine = readLine(ins) ?: return
            val parts = requestLine.split(" ")
            if (parts.size < 2) return
            val method = parts[0].uppercase()
            val rawTarget = parts[1]

            val headers = HashMap<String, String>()
            while (true) {
                val line = readLine(ins) ?: break
                if (line.isEmpty()) break
                val colon = line.indexOf(':')
                if (colon > 0) {
                    headers[line.substring(0, colon).trim().lowercase()] = line.substring(colon + 1).trim()
                }
            }

            val qIdx = rawTarget.indexOf('?')
            val path = if (qIdx >= 0) rawTarget.substring(0, qIdx) else rawTarget
            val query = parseQuery(if (qIdx >= 0) rawTarget.substring(qIdx + 1) else "")

            val expectedToken = SessionStore.getToken(ctx)
            val providedToken = headers["x-synergi-token"] ?: query["token"].orEmpty()
            if (expectedToken.isNullOrBlank() || providedToken != expectedToken) {
                writeJson(out, 401, JSONObject().put("error", "Unauthorized"))
                return
            }

            when {
                method == "GET" && path == "/ping" -> {
                    writeJson(out, 200, JSONObject().put("ok", true).put("port", port))
                }
                method == "GET" && path == "/summary" -> {
                    writeJson(out, 200, buildSummary())
                }
                method == "GET" && path == "/list" -> {
                    val category = query["category"] ?: "recent"
                    val subPath = query["path"].orEmpty()
                    val q = query["q"].orEmpty().trim().lowercase()
                    val limit = (query["limit"]?.toIntOrNull() ?: 120).coerceIn(1, 500)
                    val offset = (query["offset"]?.toIntOrNull() ?: 0).coerceAtLeast(0)
                    writeJson(out, 200, listCategory(category, subPath, q, limit, offset))
                }
                method == "GET" && path == "/thumb" -> {
                    serveThumb(out, query)
                }
                method == "GET" && path == "/file" -> {
                    serveFile(out, query)
                }
                method == "POST" && path == "/upload" -> {
                    val name = query["name"] ?: "shared_${System.currentTimeMillis()}"
                    val mime = query["mime"] ?: guessMime(name)
                    val contentLength = headers["content-length"]?.toLongOrNull() ?: -1L
                    handleUpload(ins, out, name, mime, contentLength)
                }
                else -> {
                    writeJson(out, 404, JSONObject().put("error", "Not found"))
                }
            }
        } catch (_: Exception) {
        } finally {
            try {
                socket.close()
            } catch (_: Exception) {
            }
        }
    }

    private fun buildSummary(): JSONObject {
        val extRoot = Environment.getExternalStorageDirectory()
        val stat = try {
            StatFs(extRoot.path)
        } catch (_: Exception) {
            null
        }
        val totalBytes = stat?.totalBytes ?: 0L
        val availBytes = stat?.availableBytes ?: 0L
        val usedBytes = (totalBytes - availBytes).coerceAtLeast(0L)

        val imagesCount = queryMediaCount(MediaStore.Images.Media.EXTERNAL_CONTENT_URI)
        val videosCount = queryMediaCount(MediaStore.Video.Media.EXTERNAL_CONTENT_URI)
        val audioCount = queryMediaCount(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI)
        val docsCount = queryDocCount()
        val waFiles = collectAppMediaFiles(whatsappRoots(), limit = 4000)
        val tgFiles = collectAppMediaFiles(telegramRoots(), limit = 4000)

        return JSONObject()
            .put("ok", true)
            .put("deviceName", SessionStore.getDeviceName(ctx))
            .put("totalBytes", totalBytes)
            .put("usedBytes", usedBytes)
            .put("allFilesAccess", hasAllFilesAccess())
            .put(
                "counts",
                JSONObject()
                    .put("recent", (imagesCount + videosCount + audioCount + docsCount).coerceAtMost(9999))
                    .put("images", imagesCount)
                    .put("videos", videosCount)
                    .put("audio", audioCount)
                    .put("documents", docsCount)
                    .put("whatsapp", waFiles.size)
                    .put("telegram", tgFiles.size)
            )
    }

    private fun hasAllFilesAccess(): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.R || Environment.isExternalStorageManager()

    private fun queryMediaCount(uri: Uri): Int {
        return try {
            ctx.contentResolver.query(uri, arrayOf(MediaStore.MediaColumns._ID), null, null, null)?.use {
                it.count
            } ?: 0
        } catch (_: Exception) {
            0
        }
    }

    private fun docExtensions() = setOf(
        "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv", "zip", "rar", "7z", "apk", "json"
    )

    private fun queryDocCount(): Int {
        return try {
            val uri = MediaStore.Files.getContentUri("external")
            val projection = arrayOf(MediaStore.MediaColumns.DISPLAY_NAME)
            var count = 0
            ctx.contentResolver.query(uri, projection, null, null, null)?.use { c ->
                val nameIdx = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
                while (c.moveToNext()) {
                    val name = if (nameIdx >= 0) c.getString(nameIdx).orEmpty() else ""
                    val ext = name.substringAfterLast('.', "").lowercase()
                    if (docExtensions().contains(ext)) count++
                }
            }
            count
        } catch (_: Exception) {
            0
        }
    }

    private fun whatsappRoots(): List<File> {
        val ext = Environment.getExternalStorageDirectory()
        return listOf(
            File(ext, "Android/media/com.whatsapp/WhatsApp/Media"),
            File(ext, "WhatsApp/Media"),
            File(ext, "Android/media/com.whatsapp.w4b/WhatsApp Business/Media"),
        ).filter { it.exists() && it.isDirectory }
    }

    private fun telegramRoots(): List<File> {
        val ext = Environment.getExternalStorageDirectory()
        return listOf(
            File(ext, "Android/media/org.telegram.messenger/Telegram"),
            File(ext, "Telegram"),
        ).filter { it.exists() && it.isDirectory }
    }

    private fun collectAppMediaFiles(roots: List<File>, limit: Int): List<File> {
        val found = ArrayList<File>()
        for (root in roots) {
            try {
                root.walkTopDown()
                    .onEnter { dir -> !dir.name.startsWith(".") && dir.name != "WallPaper" && dir.name != "Sent" }
                    .filter { it.isFile && !it.name.startsWith(".") && it.length() > 0 }
                    .forEach {
                        if (found.size < limit) found.add(it)
                    }
            } catch (_: Exception) {
            }
        }
        return found.sortedByDescending { it.lastModified() }
    }

    private fun listCategory(
        category: String,
        subPath: String,
        q: String,
        limit: Int,
        offset: Int,
    ): JSONObject {
        val all = when (category) {
            "images" -> queryMediaList(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image", q, 600)
            "videos" -> queryMediaList(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "video", q, 400)
            "audio" -> queryMediaList(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, "audio", q, 400)
            "documents" -> queryDocumentsList(q, 400)
            "whatsapp" -> queryAppFilesList(whatsappRoots(), "WhatsApp", q, 500)
            "telegram" -> queryAppFilesList(telegramRoots(), "Telegram", q, 500)
            "storage" -> listStorageDir(subPath, q)
            else -> queryRecentMixed(q, 300)
        }
        val slice = if (offset >= all.size) emptyList() else all.subList(offset, minOf(all.size, offset + limit))
        val arr = JSONArray()
        for (item in slice) arr.put(item)
        return JSONObject()
            .put("ok", true)
            .put("category", category)
            .put("path", subPath)
            .put("total", all.size)
            .put("allFilesAccess", hasAllFilesAccess())
            .put("items", arr)
    }

    private fun queryMediaList(uri: Uri, type: String, q: String, maxRows: Int): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        val projection = arrayOf(
            MediaStore.MediaColumns._ID,
            MediaStore.MediaColumns.DISPLAY_NAME,
            MediaStore.MediaColumns.SIZE,
            MediaStore.MediaColumns.DATE_MODIFIED,
            MediaStore.MediaColumns.MIME_TYPE,
            MediaStore.MediaColumns.DATA,
        )
        try {
            ctx.contentResolver.query(
                uri,
                projection,
                null,
                null,
                "${MediaStore.MediaColumns.DATE_MODIFIED} DESC",
            )?.use { c ->
                val idIdx = c.getColumnIndex(MediaStore.MediaColumns._ID)
                val nameIdx = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
                val sizeIdx = c.getColumnIndex(MediaStore.MediaColumns.SIZE)
                val dateIdx = c.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED)
                val mimeIdx = c.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE)
                val dataIdx = c.getColumnIndex(MediaStore.MediaColumns.DATA)

                while (c.moveToNext() && out.size < maxRows) {
                    val name = if (nameIdx >= 0) c.getString(nameIdx).orEmpty() else continue
                    if (name.isBlank()) continue
                    if (q.isNotEmpty() && !name.lowercase().contains(q)) continue
                    val id = if (idIdx >= 0) c.getLong(idIdx) else 0L
                    val size = if (sizeIdx >= 0) c.getLong(sizeIdx) else 0L
                    val modMs = (if (dateIdx >= 0) c.getLong(dateIdx) else 0L) * 1000L
                    val mime = if (mimeIdx >= 0) c.getString(mimeIdx) ?: guessMime(name) else guessMime(name)
                    val filePath = if (dataIdx >= 0) c.getString(dataIdx).orEmpty() else ""
                    out.add(
                        JSONObject()
                            .put("id", "$type-$id")
                            .put("uriId", id)
                            .put("type", type)
                            .put("kind", type)
                            .put("name", name)
                            .put("sizeBytes", size)
                            .put("modifiedMs", modMs)
                            .put("mime", mime)
                            .put("path", filePath)
                            .put("hasThumb", type == "image" || type == "video")
                    )
                }
            }
        } catch (_: Exception) {
        }
        return out
    }

    private fun queryDocumentsList(q: String, maxRows: Int): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        val uri = MediaStore.Files.getContentUri("external")
        val projection = arrayOf(
            MediaStore.MediaColumns._ID,
            MediaStore.MediaColumns.DISPLAY_NAME,
            MediaStore.MediaColumns.SIZE,
            MediaStore.MediaColumns.DATE_MODIFIED,
            MediaStore.MediaColumns.MIME_TYPE,
            MediaStore.MediaColumns.DATA,
        )
        try {
            ctx.contentResolver.query(
                uri,
                projection,
                null,
                null,
                "${MediaStore.MediaColumns.DATE_MODIFIED} DESC",
            )?.use { c ->
                val idIdx = c.getColumnIndex(MediaStore.MediaColumns._ID)
                val nameIdx = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
                val sizeIdx = c.getColumnIndex(MediaStore.MediaColumns.SIZE)
                val dateIdx = c.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED)
                val mimeIdx = c.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE)
                val dataIdx = c.getColumnIndex(MediaStore.MediaColumns.DATA)

                while (c.moveToNext() && out.size < maxRows) {
                    val name = if (nameIdx >= 0) c.getString(nameIdx).orEmpty() else continue
                    val ext = name.substringAfterLast('.', "").lowercase()
                    if (!docExtensions().contains(ext)) continue
                    if (q.isNotEmpty() && !name.lowercase().contains(q)) continue
                    val id = if (idIdx >= 0) c.getLong(idIdx) else 0L
                    val size = if (sizeIdx >= 0) c.getLong(sizeIdx) else 0L
                    val modMs = (if (dateIdx >= 0) c.getLong(dateIdx) else 0L) * 1000L
                    val mime = if (mimeIdx >= 0) c.getString(mimeIdx) ?: guessMime(name) else guessMime(name)
                    val filePath = if (dataIdx >= 0) c.getString(dataIdx).orEmpty() else ""
                    val kind = when (ext) {
                        "apk" -> "apk"
                        "zip", "rar", "7z" -> "archive"
                        else -> "document"
                    }
                    out.add(
                        JSONObject()
                            .put("id", "doc-$id")
                            .put("uriId", id)
                            .put("type", "file")
                            .put("kind", kind)
                            .put("name", name)
                            .put("sizeBytes", size)
                            .put("modifiedMs", modMs)
                            .put("mime", mime)
                            .put("path", filePath)
                            .put("hasThumb", false)
                    )
                }
            }
        } catch (_: Exception) {
        }
        return out
    }

    private fun queryRecentMixed(q: String, maxRows: Int): List<JSONObject> {
        val merged = ArrayList<JSONObject>()
        merged.addAll(queryMediaList(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image", q, 140))
        merged.addAll(queryMediaList(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "video", q, 80))
        merged.addAll(queryMediaList(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, "audio", q, 50))
        merged.addAll(queryDocumentsList(q, 50))
        return merged.sortedByDescending { it.optLong("modifiedMs") }.take(maxRows)
    }

    private fun queryAppFilesList(roots: List<File>, label: String, q: String, maxRows: Int): List<JSONObject> {
        val files = collectAppMediaFiles(roots, maxRows * 2)
        val out = ArrayList<JSONObject>()
        for (f in files) {
            if (q.isNotEmpty() && !f.name.lowercase().contains(q)) continue
            val kind = kindFromName(f.name)
            out.add(
                JSONObject()
                    .put("id", "path-${f.absolutePath.hashCode()}")
                    .put("uriId", 0)
                    .put("type", "path")
                    .put("kind", kind)
                    .put("name", f.name)
                    .put("sizeBytes", f.length())
                    .put("modifiedMs", f.lastModified())
                    .put("mime", guessMime(f.name))
                    .put("path", f.absolutePath)
                    .put("folder", label)
                    .put("hasThumb", kind == "image" || kind == "video")
            )
            if (out.size >= maxRows) break
        }
        // Fallback: if All Files Access isn't granted, still pull WhatsApp/Telegram images & videos from MediaStore!
        if (out.isEmpty() && !hasAllFilesAccess()) {
            val needle = label.lowercase()
            val mediaFallback = ArrayList<JSONObject>()
            mediaFallback.addAll(queryMediaList(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image", q, 300))
            mediaFallback.addAll(queryMediaList(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "video", q, 150))
            for (m in mediaFallback) {
                if (m.optString("path").lowercase().contains(needle)) {
                    out.add(m)
                }
            }
            return out.sortedByDescending { it.optLong("modifiedMs") }.take(maxRows)
        }
        return out
    }

    private fun listStorageDir(subPath: String, q: String): List<JSONObject> {
        val root = Environment.getExternalStorageDirectory().canonicalFile
        val clean = subPath.trim().trimStart('/').replace("..", "")
        val target = if (clean.isEmpty()) root else File(root, clean).canonicalFile
        if (!target.path.startsWith(root.path) || !target.exists() || !target.isDirectory) {
            return emptyList()
        }
        val children = target.listFiles() ?: return emptyList()
        val out = ArrayList<JSONObject>()
        children
            .filter { !it.name.startsWith(".") }
            .sortedWith(compareBy<File>({ !it.isDirectory }, { it.name.lowercase() }))
            .forEach { f ->
                if (q.isNotEmpty() && !f.name.lowercase().contains(q)) return@forEach
                val rel = f.canonicalPath.removePrefix(root.path).trimStart('/')
                if (f.isDirectory) {
                    val count = try {
                        f.listFiles()?.count { !it.name.startsWith(".") } ?: 0
                    } catch (_: Exception) {
                        0
                    }
                    out.add(
                        JSONObject()
                            .put("id", "dir-${rel.hashCode()}")
                            .put("uriId", 0)
                            .put("type", "dir")
                            .put("kind", "folder")
                            .put("name", f.name)
                            .put("sizeBytes", count.toLong())
                            .put("itemCount", count)
                            .put("modifiedMs", f.lastModified())
                            .put("mime", "inode/directory")
                            .put("path", rel)
                            .put("hasThumb", false)
                    )
                } else {
                    val kind = kindFromName(f.name)
                    out.add(
                        JSONObject()
                            .put("id", "file-${rel.hashCode()}")
                            .put("uriId", 0)
                            .put("type", "path")
                            .put("kind", kind)
                            .put("name", f.name)
                            .put("sizeBytes", f.length())
                            .put("modifiedMs", f.lastModified())
                            .put("mime", guessMime(f.name))
                            .put("path", f.absolutePath)
                            .put("hasThumb", kind == "image" || kind == "video")
                    )
                }
            }
        return out
    }

    private fun serveThumb(out: OutputStream, query: Map<String, String>) {
        val type = query["type"].orEmpty()
        val uriId = query["id"]?.toLongOrNull() ?: 0L
        val filePath = query["path"].orEmpty()

        val bmp: Bitmap? = try {
            when {
                uriId > 0L && (type == "image" || type == "video") -> {
                    val baseUri = if (type == "video") MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                    val itemUri = ContentUris.withAppendedId(baseUri, uriId)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ctx.contentResolver.loadThumbnail(itemUri, Size(240, 240), null)
                    } else if (type == "image") {
                        @Suppress("DEPRECATION")
                        MediaStore.Images.Thumbnails.getThumbnail(
                            ctx.contentResolver, uriId, MediaStore.Images.Thumbnails.MINI_KIND, null
                        )
                    } else {
                        @Suppress("DEPRECATION")
                        MediaStore.Video.Thumbnails.getThumbnail(
                            ctx.contentResolver, uriId, MediaStore.Video.Thumbnails.MINI_KIND, null
                        )
                    }
                }
                filePath.isNotBlank() -> {
                    val f = safeLocalFile(filePath) ?: return writeJson(out, 403, JSONObject().put("error", "Forbidden"))
                    val kind = kindFromName(f.name)
                    if (kind == "video") {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            ThumbnailUtils.createVideoThumbnail(f, Size(240, 240), null)
                        } else {
                            @Suppress("DEPRECATION")
                            ThumbnailUtils.createVideoThumbnail(f.absolutePath, MediaStore.Video.Thumbnails.MINI_KIND)
                        }
                    } else if (kind == "image") {
                        decodeSampledBitmap(f, 240, 240)
                    } else null
                }
                else -> null
            }
        } catch (_: Exception) {
            null
        }

        if (bmp == null) {
            writeJson(out, 404, JSONObject().put("error", "No thumbnail"))
            return
        }
        val baos = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.JPEG, 70, baos)
        bmp.recycle()
        val bytes = baos.toByteArray()
        val header = buildString {
            append("HTTP/1.1 200 OK\r\n")
            append("Content-Type: image/jpeg\r\n")
            append("Content-Length: ${bytes.size}\r\n")
            append("Cache-Control: public, max-age=3600\r\n")
            append("Connection: close\r\n\r\n")
        }
        out.write(header.toByteArray(Charsets.UTF_8))
        out.write(bytes)
        out.flush()
    }

    private fun serveFile(out: OutputStream, query: Map<String, String>) {
        val type = query["type"].orEmpty()
        val uriId = query["id"]?.toLongOrNull() ?: 0L
        val filePath = query["path"].orEmpty()
        val requestedName = query["name"].orEmpty()

        try {
            when {
                filePath.isNotBlank() -> {
                    val f = safeLocalFile(filePath) ?: return writeJson(out, 403, JSONObject().put("error", "Forbidden"))
                    if (!f.exists() || !f.isFile) {
                        writeJson(out, 404, JSONObject().put("error", "File not found"))
                        return
                    }
                    val fname = requestedName.ifBlank { f.name }
                    val mime = guessMime(fname)
                    val header = buildString {
                        append("HTTP/1.1 200 OK\r\n")
                        append("Content-Type: $mime\r\n")
                        append("Content-Length: ${f.length()}\r\n")
                        append("Content-Disposition: attachment; filename=\"${fname.replace("\"", "_")}\"\r\n")
                        append("Connection: close\r\n\r\n")
                    }
                    out.write(header.toByteArray(Charsets.UTF_8))
                    FileInputStream(f).use { streamCopy(it, out) }
                    out.flush()
                }
                uriId > 0L -> {
                    val baseUri = when (type) {
                        "image" -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                        "video" -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                        "audio" -> MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
                        else -> MediaStore.Files.getContentUri("external")
                    }
                    val itemUri = ContentUris.withAppendedId(baseUri, uriId)
                    val fname = requestedName.ifBlank { "phone_file_$uriId" }
                    val mime = ctx.contentResolver.getType(itemUri) ?: guessMime(fname)
                    val size = ctx.contentResolver.openAssetFileDescriptor(itemUri, "r")?.use { it.length } ?: -1L
                    val header = buildString {
                        append("HTTP/1.1 200 OK\r\n")
                        append("Content-Type: $mime\r\n")
                        if (size >= 0) append("Content-Length: $size\r\n")
                        append("Content-Disposition: attachment; filename=\"${fname.replace("\"", "_")}\"\r\n")
                        append("Connection: close\r\n\r\n")
                    }
                    out.write(header.toByteArray(Charsets.UTF_8))
                    ctx.contentResolver.openInputStream(itemUri)?.use { streamCopy(it, out) }
                    out.flush()
                }
                else -> writeJson(out, 400, JSONObject().put("error", "Missing id or path"))
            }
        } catch (e: Exception) {
            try {
                writeJson(out, 500, JSONObject().put("error", e.message ?: "Read failed"))
            } catch (_: Exception) {
            }
        }
    }

    private fun handleUpload(ins: InputStream, out: OutputStream, fileName: String, mime: String, contentLength: Long) {
        val safeName = fileName.substringAfterLast('/').substringAfterLast('\\').ifBlank { "upload_${System.currentTimeMillis()}" }
        val startMs = System.currentTimeMillis()
        try {
            val savedPath: String
            val bytesWritten: Long
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/SYNERGi Shift")
                }
                val uri = ctx.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("MediaStore insert failed")
                bytesWritten = ctx.contentResolver.openOutputStream(uri)?.use { os ->
                    copyWithProgress(ins, os, contentLength, safeName, startMs)
                } ?: 0L
                savedPath = "Downloads/SYNERGi Shift/$safeName"
            } else {
                val dir = File(ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "SYNERGi Shift")
                dir.mkdirs()
                val f = File(dir, safeName)
                bytesWritten = f.outputStream().use { os ->
                    copyWithProgress(ins, os, contentLength, safeName, startMs)
                }
                savedPath = f.absolutePath
            }
            SynergiNotifier.showTransferComplete(ctx, "received", safeName, bytesWritten, SessionStore.getPairedComputer(ctx)?.name ?: "Computer")
            writeJson(out, 200, JSONObject().put("ok", true).put("name", safeName).put("sizeBytes", bytesWritten).put("path", savedPath))
        } catch (e: Exception) {
            SynergiNotifier.showTransferStatus(ctx, "Transfer Failed", safeName, ongoing = false)
            writeJson(out, 500, JSONObject().put("error", e.message ?: "Upload failed"))
        }
    }

    private fun copyWithProgress(ins: InputStream, os: OutputStream, total: Long, name: String, startMs: Long): Long {
        val buf = ByteArray(32 * 1024)
        var written = 0L
        var lastEmit = 0L
        while (total < 0 || written < total) {
            val toRead = if (total < 0) buf.size else minOf(buf.size.toLong(), total - written).toInt()
            val n = ins.read(buf, 0, toRead)
            if (n <= 0) break
            os.write(buf, 0, n)
            written += n
            val now = System.currentTimeMillis()
            if (total > 0 && now - lastEmit > 160) {
                lastEmit = now
                val pct = ((written * 100) / total).toInt().coerceIn(0, 99)
                val sec = ((now - startMs).coerceAtLeast(120)) / 1000.0
                val speed = ((written / (1024.0 * 1024.0)) / sec).toInt().coerceAtLeast(1)
                SynergiNotifier.showTransferProgress(ctx, "receiving", name, written, total, pct, speed)
            }
        }
        os.flush()
        return written
    }

    private fun safeLocalFile(path: String): File? {
        return try {
            val root = Environment.getExternalStorageDirectory().canonicalFile
            val f = File(path).canonicalFile
            if (f.path.startsWith(root.path)) f else null
        } catch (_: Exception) {
            null
        }
    }

    private fun decodeSampledBitmap(file: File, reqW: Int, reqH: Int): Bitmap? {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, opts)
        var inSample = 1
        while (opts.outHeight / inSample > reqH * 2 || opts.outWidth / inSample > reqW * 2) {
            inSample *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = inSample }
        return BitmapFactory.decodeFile(file.absolutePath, decodeOpts)
    }

    private fun kindFromName(name: String): String {
        val ext = name.substringAfterLast('.', "").lowercase()
        return when (ext) {
            "jpg", "jpeg", "png", "webp", "gif", "heic", "dng", "bmp" -> "image"
            "mp4", "mkv", "mov", "avi", "webm", "3gp" -> "video"
            "mp3", "wav", "m4a", "aac", "ogg", "flac", "opus" -> "audio"
            "apk" -> "apk"
            "zip", "rar", "7z", "tar", "gz" -> "archive"
            else -> "document"
        }
    }

    private fun guessMime(name: String): String {
        val ext = name.substringAfterLast('.', "").lowercase()
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
    }

    private fun streamCopy(ins: InputStream, os: OutputStream) {
        val buf = ByteArray(64 * 1024)
        while (true) {
            val n = ins.read(buf)
            if (n <= 0) break
            os.write(buf, 0, n)
        }
    }

    private fun writeJson(out: OutputStream, status: Int, json: JSONObject) {
        val statusText = when (status) {
            200 -> "OK"
            400 -> "Bad Request"
            401 -> "Unauthorized"
            403 -> "Forbidden"
            404 -> "Not Found"
            else -> "Internal Server Error"
        }
        val bytes = json.toString().toByteArray(Charsets.UTF_8)
        val header = buildString {
            append("HTTP/1.1 $status $statusText\r\n")
            append("Content-Type: application/json; charset=utf-8\r\n")
            append("Content-Length: ${bytes.size}\r\n")
            append("Connection: close\r\n\r\n")
        }
        out.write(header.toByteArray(Charsets.UTF_8))
        out.write(bytes)
        out.flush()
    }

    private fun readLine(ins: InputStream): String? {
        val sb = StringBuilder()
        while (true) {
            val b = ins.read()
            if (b == -1) return if (sb.isEmpty()) null else sb.toString()
            if (b == '\n'.code) break
            if (b != '\r'.code) sb.append(b.toChar())
            if (sb.length > 8192) break
        }
        return sb.toString()
    }

    private fun parseQuery(qs: String): Map<String, String> {
        val map = HashMap<String, String>()
        if (qs.isBlank()) return map
        for (pair in qs.split('&')) {
            val idx = pair.indexOf('=')
            if (idx > 0) {
                val k = URLDecoder.decode(pair.substring(0, idx), "UTF-8")
                val v = URLDecoder.decode(pair.substring(idx + 1), "UTF-8")
                map[k] = v
            }
        }
        return map
    }
}

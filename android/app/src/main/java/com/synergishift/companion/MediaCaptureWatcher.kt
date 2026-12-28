package com.synergishift.companion

import android.content.ContentUris
import android.content.Context
import android.database.ContentObserver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Watches MediaStore.Images in real time for newly captured screenshots or
 * downloaded images on the phone and pushes an instant desktop pop-up preview
 * (`POST /api/media-popup`) so the user can Copy or Save straight from laptop.
 */
class MediaCaptureWatcher(
    private val ctx: Context,
    private val scope: CoroutineScope,
) {
    private val seenIds = HashSet<Long>()
    private var initialized = false
    private var observer: ContentObserver? = null

    fun start() {
        if (observer != null) return
        scope.launch(Dispatchers.IO) {
            seedExistingIds()
            initialized = true
        }
        val obs = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean, uri: Uri?) {
                if (!initialized) return
                scope.launch(Dispatchers.IO) {
                    // Brief settle delay so Android finishes flushing the image file to disk
                    delay(450)
                    checkLatestImages()
                }
            }
        }
        observer = obs
        try {
            ctx.contentResolver.registerContentObserver(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                true,
                obs,
            )
        } catch (_: Exception) {
        }
    }

    fun stop() {
        observer?.let {
            try {
                ctx.contentResolver.unregisterContentObserver(it)
            } catch (_: Exception) {
            }
        }
        observer = null
    }

    private fun seedExistingIds() {
        try {
            ctx.contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                arrayOf(MediaStore.MediaColumns._ID),
                null,
                null,
                "${MediaStore.MediaColumns.DATE_ADDED} DESC",
            )?.use { c ->
                val idIdx = c.getColumnIndex(MediaStore.MediaColumns._ID)
                var count = 0
                while (c.moveToNext() && count < 60) {
                    if (idIdx >= 0) seenIds.add(c.getLong(idIdx))
                    count++
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun checkLatestImages() {
        val token = SessionStore.getToken(ctx) ?: return
        val host = SessionStore.getHostUrl(ctx)
        if (host.isBlank()) return

        val projection = buildList {
            add(MediaStore.MediaColumns._ID)
            add(MediaStore.MediaColumns.DISPLAY_NAME)
            add(MediaStore.MediaColumns.SIZE)
            add(MediaStore.MediaColumns.MIME_TYPE)
            add(MediaStore.MediaColumns.DATE_ADDED)
            add(MediaStore.MediaColumns.DATA)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                add(MediaStore.MediaColumns.RELATIVE_PATH)
            }
        }.toTypedArray()

        try {
            ctx.contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                projection,
                null,
                null,
                "${MediaStore.MediaColumns.DATE_ADDED} DESC",
            )?.use { c ->
                val idIdx = c.getColumnIndex(MediaStore.MediaColumns._ID)
                val nameIdx = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
                val sizeIdx = c.getColumnIndex(MediaStore.MediaColumns.SIZE)
                val mimeIdx = c.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE)
                val dateIdx = c.getColumnIndex(MediaStore.MediaColumns.DATE_ADDED)
                val dataIdx = c.getColumnIndex(MediaStore.MediaColumns.DATA)
                val relIdx = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    c.getColumnIndex(MediaStore.MediaColumns.RELATIVE_PATH)
                } else -1

                val nowSec = System.currentTimeMillis() / 1000L
                var checked = 0
                while (c.moveToNext() && checked < 5) {
                    checked++
                    val id = if (idIdx >= 0) c.getLong(idIdx) else continue
                    if (seenIds.contains(id)) continue
                    seenIds.add(id)

                    val addedSec = if (dateIdx >= 0) c.getLong(dateIdx) else 0L
                    // Only fire for freshly created images (within last 45 seconds for HDR camera shots)
                    if (addedSec > 0 && nowSec - addedSec > 45) continue

                    val name = if (nameIdx >= 0) c.getString(nameIdx).orEmpty() else "image_$id.jpg"
                    val sizeBytes = if (sizeIdx >= 0) c.getLong(sizeIdx) else 0L
                    val mime = if (mimeIdx >= 0) c.getString(mimeIdx) ?: "image/jpeg" else "image/jpeg"
                    val filePath = if (dataIdx >= 0) c.getString(dataIdx).orEmpty() else ""
                    val relPath = if (relIdx >= 0) c.getString(relIdx).orEmpty() else ""
                    val combined = "$name $filePath $relPath".lowercase()

                    val kind = when {
                        combined.contains("screenshot") || combined.contains("screen_shot") -> "screenshot"
                        combined.contains("download") || combined.contains("telegram") || combined.contains("whatsapp") -> "download"
                        else -> "photo"
                    }
                    // Notify desktop for screenshots, downloaded images, and freshly saved photos
                    val previewUrl = makePreviewDataUrl(id) ?: continue
                    val payload = JSONObject()
                        .put("uriId", id)
                        .put("name", name)
                        .put("kind", kind)
                        .put("sizeBytes", sizeBytes)
                        .put("mime", mime)
                        .put("path", filePath)
                        .put("previewDataUrl", previewUrl)
                        .put("deviceName", SessionStore.getDeviceName(ctx))

                    postPopup(host, token, payload)
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun makePreviewDataUrl(uriId: Long): String? {
        return try {
            val itemUri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, uriId)
            val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            ctx.contentResolver.openInputStream(itemUri)?.use {
                BitmapFactory.decodeStream(it, null, boundsOpts)
            }
            var inSample = 1
            while (maxOf(boundsOpts.outWidth, boundsOpts.outHeight) / inSample > 960) {
                inSample *= 2
            }
            val decodeOpts = BitmapFactory.Options().apply { inSampleSize = inSample }
            val bmp = ctx.contentResolver.openInputStream(itemUri)?.use {
                BitmapFactory.decodeStream(it, null, decodeOpts)
            } ?: return null

            val baos = ByteArrayOutputStream()
            bmp.compress(Bitmap.CompressFormat.JPEG, 78, baos)
            bmp.recycle()
            val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
            "data:image/jpeg;base64,$b64"
        } catch (_: Exception) {
            null
        }
    }

    private fun postPopup(baseUrl: String, token: String, payload: JSONObject) {
        try {
            val conn = (URL("${baseUrl.trimEnd('/')}/api/media-popup").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 5000
                readTimeout = 8000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("x-synergi-token", token)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(payload.toString())
            }
            conn.responseCode
            conn.disconnect()
        } catch (_: Exception) {
        }
    }
}

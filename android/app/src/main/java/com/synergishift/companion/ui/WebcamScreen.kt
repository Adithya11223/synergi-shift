package com.synergishift.companion.ui

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageFormat
import android.graphics.Matrix
import android.graphics.Rect
import android.graphics.YuvImage
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.VideocamOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.synergishift.companion.SynergiApi
import com.synergishift.companion.WebcamConfig
import com.synergishift.companion.WebcamConfigState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Full live Phone-as-Webcam screen synced two-way with SYNERGi Shift Desktop.
 * Supports Front/Back camera, Orientation (Auto/Portrait/Landscape),
 * Resolution (480p/720p/1080p), Frame Rate (30/60 FPS), Bitrate (Low/Medium/High),
 * and Picture Mirroring (horizontal flip).
 */
@Composable
fun WebcamScreen(
    computerName: String,
    hostUrl: String,
    token: String,
    deviceName: String,
    onBack: () -> Unit,
) {
    val ctx = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()

    var hasCameraPerm by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        )
    }
    val cfg by WebcamConfigState.config.collectAsState()
    var dimScreen by remember { mutableStateOf(false) }
    var fpsLabel by remember { mutableStateOf("Starting...") }
    val latestCfg by rememberUpdatedState(cfg)

    val permLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        hasCameraPerm = granted
    }

    LaunchedEffect(Unit) {
        if (!hasCameraPerm) permLauncher.launch(Manifest.permission.CAMERA)
    }

    DisposableEffect(dimScreen) {
        val act = ctx as? Activity
        val origBrightness = act?.window?.attributes?.screenBrightness ?: -1f
        act?.window?.let { win ->
            val lp = win.attributes
            lp.screenBrightness = if (dimScreen) 0.08f else origBrightness
            win.attributes = lp
        }
        onDispose {
            act?.window?.let { win ->
                val lp = win.attributes
                lp.screenBrightness = origBrightness
                win.attributes = lp
            }
        }
    }

    DisposableEffect(Unit) {
        com.synergishift.companion.SynergiNotifier.showWebcamActive(ctx, computerName, true)
        onDispose {
            com.synergishift.companion.SynergiNotifier.showWebcamActive(ctx, computerName, false)
            CoroutineScope(Dispatchers.IO).launch {
                SynergiApi.stopStream(hostUrl, token, "webcam")
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        BackHeaderBar(
            title = "Camera Sharing",
            subtitle = "Live webcam to $computerName",
            onBack = onBack,
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Live Camera Preview Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.Primary.copy(alpha = 0.4f)),
                shadowElevation = 4.dp,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column {
                    if (hasCameraPerm) {
                        val previewView = remember {
                            PreviewView(ctx).apply {
                                scaleType = PreviewView.ScaleType.FILL_CENTER
                            }
                        }

                        DisposableEffect(lifecycleOwner, previewView, cfg.camera) {
                            val executor = Executors.newSingleThreadExecutor()
                            val providerFuture = ProcessCameraProvider.getInstance(ctx)
                            val uploading = AtomicBoolean(false)
                            var lastSent = 0L
                            var frameCount = 0
                            var windowStart = System.currentTimeMillis()
                            var providerRef: ProcessCameraProvider? = null

                            providerFuture.addListener({
                                try {
                                    val provider = providerFuture.get()
                                    providerRef = provider
                                    val preview = Preview.Builder().build().also {
                                        it.surfaceProvider = previewView.surfaceProvider
                                    }
                                    val analysis = ImageAnalysis.Builder()
                                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                                        .build()

                                    analysis.setAnalyzer(executor) { image ->
                                        val c = latestCfg
                                        val minGapMs = if (c.fps >= 60) 16L else 33L
                                        val now = System.currentTimeMillis()
                                        if (now - lastSent < minGapMs || !uploading.compareAndSet(false, true)) {
                                            image.close()
                                            return@setAnalyzer
                                        }
                                        lastSent = now
                                        val payload = try {
                                            imageProxyToJpeg(image, c)
                                        } catch (_: Exception) {
                                            null
                                        } finally {
                                            image.close()
                                        }
                                        if (payload == null) {
                                            uploading.set(false)
                                            return@setAnalyzer
                                        }
                                        val (jpeg, w, h) = payload
                                        scope.launch {
                                            try {
                                                val res = SynergiApi.sendStreamFrameRaw(hostUrl, token, "webcam", jpeg, w, h)
                                                if (res.ok) {
                                                    frameCount += 1
                                                    val elapsed = System.currentTimeMillis() - windowStart
                                                    if (elapsed >= 1000L) {
                                                        val fps = frameCount * 1000.0 / elapsed
                                                        fpsLabel = String.format("LIVE • %dx%d • %.0f fps", w, h, fps)
                                                        frameCount = 0
                                                        windowStart = System.currentTimeMillis()
                                                    }
                                                }
                                            } finally {
                                                uploading.set(false)
                                            }
                                        }
                                    }

                                    val selector = if (cfg.camera == "front") {
                                        CameraSelector.DEFAULT_FRONT_CAMERA
                                    } else {
                                        CameraSelector.DEFAULT_BACK_CAMERA
                                    }

                                    provider.unbindAll()
                                    provider.bindToLifecycle(lifecycleOwner, selector, preview, analysis)
                                } catch (_: Exception) {
                                    fpsLabel = "Camera unavailable"
                                }
                            }, ContextCompat.getMainExecutor(ctx))

                            onDispose {
                                try {
                                    providerRef?.unbindAll()
                                } catch (_: Exception) {
                                }
                                executor.shutdown()
                            }
                        }

                        AndroidView(
                            factory = { previewView },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(220.dp)
                                .background(Color(0xFF0B1C30)),
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(220.dp)
                                .background(SynergiColors.SurfaceLow),
                            contentAlignment = Alignment.Center,
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text("Camera permission required", color = SynergiColors.Ink, fontWeight = FontWeight.SemiBold)
                                Button(
                                    onClick = { permLauncher.launch(Manifest.permission.CAMERA) },
                                    shape = CircleShape,
                                ) {
                                    Text("Allow Camera")
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(9.dp)
                                    .clip(CircleShape)
                                    .background(SynergiColors.Error),
                            )
                            Text(
                                text = fpsLabel,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp,
                                color = SynergiColors.Ink,
                            )
                        }
                        Text(
                            text = "${if (cfg.camera == "front") "Front" else "Back"} • ${cfg.resolution}p • ${cfg.fps} FPS",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                            color = SynergiColors.Secondary,
                        )
                    }
                }
            }

            // Full Webcam Controls Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    SegmentedControlRow(
                        label = "CAMERA",
                        options = listOf("back" to "Back Camera", "front" to "Front Camera"),
                        selected = cfg.camera,
                        onSelect = { WebcamConfigState.update(cfg.copy(camera = it)) },
                    )
                    SegmentedControlRow(
                        label = "ORIENTATION",
                        options = listOf("auto" to "Auto", "portrait" to "Portrait", "landscape" to "Landscape"),
                        selected = cfg.orientation,
                        onSelect = { WebcamConfigState.update(cfg.copy(orientation = it)) },
                    )
                    SegmentedControlRow(
                        label = "RESOLUTION",
                        options = listOf("480" to "480p", "720" to "720p", "1080" to "1080p"),
                        selected = cfg.resolution.toString(),
                        onSelect = { WebcamConfigState.update(cfg.copy(resolution = it.toIntOrNull() ?: 720)) },
                    )
                    SegmentedControlRow(
                        label = "FRAME RATE",
                        options = listOf("30" to "30 FPS", "60" to "60 FPS"),
                        selected = cfg.fps.toString(),
                        onSelect = { WebcamConfigState.update(cfg.copy(fps = it.toIntOrNull() ?: 30)) },
                    )
                    SegmentedControlRow(
                        label = "BITRATE / QUALITY",
                        options = listOf("low" to "Low", "medium" to "Medium", "high" to "High"),
                        selected = cfg.bitrate,
                        onSelect = { WebcamConfigState.update(cfg.copy(bitrate = it)) },
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text("Picture Mirroring", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                            Text("Flip camera preview horizontally", fontSize = 11.5.sp, color = SynergiColors.InkMuted)
                        }
                        StitchToggle(checked = cfg.mirror, onCheckedChange = { WebcamConfigState.update(cfg.copy(mirror = it)) })
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text("Dim Screen to Save Battery", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                            Text("Keep camera active with low brightness", fontSize = 11.5.sp, color = SynergiColors.InkMuted)
                        }
                        StitchToggle(checked = dimScreen, onCheckedChange = { dimScreen = it })
                    }
                }
            }
        }

        // Stop Webcam Stream CTA
        OutlinedButton(
            onClick = {
                scope.launch { SynergiApi.stopStream(hostUrl, token, "webcam") }
                onBack()
            },
            shape = CircleShape,
            border = BorderStroke(1.dp, SynergiColors.Error.copy(alpha = 0.50f)),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
        ) {
            Icon(Icons.Outlined.VideocamOff, contentDescription = null, tint = SynergiColors.Error, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Stop Camera Sharing", color = SynergiColors.Error, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun SegmentedControlRow(
    label: String,
    options: List<Pair<String, String>>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            color = SynergiColors.InkMuted,
        )
        Surface(
            shape = CircleShape,
            color = SynergiColors.SurfaceLow,
            border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(modifier = Modifier.padding(3.dp)) {
                options.forEach { (value, text) ->
                    val active = selected == value
                    Surface(
                        onClick = { onSelect(value) },
                        shape = CircleShape,
                        color = if (active) SynergiColors.Primary else Color.Transparent,
                        modifier = Modifier.weight(1f),
                    ) {
                        Text(
                            text = text,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) Color.White else SynergiColors.InkMuted,
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                            modifier = Modifier.padding(vertical = 7.dp, horizontal = 4.dp),
                        )
                    }
                }
            }
        }
    }
}

private fun imageProxyToJpeg(image: ImageProxy, cfg: WebcamConfig): Triple<ByteArray, Int, Int> {
    val yBuffer = image.planes[0].buffer
    val uBuffer = image.planes[1].buffer
    val vBuffer = image.planes[2].buffer
    val ySize = yBuffer.remaining()
    val uSize = uBuffer.remaining()
    val vSize = vBuffer.remaining()
    val nv21 = ByteArray(ySize + uSize + vSize)
    yBuffer.get(nv21, 0, ySize)
    vBuffer.get(nv21, ySize, vSize)
    uBuffer.get(nv21, ySize + vSize, uSize)

    val jpegQualRaw = when (cfg.bitrate) {
        "low" -> 58
        "high" -> 90
        else -> 76
    }
    val yuv = YuvImage(nv21, ImageFormat.NV21, image.width, image.height, null)
    val rawOut = ByteArrayOutputStream()
    yuv.compressToJpeg(Rect(0, 0, image.width, image.height), jpegQualRaw, rawOut)
    val rawBytes = rawOut.toByteArray()
    val decoded = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size)

    var rot = image.imageInfo.rotationDegrees.toFloat()
    val isAfterRotPortrait = ((rot.toInt() % 180) != 0) == (decoded.width > decoded.height)
    if (cfg.orientation == "portrait" && !isAfterRotPortrait) {
        rot = (rot + 90f) % 360f
    } else if (cfg.orientation == "landscape" && isAfterRotPortrait) {
        rot = (rot + 90f) % 360f
    }

    val matrix = Matrix().apply {
        postRotate(rot)
        if (cfg.mirror) postScale(-1f, 1f)
    }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    if (rotated != decoded) decoded.recycle()

    val maxLongEdge = when (cfg.resolution) {
        480 -> 640
        1080 -> 1440
        else -> 960
    }
    val longEdge = maxOf(rotated.width, rotated.height)
    val finalBmp = if (longEdge > maxLongEdge) {
        val scale = maxLongEdge.toFloat() / longEdge.toFloat()
        val w = (rotated.width * scale).toInt().coerceAtLeast(1)
        val h = (rotated.height * scale).toInt().coerceAtLeast(1)
        Bitmap.createScaledBitmap(rotated, w, h, true).also { rotated.recycle() }
    } else rotated

    val finalQuality = when (cfg.bitrate) {
        "low" -> 50
        "high" -> 86
        else -> 70
    }
    val out = ByteArrayOutputStream()
    finalBmp.compress(Bitmap.CompressFormat.JPEG, finalQuality, out)
    val w = finalBmp.width
    val h = finalBmp.height
    finalBmp.recycle()
    return Triple(out.toByteArray(), w, h)
}

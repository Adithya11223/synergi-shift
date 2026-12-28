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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Exact match for Stitch `SynergiMobileWebcam.html`:
 * Live CameraX preview streaming real JPEG frames to desktop `/api/stream/frame`
 * (`channel = "webcam"`), lens switcher (1x Main / Front), screen dim toggle, and Stop CTA.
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
    var lens by remember { mutableStateOf("1x Main") }
    var usePhoneMic by remember { mutableStateOf(false) }
    var dimScreen by remember { mutableStateOf(false) }
    var fpsLabel by remember { mutableStateOf("Starting...") }

    val permLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        hasCameraPerm = granted
    }

    LaunchedEffect(Unit) {
        if (!hasCameraPerm) permLauncher.launch(Manifest.permission.CAMERA)
    }

    // Actual screen brightness dimming when toggle is enabled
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
        onDispose {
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
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        BackHeaderBar(
            title = "Continuity Camera",
            subtitle = "Streaming to $computerName",
            onBack = onBack,
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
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

                        DisposableEffect(lifecycleOwner, previewView, lens) {
                            val executor = Executors.newSingleThreadExecutor()
                            val providerFuture = ProcessCameraProvider.getInstance(ctx)
                            val uploading = AtomicBoolean(false)
                            var lastSent = 0L
                            var frameCount = 0
                            val startedMs = System.currentTimeMillis()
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
                                        val now = System.currentTimeMillis()
                                        if (now - lastSent < 140 || !uploading.compareAndSet(false, true)) {
                                            image.close()
                                            return@setAnalyzer
                                        }
                                        lastSent = now
                                        val payload = try {
                                            imageProxyToJpeg(image, mirror = lens == "Front")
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
                                                val res = SynergiApi.sendStreamFrame(hostUrl, token, "webcam", jpeg, w, h, deviceName)
                                                if (res.ok) {
                                                    frameCount += 1
                                                    val sec = ((System.currentTimeMillis() - startedMs).coerceAtLeast(1000)) / 1000.0
                                                    fpsLabel = String.format("LIVE • %dx%d • %.1f fps", w, h, frameCount / sec)
                                                }
                                            } finally {
                                                uploading.set(false)
                                            }
                                        }
                                    }

                                    val selector = if (lens == "Front") {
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
                                .height(290.dp)
                                .background(Color(0xFF0B1C30)),
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(290.dp)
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
                            .padding(horizontal = 16.dp, vertical = 12.dp),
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
                                fontSize = 11.5.sp,
                                color = SynergiColors.Ink,
                            )
                        }
                        Text(
                            text = if (lens == "Front") "Front Cam" else "Main Lens",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.5.sp,
                            color = SynergiColors.Secondary,
                        )
                    }
                }
            }

            // Lens & Audio Controls Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "CAMERA LENS",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.InkMuted,
                        )
                        Surface(
                            shape = CircleShape,
                            color = SynergiColors.SurfaceLow,
                            border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(modifier = Modifier.padding(4.dp)) {
                                listOf("1x Main", "Front").forEach { item ->
                                    val active = lens == item
                                    Surface(
                                        onClick = { lens = item },
                                        shape = CircleShape,
                                        color = if (active) SynergiColors.Primary else Color.Transparent,
                                        modifier = Modifier.weight(1f),
                                    ) {
                                        Text(
                                            text = item,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = if (active) Color.White else SynergiColors.InkMuted,
                                            textAlign = TextAlign.Center,
                                            modifier = Modifier.padding(vertical = 8.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text("Dim Screen to Save Battery", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                            Text("Keep camera active with low brightness", fontSize = 12.sp, color = SynergiColors.InkMuted)
                        }
                        StitchToggle(checked = dimScreen, onCheckedChange = { dimScreen = it })
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text("Use Phone Mic for PC", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                            Text("Audio routing coming soon over LAN", fontSize = 12.sp, color = SynergiColors.InkMuted)
                        }
                        StitchToggle(checked = usePhoneMic, onCheckedChange = { usePhoneMic = it })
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
            Text("Stop Webcam Stream", color = SynergiColors.Error, fontWeight = FontWeight.SemiBold)
        }
    }
}

private fun imageProxyToJpeg(image: ImageProxy, mirror: Boolean): Triple<ByteArray, Int, Int> {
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

    val yuv = YuvImage(nv21, ImageFormat.NV21, image.width, image.height, null)
    val rawOut = ByteArrayOutputStream()
    yuv.compressToJpeg(Rect(0, 0, image.width, image.height), 72, rawOut)
    val rawBytes = rawOut.toByteArray()
    val decoded = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size)

    val rot = image.imageInfo.rotationDegrees.toFloat()
    val matrix = Matrix().apply {
        postRotate(rot)
        if (mirror) postScale(-1f, 1f)
    }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    if (rotated != decoded) decoded.recycle()

    val maxW = 640
    val finalBmp = if (rotated.width > maxW) {
        val scale = maxW.toFloat() / rotated.width.toFloat()
        val h = (rotated.height * scale).toInt().coerceAtLeast(1)
        Bitmap.createScaledBitmap(rotated, maxW, h, true).also { rotated.recycle() }
    } else rotated

    val out = ByteArrayOutputStream()
    finalBmp.compress(Bitmap.CompressFormat.JPEG, 66, out)
    val w = finalBmp.width
    val h = finalBmp.height
    finalBmp.recycle()
    return Triple(out.toByteArray(), w, h)
}

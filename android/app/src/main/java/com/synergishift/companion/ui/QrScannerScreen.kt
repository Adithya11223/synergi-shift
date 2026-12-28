package com.synergishift.companion.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.FlashlightOff
import androidx.compose.material.icons.outlined.FlashlightOn
import androidx.compose.material.icons.outlined.QrCode2
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Exact match for Stitch `SynergiMobileQR.html`:
 * Full-screen live CameraX viewfinder, translucent frosted top bar with Back,
 * "Scan PC QR Code" pill, Flashlight toggle, glowing blue corner scan frame,
 * bottom instruction card, and "Enter Pairing Code" pill CTA.
 */
@androidx.annotation.OptIn(androidx.camera.core.ExperimentalGetImage::class)
@Composable
fun QrScannerScreen(
    onBack: () -> Unit,
    onEnterPairingCode: () -> Unit,
    onQrDecoded: (String) -> Unit,
) {
    val ctx = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    var hasCameraPerm by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        )
    }
    var torchEnabled by remember { mutableStateOf(false) }
    var activeCamera by remember { mutableStateOf<Camera?>(null) }
    val alreadyHandled = remember { AtomicBoolean(false) }

    val permLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        hasCameraPerm = granted
    }

    LaunchedEffect(Unit) {
        if (!hasCameraPerm) {
            permLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            activeCamera?.cameraControl?.enableTorch(false)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0B1C30)),
    ) {
        // Full-screen CameraX Viewfinder
        if (hasCameraPerm) {
            val previewView = remember {
                PreviewView(ctx).apply {
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                }
            }

            DisposableEffect(lifecycleOwner, previewView) {
                val executor = Executors.newSingleThreadExecutor()
                val scanner = BarcodeScanning.getClient()
                val providerFuture = ProcessCameraProvider.getInstance(ctx)
                var cameraProvider: ProcessCameraProvider? = null

                providerFuture.addListener({
                    try {
                        val provider = providerFuture.get()
                        cameraProvider = provider
                        val preview = Preview.Builder().build().also {
                            it.surfaceProvider = previewView.surfaceProvider
                        }
                        val analysis = ImageAnalysis.Builder()
                            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                            .build()

                        analysis.setAnalyzer(executor) { imageProxy ->
                            val mediaImage = imageProxy.image
                            if (mediaImage == null || alreadyHandled.get()) {
                                imageProxy.close()
                                return@setAnalyzer
                            }
                            val input = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
                            scanner.process(input)
                                .addOnSuccessListener { barcodes ->
                                    val qr = barcodes.firstOrNull {
                                        it.format == Barcode.FORMAT_QR_CODE && !it.rawValue.isNullOrBlank()
                                    }?.rawValue
                                    if (qr != null && alreadyHandled.compareAndSet(false, true)) {
                                        ContextCompat.getMainExecutor(ctx).execute {
                                            onQrDecoded(qr.trim())
                                        }
                                    }
                                }
                                .addOnCompleteListener {
                                    imageProxy.close()
                                }
                        }

                        provider.unbindAll()
                        activeCamera = provider.bindToLifecycle(
                            lifecycleOwner,
                            CameraSelector.DEFAULT_BACK_CAMERA,
                            preview,
                            analysis,
                        )
                    } catch (_: Exception) {
                    }
                }, ContextCompat.getMainExecutor(ctx))

                onDispose {
                    try {
                        cameraProvider?.unbindAll()
                    } catch (_: Exception) {
                    }
                    scanner.close()
                    executor.shutdown()
                }
            }

            AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
        }

        // Translucent dark scrim
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0x550B1C30)),
        )

        // Foreground Stitch Controls
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // Top Controls
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CircleIconButton(
                    icon = Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = "Back",
                    onClick = onBack,
                    containerColor = SynergiColors.SurfaceCard.copy(alpha = 0.88f),
                )
                Surface(
                    shape = CircleShape,
                    color = SynergiColors.SurfaceCard.copy(alpha = 0.88f),
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                ) {
                    Text(
                        text = "Scan PC QR Code",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.Ink,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp),
                    )
                }
                CircleIconButton(
                    icon = if (torchEnabled) Icons.Outlined.FlashlightOn else Icons.Outlined.FlashlightOff,
                    contentDescription = "Toggle Flashlight",
                    tint = if (torchEnabled) SynergiColors.Primary else SynergiColors.Ink,
                    containerColor = SynergiColors.SurfaceCard.copy(alpha = 0.88f),
                    onClick = {
                        torchEnabled = !torchEnabled
                        activeCamera?.cameraControl?.enableTorch(torchEnabled)
                    },
                )
            }

            // Center Glowing Blue Square Scan Frame
            if (hasCameraPerm) {
                Box(
                    modifier = Modifier
                        .size(256.dp)
                        .border(1.5.dp, SynergiColors.Primary.copy(alpha = 0.55f), RoundedCornerShape(18.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val stroke = 4.dp.toPx()
                        val corner = 30.dp.toPx()
                        val r = 16.dp.toPx()
                        val color = Color(0xFF3B82F6)
                        // Top-left
                        drawLine(color, Offset(0f, corner), Offset(0f, r), stroke, cap = StrokeCap.Round)
                        drawLine(color, Offset(r, 0f), Offset(corner, 0f), stroke, cap = StrokeCap.Round)
                        drawArc(color, 180f, 90f, false, Offset(0f, 0f), Size(r * 2, r * 2), style = Stroke(stroke))
                        // Top-right
                        drawLine(color, Offset(size.width - corner, 0f), Offset(size.width - r, 0f), stroke, cap = StrokeCap.Round)
                        drawLine(color, Offset(size.width, r), Offset(size.width, corner), stroke, cap = StrokeCap.Round)
                        drawArc(color, 270f, 90f, false, Offset(size.width - r * 2, 0f), Size(r * 2, r * 2), style = Stroke(stroke))
                        // Bottom-left
                        drawLine(color, Offset(0f, size.height - corner), Offset(0f, size.height - r), stroke, cap = StrokeCap.Round)
                        drawLine(color, Offset(r, size.height), Offset(corner, size.height), stroke, cap = StrokeCap.Round)
                        drawArc(color, 90f, 90f, false, Offset(0f, size.height - r * 2), Size(r * 2, r * 2), style = Stroke(stroke))
                        // Bottom-right
                        drawLine(color, Offset(size.width - corner, size.height), Offset(size.width - r, size.height), stroke, cap = StrokeCap.Round)
                        drawLine(color, Offset(size.width, size.height - r), Offset(size.width, size.height - corner), stroke, cap = StrokeCap.Round)
                        drawArc(color, 0f, 90f, false, Offset(size.width - r * 2, size.height - r * 2), Size(r * 2, r * 2), style = Stroke(stroke))
                        // Subtle center reticle frame
                        drawRoundRect(
                            color = color.copy(alpha = 0.08f),
                            cornerRadius = CornerRadius(r, r),
                        )
                    }
                    Icon(
                        imageVector = Icons.Outlined.QrCode2,
                        contentDescription = null,
                        tint = Color(0xFF3B82F6).copy(alpha = 0.55f),
                        modifier = Modifier.size(44.dp),
                    )
                }
            } else {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SynergiColors.SurfaceCard.copy(alpha = 0.94f),
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Text(
                            "Camera permission needed to scan QR code",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.Ink,
                            textAlign = TextAlign.Center,
                        )
                        Button(
                            onClick = { permLauncher.launch(Manifest.permission.CAMERA) },
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = SynergiColors.Primary),
                        ) {
                            Text("Allow Camera")
                        }
                    }
                }
            }

            // Bottom Instruction Card & Enter Pairing Code CTA
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.padding(bottom = 10.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = SynergiColors.SurfaceCard.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                ) {
                    Text(
                        text = "Scan the QR code displayed on your PC app.",
                        fontSize = 13.5.sp,
                        color = SynergiColors.Ink,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 18.dp, vertical = 12.dp),
                    )
                }
                Surface(
                    onClick = onEnterPairingCode,
                    shape = CircleShape,
                    color = SynergiColors.SurfaceCard.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                ) {
                    Text(
                        text = "Enter Pairing Code",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.Primary,
                        modifier = Modifier.padding(horizontal = 22.dp, vertical = 11.dp),
                    )
                }
            }
        }
    }
}

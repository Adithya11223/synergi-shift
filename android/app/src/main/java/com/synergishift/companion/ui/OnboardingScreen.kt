package com.synergishift.companion.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat

/**
 * Exact match for Stitch `SynergiMobileOnboarding.html`:
 * Minimal top bar with Skip, Hero "Enable Continuity" card, and 4 real
 * interactive Android permission cards.
 */
@Composable
fun OnboardingScreen(
    onDone: () -> Unit,
) {
    val ctx = LocalContext.current

    fun checkMedia(): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && Environment.isExternalStorageManager()) {
            true
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_IMAGES) == PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
        }

    fun checkNotifListener(): Boolean {
        val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners").orEmpty()
        return flat.contains(ctx.packageName)
    }

    fun checkBatteryUnrestricted(): Boolean = runCatching {
        val pm = ctx.getSystemService(android.content.Context.POWER_SERVICE) as android.os.PowerManager
        pm.isIgnoringBatteryOptimizations(ctx.packageName)
    }.getOrDefault(false)

    fun checkCameraAndWifi(): Boolean =
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    val inputEnabled by com.synergishift.companion.SynergiInputService.enabled.collectAsState()

    var filesGranted by remember { mutableStateOf(checkMedia()) }
    var batteryGranted by remember { mutableStateOf(checkBatteryUnrestricted()) }
    var notifGranted by remember { mutableStateOf(checkNotifListener()) }
    var wifiGranted by remember { mutableStateOf(checkCameraAndWifi()) }

    val mediaLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        filesGranted = checkMedia()
    }
    val camLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        wifiGranted = checkCameraAndWifi()
    }

    LaunchedEffect(Unit) {
        filesGranted = checkMedia()
        batteryGranted = checkBatteryUnrestricted()
        notifGranted = checkNotifListener()
        wifiGranted = checkCameraAndWifi()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        // Minimal Onboarding Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                BrandLogoMark(sizeDp = 36)
                Text("SYNERGi Shift", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = SynergiColors.Ink)
            }
            Text(
                text = "Skip",
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                color = SynergiColors.InkMuted,
                modifier = Modifier
                    .clickable { onDone() }
                    .padding(horizontal = 8.dp, vertical = 4.dp),
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
        ) {
            // Hero Intro Card
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                shadowElevation = 3.dp,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(22.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(SynergiColors.SecondaryContainer),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.VerifiedUser,
                            contentDescription = null,
                            tint = SynergiColors.OnSecondaryContainer,
                            modifier = Modifier.size(28.dp),
                        )
                    }
                    Text(
                        text = "Enable Continuity",
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold,
                        color = SynergiColors.Ink,
                    )
                    Text(
                        text = "Grant these Android permissions so your PC can browse files, mirror your screen, and sync clipboard.",
                        fontSize = 13.5.sp,
                        lineHeight = 19.sp,
                        color = SynergiColors.InkMuted,
                        textAlign = TextAlign.Center,
                    )
                }
            }

            // Permissions Checklist
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                PermissionRowCard(
                    icon = Icons.Outlined.FolderOpen,
                    title = "Files & Photos",
                    subtitle = "Browse gallery, WhatsApp & phone storage",
                    checked = filesGranted,
                    onToggle = {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !Environment.isExternalStorageManager()) {
                            try {
                                ctx.startActivity(
                                    Intent(
                                        Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                                        Uri.parse("package:${ctx.packageName}"),
                                    )
                                )
                            } catch (_: Exception) {
                                ctx.startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
                            }
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            mediaLauncher.launch(
                                arrayOf(
                                    Manifest.permission.READ_MEDIA_IMAGES,
                                    Manifest.permission.READ_MEDIA_VIDEO,
                                    Manifest.permission.READ_MEDIA_AUDIO,
                                )
                            )
                        } else {
                            mediaLauncher.launch(arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE))
                        }
                    },
                )
                PermissionRowCard(
                    icon = Icons.Outlined.BatteryChargingFull,
                    title = "Stay Connected (Battery)",
                    subtitle = "Keep sync alive when screen locks",
                    checked = batteryGranted,
                    onToggle = {
                        try {
                            ctx.startActivity(
                                Intent(
                                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                                    Uri.parse("package:${ctx.packageName}"),
                                )
                            )
                        } catch (_: Exception) {
                            runCatching {
                                ctx.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                            }
                        }
                        batteryGranted = checkBatteryUnrestricted()
                    },
                )
                PermissionRowCard(
                    icon = Icons.Outlined.NotificationsActive,
                    title = "Notification Access",
                    subtitle = "Show phone alerts on your laptop",
                    checked = notifGranted,
                    onToggle = {
                        ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                        notifGranted = checkNotifListener()
                    },
                )
                PermissionRowCard(
                    icon = Icons.Outlined.WifiFind,
                    title = "Camera, Mic & Nearby Wi-Fi",
                    subtitle = "Scan QR, mirror audio & discover PCs",
                    checked = wifiGranted,
                    onToggle = {
                        val perms = buildList {
                            add(Manifest.permission.CAMERA)
                            add(Manifest.permission.RECORD_AUDIO)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                add(Manifest.permission.POST_NOTIFICATIONS)
                                add(Manifest.permission.NEARBY_WIFI_DEVICES)
                            }
                        }.toTypedArray()
                        camLauncher.launch(perms)
                    },
                )
                PermissionRowCard(
                    icon = Icons.Outlined.TouchApp,
                    title = "Touch Control (Accessibility)",
                    subtitle = "Let laptop tap & swipe mirrored screen",
                    checked = inputEnabled,
                    onToggle = {
                        ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    },
                )
            }
        }

        // Primary Continue CTA
        Button(
            onClick = onDone,
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(
                containerColor = SynergiColors.Primary,
                contentColor = Color.White,
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
        ) {
            Text("Continue to Connect", fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Spacer(modifier = Modifier.width(8.dp))
            Icon(Icons.AutoMirrored.Outlined.ArrowForward, contentDescription = null, modifier = Modifier.size(19.dp))
        }
    }
}

@Composable
private fun PermissionRowCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    checked: Boolean,
    onToggle: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = SynergiColors.SurfaceCard,
        border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onToggle() },
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.weight(1f).padding(end = 10.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(SynergiColors.SurfaceLow),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(icon, contentDescription = null, tint = SynergiColors.Primary, modifier = Modifier.size(20.dp))
                }
                Column {
                    Text(
                        title,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.Ink,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        subtitle,
                        fontSize = 12.sp,
                        color = SynergiColors.InkMuted,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            StitchToggle(checked = checked, onCheckedChange = { onToggle() })
        }
    }
}

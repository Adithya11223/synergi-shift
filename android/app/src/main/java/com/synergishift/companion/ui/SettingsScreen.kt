package com.synergishift.companion.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.LaptopWindows
import androidx.compose.material.icons.outlined.Smartphone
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
import androidx.core.content.ContextCompat
import com.synergishift.companion.PairedComputer
import com.synergishift.companion.SessionStore
import com.synergishift.companion.UpdateChecker

/**
 * Exact match for Stitch `SynergiMobileSettings.html`:
 * Device Identity block (friendly model name e.g. iQOO 13), Connection toggles,
 * real Android Permissions summary with "Manage" link, Paired Computers with Forget,
 * and version footer. (NO manual Dynamic Island calibration UI per user instruction.)
 */
@Composable
fun SettingsScreen(
    deviceName: String,
    isConnected: Boolean,
    pairedComputer: PairedComputer?,
    onBack: () -> Unit,
    onManagePermissions: () -> Unit,
    onForgetComputer: () -> Unit,
    updateBanner: (@Composable () -> Unit)? = null,
) {
    val ctx = LocalContext.current
    var autoConnect by remember { mutableStateOf(SessionStore.isAutoConnectEnabled(ctx)) }
    var keepAlive by remember { mutableStateOf(SessionStore.isBgKeepAliveEnabled(ctx)) }
    var appLock by remember { mutableStateOf(SessionStore.isAppLockEnabled(ctx)) }

    val mediaGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_IMAGES) == PackageManager.PERMISSION_GRANTED
    } else {
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
    }
    val overlayGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)
    val notifGranted = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners")
        .orEmpty()
        .contains(ctx.packageName)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        BackHeaderBar(title = "Settings & Permissions", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            updateBanner?.invoke()

            // Device Identity Block
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(48.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(SynergiColors.Primary),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                Icons.Outlined.Smartphone,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(24.dp),
                            )
                        }
                        Column {
                            Text(deviceName, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = SynergiColors.Ink)
                            Text(
                                "Android ${Build.VERSION.RELEASE} • Local Wi-Fi",
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.5.sp,
                                color = SynergiColors.InkMuted,
                            )
                        }
                    }
                    LiveBadge(label = if (isConnected) "Live" else "Ready", active = isConnected)
                }
            }

            // Connection Preferences
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "CONNECTION",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = SynergiColors.InkMuted,
                    modifier = Modifier.padding(horizontal = 4.dp),
                )
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 18.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                                Text("Auto-Connect on Home Wi-Fi", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                                Text("Reconnect to trusted PCs silently", fontSize = 12.sp, color = SynergiColors.InkMuted)
                            }
                            StitchToggle(
                                checked = autoConnect,
                                onCheckedChange = {
                                    autoConnect = it
                                    SessionStore.setAutoConnectEnabled(ctx, it)
                                },
                            )
                        }
                        HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.65f))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 18.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                                Text("App Lock (Biometric / PIN)", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                                Text("Ask for screen lock before opening app", fontSize = 12.sp, color = SynergiColors.InkMuted)
                            }
                            StitchToggle(
                                checked = appLock,
                                onCheckedChange = {
                                    appLock = it
                                    SessionStore.setAppLockEnabled(ctx, it)
                                },
                            )
                        }
                        HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.65f))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 18.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                                Text("Background Keep-Alive", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                                Text("Prevent OS sleep during transfers", fontSize = 12.sp, color = SynergiColors.InkMuted)
                            }
                            StitchToggle(
                                checked = keepAlive,
                                onCheckedChange = {
                                    keepAlive = it
                                    SessionStore.setBgKeepAliveEnabled(ctx, it)
                                },
                            )
                        }
                    }
                }
            }

            // Android Permissions Summary
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("ANDROID PERMISSIONS", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.InkMuted)
                    Text(
                        "Manage",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.Primary,
                        modifier = Modifier.clickable { onManagePermissions() },
                    )
                }
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column {
                        PermissionSummaryRow("All Files & Media", mediaGranted)
                        HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.65f))
                        PermissionSummaryRow("Notification Listener", notifGranted)
                    }
                }
            }

            // Paired Computers
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "PAIRED COMPUTERS",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = SynergiColors.InkMuted,
                    modifier = Modifier.padding(horizontal = 4.dp),
                )
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    if (pairedComputer != null) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(SynergiColors.SurfaceLow),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        Icons.Outlined.LaptopWindows,
                                        contentDescription = null,
                                        tint = SynergiColors.Primary,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                                Column {
                                    Text(pairedComputer.name, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = SynergiColors.Ink)
                                    Text(
                                        pairedComputer.ip.ifBlank { pairedComputer.hostUrl },
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 11.5.sp,
                                        color = SynergiColors.InkMuted,
                                    )
                                }
                            }
                            OutlinedButton(
                                onClick = onForgetComputer,
                                shape = CircleShape,
                                border = BorderStroke(1.dp, SynergiColors.Error.copy(alpha = 0.45f)),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp),
                            ) {
                                Text("Forget", fontSize = 12.sp, color = SynergiColors.Error, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    } else {
                        Text(
                            "No paired computers",
                            fontSize = 13.5.sp,
                            color = SynergiColors.InkMuted,
                            modifier = Modifier.padding(18.dp),
                        )
                    }
                }
            }
            // Terms & Privacy Guarantee
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "TERMS & PRIVACY",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = SynergiColors.InkMuted,
                    modifier = Modifier.padding(horizontal = 4.dp),
                )
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = "100% Local & Risk-Free",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.Ink,
                        )
                        Text(
                            text = "No files, photos, clipboard items, notes, notifications, or calls are ever sent to developers, Synergi Group servers, or any third party. Everything stays strictly between your paired devices over local Wi-Fi or hotspot.",
                            fontSize = 12.sp,
                            lineHeight = 17.sp,
                            color = SynergiColors.InkMuted,
                        )
                        Text(
                            text = "Keep your pairing PIN private and tap Forget anytime to revoke access.",
                            fontSize = 11.5.sp,
                            color = SynergiColors.InkMuted,
                        )
                    }
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                text = "Designed and Built by Synergi Group",
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = SynergiColors.Ink,
                textAlign = TextAlign.Center,
            )
            Text(
                text = "Made by Synergi Group • All Copyrights Reserved @ SynergiShift",
                fontSize = 11.sp,
                color = SynergiColors.InkMuted,
                textAlign = TextAlign.Center,
            )
            Text(
                text = "SYNERGi Shift Mobile v${UpdateChecker.CURRENT_VERSION}",
                fontFamily = FontFamily.Monospace,
                fontSize = 11.sp,
                color = SynergiColors.InkMuted,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun PermissionSummaryRow(label: String, granted: Boolean) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 18.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            label,
            fontSize = 14.5.sp,
            color = SynergiColors.Ink,
            maxLines = 1,
            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        Text(
            text = if (granted) "Granted" else "Needed",
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (granted) SynergiColors.Secondary else SynergiColors.Error,
            maxLines = 1,
        )
    }
}

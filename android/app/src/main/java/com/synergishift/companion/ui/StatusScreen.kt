package com.synergishift.companion.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Exact match for Stitch `SynergiMobileStatus.html`:
 * Minimal top bar with Live mint badge, centered Connected PC Card,
 * compact summary list of active capabilities (each row opens its real screen/action!),
 * "Push Phone Clipboard" button, and bottom outlined "Disconnect" pill.
 */
@Composable
fun StatusScreen(
    computerName: String,
    computerIp: String,
    sseConnected: Boolean,
    fileServerRunning: Boolean,
    allFilesGranted: Boolean,
    inputEnabled: Boolean,
    batteryUnrestricted: Boolean = true,
    isMirroring: Boolean,
    mirrorFramesSent: Int,
    notifSyncEnabled: Boolean,
    onOpenSettings: () -> Unit,
    onOpenTransfer: () -> Unit,
    onRequestAllFiles: () -> Unit,
    onRequestInputControl: () -> Unit,
    onRequestBatteryUnrestricted: () -> Unit = {},
    onToggleMirror: () -> Unit,
    onOpenWebcam: () -> Unit,
    onOpenRemote: () -> Unit,
    onOpenNotifications: () -> Unit,
    onPushClipboard: () -> Unit,
    onDisconnect: () -> Unit,
    statusBanner: (@Composable () -> Unit)? = null,
    updateBanner: (@Composable () -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        // Minimal Top Bar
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
            // Live Badge reflects real SSE link state
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                LiveBadge(label = if (sseConnected) "Live" else "Syncing", active = sseConnected)
                CircleIconButton(
                    icon = Icons.Outlined.Settings,
                    contentDescription = "Settings",
                    onClick = onOpenSettings,
                    tint = SynergiColors.InkMuted,
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
        ) {
            updateBanner?.invoke()
            statusBanner?.invoke()

            // Centered Connected Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.Secondary.copy(alpha = 0.40f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(
                        elevation = 16.dp,
                        shape = RoundedCornerShape(18.dp),
                        ambientColor = Color(0x1822D3EE),
                        spotColor = Color(0x1822D3EE),
                    ),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 22.dp, vertical = 24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(SynergiColors.SecondaryContainer),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.LaptopWindows,
                            contentDescription = null,
                            tint = SynergiColors.OnSecondaryContainer,
                            modifier = Modifier.size(28.dp),
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(SynergiColors.Secondary),
                        )
                        Text(
                            text = "Connected to $computerName",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = SynergiColors.Ink,
                            textAlign = TextAlign.Center,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Text(
                        text = if (sseConnected) "Live sync active" else "Reconnecting...",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (sseConnected) SynergiColors.Secondary else SynergiColors.InkMuted,
                        maxLines = 1,
                    )
                }
            }

            // Compact Summary List of Active Capabilities (tappable to open each Stitch screen)
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column {
                    CapabilityRow(
                        title = "File & Photo Access",
                        status = when {
                            !allFilesGranted -> "Allow"
                            fileServerRunning -> "Ready"
                            else -> "Share"
                        },
                        statusColor = if (!allFilesGranted) SynergiColors.Error else SynergiColors.Secondary,
                        onClick = { if (!allFilesGranted) onRequestAllFiles() else onOpenTransfer() },
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Transfer History",
                        status = "View & Open",
                        statusColor = SynergiColors.Primary,
                        onClick = onOpenTransfer,
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Screen Mirroring",
                        status = if (isMirroring) "Live ($mirrorFramesSent) • Stop" else "Start",
                        statusColor = if (isMirroring) SynergiColors.Error else SynergiColors.Primary,
                        onClick = onToggleMirror,
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Stay Connected (Screen Off)",
                        status = if (batteryUnrestricted) "Unrestricted" else "Tap to Allow",
                        statusColor = if (batteryUnrestricted) SynergiColors.Secondary else SynergiColors.Error,
                        onClick = onRequestBatteryUnrestricted,
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Laptop Touch Control",
                        status = if (inputEnabled) "Active" else "Enable",
                        statusColor = if (inputEnabled) SynergiColors.Secondary else SynergiColors.Primary,
                        onClick = onRequestInputControl,
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Continuity Camera",
                        status = "Webcam",
                        statusColor = SynergiColors.Secondary,
                        onClick = onOpenWebcam,
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Remote Trackpad",
                        status = "Control",
                        statusColor = SynergiColors.Secondary,
                        onClick = onOpenRemote,
                    )
                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.7f))
                    CapabilityRow(
                        title = "Notifications",
                        status = if (notifSyncEnabled) "Active" else "Paused",
                        statusColor = if (notifSyncEnabled) SynergiColors.Secondary else SynergiColors.InkMuted,
                        onClick = onOpenNotifications,
                    )
                }
            }

            // Small Utility Button
            Surface(
                onClick = onPushClipboard,
                shape = CircleShape,
                color = SynergiColors.SurfaceHigh,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Outlined.ContentPasteGo,
                        contentDescription = null,
                        tint = SynergiColors.Primary,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Push Phone Clipboard",
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.Ink,
                    )
                }
            }
        }

        // Bottom Outlined Disconnect Button
        OutlinedButton(
            onClick = onDisconnect,
            shape = CircleShape,
            border = BorderStroke(1.dp, SynergiColors.Error.copy(alpha = 0.50f)),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
        ) {
            Icon(
                imageVector = Icons.Outlined.LinkOff,
                contentDescription = null,
                tint = SynergiColors.Error,
                modifier = Modifier.size(18.dp),
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Disconnect",
                fontSize = 14.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = SynergiColors.Error,
            )
        }
    }
}

@Composable
private fun CapabilityRow(
    title: String,
    status: String,
    statusColor: Color,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.weight(1f),
        ) {
            Icon(
                imageVector = Icons.Outlined.CheckCircle,
                contentDescription = null,
                tint = statusColor,
                modifier = Modifier.size(20.dp),
            )
            Text(
                text = title,
                fontSize = 14.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = SynergiColors.Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Text(
                text = status,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = statusColor,
                maxLines = 1,
                softWrap = false,
            )
            Icon(
                imageVector = Icons.Outlined.ChevronRight,
                contentDescription = null,
                tint = SynergiColors.InkMuted,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

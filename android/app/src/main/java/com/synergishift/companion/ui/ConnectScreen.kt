package com.synergishift.companion.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.LaptopWindows
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.synergishift.companion.PairedComputer

/**
 * Exact match for Stitch `SynergiMobileConnect.html`:
 * Minimal top bar, glowing central Scan QR Code card, real Paired Computers list
 * (empty when none paired yet), and subtle footer hint.
 * NO raw Laptop URL / Device Name / 6-digit PIN form on this home screen.
 */
@Composable
fun ConnectScreen(
    pairedComputer: PairedComputer?,
    busy: Boolean,
    onOpenSettings: () -> Unit,
    onScanQr: () -> Unit,
    onReconnectPaired: (PairedComputer) -> Unit,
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
        // Minimal Top App Bar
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
                Text(
                    text = "SYNERGi Shift",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = SynergiColors.Ink,
                )
            }
            CircleIconButton(
                icon = Icons.Outlined.Settings,
                contentDescription = "Settings",
                onClick = onOpenSettings,
                tint = SynergiColors.InkMuted,
            )
        }

        // Main Centered Content
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(24.dp, Alignment.CenterVertically),
        ) {
            updateBanner?.invoke()
            statusBanner?.invoke()

            // Central Glowing Scan QR Code Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.Primary.copy(alpha = 0.40f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(
                        elevation = 24.dp,
                        shape = RoundedCornerShape(18.dp),
                        ambientColor = Color(0x243B82F6),
                        spotColor = Color(0x243B82F6),
                    ),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 24.dp, vertical = 28.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(SynergiColors.Primary),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.QrCodeScanner,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(34.dp),
                        )
                    }

                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = "Link Your Computer",
                            fontSize = 24.sp,
                            fontWeight = FontWeight.Bold,
                            color = SynergiColors.Ink,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = "Point your camera at the QR code on your Windows PC or Mac to start continuity.",
                            fontSize = 14.sp,
                            lineHeight = 20.sp,
                            color = SynergiColors.InkMuted,
                            textAlign = TextAlign.Center,
                        )
                    }

                    Button(
                        onClick = onScanQr,
                        enabled = !busy,
                        shape = CircleShapeButton,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SynergiColors.Primary,
                            contentColor = Color.White,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.QrCodeScanner,
                            contentDescription = null,
                            modifier = Modifier.size(20.dp),
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (busy) "Connecting..." else "Scan QR Code on PC",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }

            // Paired Computers List (Minimal — ONLY shows real saved computer)
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Paired Computers",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = SynergiColors.InkMuted,
                )

                if (pairedComputer != null) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = SynergiColors.SurfaceCard,
                        border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(enabled = !busy) { onReconnectPaired(pairedComputer) },
                    ) {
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
                                        .size(44.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(SynergiColors.SurfaceLow),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = Icons.Outlined.LaptopWindows,
                                        contentDescription = null,
                                        tint = SynergiColors.Secondary,
                                        modifier = Modifier.size(22.dp),
                                    )
                                }
                                Column {
                                    Text(
                                        text = pairedComputer.name,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = SynergiColors.Ink,
                                    )
                                    Text(
                                        text = "Ready to Connect",
                                        fontSize = 12.5.sp,
                                        color = SynergiColors.Secondary,
                                        fontWeight = FontWeight.Medium,
                                    )
                                }
                            }
                            Icon(
                                imageVector = Icons.Outlined.ChevronRight,
                                contentDescription = null,
                                tint = SynergiColors.InkMuted,
                            )
                        }
                    }
                } else {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = SynergiColors.SurfaceCard.copy(alpha = 0.7f),
                        border = BorderStroke(1.dp, SynergiColors.OutlineVariant.copy(alpha = 0.75f)),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(42.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SynergiColors.SurfaceLow),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.LaptopWindows,
                                    contentDescription = null,
                                    tint = SynergiColors.InkMuted,
                                    modifier = Modifier.size(20.dp),
                                )
                            }
                            Column {
                                Text(
                                    text = "No computer paired yet",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = SynergiColors.Ink,
                                )
                                Text(
                                    text = "Scan the QR code on your laptop to link",
                                    fontSize = 12.sp,
                                    color = SynergiColors.InkMuted,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Subtle Bottom Status Hint
        Text(
            text = "Open SYNERGi Shift on your Windows PC or Mac to view files & mirror screen.",
            fontSize = 12.5.sp,
            lineHeight = 18.sp,
            color = SynergiColors.InkMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp),
        )
    }
}

private val CircleShapeButton = RoundedCornerShape(50)

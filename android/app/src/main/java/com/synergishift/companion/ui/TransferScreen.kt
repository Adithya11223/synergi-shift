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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.synergishift.companion.ActiveTransferState
import com.synergishift.companion.TransferRecord

/**
 * Exact match for Stitch `SynergiMobileTransfer.html`:
 * Photos & Files pill buttons, live Active Transfer card (ONLY shown during real transfer!),
 * and Recently Sent / Received list (honest empty state when none).
 */
@Composable
fun TransferScreen(
    computerName: String,
    activeTransfer: ActiveTransferState?,
    history: List<TransferRecord>,
    busy: Boolean,
    onBack: () -> Unit,
    onPickPhotos: () -> Unit,
    onPickFiles: () -> Unit,
    onOpenRecord: (TransferRecord) -> Unit = {},
    onClearHistory: () -> Unit = {},
    statusBanner: (@Composable () -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        BackHeaderBar(title = "Transfers & History", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            statusBanner?.invoke()

            // Quick Send Action Card
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.Primary.copy(alpha = 0.35f)),
                shadowElevation = 3.dp,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(22.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(SynergiColors.Primary),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.UploadFile,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(28.dp),
                        )
                    }

                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text(
                            text = "Send to $computerName",
                            fontSize = 19.sp,
                            fontWeight = FontWeight.Bold,
                            color = SynergiColors.Ink,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = "Transfer photos, videos, or files over local Wi-Fi at full speed.",
                            fontSize = 13.sp,
                            color = SynergiColors.InkMuted,
                            textAlign = TextAlign.Center,
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Button(
                            onClick = onPickPhotos,
                            enabled = !busy,
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = SynergiColors.Primary,
                                contentColor = Color.White,
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .height(46.dp),
                        ) {
                            Icon(Icons.Outlined.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Photos", fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedButton(
                            onClick = onPickFiles,
                            enabled = !busy,
                            shape = CircleShape,
                            border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                            modifier = Modifier
                                .weight(1f)
                                .height(46.dp),
                        ) {
                            Icon(
                                Icons.Outlined.Folder,
                                contentDescription = null,
                                tint = SynergiColors.Primary,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Files", color = SynergiColors.Ink, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }

            // Active Transfer Progress (ONLY rendered during a real active transfer)
            if (activeTransfer != null) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "ACTIVE TRANSFER",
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
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.weight(1f),
                                ) {
                                    Icon(
                                        imageVector = if (activeTransfer.direction == "receiving")
                                            Icons.Outlined.Download
                                        else
                                            Icons.Outlined.Upload,
                                        contentDescription = null,
                                        tint = SynergiColors.Primary,
                                        modifier = Modifier.size(20.dp),
                                    )
                                    Text(
                                        text = activeTransfer.fileName,
                                        fontSize = 14.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = SynergiColors.Ink,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Text(
                                    text = "${activeTransfer.speedMbPs} MB/s",
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 12.sp,
                                    color = SynergiColors.Secondary,
                                    fontWeight = FontWeight.Medium,
                                )
                            }

                            LinearProgressIndicator(
                                progress = { (activeTransfer.pct / 100f).coerceIn(0f, 1f) },
                                color = SynergiColors.Primary,
                                trackColor = SynergiColors.SurfaceLow,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(CircleShape),
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = "${formatFileSize(activeTransfer.transferredBytes)} / ${formatFileSize(activeTransfer.totalBytes)}",
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 11.5.sp,
                                    color = SynergiColors.InkMuted,
                                )
                                Text(
                                    text = if (activeTransfer.pct >= 100) "100% • Done" else "${activeTransfer.pct}% • ${activeTransfer.etaSeconds}s left",
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 11.5.sp,
                                    color = SynergiColors.InkMuted,
                                )
                            }
                        }
                    }
                }
            }

            // Recent Sent / Received Items (tap any item to open file/video/photo or folder!)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "TRANSFER HISTORY (${history.size})",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = SynergiColors.InkMuted,
                    )
                    if (history.isNotEmpty()) {
                        Text(
                            text = "Clear",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = SynergiColors.Primary,
                            modifier = Modifier.clickable { onClearHistory() },
                        )
                    }
                }
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SynergiColors.SurfaceCard,
                    border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    if (history.isEmpty()) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp, vertical = 26.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                text = "No transfers yet",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = SynergiColors.Ink,
                            )
                            Text(
                                text = "Tap Photos or Files above to send over Wi-Fi.",
                                fontSize = 12.sp,
                                color = SynergiColors.InkMuted,
                                textAlign = TextAlign.Center,
                            )
                        }
                    } else {
                        Column {
                            history.forEachIndexed { idx, rec ->
                                if (idx > 0) {
                                    HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.65f))
                                }
                                val lowerName = rec.fileName.lowercase()
                                val itemIcon = when {
                                    rec.status == "Failed" -> Icons.Outlined.ErrorOutline
                                    rec.mime.startsWith("video/") || lowerName.endsWith(".mp4") || lowerName.endsWith(".mkv") || lowerName.endsWith(".mov") -> Icons.Outlined.Videocam
                                    rec.mime.startsWith("image/") || lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") || lowerName.endsWith(".png") || lowerName.endsWith(".webp") -> Icons.Outlined.Image
                                    rec.mime.startsWith("audio/") || lowerName.endsWith(".mp3") || lowerName.endsWith(".m4a") || lowerName.endsWith(".wav") -> Icons.Outlined.Audiotrack
                                    else -> Icons.Outlined.Description
                                }
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable(enabled = rec.status != "Failed") { onOpenRecord(rec) }
                                        .padding(horizontal = 16.dp, vertical = 13.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        modifier = Modifier.weight(1f),
                                    ) {
                                        Icon(
                                            imageVector = itemIcon,
                                            contentDescription = null,
                                            tint = if (rec.status == "Failed") SynergiColors.Error else SynergiColors.Secondary,
                                            modifier = Modifier.size(21.dp),
                                        )
                                        Column {
                                            Text(
                                                text = rec.fileName,
                                                fontSize = 14.sp,
                                                fontWeight = FontWeight.Medium,
                                                color = SynergiColors.Ink,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                            Text(
                                                text = "${formatFileSize(rec.sizeBytes)} • ${rec.status}${if (rec.status != "Failed") " • Tap to open" else ""}",
                                                fontFamily = FontFamily.Monospace,
                                                fontSize = 11.sp,
                                                color = SynergiColors.InkMuted,
                                            )
                                        }
                                    }
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Text(
                                            text = rec.timeLabel,
                                            fontFamily = FontFamily.Monospace,
                                            fontSize = 11.sp,
                                            color = SynergiColors.InkMuted,
                                        )
                                        if (rec.status != "Failed") {
                                            Icon(
                                                imageVector = Icons.Outlined.ChevronRight,
                                                contentDescription = null,
                                                tint = SynergiColors.InkMuted,
                                                modifier = Modifier.size(16.dp),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

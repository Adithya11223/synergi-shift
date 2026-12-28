package com.synergishift.companion.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.synergishift.companion.SessionStore

/**
 * Exact match for Stitch `SynergiMobileNotifications.html`:
 * Master Mirror toggle card, Allowed Apps toggles (persisted & honored by
 * SynergiNotificationListener), and "Send Test Alert to PC" footer pill.
 */
@Composable
fun NotificationsScreen(
    computerName: String,
    onBack: () -> Unit,
    onSendTestAlert: () -> Unit,
    statusBanner: (@Composable () -> Unit)? = null,
) {
    val ctx = LocalContext.current
    var masterEnabled by remember { mutableStateOf(SessionStore.isNotifSyncEnabled(ctx)) }
    var allowedApps by remember { mutableStateOf(SessionStore.getAllowedApps(ctx)) }

    val apps = listOf("WhatsApp", "Messages (SMS)", "Gmail", "Slack")

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        BackHeaderBar(title = "Notification Sync", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            statusBanner?.invoke()

            // Master Toggle Card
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
                                .size(44.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(SynergiColors.SecondaryContainer),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                Icons.Outlined.NotificationsActive,
                                contentDescription = null,
                                tint = SynergiColors.OnSecondaryContainer,
                                modifier = Modifier.size(22.dp),
                            )
                        }
                        Column {
                            Text(
                                text = "Mirror to $computerName",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = SynergiColors.Ink,
                            )
                            Text(
                                text = "Forward alerts over Wi-Fi",
                                fontSize = 12.5.sp,
                                color = SynergiColors.InkMuted,
                            )
                        }
                    }
                    StitchToggle(
                        checked = masterEnabled,
                        onCheckedChange = {
                            masterEnabled = it
                            SessionStore.setNotifSyncEnabled(ctx, it)
                        },
                    )
                }
            }

            // Per-App Forwarding List
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "ALLOWED APPS",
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
                        apps.forEachIndexed { idx, app ->
                            if (idx > 0) {
                                HorizontalDivider(color = SynergiColors.OutlineVariant.copy(alpha = 0.65f))
                            }
                            val checked = allowedApps.contains(app)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 18.dp, vertical = 14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = app,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = SynergiColors.Ink,
                                )
                                StitchToggle(
                                    checked = checked,
                                    onCheckedChange = { next ->
                                        SessionStore.setAppAllowed(ctx, app, next)
                                        allowedApps = SessionStore.getAllowedApps(ctx)
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }

        // Send Test Alert to PC CTA
        Button(
            onClick = onSendTestAlert,
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(
                containerColor = SynergiColors.Primary,
                contentColor = Color.White,
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
        ) {
            Icon(Icons.Outlined.Send, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Send Test Alert to PC", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

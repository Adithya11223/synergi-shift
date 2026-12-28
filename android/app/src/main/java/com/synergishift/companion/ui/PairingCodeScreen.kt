package com.synergishift.companion.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Lan
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Pin
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Exact match for Stitch `SynergiMobilePairingCode.html`:
 * Dedicated Manual Pairing screen reached from "Enter Pairing Code" inside the QR Scanner.
 * Features segmented 6-digit PIN boxes (XXX - XXX), optional Local IP address (auto-discovers
 * the laptop on Wi-Fi/Hotspot if blank!), and "Scan QR Code Instead" footer link.
 */
@Composable
fun PairingCodeScreen(
    initialIp: String,
    busy: Boolean,
    discovering: Boolean,
    onBack: () -> Unit,
    onScanQrInstead: () -> Unit,
    onAutoDiscover: () -> Unit,
    onConnect: (pin: String, ipOrUrl: String) -> Unit,
    statusBanner: (@Composable () -> Unit)? = null,
) {
    var pin by remember { mutableStateOf("") }
    var ipText by remember(initialIp) { mutableStateOf(initialIp) }
    val pinFocus = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        try {
            pinFocus.requestFocus()
        } catch (_: Exception) {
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
        BackHeaderBar(title = "Manual Pairing", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
        ) {
            statusBanner?.invoke()

            Surface(
                shape = RoundedCornerShape(20.dp),
                color = SynergiColors.SurfaceCard,
                border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
                shadowElevation = 4.dp,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 26.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(18.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(SynergiColors.Primary),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Pin,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(28.dp),
                        )
                    }

                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = "Enter 6-Digit PIN",
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            color = SynergiColors.Ink,
                        )
                        Text(
                            text = "Type the pairing code shown at the bottom of your SYNERGi Shift Desktop window.",
                            fontSize = 13.5.sp,
                            lineHeight = 19.sp,
                            color = SynergiColors.InkMuted,
                            textAlign = TextAlign.Center,
                        )
                    }

                    // 6-Digit Segmented PIN Input backed by a single reliable BasicTextField
                    BasicTextField(
                        value = pin,
                        onValueChange = { raw ->
                            pin = raw.filter { it.isDigit() }.take(6)
                        },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier
                            .fillMaxWidth()
                            .focusRequester(pinFocus),
                        decorationBox = {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        try {
                                            pinFocus.requestFocus()
                                        } catch (_: Exception) {
                                        }
                                    },
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                for (i in 0..5) {
                                    if (i == 3) {
                                        Text(
                                            text = "-",
                                            fontFamily = FontFamily.Monospace,
                                            fontSize = 20.sp,
                                            color = SynergiColors.InkMuted,
                                            modifier = Modifier.padding(horizontal = 4.dp),
                                        )
                                    }
                                    val ch = pin.getOrNull(i)?.toString().orEmpty()
                                    val focused = i == pin.length || (pin.length == 6 && i == 5)
                                    Box(
                                        modifier = Modifier
                                            .padding(horizontal = 3.dp)
                                            .size(width = 40.dp, height = 50.dp)
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(SynergiColors.SurfaceLow)
                                            .border(
                                                width = if (focused) 1.5.dp else 1.dp,
                                                color = if (focused) SynergiColors.Primary else SynergiColors.OutlineVariant,
                                                shape = RoundedCornerShape(10.dp),
                                            ),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(
                                            text = ch,
                                            fontFamily = FontFamily.Monospace,
                                            fontSize = 22.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = SynergiColors.Ink,
                                        )
                                    }
                                }
                            }
                        },
                    )

                    // Optional Local IP Input
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "Local IP Address (Optional)",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = SynergiColors.InkMuted,
                            )
                            Text(
                                text = if (discovering) "Searching..." else "Auto-Find",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = SynergiColors.Primary,
                                modifier = Modifier.clickable(enabled = !discovering && !busy) { onAutoDiscover() },
                            )
                        }
                        OutlinedTextField(
                            value = ipText,
                            onValueChange = { ipText = it },
                            placeholder = {
                                Text(
                                    "Leave blank to auto-find",
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 13.sp,
                                )
                            },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.Outlined.Lan,
                                    contentDescription = null,
                                    tint = SynergiColors.InkMuted,
                                    modifier = Modifier.size(18.dp),
                                )
                            },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            textStyle = LocalTextStyle.current.copy(
                                fontFamily = FontFamily.Monospace,
                                fontSize = 14.sp,
                                color = SynergiColors.Ink,
                            ),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    Button(
                        onClick = { onConnect(pin, ipText) },
                        enabled = !busy && pin.length == 6,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SynergiColors.Primary,
                            contentColor = Color.White,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp),
                    ) {
                        Icon(Icons.Outlined.Link, contentDescription = null, modifier = Modifier.size(19.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (busy) "Connecting..." else "Connect to PC",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 8.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = "Scan QR Code Instead",
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                color = SynergiColors.Primary,
                modifier = Modifier.clickable { onScanQrInstead() },
            )
        }
    }
}

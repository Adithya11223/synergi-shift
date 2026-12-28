package com.synergishift.companion.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.SyncAlt
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Exact Frosted Azure & Mint tokens from Stitch design-systems/synergi-shift/DESIGN.md
object SynergiColors {
    val Surface = Color(0xFFF2F5FB)
    val SurfaceLow = Color(0xFFE8EEF7)
    val SurfaceCard = Color(0xFFFFFFFF)
    val SurfaceHigh = Color(0xFFEDF2FA)
    val Ink = Color(0xFF0B1C30)
    val InkMuted = Color(0xFF414753)
    val OutlineVariant = Color(0xFFC1C6D5)
    val Primary = Color(0xFF0066CC)
    val PrimaryDark = Color(0xFF004E9F)
    val Secondary = Color(0xFF006C4A)
    val SecondaryContainer = Color(0xFF82F5C1)
    val OnSecondaryContainer = Color(0xFF004B32)
    val Error = Color(0xFFBF0715)
    val ErrorContainer = Color(0xFFFFDAD6)
}

fun formatFileSize(bytes: Long): String = when {
    bytes < 1024L -> "$bytes B"
    bytes < 1024L * 1024L -> String.format("%.1f KB", bytes / 1024.0)
    bytes < 1024L * 1024L * 1024L -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
    else -> String.format("%.2f GB", bytes / (1024.0 * 1024.0 * 1024.0))
}

@Composable
fun BrandLogoMark(sizeDp: Int = 36) {
    Box(
        modifier = Modifier
            .size(sizeDp.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(SynergiColors.Primary),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = Icons.Outlined.SyncAlt,
            contentDescription = "SYNERGi Shift",
            tint = Color.White,
            modifier = Modifier.size((sizeDp * 0.56f).dp),
        )
    }
}

@Composable
fun BackHeaderBar(
    title: String,
    subtitle: String? = null,
    onBack: () -> Unit,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        CircleIconButton(icon = Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", onClick = onBack)
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f).padding(horizontal = 8.dp)) {
            Text(
                text = title,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = SynergiColors.Ink,
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    fontSize = 12.sp,
                    color = SynergiColors.Secondary,
                    fontWeight = FontWeight.Medium,
                )
            }
        }
        if (trailing != null) {
            trailing()
        } else {
            Spacer(modifier = Modifier.size(40.dp))
        }
    }
}

@Composable
fun CircleIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    tint: Color = SynergiColors.Ink,
    containerColor: Color = SynergiColors.SurfaceCard,
) {
    Surface(
        onClick = onClick,
        shape = CircleShape,
        color = containerColor,
        border = BorderStroke(1.dp, SynergiColors.OutlineVariant),
        modifier = Modifier.size(40.dp),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = tint,
                modifier = Modifier.size(20.dp),
            )
        }
    }
}

@Composable
fun LiveBadge(label: String = "Live", active: Boolean = true) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .clip(CircleShape)
            .background(if (active) SynergiColors.SecondaryContainer else SynergiColors.SurfaceLow)
            .border(
                width = 1.dp,
                color = if (active) SynergiColors.Secondary.copy(alpha = 0.35f) else SynergiColors.OutlineVariant,
                shape = CircleShape,
            )
            .padding(horizontal = 12.dp, vertical = 5.dp),
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(if (active) SynergiColors.Secondary else SynergiColors.InkMuted),
        )
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (active) SynergiColors.OnSecondaryContainer else SynergiColors.InkMuted,
        )
    }
}

@Composable
fun StitchToggle(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val trackColor by animateColorAsState(
        targetValue = if (checked) SynergiColors.Secondary else SynergiColors.OutlineVariant,
        label = "toggleTrack",
    )
    val thumbOffset by animateDpAsState(
        targetValue = if (checked) 22.dp else 2.dp,
        label = "toggleThumb",
    )
    Box(
        modifier = modifier
            .size(width = 46.dp, height = 26.dp)
            .clip(CircleShape)
            .background(trackColor)
            .clickable { onCheckedChange(!checked) },
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            modifier = Modifier
                .offset(x = thumbOffset)
                .size(22.dp)
                .clip(CircleShape)
                .background(Color.White),
        )
    }
}

@Composable
fun StatusBanner(
    message: String,
    isError: Boolean,
    onDismiss: () -> Unit,
) {
    Surface(
        onClick = onDismiss,
        shape = RoundedCornerShape(14.dp),
        color = if (isError) SynergiColors.ErrorContainer else SynergiColors.SecondaryContainer.copy(alpha = 0.45f),
        border = BorderStroke(
            1.dp,
            if (isError) SynergiColors.Error.copy(alpha = 0.35f) else SynergiColors.Secondary.copy(alpha = 0.3f),
        ),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(
                imageVector = if (isError) Icons.Outlined.ErrorOutline else Icons.Outlined.CheckCircle,
                contentDescription = null,
                tint = if (isError) SynergiColors.Error else SynergiColors.Secondary,
                modifier = Modifier.size(18.dp),
            )
            Text(
                text = message,
                fontSize = 12.5.sp,
                fontWeight = FontWeight.Medium,
                color = if (isError) SynergiColors.Error else SynergiColors.OnSecondaryContainer,
            )
        }
    }
}

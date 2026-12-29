package com.synergishift.companion.ui

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.synergishift.companion.UpdateChecker
import kotlinx.coroutines.delay

/**
 * Clean 1.5s animated launch intro matching SYNERGi Shift's Mist Pearl & Deep Teal design.
 */
@Composable
fun SplashIntro(onFinished: () -> Unit) {
    var started by remember { mutableStateOf(false) }
    var fadingOut by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        started = true
        delay(1150)
        fadingOut = true
        delay(350)
        onFinished()
    }

    val logoScale by animateFloatAsState(
        targetValue = if (started) 1f else 0.72f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow),
        label = "logoScale",
    )
    val contentAlpha by animateFloatAsState(
        targetValue = if (fadingOut) 0f else if (started) 1f else 0f,
        animationSpec = tween(durationMillis = 360, easing = FastOutSlowInEasing),
        label = "contentAlpha",
    )
    val barProgress by animateFloatAsState(
        targetValue = if (started) 1f else 0.08f,
        animationSpec = tween(durationMillis = 1050, easing = FastOutSlowInEasing),
        label = "barProgress",
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SynergiColors.Surface)
            .alpha(contentAlpha)
            .safeDrawingPadding(),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
            modifier = Modifier.padding(horizontal = 32.dp),
        ) {
            Box(modifier = Modifier.scale(logoScale)) {
                BrandLogoMark(sizeDp = 76)
            }
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(
                    text = "SYNERGi Shift",
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Bold,
                    color = SynergiColors.Ink,
                )
                Text(
                    text = "Seamless Phone & PC Continuity",
                    fontSize = 13.5.sp,
                    color = SynergiColors.InkMuted,
                    textAlign = TextAlign.Center,
                )
            }
            LinearProgressIndicator(
                progress = { barProgress },
                color = SynergiColors.Primary,
                trackColor = SynergiColors.SurfaceHigh,
                modifier = Modifier
                    .width(164.dp)
                    .height(4.dp)
                    .clip(CircleShape),
            )
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 28.dp),
        ) {
            Text(
                text = "Designed and Built by Synergi Group",
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Medium,
                color = SynergiColors.InkMuted,
            )
            Text(
                text = "v${UpdateChecker.CURRENT_VERSION}",
                fontFamily = FontFamily.Monospace,
                fontSize = 10.5.sp,
                color = SynergiColors.InkMuted.copy(alpha = 0.7f),
            )
        }
    }
}

/**
 * Clean translucent loading overlay displayed whenever background operations are running
 * (pairing, scanning Wi-Fi/Hotspot, reconnecting, or preparing large files).
 */
@Composable
fun LoadingOverlay(message: String) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.28f)),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = SynergiColors.SurfaceCard,
            shadowElevation = 12.dp,
            modifier = Modifier.padding(horizontal = 32.dp),
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 28.dp, vertical = 22.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                CircularProgressIndicator(
                    color = SynergiColors.Primary,
                    strokeWidth = 3.dp,
                    modifier = Modifier.size(34.dp),
                )
                Text(
                    text = message,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = SynergiColors.Ink,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                )
            }
        }
    }
}

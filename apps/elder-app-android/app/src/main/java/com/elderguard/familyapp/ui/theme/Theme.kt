package com.elderguard.familyapp.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape

private val ElderColors = lightColorScheme(
    primary = CalmBlue,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFDCEAF3),
    onPrimaryContainer = DeepBlue,
    secondary = MintGreen,
    onSecondary = Color.White,
    secondaryContainer = SoftMint,
    onSecondaryContainer = Color(0xFF1E5F58),
    background = SoftPaper,
    onBackground = WarmText,
    surface = Color.White,
    onSurface = WarmText,
    surfaceVariant = Color(0xFFE2F5F1),
    onSurfaceVariant = MutedText,
    outline = SoftLine,
    error = Coral500,
    onError = Color.White,
    errorContainer = DangerSurface,
    onErrorContainer = Color(0xFF7A352B)
)

private val ElderShapes = Shapes(
    extraSmall = RoundedCornerShape(ElderShape.small),
    small = RoundedCornerShape(ElderShape.small),
    medium = RoundedCornerShape(ElderShape.medium),
    large = RoundedCornerShape(ElderShape.large),
    extraLarge = RoundedCornerShape(ElderShape.large)
)

@Composable
fun ElderGuardElderTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ElderColors,
        typography = AppTypography,
        shapes = ElderShapes,
        content = content
    )
}

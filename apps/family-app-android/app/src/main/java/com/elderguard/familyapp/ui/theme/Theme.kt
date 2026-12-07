package com.elderguard.familyapp.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color

private val LightColors = lightColorScheme(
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
    surfaceVariant = SoftMint,
    onSurfaceVariant = MutedText,
    outline = SoftLine,
    error = Coral500,
    onError = Color.White,
    errorContainer = DangerSurface,
    onErrorContainer = Color(0xFF7A352B)
)

private val FamilyShapes = Shapes(
    extraSmall = RoundedCornerShape(FamilyShape.small),
    small = RoundedCornerShape(FamilyShape.small),
    medium = RoundedCornerShape(FamilyShape.medium),
    large = RoundedCornerShape(FamilyShape.large),
    extraLarge = RoundedCornerShape(FamilyShape.large)
)

@Composable
fun ElderGuardFamilyTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColors,
        typography = AppTypography,
        shapes = FamilyShapes,
        content = content
    )
}

package com.elderguard.familyapp.ui.theme

import androidx.compose.ui.graphics.Color

// The 0902 navy/teal treatment gives family members a stronger at-a-glance hierarchy.
val DeepBlue = Color(0xFF0B2D4D)
val CalmBlue = Color(0xFF164A73)
val MintGreen = Color(0xFF1A9B8F)
val SoftMint = Color(0xFFDDF4F1)
val SoftPaper = Color(0xFFF4F8FB)
val SoftLine = Color(0xFFE5EDF3)
val WarmText = Color(0xFF0B2D4D)
val MutedText = Color(0xFF6D7E8E)
val Coral500 = Color(0xFFE76F51)
val Amber500 = Color(0xFFF4A261)
val WarningSurface = Color(0xFFFDF0E3)
val DangerSurface = Color(0xFFFDEAE5)
val SuccessSurface = Color(0xFFE2F5F1)

// Semantic aliases retain compatibility with the existing family care screens.
val Navy900 = DeepBlue
val Navy700 = CalmBlue
val Teal500 = MintGreen
val Teal100 = SoftMint
val Slate050 = SoftPaper
val Slate100 = SoftLine
val Slate500 = MutedText

// Compatibility aliases for existing UI code while it is restyled.
val Purple500 = Navy700
val Purple100 = Teal100.copy(alpha = 0.32f)
val Cream = SoftPaper
val Yellow500 = Amber500
val Gray050 = Slate050
val Gray200 = Slate100
val Gray500 = Slate500
val Ink = Navy900

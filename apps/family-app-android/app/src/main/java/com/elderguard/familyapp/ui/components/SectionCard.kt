package com.elderguard.familyapp.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.ui.theme.Cream
import com.elderguard.familyapp.ui.theme.FamilyElevation
import com.elderguard.familyapp.ui.theme.FamilySpacing

val TopInfoHeight = 190.dp
val TopInfoLeadHeight = 32.dp

@Composable
fun DesignDivider(modifier: Modifier = Modifier) {
    val detailShape = RoundedCornerShape(topStart = 36.dp, topEnd = 0.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(24.dp)
            .background(Cream)
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(24.dp)
                .offset(y = (-8).dp)
        ) {
            val boundaryY = 8.dp.toPx()
            val radius = 36.dp.toPx()
            val boundary = Path().apply {
                moveTo(0f, boundaryY + radius)
                quadraticBezierTo(0f, boundaryY, radius, boundaryY)
                lineTo(size.width, boundaryY)
            }

            drawPath(
                path = boundary,
                color = Color.Black.copy(alpha = 0.025f),
                style = Stroke(width = 12.dp.toPx())
            )
            drawPath(
                path = boundary,
                color = Color.Black.copy(alpha = 0.05f),
                style = Stroke(width = 7.dp.toPx())
            )
            drawPath(
                path = boundary,
                color = Color.Black.copy(alpha = 0.08f),
                style = Stroke(width = 3.dp.toPx())
            )
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.White, detailShape)
        )
    }
}

@Composable
fun SectionCard(
    title: String,
    modifier: Modifier = Modifier,
    color: Color = MaterialTheme.colorScheme.surface,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = color,
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shadowElevation = FamilyElevation.card
    ) {
        Column(
            modifier = Modifier.padding(FamilySpacing.lg),
            verticalArrangement = Arrangement.spacedBy(FamilySpacing.md)
        ) {
            Text(text = title, style = MaterialTheme.typography.titleSmall)
            content()
        }
    }
}

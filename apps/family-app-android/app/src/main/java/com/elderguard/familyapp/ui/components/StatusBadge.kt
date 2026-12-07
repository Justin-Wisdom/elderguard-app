package com.elderguard.familyapp.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.ui.theme.Amber500
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.Teal500

@Composable
fun StatusBadge(text: String) {
    val color = when {
        text.contains("L4") || text.contains("紧急") || text.contains("高风险") -> Coral500
        text.contains("L3") || text.contains("重点") || text.contains("中度") -> Amber500
        else -> Teal500
    }

    Row(
        modifier = Modifier
            .background(
                color = color.copy(alpha = 0.14f),
                shape = RoundedCornerShape(999.dp)
            )
            .padding(PaddingValues(horizontal = 12.dp, vertical = 6.dp))
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall,
            color = color
        )
    }
}

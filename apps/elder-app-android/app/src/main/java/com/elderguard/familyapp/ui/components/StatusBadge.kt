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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.domain.ProtectionStatus
import com.elderguard.familyapp.domain.ScamRiskLevel
import com.elderguard.familyapp.ui.theme.Amber500
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.MintGreen

@Composable
fun StatusBadge(level: ScamRiskLevel) {
    val (label, color) = when (level) {
        ScamRiskLevel.LOW -> "低风险" to MintGreen
        ScamRiskLevel.MEDIUM -> "中风险" to Amber500
        ScamRiskLevel.HIGH -> "高风险" to Coral500
    }

    BadgeContainer(label = label, color = color)
}

@Composable
fun StatusBadge(status: ProtectionStatus) {
    val (label, color) = when (status) {
        ProtectionStatus.ACTIVE -> "已开启" to MintGreen
        ProtectionStatus.WATCHING -> "监测中" to Amber500
        ProtectionStatus.NEED_CONFIRMATION -> "待确认" to Coral500
    }

    BadgeContainer(label = label, color = color)
}

@Composable
private fun BadgeContainer(
    label: String,
    color: Color
) {
    Row(
        modifier = Modifier
            .background(
                color = color.copy(alpha = 0.12f),
                shape = RoundedCornerShape(999.dp)
            )
            .padding(PaddingValues(horizontal = 12.dp, vertical = 6.dp))
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = color
        )
    }
}

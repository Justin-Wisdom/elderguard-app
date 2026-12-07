package com.elderguard.familyapp.ui.alerts

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.HealthAndSafety
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.FamilyRepository
import com.elderguard.familyapp.domain.AlertItem
import com.elderguard.familyapp.domain.AlertType
import com.elderguard.familyapp.domain.PsychologyInsight
import com.elderguard.familyapp.domain.ScamAnalysis
import com.elderguard.familyapp.domain.FallMultimodalReport
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.components.StatusBadge
import com.elderguard.familyapp.ui.refresh.FamilyPullToRefreshBox
import com.elderguard.familyapp.ui.refresh.RefreshDefaults
import com.elderguard.familyapp.ui.refresh.rememberRefreshTrigger
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.Navy700
import com.elderguard.familyapp.ui.theme.Slate500
import com.elderguard.familyapp.ui.theme.Teal100
import kotlinx.coroutines.delay

@Composable
fun AlertsScreen(repository: FamilyRepository = FamilyRepository()) {
    // Keep the repository stable across Compose recompositions; otherwise in-flight loads are cancelled.
    val dataRepository = remember { repository }
    val refreshTrigger = rememberRefreshTrigger()
    val refreshGeneration = refreshTrigger.generation
    val alertsResult by produceState<Result<List<AlertItem>>?>(initialValue = null, dataRepository, refreshGeneration) {
        while (true) {
            try {
                value = runCatching { dataRepository.loadAlerts() }
            } finally {
                refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "alerts-list")
            }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val psychologyResult by produceState<Result<List<PsychologyInsight>>?>(initialValue = null, dataRepository, refreshGeneration) {
        while (true) {
            try {
                value = runCatching { dataRepository.loadPsychologyInsights() }
            } finally {
                refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "alerts-psychology")
            }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val scamResult by produceState<Result<List<ScamAnalysis>>?>(initialValue = null, dataRepository, refreshGeneration) {
        while (true) {
            try {
                value = runCatching { dataRepository.loadScamAnalyses() }
            } finally {
                refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "alerts-scam")
            }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val fallReportsResult by produceState<Result<List<FallMultimodalReport>>?>(initialValue = null, dataRepository, refreshGeneration) {
        while (true) {
            try {
                value = runCatching { dataRepository.loadFallMultimodalReports() }
            } finally {
                refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "alerts-fall-reports")
            }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val alerts = alertsResult?.getOrNull().orEmpty()
    val psychologyInsights = psychologyResult?.getOrNull().orEmpty()
    val scamAnalyses = scamResult?.getOrNull().orEmpty()
    val fallReports = fallReportsResult?.getOrNull().orEmpty()
    var selectedTypes by remember { mutableStateOf(setOf(AlertType.FALL, AlertType.PSYCHOLOGY, AlertType.SCAM)) }
    var selectedLevels by remember { mutableStateOf(setOf("L3", "L4")) }
    var periodDays by remember { mutableStateOf(0) }
    val filteredAlerts = alerts.filter {
        val cutoff = if (periodDays == 0) 0L else System.currentTimeMillis() - periodDays * 24L * 60L * 60L * 1000L
        it.type in selectedTypes && (selectedLevels.isEmpty() || it.level in selectedLevels) && (it.occurredAtEpochMillis == 0L || it.occurredAtEpochMillis >= cutoff)
    }

    FamilyPullToRefreshBox(
        onRefresh = { refreshTrigger.refresh(expectedCompletions = 4) },
        isRefreshing = refreshTrigger.isRefreshing
    ) {
        LazyColumn(
            contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 20.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
            modifier = Modifier.background(MaterialTheme.colorScheme.background)
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    BoxHeader()

                    AlertOverview(alerts, psychologyInsights, scamAnalyses, fallReports)
                    AlertSyncStatus(
                        alertsResult = alertsResult,
                        analysisFailures = listOf(psychologyResult, scamResult, fallReportsResult).count { it?.isFailure == true }
                    )

                    if (alertsResult?.isFailure == true) {
                        SectionCard(title = "正式预警暂未同步", color = Coral500.copy(alpha = .08f)) {
                            Text(
                                "服务器暂时没有返回预警记录。这不代表设备异常；请确认登录状态与网络后下拉刷新。",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Coral500
                            )
                        }
                    }

                    SectionCard(title = "筛选预警（可叠加）") {
                        Text("风险类型", style = MaterialTheme.typography.labelLarge)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(listOf(AlertType.FALL, AlertType.PSYCHOLOGY, AlertType.SCAM)) { type ->
                                FilterChip(
                                    selected = type in selectedTypes,
                                    onClick = { selectedTypes = if (type in selectedTypes) selectedTypes - type else selectedTypes + type },
                                    label = { Text(type.label) }
                                )
                            }
                        }
                        Text("风险等级", style = MaterialTheme.typography.labelLarge)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(listOf("L3", "L4")) { level ->
                                FilterChip(selected = level in selectedLevels, onClick = { selectedLevels = if (level in selectedLevels) selectedLevels - level else selectedLevels + level }, label = { Text(level) })
                            }
                            item { FilterChip(selected = selectedLevels.isEmpty(), onClick = { selectedLevels = emptySet() }, label = { Text("全部") }) }
                        }
                        Text("时间范围", style = MaterialTheme.typography.labelLarge)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(listOf(0 to "全部", 1 to "24小时", 7 to "7天", 30 to "30天")) { (days, label) ->
                                FilterChip(selected = periodDays == days, onClick = { periodDays = days }, label = { Text(label) })
                            }
                        }
                        Text(
                            text = "当前筛选显示 ${filteredAlerts.size} 条正式预警。",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Slate500
                        )
                    }

                    if (alertsResult == null && psychologyResult == null && scamResult == null && fallReportsResult == null) {
                        CircularProgressIndicator()
                    }

                    if (psychologyInsights.isNotEmpty() &&
                        AlertType.PSYCHOLOGY in selectedTypes && (selectedLevels.isEmpty() || psychologyInsights.any { it.riskLevel in selectedLevels })
                    ) {
                        SectionCard(title = "心理升级事件") {
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                psychologyInsights.take(3).forEach { insight ->
                                    PsychologyAlertCard(insight)
                                }
                            }
                        }
                    }

                    if (scamAnalyses.isNotEmpty() &&
                        AlertType.SCAM in selectedTypes && (selectedLevels.isEmpty() || scamAnalyses.any { it.level in selectedLevels })
                    ) {
                        SectionCard(title = "诈骗分析流") {
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                scamAnalyses.take(5).forEach { analysis ->
                                    ScamAnalysisCard(analysis)
                                }
                            }
                        }
                    }

                    if (fallReports.isNotEmpty() &&
                        AlertType.FALL in selectedTypes && (selectedLevels.isEmpty() || fallReports.any { it.level in selectedLevels })
                    ) {
                        SectionCard(title = "跌倒报告") {
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                fallReports.take(3).forEach { report ->
                                    FallReportAlertCard(report)
                                }
                            }
                        }
                    }
                }
            }

            items(filteredAlerts, key = { it.id }) { alert ->
                AlertCard(alert)
            }
        }
    }
}

@Composable
private fun AlertOverview(
    alerts: List<AlertItem>,
    psychology: List<PsychologyInsight>,
    scam: List<ScamAnalysis>,
    fallReports: List<FallMultimodalReport>
) {
    val urgent = alerts.count { it.level == "L3" || it.level == "L4" }
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        AlertMetric("待关注", urgent.toString(), "L3-L4", Coral500, Modifier.weight(1f))
        AlertMetric("风险记录", (psychology.size + scam.size).toString(), "心理 / 反诈", Navy700, Modifier.weight(1f))
        AlertMetric("跌倒报告", fallReports.size.toString(), "综合记录", Teal100, Modifier.weight(1f))
    }
}

@Composable
private fun AlertSyncStatus(
    alertsResult: Result<List<AlertItem>>?,
    analysisFailures: Int
) {
    val (title, detail, tint) = when {
        alertsResult == null -> Triple("正在同步预警", "正在读取服务器的正式预警与分析结果。", Navy700)
        alertsResult.isFailure -> Triple("预警记录暂未同步", "请检查网络或重新登录后下拉刷新。", Coral500)
        analysisFailures > 0 -> Triple("正式预警已同步", "部分辅助分析暂不可用，不影响当前正式预警。", Color(0xFFE0A11A))
        else -> Triple("实时数据已同步", "预警、心理、反诈与跌倒报告均已更新。", com.elderguard.familyapp.ui.theme.Teal500)
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(tint.copy(alpha = .09f), RoundedCornerShape(14.dp))
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(9.dp).background(tint, CircleShape))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = MaterialTheme.typography.labelLarge, color = tint)
            Text(detail, style = MaterialTheme.typography.bodySmall, color = Slate500)
        }
    }
}

@Composable
private fun AlertMetric(title: String, value: String, caption: String, color: Color, modifier: Modifier) {
    Surface(modifier = modifier, shape = RoundedCornerShape(14.dp), color = if (color == Teal100) Teal100 else color.copy(alpha = .10f)) {
        Column(Modifier.padding(horizontal = 12.dp, vertical = 13.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(title, style = MaterialTheme.typography.labelSmall, color = Slate500)
            Text(value, style = MaterialTheme.typography.titleLarge, color = if (color == Teal100) Navy700 else color, fontWeight = FontWeight.Bold)
            Text(caption, style = MaterialTheme.typography.labelSmall, color = Slate500)
        }
    }
}

@Composable
private fun FallReportAlertCard(report: FallMultimodalReport) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Teal100.copy(alpha = 0.5f), RoundedCornerShape(14.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(7.dp)
    ) {
        StatusBadge("跌倒报告 · ${report.level}")
        Text(report.summary, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text("IMU：${report.imuSummary}", style = MaterialTheme.typography.bodySmall)
        Text("建议：${report.recommendation}", style = MaterialTheme.typography.bodyMedium, color = Navy700)
        Text("生成于 ${report.generatedAt}", style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
private fun ScamAnalysisCard(analysis: ScamAnalysis) {
    val riskColor = when {
        analysis.level == "L4" -> Coral500
        analysis.level == "L3" -> androidx.compose.ui.graphics.Color(0xFFE0A11A)
        else -> Navy700
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(riskColor.copy(alpha = .08f), RoundedCornerShape(14.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(7.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatusBadge("${analysis.level} · ${analysis.score}分")
            StatusBadge(analysis.channel)
        }
        Text(analysis.scamType, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text("${analysis.elderName} · ${analysis.createdAt} · ${analysis.senderNumber}", style = MaterialTheme.typography.bodySmall)
        Text(analysis.explanation, style = MaterialTheme.typography.bodyMedium)
        if (analysis.tactics.isNotEmpty()) {
            Text("命中信号：${analysis.tactics.joinToString("、")}", style = MaterialTheme.typography.bodySmall)
        }
        Text("家属建议：${analysis.familyAdvice}", style = MaterialTheme.typography.bodyMedium, color = Coral500)
    }
}

@Composable
private fun BoxHeader() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Brush.linearGradient(listOf(Navy700, com.elderguard.familyapp.ui.theme.Teal500)), RoundedCornerShape(18.dp))
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = "预警中心",
            style = MaterialTheme.typography.headlineMedium,
            color = Color.White,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "把跌倒、心理和诈骗三类预警放在同一处查看，家属可以更快判断现在最该先处理什么。",
            style = MaterialTheme.typography.bodyLarge,
            color = Color.White.copy(alpha = .9f)
        )
    }
}

@Composable
private fun PsychologyAlertCard(insight: PsychologyInsight) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                color = Teal100.copy(alpha = 0.58f),
                shape = MaterialTheme.shapes.medium
            )
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        StatusBadge("${insight.riskLevel} · ${moodLabel(insight.mood)}")
        Text(insight.familySummary, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text("关键词：${insight.keywords.joinToString("、")}", style = MaterialTheme.typography.bodyMedium)
        Text("建议关注：${insight.followUpFocus}", style = MaterialTheme.typography.bodyMedium, color = Coral500)
    }
}

@Composable
private fun AlertCard(alert: AlertItem) {
    val tint = when {
        alert.level == "L4" -> Coral500
        alert.level == "L3" -> Color(0xFFE0A11A)
        else -> Navy700
    }
    val icon = when (alert.type) {
        AlertType.FALL -> Icons.Outlined.HealthAndSafety
        AlertType.PSYCHOLOGY -> Icons.Outlined.FavoriteBorder
        AlertType.SCAM -> Icons.Outlined.Security
        else -> Icons.Outlined.Security
    }
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = androidx.compose.foundation.BorderStroke(1.dp, tint.copy(alpha = .16f)),
        tonalElevation = 1.dp
    ) {
        Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
            Box(Modifier.size(42.dp).background(tint.copy(alpha = .13f), CircleShape), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = tint)
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    StatusBadge(alert.level)
                    StatusBadge(alert.type.label)
                }
                Text(alert.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text("${alert.elderName} · ${alert.occurredAt}", style = MaterialTheme.typography.bodySmall, color = Slate500)
                Text(alert.summary, style = MaterialTheme.typography.bodyMedium, maxLines = 2)
                Text("处置建议：${alert.actionHint}", style = MaterialTheme.typography.bodySmall, color = tint, maxLines = 2)
            }
        }
    }
}

private fun moodLabel(mood: String): String = when (mood) {
    "urgent" -> "紧急"
    "low" -> "低落"
    "anxious" -> "焦虑"
    "lonely" -> "孤独"
    else -> "平稳"
}

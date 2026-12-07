package com.elderguard.familyapp.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.HealthAndSafety
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.PriorityHigh
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material.icons.outlined.Sensors
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.FamilyRepository
import com.elderguard.familyapp.domain.AlertItem
import com.elderguard.familyapp.domain.FamilyDashboard
import com.elderguard.familyapp.domain.PsychologyInsight
import com.elderguard.familyapp.domain.HomeSafetyReport
import com.elderguard.familyapp.ui.components.StatusBadge
import com.elderguard.familyapp.ui.refresh.FamilyPullToRefreshBox
import com.elderguard.familyapp.ui.refresh.RefreshDefaults
import com.elderguard.familyapp.ui.refresh.rememberRefreshTrigger
import com.elderguard.familyapp.ui.theme.Amber500
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.Navy700
import com.elderguard.familyapp.ui.theme.Slate050
import com.elderguard.familyapp.ui.theme.Slate500
import com.elderguard.familyapp.ui.theme.Teal100
import com.elderguard.familyapp.ui.theme.Teal500
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(onOpenAlerts: () -> Unit, repository: FamilyRepository = FamilyRepository()) {
    val scope = rememberCoroutineScope()
    var reportPeriodDays by remember { mutableStateOf(7) }
    var reportGenerating by remember { mutableStateOf(false) }
    var reportMessage by remember { mutableStateOf<String?>(null) }
    var latestReport by remember { mutableStateOf<HomeSafetyReport?>(null) }
    val refreshTrigger = rememberRefreshTrigger()
    val refreshGeneration = refreshTrigger.generation
    val dashboard by produceState<FamilyDashboard?>(initialValue = null, repository, refreshGeneration) {
        while (true) {
            // The dashboard is refreshed for the lifetime of this screen. A transient
            // auth/network failure must leave the last stable screen visible instead
            // of cancelling the composition coroutine on the main thread.
            try { value = runCatching { repository.loadDashboard() }.getOrNull() }
            finally { refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "home-dashboard") }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val alerts by produceState(initialValue = emptyList<AlertItem>(), repository, refreshGeneration) {
        while (true) {
            try { value = runCatching { repository.loadAlerts() }.getOrElse { emptyList() } }
            finally { refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "home-alerts") }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val psychology by produceState(initialValue = emptyList<PsychologyInsight>(), repository, refreshGeneration) {
        while (true) {
            try { value = runCatching { repository.loadPsychologyInsights() }.getOrElse { emptyList() } }
            finally { refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "home-psychology") }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val savedReports by produceState(initialValue = emptyList<HomeSafetyReport>(), repository, refreshGeneration) {
        while (true) {
            try { value = runCatching { repository.loadHomeSafetyReports() }.getOrElse { emptyList() } }
            finally { refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "home-reports") }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val displayReport = latestReport ?: savedReports.firstOrNull()

    FamilyPullToRefreshBox(
        onRefresh = { refreshTrigger.refresh(expectedCompletions = 4) },
        isRefreshing = refreshTrigger.isRefreshing
    ) {
        if (dashboard == null) {
            Box(Modifier.fillMaxWidth().background(Slate050).padding(28.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = Navy700)
            }
        } else {
            val current = dashboard!!
            val urgentAlerts = alerts.filter { it.level.contains("L4") || it.level.contains("L3") }
            val actions = buildList {
                addAll(urgentAlerts)
                if (isEmpty()) addAll(alerts)
            }.take(3)
            LazyColumn(
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier.background(MaterialTheme.colorScheme.background)
            ) {
                item { CareHeader(current) }
                item { PrimaryRiskPanel(current, onOpenAlerts) }
                item {
                    HomeSafetyReportPanel(
                        periodDays = reportPeriodDays,
                        onPeriodChange = { reportPeriodDays = it },
                        report = displayReport,
                        generating = reportGenerating,
                        message = reportMessage,
                        onGenerate = {
                            reportGenerating = true
                            reportMessage = null
                            scope.launch {
                                runCatching { repository.generateHomeSafetyReport(periodDays = reportPeriodDays) }
                                    .onSuccess { latestReport = it; reportMessage = "报告已生成，保留至 ${it.expiresAt}" }
                                    .onFailure { reportMessage = it.message ?: "报告生成失败，请稍后重试" }
                                reportGenerating = false
                            }
                        }
                    )
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                        CompactMetric("待处理", current.todaysAlertCount.toString(), if (current.todaysAlertCount > 0) Coral500 else Teal500, Modifier.weight(1f))
                        CompactMetric("在线设备", if (current.deviceStatus.contains("在线")) "正常" else "关注", Teal500, Modifier.weight(1f))
                    }
                }
                item {
                    SectionTitle("现在需要你处理", if (actions.isEmpty()) "暂无紧急事项" else "${actions.size} 项")
                    if (actions.isEmpty()) {
                        EmptyActionState()
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            actions.forEach { ActionItem(it, onOpenAlerts) }
                        }
                    }
                }
                if (psychology.isNotEmpty()) {
                    item {
                        Surface(shape = RoundedCornerShape(14.dp), color = Teal100.copy(alpha = .55f)) {
                            Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
                                Box(Modifier.size(38.dp).background(Color.White, CircleShape), contentAlignment = Alignment.Center) { Icon(Icons.Outlined.FavoriteBorder, null, tint = Teal500) }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text("心理状态变化", style = MaterialTheme.typography.titleSmall)
                                    Text(psychology.first().familySummary, style = MaterialTheme.typography.bodyMedium)
                                    Text("建议：${psychology.first().followUpFocus}", style = MaterialTheme.typography.bodySmall, color = Navy700)
                                }
                            }
                        }
                    }
                }
                if (current.focusAreas.isNotEmpty()) {
                    item {
                        SectionTitle("持续关注", "${current.focusAreas.size} 个维度")
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            current.focusAreas.take(3).forEach { area -> FocusAreaItem(area.title, area.score, area.status, area.summary) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeSafetyReportPanel(
    periodDays: Int,
    onPeriodChange: (Int) -> Unit,
    report: HomeSafetyReport?,
    generating: Boolean,
    message: String?,
    onGenerate: () -> Unit
) {
    Surface(shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Outlined.HealthAndSafety, null, tint = Navy700)
                Column(Modifier.weight(1f)) {
                    Text("居家安全报告", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text("汇总近期风险记录，生成居家安全建议", style = MaterialTheme.typography.bodySmall, color = Slate500)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(1 to "近24小时", 7 to "近7天", 30 to "近30天").forEach { (days, label) ->
                    FilterChip(selected = periodDays == days, onClick = { onPeriodChange(days) }, label = { Text(label) })
                }
            }
            Button(onClick = onGenerate, enabled = !generating, modifier = Modifier.fillMaxWidth()) {
                if (generating) CircularProgressIndicator(strokeWidth = 2.dp)
                else Text("生成居家安全报告")
            }
            message?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = if (it.startsWith("报告已")) Teal500 else Coral500) }
            report?.let {
                Text("最新报告 · ${it.overallLevel} ${it.overallScore}分 · 生成于 ${it.generatedAt}", style = MaterialTheme.typography.bodySmall, color = Navy700, fontWeight = FontWeight.Bold)
                Text(it.executiveSummary, style = MaterialTheme.typography.bodyMedium, maxLines = 4)
                Text(it.sections.joinToString("  ·  ") { section -> "${section.type} ${section.level} ${section.score}分" }, style = MaterialTheme.typography.bodySmall, color = Slate500)
            }
        }
    }
}

@Composable
private fun CareHeader(dashboard: FamilyDashboard) {
    val dataSynced = dashboard.riskLevel != "数据未同步"
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(Brush.linearGradient(listOf(Navy700, Teal500)), RoundedCornerShape(18.dp))
            .padding(20.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Text("家庭照护", style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = .82f))
            Text("${dashboard.elderName}的守护情况", style = MaterialTheme.typography.headlineSmall, color = Color.White)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                Box(Modifier.size(8.dp).background(if (dataSynced) Color(0xFFB7F4EA) else Color(0xFFFFD4CC), CircleShape))
                Text(
                    if (dataSynced) "数据已同步，向下查看需要处理的事项" else "数据未同步，请检查网络或重新登录",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White.copy(alpha = .9f)
                )
            }
        }
    }
}

@Composable
private fun PrimaryRiskPanel(dashboard: FamilyDashboard, onOpenAlerts: () -> Unit) {
    val riskColor = levelColor(dashboard.riskLevel)
    val surfaceColor = when (riskColor) {
        Coral500 -> Coral500.copy(alpha = .12f)
        Amber500 -> Amber500.copy(alpha = .16f)
        else -> Teal100.copy(alpha = .72f)
    }
    Surface(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onOpenAlerts),
        shape = MaterialTheme.shapes.large,
        color = surfaceColor,
        border = androidx.compose.foundation.BorderStroke(1.dp, riskColor.copy(alpha = .25f))
    ) {
        Row(
            modifier = Modifier.padding(18.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(Modifier.size(50.dp).background(riskColor.copy(alpha = .16f), CircleShape), contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.PriorityHigh, null, tint = riskColor, modifier = Modifier.size(28.dp))
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text("当前综合风险", style = MaterialTheme.typography.bodyMedium, color = Slate500)
                Text(dashboard.riskLevel, style = MaterialTheme.typography.titleLarge, color = riskColor)
                Text(dashboard.latestSummary, style = MaterialTheme.typography.bodySmall, color = Slate500, maxLines = 2)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("${dashboard.overallRiskScore}", style = MaterialTheme.typography.headlineSmall, color = riskColor)
                Text("风险分", style = MaterialTheme.typography.bodySmall, color = Slate500)
            }
        }
    }
}

@Composable
private fun CompactMetric(title: String, value: String, color: Color, modifier: Modifier) {
    Surface(modifier = modifier.heightIn(min = 86.dp), shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(title, style = MaterialTheme.typography.bodySmall, color = Slate500)
            Text(value, style = MaterialTheme.typography.titleMedium, color = color, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun FocusAreaItem(title: String, score: Int, status: String, summary: String) {
    Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(Modifier.size(40.dp).background(Teal100, CircleShape), contentAlignment = Alignment.Center) {
                Text(score.toString(), style = MaterialTheme.typography.labelLarge, color = Navy700)
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall)
                Text(summary, style = MaterialTheme.typography.bodySmall, color = Slate500, maxLines = 1)
            }
            StatusBadge(status)
        }
    }
}

@Composable
private fun SectionTitle(title: String, count: String) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f), color = Navy700)
        Text(count, style = MaterialTheme.typography.bodySmall, color = Slate500)
    }
}

@Composable
private fun ActionItem(alert: AlertItem, onOpenAlerts: () -> Unit) {
    val icon = when (alert.type.label) {
        "跌倒" -> Icons.Outlined.HealthAndSafety
        "心理" -> Icons.Outlined.FavoriteBorder
        else -> Icons.Outlined.Security
    }
    val tint = levelColor(alert.level)
    Surface(modifier = Modifier.fillMaxWidth().clickable(onClick = onOpenAlerts), shape = RoundedCornerShape(14.dp), color = if (tint == Coral500) Coral500.copy(alpha = .08f) else MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(42.dp).background(tint.copy(alpha = .15f), CircleShape), contentAlignment = Alignment.Center) { Icon(icon, null, tint = tint) }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
                    StatusBadge("${alert.level} · ${alert.type.label}")
                    Text(alert.occurredAt, style = MaterialTheme.typography.bodySmall, color = Slate500)
                }
                Text(alert.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(alert.actionHint, style = MaterialTheme.typography.bodySmall, color = Slate500, maxLines = 1)
            }
            Icon(Icons.AutoMirrored.Outlined.ArrowForward, null, tint = Slate500)
        }
    }
}

@Composable
private fun EmptyActionState() {
    Surface(shape = RoundedCornerShape(14.dp), color = Teal100.copy(alpha = .55f)) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(42.dp).background(Color.White, CircleShape), contentAlignment = Alignment.Center) { Icon(Icons.Outlined.NotificationsActive, null, tint = Teal500) }
            Column {
                Text("目前无需立即处理", style = MaterialTheme.typography.titleSmall)
                Text("持续关注跌倒、心理与诈骗风险。", style = MaterialTheme.typography.bodySmall, color = Slate500)
            }
        }
    }
}

private fun levelColor(level: String): Color = when {
    level.contains("L4") || level.contains("高") || level.contains("紧急") -> Coral500
    level.contains("L3") || level.contains("中") || level.contains("重点") -> Amber500
    else -> Teal500
}

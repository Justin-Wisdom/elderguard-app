package com.elderguard.familyapp.ui.evidence

import android.graphics.Bitmap
import android.util.Log
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.FamilyRepository
import com.elderguard.familyapp.domain.FallMultimodalReport
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.theme.Navy700
import com.elderguard.familyapp.ui.theme.SoftPaper
import com.elderguard.familyapp.ui.theme.Teal100
import kotlinx.coroutines.launch

private data class EvidenceRow(
    val event: FamilyRepository.EncryptedEvidenceEvent?,
    val report: FallMultimodalReport?,
    val timestamp: Long,
    val level: String
) { val key: String get() = event?.eventId ?: "report-${report?.id}" }

private data class DecryptState(val loading: Boolean = false, val bitmap: Bitmap? = null, val error: String? = null)

@Composable
@OptIn(ExperimentalMaterial3Api::class)
fun EvidenceScreen(onBack: () -> Unit, repository: FamilyRepository = FamilyRepository()) {
    val dataRepository = remember { repository }
    val scope = rememberCoroutineScope()
    var keys by remember { mutableStateOf<List<FamilyRepository.EvidenceKey>>(emptyList()) }
    var events by remember { mutableStateOf<List<FamilyRepository.EncryptedEvidenceEvent>>(emptyList()) }
    var reports by remember { mutableStateOf<List<FallMultimodalReport>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var registrationLoading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("正在检查本机安全凭证。") }
    var decryptStates by remember { mutableStateOf<Map<String, DecryptState>>(emptyMap()) }
    var dialogRowKey by remember { mutableStateOf<String?>(null) }
    var periodDays by remember { mutableStateOf(0) }
    var selectedLevels by remember { mutableStateOf(setOf("L3", "L4")) }

    suspend fun load() {
        loading = true
        val registration = runCatching { dataRepository.registerEvidenceKey() }
        val loadedKeys = runCatching { dataRepository.loadEvidenceKeys() }
        val loadedEvents = runCatching { dataRepository.loadEncryptedEvidenceEvents() }
        val loadedReports = runCatching { dataRepository.loadFallMultimodalReports() }
        keys = loadedKeys.getOrDefault(emptyList())
        events = loadedEvents.getOrDefault(emptyList())
        reports = loadedReports.getOrDefault(emptyList())
        message = when {
            registration.isFailure -> "无法完成本机安全验证，请检查登录状态和网络后重试。"
            loadedKeys.isFailure -> "暂时无法读取加密证据，请先完成家属端登录。"
            keys.isEmpty() -> "尚未启用本机安全保护。"
            else -> "本机安全保护已启用，可以查看已授权证据。"
        }
        loading = false
    }
    LaunchedEffect(Unit) { load() }

    val reportByEvent = reports.filter { it.eventId.isNotBlank() }.associateBy { it.eventId }
    val rows = buildList {
        events.forEach { event -> add(EvidenceRow(event, reportByEvent[event.eventId], event.createdAtEpochMillis, event.level)) }
        reports.filter { it.eventId.isBlank() || events.none { event -> event.eventId == it.eventId } }.forEach {
            add(EvidenceRow(null, it, it.generatedAtEpochMillis, it.level))
        }
    }.filter { row ->
        val levelMatches = selectedLevels.isEmpty() || row.level in selectedLevels
        val cutoff = if (periodDays == 0) 0L else System.currentTimeMillis() - periodDays * 24L * 60L * 60L * 1000L
        levelMatches && (row.timestamp == 0L || row.timestamp >= cutoff)
    }.sortedByDescending { it.timestamp }

    Column(Modifier.background(SoftPaper)) {
        TopAppBar(title = { Text("加密风险证据") }, navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.Outlined.ArrowBack, "返回") } }, colors = TopAppBarDefaults.topAppBarColors(containerColor = SoftPaper))
        LazyColumn(contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 10.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                SectionCard(title = "本机安全保护", color = Teal100) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Icon(Icons.Outlined.Lock, null, tint = Navy700); Text(message, style = MaterialTheme.typography.bodyLarge) }
                    if (keys.isEmpty()) {
                        Button(enabled = !registrationLoading, onClick = {
                            registrationLoading = true
                            scope.launch {
                                runCatching { dataRepository.registerEvidenceKey() }.onSuccess { load() }.onFailure { message = it.message ?: "安全保护启用失败" }
                                registrationLoading = false
                            }
                        }, colors = ButtonDefaults.buttonColors(containerColor = Navy700), modifier = Modifier.fillMaxWidth()) { Text(if (registrationLoading) "正在启用..." else "启用本机查看") }
                    } else Text("本机安全保护已启用", style = MaterialTheme.typography.bodyMedium)
                }
            }
            item {
                SectionCard(title = "筛选私密证据") {
                    Text("风险等级（可多选）", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("L3", "L4").forEach { level -> FilterChip(selected = level in selectedLevels, onClick = { selectedLevels = if (level in selectedLevels) selectedLevels - level else selectedLevels + level }, label = { Text(level) }) }
                        FilterChip(selected = selectedLevels.isEmpty(), onClick = { selectedLevels = emptySet() }, label = { Text("全部") })
                    }
                    Text("时间范围", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(0 to "全部", 1 to "24小时", 7 to "7天", 30 to "30天").forEach { (days, label) -> FilterChip(selected = periodDays == days, onClick = { periodDays = days }, label = { Text(label) }) }
                    }
                    Text("当前显示 ${rows.size} 条报告/证据", style = MaterialTheme.typography.bodySmall)
                }
            }
            if (loading) item { CircularProgressIndicator() }
            if (!loading && rows.isEmpty()) item { Text("当前筛选条件下暂无报告或加密证据。") }
            items(rows, key = { it.key }) { row ->
                val state = decryptStates[row.key] ?: DecryptState()
                EvidenceReportCard(row, state, keys.isNotEmpty(), onDecrypt = {
                    if (row.event != null) {
                        decryptStates = decryptStates + (row.key to DecryptState(loading = true))
                        scope.launch {
                        var result: Result<Bitmap>? = null
                        for (key in keys.sortedByDescending { it.active }) {
                            result = runCatching { dataRepository.decryptEvidence(row.event.eventId, recipientKeyId = key.id) }
                            if (result.isSuccess) break
                        }
                        val finalResult = result ?: Result.failure(IllegalStateException("本机安全凭证不可用"))
                        finalResult.onSuccess { bitmap -> decryptStates = decryptStates + (row.key to DecryptState(bitmap = bitmap)); dialogRowKey = row.key }
                            .onFailure { error ->
                                Log.e("ElderGuardEvidence", "Local evidence decryption failed for ${row.key}", error)
                                decryptStates = decryptStates + (row.key to DecryptState(error = error.message ?: "证据解密失败")); dialogRowKey = row.key
                            }
                        }
                    }
                }, onShowPreview = { dialogRowKey = row.key })
            }
        }
    }

    dialogRowKey?.let { key ->
        decryptStates[key]?.let { state -> AlertDialog(onDismissRequest = { dialogRowKey = null }, title = { Text(if (state.bitmap != null) "画面已打开" else "无法打开证据") }, text = { Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { state.error?.let { Text(it) }; state.bitmap?.let { Image(it.asImageBitmap(), "风险画面", Modifier.fillMaxWidth()) } } }, confirmButton = { Button(onClick = { dialogRowKey = null }) { Text("关闭") } }) }
    }
}

@Composable
private fun EvidenceReportCard(row: EvidenceRow, state: DecryptState, enabled: Boolean, onDecrypt: () -> Unit, onShowPreview: () -> Unit) {
    Column(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface, MaterialTheme.shapes.medium).padding(16.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Text("${row.level} · ${row.event?.label ?: "跌倒报告"}", color = Navy700, fontWeight = FontWeight.Bold)
        row.event?.let { Text(it.createdAt, style = MaterialTheme.typography.bodySmall) }
        row.report?.let { report ->
            Text(report.summary, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("IMU 对齐：${report.imuSummary}", style = MaterialTheme.typography.bodyMedium)
            Text("IMU 研判：${report.imuAssessment}", style = MaterialTheme.typography.bodyMedium)
            if (report.evidence.isNotEmpty()) Text("证据：${report.evidence.joinToString("；")}", style = MaterialTheme.typography.bodySmall)
            Text("建议：${report.recommendation}", style = MaterialTheme.typography.bodyMedium, color = Navy700)
            Text("${report.generatedAt} 生成 · 保留至 ${report.expiresAt}", style = MaterialTheme.typography.bodySmall)
        } ?: Text("尚无该事件的跌倒报告。", style = MaterialTheme.typography.bodyMedium)
        row.event?.let {
            Text("原始画面仅在本机内存中解密，不写入相册或公共目录。", style = MaterialTheme.typography.bodySmall)
            Button(enabled = enabled && !state.loading, onClick = onDecrypt, colors = ButtonDefaults.buttonColors(containerColor = Navy700), modifier = Modifier.fillMaxWidth()) {
                when { state.loading -> CircularProgressIndicator(strokeWidth = 2.dp); state.bitmap != null -> Text("再次查看解密画面"); state.error != null -> Text("重试解密"); else -> Text("查看对应解密画面") }
            }
            state.error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            if (state.bitmap != null) Button(onClick = onShowPreview, modifier = Modifier.fillMaxWidth()) { Text("打开本条解密预览") }
        }
    }
}

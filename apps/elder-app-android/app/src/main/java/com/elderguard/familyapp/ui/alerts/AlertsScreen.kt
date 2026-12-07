package com.elderguard.familyapp.ui.alerts

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.ElderScamRepository
import com.elderguard.familyapp.domain.VerifyChannel
import com.elderguard.familyapp.domain.VerifyResult
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.Coral500
import kotlinx.coroutines.launch

@Composable
fun VerifyCenterScreen() {
    val repository = remember { ElderScamRepository() }
    val scope = rememberCoroutineScope()
    var selectedChannel by remember { mutableStateOf(VerifyChannel.SMS) }
    var content by remember { mutableStateOf("") }
    var senderNumber by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<VerifyResult?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = Modifier.background(MaterialTheme.colorScheme.background)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            brush = Brush.linearGradient(colors = listOf(CalmBlue, Coral500)),
                            shape = RoundedCornerShape(30.dp)
                        )
                        .padding(22.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "核验中心",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                    Text(
                        text = "只要遇到让你转账、报码、点链接、下载软件、共享屏幕或做人脸识别的情况，都先来这里看一眼。",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                }

            }
        }

        item {
            FaceLivenessCard()
        }

        item {
            SectionCard(title = "提交内容核验") {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "把可疑短信、电话内容或聊天记录粘贴进来，核验结果会同步给家属查看。",
                        style = MaterialTheme.typography.bodyLarge
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(VerifyChannel.entries.toList()) { channel ->
                            FilterChip(
                                selected = selectedChannel == channel,
                                onClick = { selectedChannel = channel; result = null; errorMessage = null },
                                label = { Text(channel.label) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = content,
                        onValueChange = { content = it.take(4000); errorMessage = null },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 4,
                        maxLines = 8,
                        label = { Text(selectedChannel.label) },
                        placeholder = { Text(selectedChannel.inputHint) }
                    )
                    OutlinedTextField(
                        value = senderNumber,
                        onValueChange = { senderNumber = it.take(32) },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        label = { Text("号码（可选）") },
                        placeholder = { Text("例如：陌生来电或短信号码") }
                    )
                    Button(
                        onClick = {
                            val text = content.trim()
                            if (text.isBlank()) {
                                errorMessage = "请先输入需要核验的内容"
                                return@Button
                            }
                            loading = true
                            result = null
                            errorMessage = null
                            scope.launch {
                                runCatching {
                                    repository.verifyContent(text, selectedChannel, senderNumber.trim().ifBlank { null })
                                }.onSuccess { result = it }
                                    .onFailure { errorMessage = it.message ?: "暂时无法完成核验，请稍后重试" }
                                loading = false
                            }
                        },
                        enabled = !loading && content.isNotBlank(),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        if (loading) {
                            CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.padding(end = 8.dp))
                        }
                        Text(if (loading) "正在核验" else "开始核验")
                    }
                    errorMessage?.let {
                        Text(it, color = Coral500, style = MaterialTheme.typography.bodyMedium)
                    }
                    result?.let { VerifyResultCard(it) }
                }
            }
        }

    }
}
@Composable
private fun VerifyResultCard(result: VerifyResult) {
    val assessment = result.assessment
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                if (assessment.level == "L3" || assessment.level == "L4") Coral500.copy(alpha = 0.12f)
                else MaterialTheme.colorScheme.surfaceVariant,
                RoundedCornerShape(16.dp)
            )
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = "核验结果：${assessment.level} · ${assessment.score} 分",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold
        )
        Text("类型：${assessment.scamType}", style = MaterialTheme.typography.bodyLarge)
        Text(assessment.explanation, style = MaterialTheme.typography.bodyMedium)
        if (assessment.tactics.isNotEmpty()) {
            Text("命中的风险信号：${assessment.tactics.joinToString("、")}", style = MaterialTheme.typography.bodyMedium)
        }
        Text("你可以这样做：${assessment.elderAdvice}", style = MaterialTheme.typography.bodyLarge)
        if (assessment.familyAdvice.isNotBlank()) {
            Text("家属建议：${assessment.familyAdvice}", style = MaterialTheme.typography.bodyMedium)
        }
        Text(
            if (result.alertCreated) "已保存，已形成正式预警"
            else "已保存，待进一步关注",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

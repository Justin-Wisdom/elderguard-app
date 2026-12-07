package com.elderguard.familyapp.ui.confirm

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.ConfirmRepository
import com.elderguard.familyapp.data.UserConfig
import com.elderguard.familyapp.domain.ConfirmationRequest
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.SoftPaper
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConfirmScreen() {
    var confirmations by remember { mutableStateOf<List<ConfirmationRequest>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var showNoteDialog by remember { mutableStateOf(false) }
    var selectedConfirmation by remember { mutableStateOf<ConfirmationRequest?>(null) }
    var selectedStatus by remember { mutableStateOf("") }
    var refreshTrigger by remember { mutableStateOf(0) }

    val scope = rememberCoroutineScope()

    // 加载确认请求列表
    LaunchedEffect(refreshTrigger) {
        isLoading = true
        confirmations = ConfirmRepository.getConfirmations()
        isLoading = false
    }

    // 刷新列表的函数
    fun refreshList() {
        refreshTrigger++
    }

    Scaffold(
        containerColor = SoftPaper,
        topBar = {
            TopAppBar(
                title = { Text("风险二次确认", style = MaterialTheme.typography.titleMedium) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = SoftPaper,
                    titleContentColor = MaterialTheme.colorScheme.onBackground
                )
            )
        }
    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.align(Alignment.Center)
                )
            } else if (confirmations.isEmpty()) {
                Column(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .padding(32.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Text(
                        text = "暂无待确认的请求",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "当系统检测到高风险事件时，会在这里显示需要您确认的请求",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Button(onClick = { refreshList() }) {
                        Text("刷新")
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(18.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(confirmations, key = { it.id }) { confirmation ->
                        ConfirmationCard(
                            confirmation = confirmation,
                            onConfirm = {
                                selectedConfirmation = confirmation
                                selectedStatus = "confirmed"
                                showNoteDialog = true
                            },
                            onReject = {
                                selectedConfirmation = confirmation
                                selectedStatus = "false_positive"
                                showNoteDialog = true
                            }
                        )
                    }
                }
            }
        }
    }

    // 备注对话框
    if (showNoteDialog && selectedConfirmation != null) {
        NoteDialog(
            title = if (selectedStatus == "confirmed") "确认为真实诈骗" else "标记为误报",
            onDismiss = {
                showNoteDialog = false
                selectedConfirmation = null
                selectedStatus = ""
            },
            onConfirm = { note ->
                scope.launch {
                    val result = ConfirmRepository.respondToConfirmation(
                        id = selectedConfirmation!!.id,
                        status = selectedStatus,
                        responseNote = note
                    )

                    if (result != null) {
                        // 响应成功，刷新列表
                        refreshList()
                    }

                    showNoteDialog = false
                    selectedConfirmation = null
                    selectedStatus = ""
                }
            }
        )
    }
}

@Composable
fun ConfirmationCard(
    confirmation: ConfirmationRequest,
    onConfirm: () -> Unit,
    onReject: () -> Unit
) {
    val statusColor = when (confirmation.status) {
        "pending" -> MaterialTheme.colorScheme.tertiary
        "confirmed" -> MaterialTheme.colorScheme.error
        "false_positive" -> MaterialTheme.colorScheme.primary
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }

    val statusText = when (confirmation.status) {
        "pending" -> "待确认"
        "confirmed" -> "已确认为诈骗"
        "false_positive" -> "已标记为误报"
        else -> confirmation.status
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // 风险等级和状态
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    color = statusColor,
                    shape = MaterialTheme.shapes.small
                ) {
                    Text(
                        text = confirmation.riskLevel,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        color = MaterialTheme.colorScheme.onPrimary,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                }

                Text(
                    text = statusText,
                    style = MaterialTheme.typography.labelLarge,
                    color = statusColor,
                    fontWeight = FontWeight.Medium
                )
            }

            // 诈骗类型
            Text(
                text = "类型：${confirmation.scamType}",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )

            // 摘要
            Text(
                text = confirmation.summary,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            // 时间
            Text(
                text = "检测时间：${confirmation.createdAt}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            // 建议沟通话术 + 老人端提醒
            if (confirmation.suggestedFamilyScript != null || confirmation.elderAdvice != null) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.secondaryContainer
                    ),
                    elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (confirmation.suggestedFamilyScript != null) {
                            Text(
                                text = "建议沟通话术",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                            Text(
                                text = confirmation.suggestedFamilyScript,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                        if (confirmation.elderAdvice != null) {
                            if (confirmation.suggestedFamilyScript != null) {
                                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                            }
                            Text(
                                text = "老人端提醒：${confirmation.elderAdvice}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                    }
                }
            }

            // 操作按钮（仅在待确认状态显示）
            if (confirmation.status == "pending") {
                Spacer(modifier = Modifier.height(8.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onReject,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("标记误报")
                    }

                    Button(
                        onClick = onConfirm,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("确认诈骗")
                    }
                }
            }
        }
    }
}

@Composable
fun NoteDialog(
    title: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    var noteText by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("添加备注（可选）")
                OutlinedTextField(
                    value = noteText,
                    onValueChange = { noteText = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("例如：已联系老人确认...") },
                    minLines = 3,
                    maxLines = 5
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onConfirm(noteText) }) {
                Text("确认")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("取消")
            }
        }
    )
}

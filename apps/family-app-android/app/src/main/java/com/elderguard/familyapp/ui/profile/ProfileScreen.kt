package com.elderguard.familyapp.ui.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material.icons.outlined.CameraIndoor
import androidx.compose.material.icons.outlined.Sensors
import androidx.compose.material.icons.outlined.Bedtime
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material3.Icon
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.FamilyRepository
import com.elderguard.familyapp.data.FamilyAuthRepository
import com.elderguard.familyapp.domain.CareProfile
import com.elderguard.familyapp.domain.CareDevice
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.components.StatusBadge
import com.elderguard.familyapp.ui.refresh.FamilyPullToRefreshBox
import com.elderguard.familyapp.ui.refresh.RefreshDefaults
import com.elderguard.familyapp.ui.refresh.rememberRefreshTrigger
import com.elderguard.familyapp.ui.theme.Navy700
import com.elderguard.familyapp.ui.theme.Teal100
import com.elderguard.familyapp.ui.theme.Slate500
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun ProfileScreen(
    onOpenEvidence: () -> Unit,
    onOpenFaces: () -> Unit,
    onLoggedOut: () -> Unit,
    repository: FamilyRepository = FamilyRepository()
) {
    // Keep network state alive while Compose recomposes the screen.
    val dataRepository = remember { repository }
    val scope = rememberCoroutineScope()
    var loggingOut by remember { mutableStateOf(false) }
    var editingDevice by remember { mutableStateOf<CareDevice?>(null) }
    var savingDevice by remember { mutableStateOf(false) }
    var deviceMessage by remember { mutableStateOf<String?>(null) }
    val refreshTrigger = rememberRefreshTrigger()
    val refreshGeneration = refreshTrigger.generation
    val profileState = produceState<Result<CareProfile>?>(initialValue = null, dataRepository, refreshGeneration) {
        while (true) {
            try {
                value = runCatching { dataRepository.loadProfile() }
            } finally {
                refreshTrigger.completeRefresh(refreshGeneration, sourceKey = "profile")
            }
            delay(RefreshDefaults.AutoRefreshIntervalMillis)
        }
    }
    val profileResult = profileState.value
    val currentProfile = profileResult?.getOrNull()
    val profileError = profileResult?.exceptionOrNull()

    FamilyPullToRefreshBox(
        onRefresh = { refreshTrigger.refresh() },
        isRefreshing = refreshTrigger.isRefreshing
    ) {
        LazyColumn(
            contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 20.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
            modifier = Modifier.background(MaterialTheme.colorScheme.background)
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    if (currentProfile == null && profileError == null) {
                        ProfileHeader(
                            title = "正在加载档案",
                            subtitle = "稍等片刻，正在同步老人档案信息。",
                            loading = true
                        )
                    } else if (profileError != null) {
                        ProfileHeader(
                            title = "档案信息加载失败",
                            subtitle = "服务器档案暂时不可用。请检查网络或重新登录后下拉刷新。",
                            loading = false
                        )
                    } else {
                        val profile = currentProfile!!
                        ProfileHeader(
                            title = "${profile.elderName} · ${profile.age} 岁",
                            subtitle = profile.address,
                            livingType = profile.livingType,
                            loading = false
                        )
                    }

                    val profile = currentProfile
                    if (profile != null) {
                        ProfileSnapshot(profile)

                        SectionCard(title = "设备管理") {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                profile.boundDevices.forEach { device ->
                                    DeviceRow(device) { editingDevice = it }
                                }
                            }
                        }

                        SectionCard(title = "陌生人识别") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable(onClick = onOpenFaces)
                                    .background(Teal100.copy(alpha = .55f), RoundedCornerShape(12.dp))
                                    .padding(horizontal = 14.dp, vertical = 14.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = androidx.compose.ui.Alignment.CenterVertically
                            ) {
                                Icon(Icons.Outlined.PersonOutline, null, tint = Navy700, modifier = Modifier.size(22.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("可信人脸名单", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                    Text("上传家人正脸照片，减少陌生人误报", style = MaterialTheme.typography.bodySmall, color = Slate500)
                                }
                                Icon(Icons.AutoMirrored.Outlined.ArrowForward, "管理可信人脸", tint = Navy700)
                            }
                        }

                        SectionCard(title = "私密风险证据") {
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                Icon(Icons.Outlined.Lock, null, tint = Navy700, modifier = Modifier.size(22.dp))
                                Text("高风险画面仅可在家属端查看，其他人无法直接打开。", style = MaterialTheme.typography.bodyMedium)
                            }
                            Button(
                                onClick = onOpenEvidence,
                                colors = ButtonDefaults.buttonColors(containerColor = Navy700),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text("管理加密证据") }
                        }

                        SectionCard(title = "账号安全") {
                            Text("退出后会撤销当前登录会话，需要重新登录才能查看老人数据。", style = MaterialTheme.typography.bodyMedium)
                            Button(
                                onClick = {
                                    loggingOut = true
                                    scope.launch {
                                        FamilyAuthRepository().logout()
                                        loggingOut = false
                                        onLoggedOut()
                                    }
                                },
                                enabled = !loggingOut,
                                colors = ButtonDefaults.outlinedButtonColors(),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                if (loggingOut) CircularProgressIndicator(strokeWidth = 2.dp)
                                else Text("退出登录")
                            }
                        }
                    }
                }
            }
        }
    }

    editingDevice?.let { device ->
        DeviceEditorDialog(
            device = device,
            saving = savingDevice,
            message = deviceMessage,
            onDismiss = { if (!savingDevice) { editingDevice = null; deviceMessage = null } },
            onSave = { name, location, note ->
                savingDevice = true
                deviceMessage = null
                scope.launch {
                    runCatching { dataRepository.updateDevice(device.id, name = name, location = location, note = note) }
                        .onSuccess {
                            editingDevice = null
                            refreshTrigger.refresh()
                        }
                        .onFailure { deviceMessage = it.message ?: "设备信息保存失败" }
                    savingDevice = false
                }
            }
        )
    }
}

@Composable
private fun ProfileSnapshot(profile: CareProfile) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        ProfileMetric("已接入设备", "${profile.boundDevices.size} 台", Modifier.weight(1f))
        ProfileMetric("在线设备", "${profile.boundDevices.count { it.status == "online" }} 台", Modifier.weight(1f))
    }
}

@Composable
private fun DeviceRow(device: CareDevice, onEdit: (CareDevice) -> Unit) {
    val online = device.status == "online"
    val statusText = when (device.status) {
        "online" -> "在线"
        "offline" -> "待核验"
        else -> "同步中"
    }
    val statusColor = if (online) com.elderguard.familyapp.ui.theme.Teal500 else Color(0xFFE0A11A)
    val icon = when {
        device.type.contains("c6", ignoreCase = true) || device.type.contains("camera", ignoreCase = true) -> Icons.Outlined.CameraIndoor
        device.type.contains("sleep", ignoreCase = true) -> Icons.Outlined.Bedtime
        else -> Icons.Outlined.Sensors
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                color = if (online) Teal100.copy(alpha = .36f) else Color(0xFFFFF4DE),
                shape = RoundedCornerShape(12.dp)
            )
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalAlignment = androidx.compose.ui.Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            Modifier.size(36.dp).background(statusColor.copy(alpha = .14f), CircleShape),
            contentAlignment = androidx.compose.ui.Alignment.Center
        ) { Icon(icon, null, tint = statusColor, modifier = Modifier.size(20.dp)) }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(device.name, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
            Text(listOf(device.location, device.note).filter { it.isNotBlank() }.joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = Slate500, maxLines = 2)
        }
        Text(statusText, style = MaterialTheme.typography.labelSmall, color = statusColor, fontWeight = FontWeight.Bold)
        IconButton(onClick = { onEdit(device) }) {
            Icon(Icons.Outlined.Edit, "编辑设备", tint = Navy700)
        }
    }
}

@Composable
private fun DeviceEditorDialog(
    device: CareDevice,
    saving: Boolean,
    message: String?,
    onDismiss: () -> Unit,
    onSave: (String, String, String) -> Unit
) {
    var name by remember(device) { mutableStateOf(device.name) }
    var location by remember(device) { mutableStateOf(device.location) }
    var note by remember(device) { mutableStateOf(device.note) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("编辑设备信息") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("设备在线状态由服务器实时维护，不能在此修改。", style = MaterialTheme.typography.bodySmall, color = Slate500)
                OutlinedTextField(name, { name = it }, label = { Text("设备名称") }, singleLine = true)
                OutlinedTextField(location, { location = it }, label = { Text("部署位置") }, singleLine = true)
                OutlinedTextField(note, { note = it }, label = { Text("备注") }, minLines = 2)
                message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            TextButton(
                onClick = { onSave(name, location, note) },
                enabled = !saving && name.isNotBlank() && location.isNotBlank()
            ) { if (saving) CircularProgressIndicator(strokeWidth = 2.dp) else Text("保存") }
        },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !saving) { Text("取消") } }
    )
}

@Composable
private fun ProfileMetric(label: String, value: String, modifier: Modifier) {
    androidx.compose.material3.Surface(
        modifier = modifier.heightIn(min = 72.dp),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = Slate500)
            Text(value, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = Navy700)
        }
    }
}

@Composable
private fun ProfileHeader(
    title: String,
    subtitle: String,
    loading: Boolean = false,
    livingType: String? = null
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Brush.linearGradient(listOf(Navy700, com.elderguard.familyapp.ui.theme.Teal500)), RoundedCornerShape(18.dp))
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        if (loading) {
            CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary)
        } else if (livingType != null) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Outlined.PersonOutline, null, tint = Color.White)
                StatusBadge(livingType)
            }
        }
        Text(
            text = title,
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = Color.White
        )
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodyLarge,
            color = Color.White.copy(alpha = .86f)
        )
    }
}

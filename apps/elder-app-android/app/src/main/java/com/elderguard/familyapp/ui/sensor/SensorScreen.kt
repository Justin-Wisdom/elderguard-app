package com.elderguard.familyapp.ui.sensor

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.Wt901BleRepository
import com.elderguard.familyapp.data.Wt901BleService
import com.elderguard.familyapp.domain.Wt901ConnectionStage
import com.elderguard.familyapp.domain.Wt901NearbyDevice
import com.elderguard.familyapp.domain.Wt901Sample
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.MintGreen
import com.elderguard.familyapp.ui.theme.SoftPaper
import java.util.Locale

@Composable
fun SensorScreen() {
    val context = LocalContext.current
    val repository = remember(context) { Wt901BleRepository.getInstance(context) }
    val uiState by repository.uiState.collectAsState()
    LaunchedEffect(context) { repository.attachActivity(context) }

    fun startMonitoring() {
        repository.attachActivity(context)
        Wt901BleService.start(context)
        repository.startScan()
    }

    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        repository.refreshPermissionState()
        if (repository.hasPermissions()) startMonitoring()
    }

    LaunchedEffect(Unit) { repository.refreshPermissionState() }
    LazyColumn(
        modifier = Modifier.background(SoftPaper).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            SectionCard(title = "健康传感") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("WT901 建议佩戴在腰部或下背部，连接后会同步数据。", style = MaterialTheme.typography.bodyLarge)
                    statusLine("连接状态", stageLabel(uiState.connectionStage))
                    statusLine("设备", uiState.deviceName ?: "未连接")
                    statusLine("采集样本", uiState.captureSampleIndex.toString())
                    statusLine("同步状态", uiState.backendMessage ?: "等待同步")
                    uiState.lastError?.let { Text(it, color = Coral500, style = MaterialTheme.typography.bodyMedium) }
                }
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = CalmBlue),
                    onClick = {
                        if (repository.hasPermissions()) startMonitoring()
                        else permissionLauncher.launch(repository.requiredPermissions().toTypedArray())
                    }
                ) { Text(if (uiState.permissionsGranted) "连接 WT901" else "授权并连接") }
                OutlinedButton(
                    modifier = Modifier.weight(1f),
                    onClick = {
                        repository.stop()
                        Wt901BleService.stop(context)
                    }
                ) { Text("停止") }
            }
        }

        if (uiState.nearbyDevices.isNotEmpty()) {
            item {
                SectionCard(title = "发现的设备") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        uiState.nearbyDevices.forEach { device ->
                            NearbyDeviceRow(device) { repository.connect(device.address) }
                        }
                    }
                }
            }
        }

        item {
            SectionCard(title = "实时数据") {
                val sample = uiState.latestSample
                if (sample == null) Text("连接后会显示传感器数据。", style = MaterialTheme.typography.bodyLarge)
                else LiveSample(sample)
            }
        }

    }
}

@Composable
private fun NearbyDeviceRow(device: Wt901NearbyDevice, onConnect: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface), shape = RoundedCornerShape(14.dp)) {
        Row(Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(modifier = Modifier.weight(1f)) {
                Text(device.name, fontWeight = FontWeight.Bold)
                Text(device.address, style = MaterialTheme.typography.bodySmall)
            }
            OutlinedButton(onClick = onConnect) { Text("连接") }
        }
    }
}

@Composable
private fun LiveSample(sample: Wt901Sample) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("当前风险：${sample.riskLevel}", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("${sample.riskScore} 分", style = MaterialTheme.typography.titleMedium, color = riskColor(sample))
        }
        Text("加速度 ${format(sample.acceleration.magnitude(), 2)} g")
        Text("角速度 ${format(sample.angularVelocity.magnitude(), 1)}")
        Text("姿态角 ${format(sample.angle.maxAbs(), 1)}°")
        Text(sample.riskSummary, style = MaterialTheme.typography.bodyMedium)
    }
}

private fun riskColor(sample: Wt901Sample) = if (sample.riskLevel == "L1") MintGreen else Coral500

@Composable
private fun statusLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontWeight = FontWeight.SemiBold)
    }
}

private fun stageLabel(stage: Wt901ConnectionStage) = when (stage) {
    Wt901ConnectionStage.IDLE -> "待连接"
    Wt901ConnectionStage.SCANNING -> "扫描中"
    Wt901ConnectionStage.CONNECTING -> "连接中"
    Wt901ConnectionStage.CONNECTED -> "已连接"
    Wt901ConnectionStage.STREAMING -> "实时上传中"
    Wt901ConnectionStage.DISCONNECTED -> "已断开"
    Wt901ConnectionStage.ERROR -> "连接异常"
}

private fun format(value: Double, digits: Int) = String.format(Locale.CHINA, "%.${digits}f", value)

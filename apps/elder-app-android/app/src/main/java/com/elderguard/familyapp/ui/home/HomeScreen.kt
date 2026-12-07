package com.elderguard.familyapp.ui.home

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Emergency
import androidx.compose.material.icons.outlined.HealthAndSafety
import androidx.compose.material.icons.outlined.MoreVert
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material.icons.outlined.Timeline
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.ElderScamRepository
import com.elderguard.familyapp.domain.ProtectionOverview
import com.elderguard.familyapp.domain.ScamRiskLevel
import com.elderguard.familyapp.ui.components.InlineNotice
import com.elderguard.familyapp.ui.theme.Amber500
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.DeepBlue
import com.elderguard.familyapp.ui.theme.MintGreen
import com.elderguard.familyapp.ui.theme.SoftMint
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(
    onSignOut: () -> Unit = {},
    onOpenCompanion: () -> Unit = {},
    onOpenVerify: () -> Unit = {},
    onOpenSensor: () -> Unit = {},
    onOpenLearn: () -> Unit = {}
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val repository = remember(context) { ElderScamRepository(context) }
    val scope = rememberCoroutineScope()
    var refreshKey by remember { mutableStateOf(0) }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var overview by remember { mutableStateOf(repository.permissionLimitedOverview()) }
    val ready = remember(refreshKey) { repository.hasAllPermissions(ElderScamRepository.ANTI_FRAUD_PERMISSIONS) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refreshKey++ }

    suspend fun refresh() {
        loading = true
        overview = if (ready) repository.scanOverview() else repository.permissionLimitedOverview()
        loading = false
    }
    LaunchedEffect(ready) { refresh() }

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier.background(MaterialTheme.colorScheme.background)
    ) {
        item { ElderHeader(overview, ready, onSignOut) }
        if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth(), color = CalmBlue, trackColor = SoftMint) }
        item {
            PrimaryAction(
                title = "一键求助",
                subtitle = "紧急情况，立即联系家人",
                icon = Icons.Outlined.Emergency,
                container = Coral500,
                onClick = { message = repository.callPrimaryContact().getOrElse { "暂时无法拨打，请检查电话权限" } }
            )
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
                FeatureAction("安心对话", "说说心里话", Icons.Outlined.ChatBubbleOutline, CalmBlue, Modifier.weight(1f), onOpenCompanion)
                FeatureAction("防诈骗", if (ready) "正在守护" else "去开启守护", Icons.Outlined.Security, MintGreen, Modifier.weight(1f), onOpenVerify)
            }
        }
        message?.let { value -> item { InlineNotice(Icons.Outlined.CheckCircle, "操作提示", value, SoftMint) } }
        item {
            Surface(shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.size(42.dp).background(SoftMint, CircleShape), contentAlignment = Alignment.Center) {
                            Icon(Icons.Outlined.HealthAndSafety, null, tint = MintGreen)
                        }
                        Column(Modifier.weight(1f)) {
                            Text("今日守护状态", style = MaterialTheme.typography.titleMedium)
                            Text(
                                if (overview.riskLevel == ScamRiskLevel.HIGH) "发现需要核验的提醒" else "家属与设备守护正常",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        RiskDot(overview.riskLevel)
                    }
                    if (!ready) {
                        Button(onClick = { launcher.launch(ElderScamRepository.ANTI_FRAUD_PERMISSIONS.toTypedArray()) }, modifier = Modifier.fillMaxWidth()) {
                            Text("开启陌生来电和短信识别")
                        }
                    } else if (overview.recentEvents.isNotEmpty()) {
                        Text("最近提醒：${overview.recentEvents.first().title}", style = MaterialTheme.typography.bodyMedium)
                    } else {
                        Text("暂未发现可疑来电或短信。", style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("更多服务", style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(horizontal = 4.dp))
                QuickLink("健康传感", "连接 WT901，查看行动数据", Icons.Outlined.Timeline, onOpenSensor)
                QuickLink("安全学习", "查看反诈知识和常见套路", Icons.Outlined.Security, onOpenLearn)
            }
        }
    }
}

@Composable
private fun ElderHeader(overview: ProtectionOverview, ready: Boolean, onSignOut: () -> Unit) {
    var menuOpen by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text("您好，${overview.elderName}", style = MaterialTheme.typography.headlineSmall, color = DeepBlue)
            Text(if (ready) "家人和设备正在守护您" else "先开启守护，让家人更安心", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Box {
            IconButton(onClick = { menuOpen = true }) { Icon(Icons.Outlined.MoreVert, "更多", tint = DeepBlue) }
            DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                DropdownMenuItem(text = { Text("退出登录") }, onClick = { menuOpen = false; onSignOut() })
            }
        }
    }
}

@Composable
private fun PrimaryAction(title: String, subtitle: String, icon: ImageVector, container: Color, onClick: () -> Unit) {
    Surface(modifier = Modifier.fillMaxWidth().heightIn(min = 98.dp).clickable(onClick = onClick), shape = RoundedCornerShape(16.dp), color = container) {
        Row(Modifier.padding(horizontal = 20.dp, vertical = 18.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Box(Modifier.size(56.dp).background(Color.White.copy(alpha = .18f), CircleShape), contentAlignment = Alignment.Center) { Icon(icon, null, tint = Color.White, modifier = Modifier.size(31.dp)) }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
                Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = .9f))
            }
            Icon(Icons.AutoMirrored.Outlined.ArrowForward, null, tint = Color.White)
        }
    }
}

@Composable
private fun FeatureAction(title: String, subtitle: String, icon: ImageVector, tint: Color, modifier: Modifier, onClick: () -> Unit) {
    Surface(modifier = modifier.heightIn(min = 132.dp).clickable(onClick = onClick), shape = RoundedCornerShape(16.dp), color = tint.copy(alpha = .10f), border = androidx.compose.foundation.BorderStroke(1.dp, tint.copy(alpha = .22f))) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(40.dp).background(tint, CircleShape), contentAlignment = Alignment.Center) { Icon(icon, null, tint = Color.White) }
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(title, style = MaterialTheme.typography.titleMedium, color = DeepBlue)
                Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun QuickLink(title: String, subtitle: String, icon: ImageVector, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 10.dp, vertical = 15.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, tint = CalmBlue)
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Icon(Icons.AutoMirrored.Outlined.ArrowForward, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun RiskDot(level: ScamRiskLevel) {
    val color = when (level) {
        ScamRiskLevel.HIGH -> Coral500
        ScamRiskLevel.MEDIUM -> Amber500
        else -> MintGreen
    }
    Box(Modifier.size(12.dp).background(color, CircleShape))
}

package com.elderguard.familyapp.ui.profile

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Call
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ReportProblem
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.ElderScamRepository
import com.elderguard.familyapp.ui.components.ContactRow
import com.elderguard.familyapp.ui.components.ElderActionCard
import com.elderguard.familyapp.ui.components.InlineNotice
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.theme.Apricot
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.DangerSurface
import com.elderguard.familyapp.ui.theme.MintGreen
import com.elderguard.familyapp.ui.theme.SoftMint
import com.elderguard.familyapp.ui.theme.WarningSurface
import kotlinx.coroutines.launch

@Composable
fun HelpCenterScreen() {
    val context = LocalContext.current
    val repository = remember(context) { ElderScamRepository(context) }
    val scope = rememberCoroutineScope()
    var permissionKey by remember { mutableIntStateOf(0) }
    var message by remember { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf(false) }
    val ready = remember(permissionKey) { repository.hasAllPermissions(ElderScamRepository.SOS_PERMISSIONS) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { permissionKey++ }
    fun requirePermission(action: () -> Unit) {
        if (ready) action() else launcher.launch(ElderScamRepository.SOS_PERMISSIONS.toTypedArray())
    }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false },
        title = { Text("确认立即联系家人？") },
        text = { Text("将拨打家人电话、发送求助短信，并同步风险信息。") },
        confirmButton = { TextButton(onClick = {
            confirm = false
            message = repository.callPrimaryContact().getOrElse { "拨打失败，请检查电话权限" }
            scope.launch { message = listOfNotNull(message, repository.triggerOneTapHelp().message).joinToString("\n") }
        }) { Text("确认求助") } },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("取消") } }
    )

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = Modifier.background(MaterialTheme.colorScheme.background)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Coral500.copy(alpha = 0.12f), RoundedCornerShape(30.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("如果你正在被催着转账", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("先停下来，不要继续操作，马上联系家人或官方求助。", style = MaterialTheme.typography.bodyLarge)
            }
        }
        if (!ready) item { InlineNotice(Icons.Outlined.ReportProblem, "电话与短信权限未开启", "开启后才能使用电话和短信求助。", WarningSurface) }
        item {
            SectionCard(title = "一键求助") {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    ElderActionCard(
                        title = "立即联系家人",
                        description = "拨打家人电话、发送求助短信并同步风险信息。",
                        accent = Coral500,
                        onClick = { requirePermission { confirm = true } }
                    )
                    ElderActionCard(
                        title = "拨打反诈专线",
                        description = "遇到催促转账、验证码或共享屏幕时，立刻求助。",
                        accent = MintGreen,
                        onClick = { requirePermission { message = repository.callAntiFraudHotline().getOrElse { "暂时无法拨打反诈专线" } } }
                    )
                }
            }
        }
        message?.let { item { InlineNotice(Icons.Outlined.Call, "求助状态", it, DangerSurface) } }
        item {
            SectionCard(title = "可以联系的人") {
                repository.getTrustedContacts().forEachIndexed { index, contact ->
                    ContactRow(
                        initial = contact.name.take(1),
                        name = contact.name,
                        relation = "${contact.relation} · ${contact.phoneHint}",
                        color = if (index == 0) Apricot.copy(.55f) else SoftMint,
                        onCall = {
                            requirePermission {
                                message = when (index) {
                                    0 -> repository.callPrimaryContact()
                                    1 -> repository.callCommunityContact()
                                    else -> repository.callAntiFraudHotline()
                                }.getOrElse { "暂时无法拨打，请稍后重试" }
                            }
                        }
                    )
                }
            }
        }
        item {
            SectionCard(title = "现在就这样做") {
                listOf(
                    "1. 先挂断电话或退出聊天。",
                    "2. 不输入验证码，不继续转账。",
                    "3. 用平时保存的号码联系家人。",
                    "4. 需要时联系官方反诈渠道。"
                ).forEach { Text(it, style = MaterialTheme.typography.bodyLarge) }
            }
        }
    }
}

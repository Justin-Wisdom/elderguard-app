package com.elderguard.familyapp.ui.learn

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoStories
import androidx.compose.material.icons.outlined.Lightbulb
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.domain.LearningTopic
import com.elderguard.familyapp.ui.components.LearningListItem
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.theme.Apricot
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.SoftMint
import com.elderguard.familyapp.ui.theme.WarningSurface

@Composable
fun LearnScreen() {
    val topics = remember { learningTopics() }
    var selected by remember { mutableIntStateOf(0) }
    val current = topics[selected]
    LazyColumn(
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = Modifier.background(MaterialTheme.colorScheme.background)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(WarningSurface, RoundedCornerShape(30.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("今日提醒", style = MaterialTheme.typography.bodyMedium, color = CalmBlue)
                        Text(topics.first().title, style = MaterialTheme.typography.titleLarge)
                        Text(topics.first().safeReminder, style = MaterialTheme.typography.bodyMedium, maxLines = 3)
                    }
                    Box(Modifier.size(72.dp).background(Apricot.copy(alpha = .5f), CircleShape), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.Lightbulb, null, tint = CalmBlue, modifier = Modifier.size(38.dp))
                    }
                }
            }
        }
        item {
            SectionCard(title = "常见骗局") {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    topics.forEachIndexed { index, topic ->
                        LearningListItem(
                            icon = if (index % 2 == 0) Icons.Outlined.AutoStories else Icons.Outlined.Security,
                            title = topic.title,
                            summary = topic.safeReminder,
                            color = if (index % 2 == 0) SoftMint else Apricot.copy(alpha = .45f),
                            onClick = { selected = index }
                        )
                    }
                }
            }
        }
        item {
            SectionCard(title = current.title) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("这些话要小心", style = MaterialTheme.typography.titleSmall, color = CalmBlue)
                    Text(current.riskyWords.joinToString(" · "), style = MaterialTheme.typography.bodyLarge)
                    Text("记住这样做", style = MaterialTheme.typography.titleSmall, color = CalmBlue)
                    Text(current.safeReminder, style = MaterialTheme.typography.bodyLarge)
                    Text("真实情境：${current.example}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

private fun learningTopics(): List<LearningTopic> = listOf(
    LearningTopic("冒充亲属求助", listOf("出事了", "先转钱", "别告诉别人"), "先打亲属平时常用电话确认，没确认前不转账。", "有人用陌生号说是孙子同学，称孩子出车祸，要你立刻打钱。"),
    LearningTopic("冒充客服退款", listOf("关闭扣费", "共享屏幕", "验证码"), "正规客服不会让你共享屏幕，也不会索要验证码。", "对方说你开通了会员，需要下载指定软件才能关闭自动扣费。"),
    LearningTopic("医保社保异常", listOf("医保停用", "养老金补贴", "补录信息"), "不要点陌生链接，去官方渠道或让家人帮你查。", "短信说医保账户冻结，要求点击链接补录身份证和银行卡。"),
    LearningTopic("上门推销和收费", listOf("今天必须办", "先交保证金", "子女已经同意"), "收费和办业务前，一定先联系家人或社区核验。", "陌生人上门自称燃气检测人员，要求先交安装费并出示身份证。")
)
package com.elderguard.familyapp.ui.companion

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.MentalCompanionRepository
import com.elderguard.familyapp.data.VoiceRecognitionRepository
import com.elderguard.familyapp.domain.MentalAssessment
import com.elderguard.familyapp.domain.MentalChatMessage
import com.elderguard.familyapp.domain.MentalConversationSummary
import com.elderguard.familyapp.domain.MentalMessageRole
import com.elderguard.familyapp.ui.components.StatusBadge
import com.elderguard.familyapp.ui.theme.Apricot
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.SoftLine
import com.elderguard.familyapp.ui.theme.SoftMint
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

@Composable
fun CompanionScreen(repository: MentalCompanionRepository = MentalCompanionRepository()) {
    val scope=rememberCoroutineScope(); val listState=rememberLazyListState()
    val context = LocalContext.current
    val voiceRecognition = remember { VoiceRecognitionRepository() }
    val messages=remember{mutableStateListOf(repository.buildWelcomeMessage())}
    var input by remember{mutableStateOf("")};var loading by remember{mutableStateOf(false)}
    var recording by remember { mutableStateOf(false) }
    var status by remember{mutableStateOf("等待连接")}
    val microphonePermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted && voiceRecognition.start()) {
            recording = true
            status = "正在聆听"
        } else if (!granted) {
            status = "需要麦克风权限才能语音输入"
        } else {
            status = "语音输入暂时不可用"
        }
    }
    var assessment by remember{mutableStateOf(MentalAssessment("stable","L1","可以像平时聊天一样慢慢说。",0,listOf("等待新的对话内容"),listOf("先说说今天心情怎么样")))}
    var summary by remember{mutableStateOf(MentalConversationSummary("可以直接说出你的感受。","等待老人开始对话。",emptyList(),"先倾听老人最在意的事"))}
    LaunchedEffect(messages.size,loading){if(messages.isNotEmpty())listState.animateScrollToItem(messages.lastIndex)}
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(horizontal=20.dp,vertical=14.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
            Box(Modifier.size(52.dp).background(SoftMint,CircleShape),contentAlignment=Alignment.Center){Icon(Icons.Outlined.FavoriteBorder,null,tint=CalmBlue,modifier=Modifier.size(29.dp))}
            Column(Modifier.weight(1f)){Text("安心陪伴",style=MaterialTheme.typography.titleLarge);Text(status,style=MaterialTheme.typography.bodyMedium,color=if(status.contains("失败")||status.contains("中断"))Coral500 else CalmBlue)}
            Surface(color=if(assessment.riskLevel in listOf("L3","L4")) Coral500.copy(.15f) else SoftMint,shape=CircleShape){Text("情绪风险 ${assessment.riskLevel}",Modifier.padding(horizontal=10.dp,vertical=7.dp),style=MaterialTheme.typography.bodySmall)}
        }
        if(status.contains("失败")||status.contains("中断")) Row(Modifier.fillMaxWidth().background(Apricot.copy(.35f),RoundedCornerShape(14.dp)).padding(12.dp)){Text("连接暂时中断，发送消息可重新尝试。",style=MaterialTheme.typography.bodyMedium)}
        LazyColumn(state=listState,modifier=Modifier.weight(1f).fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(14.dp),contentPadding=androidx.compose.foundation.layout.PaddingValues(vertical=12.dp)){
            items(messages,key={it.id}){ChatBubble(it)}
            if(loading)item{Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)){CircularProgressIndicator(Modifier.size(20.dp),strokeWidth=2.dp,color=CalmBlue);Text("正在回复",style=MaterialTheme.typography.bodyMedium)}}
        }
        Composer(input,loading,recording,{input=it},onVoiceClick={
            if (recording) {
                recording = false
                loading = true
                status = "正在识别"
                scope.launch(Dispatchers.IO) {
                    val voiceReply = runCatching {
                        val audio = voiceRecognition.stopRecording()
                        repository.sendVoiceMessage(repository.elderId(), audio, messages.toList())
                    }.getOrNull()
                    launch(Dispatchers.Main) {
                        loading = false
                        if (voiceReply == null || voiceReply.transcript.isBlank()) {
                            status = "暂时无法识别，请重试"
                        } else {
                            messages += MentalChatMessage(
                                UUID.randomUUID().toString(),
                                MentalMessageRole.USER,
                                voiceReply.transcript,
                                SimpleDateFormat("HH:mm", Locale.CHINA).format(Date())
                            )
                            messages += voiceReply.reply.replyMessage
                            assessment = voiceReply.reply.assessment
                            summary = voiceReply.reply.conversationSummary
                            status = voiceReply.reply.statusLabel
                        }
                    }
                }
            } else if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                if (voiceRecognition.start()) {
                    recording = true
                    status = "正在聆听"
                } else {
                    status = "语音输入暂时不可用"
                }
            } else {
                microphonePermission.launch(Manifest.permission.RECORD_AUDIO)
            }
        }){
            val content=input.trim();if(content.isEmpty()||loading)return@Composer
            val message=MentalChatMessage(UUID.randomUUID().toString(),MentalMessageRole.USER,content,SimpleDateFormat("HH:mm",Locale.CHINA).format(Date()))
            val history=messages.toList();messages+=message;input="";loading=true
            scope.launch(Dispatchers.IO){val reply=repository.sendMessage(repository.elderId(),content,history);launch(Dispatchers.Main){messages+=reply.replyMessage;assessment=reply.assessment;summary=reply.conversationSummary;status=reply.statusLabel;loading=false}}
        }
    }
}

@Composable
private fun ChatBubble(message:MentalChatMessage){
    val user=message.role==MentalMessageRole.USER
    Row(Modifier.fillMaxWidth(),horizontalArrangement=if(user)Arrangement.End else Arrangement.Start){
        Column(Modifier.fillMaxWidth(.78f),horizontalAlignment=if(user)Alignment.End else Alignment.Start){
            Box(Modifier.clip(RoundedCornerShape(topStart=if(user)20.dp else 6.dp,topEnd=if(user)6.dp else 20.dp,bottomStart=20.dp,bottomEnd=20.dp)).background(if(user)CalmBlue else SoftMint).padding(horizontal=16.dp,vertical=13.dp)){
                Text(message.text,style=MaterialTheme.typography.bodyLarge,color=if(user)Color.White else MaterialTheme.colorScheme.onSurface)
            }
            Text(message.timeLabel,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant,modifier=Modifier.padding(horizontal=5.dp,vertical=3.dp),textAlign=if(user)TextAlign.End else TextAlign.Start)
        }
    }
}

@Composable
private fun Composer(value:String,loading:Boolean,recording:Boolean,onValueChange:(String)->Unit,onVoiceClick:()->Unit,onSend:()->Unit){
    Surface(Modifier.fillMaxWidth(),shape=RoundedCornerShape(20.dp),color=MaterialTheme.colorScheme.surface,shadowElevation=2.dp){
        Row(Modifier.fillMaxWidth().padding(9.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)){
            TextField(value,onValueChange,Modifier.weight(1f),placeholder={Text("和我说说现在的感受")},enabled=!loading,maxLines=3,shape=RoundedCornerShape(16.dp),colors=TextFieldDefaults.colors(focusedIndicatorColor=Color.Transparent,unfocusedIndicatorColor=Color.Transparent,disabledIndicatorColor=Color.Transparent,focusedContainerColor=SoftMint.copy(.5f),unfocusedContainerColor=SoftMint.copy(.5f)))
            IconButton(onClick=onVoiceClick,enabled=!loading,modifier=Modifier.size(46.dp).background(if(recording) Coral500 else SoftMint,CircleShape)){Icon(if(recording) Icons.Outlined.Stop else Icons.Outlined.Mic,if(recording) "结束录音" else "语音输入",tint=if(recording) Color.White else CalmBlue)}
            IconButton(onClick=onSend,enabled=!loading&&value.isNotBlank(),modifier=Modifier.size(52.dp).background(if(!loading&&value.isNotBlank())CalmBlue else SoftLine,CircleShape)){Icon(Icons.AutoMirrored.Outlined.Send,"发送",tint=Color.White)}
        }
    }
}

package com.elderguard.familyapp.ui.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.HealthAndSafety
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.AuthenticationRepository
import com.elderguard.familyapp.ui.components.ElderPrimaryButton
import com.elderguard.familyapp.ui.components.MessageBanner
import com.elderguard.familyapp.ui.theme.Apricot
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.MainContainer
import com.elderguard.familyapp.ui.theme.SoftMint
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(repository: AuthenticationRepository, onSignedIn: () -> Unit) {
    val scope = rememberCoroutineScope()
    var account by remember { mutableStateOf("") }; var password by remember { mutableStateOf("") }
    var agreed by remember { mutableStateOf(false) }; var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    val fieldColors = TextFieldDefaults.colors(focusedIndicatorColor=Color.Transparent, unfocusedIndicatorColor=Color.Transparent, focusedContainerColor=MainContainer, unfocusedContainerColor=MainContainer)
    Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).background(MaterialTheme.colorScheme.background)) {
        Box(Modifier.fillMaxWidth().height(270.dp).background(SoftMint, RoundedCornerShape(bottomStart=42.dp, bottomEnd=42.dp))) {
            Box(Modifier.size(120.dp).align(Alignment.TopEnd).background(Apricot.copy(.55f), CircleShape))
            Column(Modifier.align(Alignment.Center).padding(top=24.dp), horizontalAlignment=Alignment.CenterHorizontally, verticalArrangement=Arrangement.spacedBy(9.dp)) {
                Box(Modifier.size(78.dp).background(CalmBlue, RoundedCornerShape(24.dp)), contentAlignment=Alignment.Center) { Icon(Icons.Outlined.HealthAndSafety, null, tint=Color.White, modifier=Modifier.size(48.dp)) }
                Text("银龄守望", style=MaterialTheme.typography.headlineMedium)
                Text("守护家人，安心每一天", style=MaterialTheme.typography.bodyLarge, color=MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Column(Modifier.fillMaxWidth().padding(horizontal=24.dp, vertical=24.dp), verticalArrangement=Arrangement.spacedBy(15.dp)) {
            Text("欢迎回来", style=MaterialTheme.typography.headlineSmall)
            Text("登录后查看守护状态，使用核验与求助服务", style=MaterialTheme.typography.bodyMedium, color=MaterialTheme.colorScheme.onSurfaceVariant)
            message?.let { MessageBanner("登录提示", it, MaterialTheme.colorScheme.error) }
            TextField(account, {account=it.trim().take(32);message=null}, Modifier.fillMaxWidth().testTag("login_account"), label={Text("账号")}, singleLine=true, shape=RoundedCornerShape(16.dp), colors=fieldColors, keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Ascii))
            TextField(password, {password=it.take(32);message=null}, Modifier.fillMaxWidth().testTag("login_password"), label={Text("密码")}, singleLine=true, shape=RoundedCornerShape(16.dp), colors=fieldColors, visualTransformation=PasswordVisualTransformation(), keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Password))
            Row(verticalAlignment=Alignment.CenterVertically) { Checkbox(agreed,{agreed=it},Modifier.testTag("login_agreement")); Text("我已阅读并同意用户协议和隐私政策", style=MaterialTheme.typography.bodyMedium) }
            ElderPrimaryButton(text=if(loading) "正在登录" else "登录", onClick={
                if(!agreed){message="请先勾选用户协议和隐私政策";return@ElderPrimaryButton}
                scope.launch { loading=true;repository.signIn(account,password).onSuccess{onSignedIn()}.onFailure{message=it.message};loading=false }
            }, enabled=!loading&&account.isNotBlank()&&password.isNotBlank(), modifier=Modifier.testTag("login_submit"))
            Text("演示账号：admin    密码：admin123", style=MaterialTheme.typography.bodyMedium, color=MaterialTheme.colorScheme.onSurfaceVariant, modifier=Modifier.align(Alignment.CenterHorizontally))
        }
    }
}

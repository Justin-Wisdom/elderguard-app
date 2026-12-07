package com.elderguard.familyapp.ui.onboarding

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.R
import com.elderguard.familyapp.data.FamilyAuthRepository
import com.elderguard.familyapp.ui.theme.Cream
import com.elderguard.familyapp.ui.theme.Gray050
import com.elderguard.familyapp.ui.theme.Gray200
import com.elderguard.familyapp.ui.theme.Ink
import com.elderguard.familyapp.ui.theme.Navy700
import kotlinx.coroutines.launch

@Composable
fun GuideAuthScreen(onAuthenticated: () -> Unit) {
    val scope = rememberCoroutineScope()
    var account by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    val panelShape = RoundedCornerShape(topStart = 44.dp, topEnd = 0.dp)

    BoxWithConstraints(modifier = Modifier.fillMaxSize().background(Cream).statusBarsPadding()) {
        val panelHeight = 380.dp.coerceAtMost(maxHeight)
        Image(
            painter = painterResource(R.drawable.guide_family_auth),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            alignment = Alignment.BottomCenter,
            modifier = Modifier.fillMaxWidth().height((maxHeight - panelHeight).coerceAtLeast(220.dp))
        )
        Column(
            modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(panelHeight)
                .background(Color.White, panelShape).verticalScroll(rememberScrollState()).padding(horizontal = 24.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp), horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("家属安全登录", style = MaterialTheme.typography.headlineMedium, color = Ink)
            Text("账号由平台管理员创建，用于查看老人守护信息。", style = MaterialTheme.typography.bodyMedium, color = Ink)
            AuthTextField(account, { account = it; message = null }, "账号")
            AuthTextField(password, { password = it; message = null }, "密码", true, passwordVisible) { passwordVisible = !passwordVisible }
            message?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = Color(0xFFE4634E), modifier = Modifier.fillMaxWidth()) }
            Button(
                onClick = {
                    loading = true
                    message = null
                    scope.launch {
                        FamilyAuthRepository().login(account, password)
                            .onSuccess { onAuthenticated() }
                            .onFailure { message = it.message ?: "登录失败，请检查网络和账号" }
                        loading = false
                    }
                }, enabled = !loading, modifier = Modifier.fillMaxWidth().height(48.dp), shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Navy700, contentColor = Color.White)
            ) {
                if (loading) CircularProgressIndicator(color = Navy700, strokeWidth = 2.dp)
                else Text("安全登录", fontWeight = FontWeight.Bold)
            }
            Text("密码不会保存在本机，请放心使用。", style = MaterialTheme.typography.bodySmall, color = Ink)
        }
    }
}

@Composable
private fun AuthTextField(value: String, onValueChange: (String) -> Unit, label: String, password: Boolean = false, passwordVisible: Boolean = false, onTogglePassword: () -> Unit = {}) {
    OutlinedTextField(
        value = value, onValueChange = onValueChange, label = { Text(label) }, singleLine = true, shape = RoundedCornerShape(16.dp),
        keyboardOptions = KeyboardOptions(keyboardType = if (password) KeyboardType.Password else KeyboardType.Text),
        visualTransformation = if (password && !passwordVisible) PasswordVisualTransformation() else VisualTransformation.None,
        trailingIcon = if (password) {{ IconButton(onClick = onTogglePassword) { Icon(if (passwordVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility, null) } }} else null,
        colors = OutlinedTextFieldDefaults.colors(focusedContainerColor = Gray050, unfocusedContainerColor = Gray050, focusedBorderColor = Navy700, unfocusedBorderColor = Gray200),
        modifier = Modifier.fillMaxWidth()
    )
}

package com.elderguard.familyapp.ui.auth

import android.provider.Settings
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Favorite
import androidx.compose.material.icons.outlined.HealthAndSafety
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.ui.theme.CalmBlue
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.SoftMint
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(onFinished: () -> Unit) {
    val context=LocalContext.current
    val reduced=runCatching{Settings.Global.getFloat(context.contentResolver,Settings.Global.ANIMATOR_DURATION_SCALE,1f)==0f}.getOrDefault(false)
    val progress=remember{Animatable(if(reduced)1f else 0f)}
    LaunchedEffect(Unit){if(reduced)delay(250)else progress.animateTo(1f,tween(700));delay(if(reduced)100 else 650);onFinished()}
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),contentAlignment=Alignment.Center){
        Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(14.dp),modifier=Modifier.alpha(progress.value).scale(.9f+progress.value*.1f)){
            Box(Modifier.size(104.dp).background(SoftMint,RoundedCornerShape(30.dp)),contentAlignment=Alignment.Center){
                Icon(Icons.Outlined.HealthAndSafety,null,tint=CalmBlue,modifier=Modifier.size(67.dp));Icon(Icons.Outlined.Favorite,null,tint=Coral500,modifier=Modifier.size(25.dp).align(Alignment.Center))
            }
            Text("银龄守望",style=MaterialTheme.typography.headlineMedium)
            Text("守护家人，安心每一天",style=MaterialTheme.typography.bodyLarge,color=MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

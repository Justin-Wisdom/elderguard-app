package com.elderguard.familyapp.ui.onboarding

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.NavigateNext
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elderguard.familyapp.R
import com.elderguard.familyapp.ui.theme.Cream
import com.elderguard.familyapp.ui.theme.Ink

@Composable
fun GuideWelcomeScreen(onEnter: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Cream)
            .statusBarsPadding()
    ) {
        Box(modifier = Modifier.weight(1f)) {
            Image(
                painter = painterResource(R.drawable.guide_family),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                alignment = Alignment.BottomCenter,
                modifier = Modifier.fillMaxSize()
            )
            Column(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .width(265.dp)
                    .padding(start = 28.dp, top = 50.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "常回家看看",
                    modifier = Modifier.padding(start = 18.dp),
                    fontSize = 19.sp,
                    lineHeight = 28.sp,
                    color = Color(0xFF774836)
                )
                Text(
                    text = emphasizedGuideLine("多", "一份关爱"),
                    modifier = Modifier.padding(start = 58.dp),
                    fontSize = 19.sp,
                    lineHeight = 28.sp,
                    color = Color(0xFF774836)
                )
                Text(
                    text = emphasizedGuideLine("少", "一分争吵"),
                    modifier = Modifier.padding(start = 98.dp),
                    fontSize = 19.sp,
                    lineHeight = 28.sp,
                    color = Color(0xFF774836)
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color.White)
                .clickable(onClick = onEnter)
                .navigationBarsPadding()
                .padding(horizontal = 22.dp, vertical = 13.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "点击进入",
                fontSize = 16.sp,
                lineHeight = 21.sp,
                color = Ink,
                fontWeight = FontWeight.Medium
            )
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .shadow(7.dp, CircleShape, clip = false)
                    .background(Cream, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.NavigateNext,
                    contentDescription = null,
                    tint = Color.Black,
                    modifier = Modifier.size(25.dp)
                )
            }
        }
    }
}

private fun emphasizedGuideLine(first: String, rest: String) = buildAnnotatedString {
    withStyle(SpanStyle(fontSize = 25.sp, fontWeight = FontWeight.Bold)) {
        append(first)
    }
    append(rest)
}

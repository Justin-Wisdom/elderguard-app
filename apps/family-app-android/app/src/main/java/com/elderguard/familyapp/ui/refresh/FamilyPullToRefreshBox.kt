package com.elderguard.familyapp.ui.refresh

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.background
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults.Indicator
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import com.elderguard.familyapp.ui.theme.Cream

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FamilyPullToRefreshBox(
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier,
    isRefreshing: Boolean = false,
    pullBackgroundColor: Color = Cream,
    contentBackgroundColor: Color = Color.White,
    content: @Composable BoxScope.() -> Unit
) {
    val state = rememberPullToRefreshState()
    val contentOffset = pullContentOffset(
        distanceFraction = state.distanceFraction,
        isManualRefreshing = isRefreshing
    )

    Box(modifier = modifier) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(pullBackgroundColor)
        ) {
            PullToRefreshBox(
                isRefreshing = isRefreshing,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize(),
                state = state,
                indicator = {
                    if (shouldShowPullIndicator(state.distanceFraction, isRefreshing)) {
                        Indicator(
                            modifier = Modifier
                                .align(Alignment.TopCenter)
                                .offset(y = RefreshDefaults.PullIndicatorTopOffset),
                            isRefreshing = isRefreshing,
                            state = state
                        )
                    }
                }
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .offset(y = contentOffset)
                        .background(contentBackgroundColor)
                ) {
                    content()
                }
            }
        }
    }
}

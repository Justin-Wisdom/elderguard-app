package com.elderguard.familyapp.ui.refresh

import androidx.compose.ui.unit.dp

object RefreshDefaults {
    const val AutoRefreshIntervalMillis = 5_000L
    val PullContentFollowMaxOffset = 80.dp
    val PullIndicatorTopOffset = 18.dp
}

internal fun pullContentOffset(distanceFraction: Float, isManualRefreshing: Boolean = false) =
    RefreshDefaults.PullContentFollowMaxOffset *
        if (isManualRefreshing) 1f else distanceFraction.coerceIn(0f, 1f)

internal fun shouldShowPullIndicator(
    distanceFraction: Float,
    isManualRefreshing: Boolean
): Boolean = distanceFraction > 0f || isManualRefreshing

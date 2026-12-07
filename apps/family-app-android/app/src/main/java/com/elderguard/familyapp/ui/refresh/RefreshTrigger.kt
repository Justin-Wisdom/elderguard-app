package com.elderguard.familyapp.ui.refresh

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Stable
class RefreshTrigger internal constructor() {
    var generation by mutableIntStateOf(0)
        private set

    var isRefreshing by mutableStateOf(false)
        private set

    private var pendingGeneration = 0
    private var pendingCompletions = 0
    private val completedSources = mutableSetOf<Any>()

    fun refresh(expectedCompletions: Int = 1): Int {
        generation += 1
        pendingGeneration = generation
        pendingCompletions = expectedCompletions.coerceAtLeast(1)
        completedSources.clear()
        isRefreshing = true
        return generation
    }

    fun completeRefresh(completedGeneration: Int, sourceKey: Any = Unit) {
        if (!isRefreshing || completedGeneration != pendingGeneration) return
        if (!completedSources.add(sourceKey)) return

        pendingCompletions -= 1
        if (pendingCompletions <= 0) {
            isRefreshing = false
            pendingCompletions = 0
            completedSources.clear()
        }
    }
}

@Composable
fun rememberRefreshTrigger(): RefreshTrigger = remember { RefreshTrigger() }

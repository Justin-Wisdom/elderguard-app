package com.elderguard.familyapp.domain

data class AlertItem(
    val id: String,
    val level: String,
    val type: AlertType,
    val elderName: String,
    val occurredAt: String,
    val occurredAtEpochMillis: Long,
    val title: String,
    val summary: String,
    val actionHint: String
)

enum class AlertType(val label: String) {
    ALL("全部"),
    FALL("跌倒"),
    PSYCHOLOGY("心理"),
    SCAM("诈骗")
}

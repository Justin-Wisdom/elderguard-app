package com.elderguard.familyapp.domain

enum class MentalMessageRole {
    USER,
    ASSISTANT
}

data class MentalChatMessage(
    val id: String,
    val role: MentalMessageRole,
    val text: String,
    val timeLabel: String
)

data class MentalAssessment(
    val moodLabel: String,
    val riskLevel: String,
    val summary: String,
    val score: Int,
    val signals: List<String>,
    val suggestions: List<String>
)

data class MentalConversationSummary(
    val elderSummary: String,
    val familySummary: String,
    val keywords: List<String>,
    val followUpFocus: String
)

data class MentalChatReply(
    val replyMessage: MentalChatMessage,
    val assessment: MentalAssessment,
    val conversationSummary: MentalConversationSummary,
    val usedFallback: Boolean,
    val backendAvailable: Boolean,
    val statusLabel: String
)

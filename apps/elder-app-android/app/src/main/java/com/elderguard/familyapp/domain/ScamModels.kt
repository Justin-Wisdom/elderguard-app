package com.elderguard.familyapp.domain

enum class ScamRiskLevel {
    LOW,
    MEDIUM,
    HIGH
}

enum class ProtectionStatus {
    ACTIVE,
    WATCHING,
    NEED_CONFIRMATION
}

data class ProtectionOverview(
    val elderName: String,
    val todayStatus: String,
    val safetyTip: String,
    val riskLevel: ScamRiskLevel,
    val protections: List<ProtectionCapability>,
    val quickActions: List<QuickAction>,
    val contacts: List<TrustedContact>,
    val recentEvents: List<SuspiciousEvent>
)

data class ProtectionCapability(
    val id: String,
    val title: String,
    val summary: String,
    val triggerSummary: String,
    val keySignals: List<String>,
    val safeActions: List<String>,
    val status: ProtectionStatus
)

data class QuickAction(
    val id: String,
    val title: String,
    val description: String
)

data class TrustedContact(
    val name: String,
    val phone: String,
    val phoneHint: String,
    val relation: String
)

data class SuspiciousEvent(
    val id: String,
    val title: String,
    val summary: String,
    val riskLevel: ScamRiskLevel,
    val timeLabel: String,
    val actionHint: String
)

data class VerifyScenario(
    val title: String,
    val description: String,
    val keyChecks: List<String>,
    val highRiskSignals: List<String>,
    val safeSteps: List<String>,
    val helpPrompt: String
)

data class HelpOption(
    val id: String,
    val title: String,
    val description: String,
    val tone: String,
    val actionLabel: String
)

data class HelpExecutionResult(
    val success: Boolean,
    val message: String
)

data class LearningTopic(
    val title: String,
    val riskyWords: List<String>,
    val safeReminder: String,
    val example: String
)

enum class VerifyChannel(val apiValue: String, val label: String, val inputHint: String) {
    SMS("sms", "可疑短信", "长按可疑短信点“复制”，再粘贴到这里"),
    CALL("call", "可疑电话", "把电话里对方说过的话，凭记忆写几句在这里"),
    CHAT("chat", "聊天记录", "把聊天软件里可疑的话复制粘贴到这里")
}

data class VerifyAssessment(
    val score: Int,
    val level: String,
    val scamType: String,
    val tactics: List<String>,
    val explanation: String,
    val elderAdvice: String,
    val familyAdvice: String
)

data class VerifyResult(
    val assessment: VerifyAssessment,
    val usedFallback: Boolean,
    val alertCreated: Boolean
)

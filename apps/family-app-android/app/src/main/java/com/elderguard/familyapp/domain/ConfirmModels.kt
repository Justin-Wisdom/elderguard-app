package com.elderguard.familyapp.domain

data class ConfirmationRequest(
    val id: String,
    val elderId: String,
    val scamEventId: String,
    val riskLevel: String,
    val scamType: String,
    val summary: String,
    val details: ConfirmDetails,
    val status: String,
    val createdAt: String,
    val respondedAt: String?,
    val respondedBy: String?,
    val responseNote: String?,
    val suggestedFamilyScript: String? = null,
    val elderAdvice: String? = null,
    val eventTimelineJson: String? = null  // 存原始JSON字符串，UI层解析
)

data class ConfirmDetails(
    val content: String,
    val channel: String,
    val senderNumber: String?,
    val detectionTime: String
)

package com.elderguard.familyapp.domain

data class FallMultimodalReport(
    val id: String,
    val eventId: String,
    val generatedAt: String,
    val generatedAtEpochMillis: Long,
    val expiresAt: String,
    val level: String,
    val summary: String,
    val evidence: List<String>,
    val imuAssessment: String,
    val imuSummary: String,
    val recommendation: String,
    val confidence: Int
)

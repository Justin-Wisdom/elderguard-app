package com.elderguard.familyapp.domain

data class HomeSafetyReport(
    val id: String,
    val elderName: String,
    val periodStart: String,
    val periodEnd: String,
    val generatedAt: String,
    val expiresAt: String,
    val overallLevel: String,
    val overallScore: Int,
    val executiveSummary: String,
    val sections: List<HomeSafetyReportSection>,
    val recommendations: List<String>,
    val modelName: String
)

data class HomeSafetyReportSection(
    val type: String,
    val level: String,
    val score: Int,
    val eventCount: Int,
    val assessment: String
)

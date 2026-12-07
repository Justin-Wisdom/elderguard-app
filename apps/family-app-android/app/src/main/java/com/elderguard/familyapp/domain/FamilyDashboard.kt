package com.elderguard.familyapp.domain

data class FamilyDashboard(
    val elderName: String,
    val overallRiskScore: Int,
    val riskLevel: String,
    val latestSummary: String,
    val cameraStatus: String,
    val deviceStatus: String,
    val todaysAlertCount: Int,
    val focusAreas: List<DashboardFocusArea>
)

data class DashboardFocusArea(
    val id: String,
    val title: String,
    val score: Int,
    val status: String,
    val summary: String,
    val keySignals: List<String>,
    val recommendedActions: List<String>
)

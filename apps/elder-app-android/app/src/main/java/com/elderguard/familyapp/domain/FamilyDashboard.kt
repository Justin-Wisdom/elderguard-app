package com.elderguard.familyapp.domain

data class FamilyDashboard(
    val elderName: String,
    val overallRiskScore: Int,
    val riskLevel: String,
    val fallRiskScore: Int,
    val psychologyRiskScore: Int,
    val scamRiskScore: Int,
    val latestSummary: String,
    val cameraStatus: String,
    val deviceStatus: String,
    val todaysAlertCount: Int
)

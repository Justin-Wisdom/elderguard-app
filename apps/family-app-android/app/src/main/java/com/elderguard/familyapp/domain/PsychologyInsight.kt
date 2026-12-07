package com.elderguard.familyapp.domain

data class PsychologyInsight(
    val id: String,
    val elderName: String,
    val riskLevel: String,
    val mood: String,
    val familySummary: String,
    val elderSummary: String,
    val keywords: List<String>,
    val followUpFocus: String,
    val createdAt: String
)

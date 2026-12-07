package com.elderguard.familyapp.domain

data class ScamAnalysis(
    val id: String,
    val elderName: String,
    val channel: String,
    val senderNumber: String,
    val score: Int,
    val level: String,
    val scamType: String,
    val tactics: List<String>,
    val explanation: String,
    val familyAdvice: String,
    val modelName: String,
    val usedFallback: Boolean,
    val createdAt: String
)

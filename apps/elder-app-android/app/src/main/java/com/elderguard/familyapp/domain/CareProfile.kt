package com.elderguard.familyapp.domain

data class CareProfile(
    val elderName: String,
    val age: Int,
    val livingType: String,
    val address: String,
    val healthTags: List<String>,
    val boundDevices: List<String>,
    val familyAuthorizationStatus: String
)

package com.elderguard.familyapp.domain

data class CareProfile(
    val elderName: String,
    val age: Int,
    val livingType: String,
    val address: String,
    val healthTags: List<String>,
    val boundDevices: List<CareDevice>,
    val familyAuthorizationStatus: String
)

data class CareDevice(
    val id: String,
    val name: String,
    val type: String,
    val location: String,
    val status: String,
    val note: String
)

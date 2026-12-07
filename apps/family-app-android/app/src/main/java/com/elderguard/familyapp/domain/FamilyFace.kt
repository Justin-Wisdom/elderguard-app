package com.elderguard.familyapp.domain

/** Metadata only. The raw photo is sent to the vision service to create a face feature. */
data class FamilyFace(
    val id: String,
    val elderId: String,
    val name: String,
    val relation: String,
    val createdAt: String
)

package com.elderguard.familyapp.ui.navigation

sealed class FamilyDestination(val route: String, val label: String) {
    data object Home : FamilyDestination("home", "守护")
    data object Companion : FamilyDestination("companion", "陪聊")
    data object Verify : FamilyDestination("verify", "核验")
    data object Help : FamilyDestination("help", "求助")
    data object Learn : FamilyDestination("learn", "学习")
    data object Sensor : FamilyDestination("sensor", "传感")
}

val BottomDestinations = listOf(
    FamilyDestination.Home,
    FamilyDestination.Companion,
    FamilyDestination.Help
)

package com.elderguard.familyapp.ui.navigation

sealed class FamilyDestination(val route: String, val label: String) {
    data object GuideWelcome : FamilyDestination("guide_welcome", "引导")
    data object GuideAuth : FamilyDestination("guide_auth", "登录注册")
    data object Home : FamilyDestination("home", "总览")
    data object Alerts : FamilyDestination("alerts", "预警")
    data object Confirm : FamilyDestination("confirm", "待确认")
    data object Profile : FamilyDestination("profile", "档案")
    data object Evidence : FamilyDestination("evidence", "加密证据")
    data object Faces : FamilyDestination("faces", "可信人脸")
    data object AddFace : FamilyDestination("faces/add", "添加人脸")
}

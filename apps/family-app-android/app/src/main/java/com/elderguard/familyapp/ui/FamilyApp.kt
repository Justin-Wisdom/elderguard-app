package com.elderguard.familyapp.ui

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.FactCheck
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.elderguard.familyapp.ui.alerts.AlertsScreen
import com.elderguard.familyapp.ui.confirm.ConfirmScreen
import com.elderguard.familyapp.ui.home.HomeScreen
import com.elderguard.familyapp.ui.navigation.FamilyDestination
import com.elderguard.familyapp.ui.onboarding.GuideAuthScreen
import com.elderguard.familyapp.ui.onboarding.GuideWelcomeScreen
import com.elderguard.familyapp.ui.profile.ProfileScreen
import com.elderguard.familyapp.ui.theme.Navy700
import com.elderguard.familyapp.ui.theme.Slate050
import com.elderguard.familyapp.ui.theme.FamilyElevation
import com.elderguard.familyapp.ui.theme.FamilyShape
import com.elderguard.familyapp.data.FamilySessionStore
import com.elderguard.familyapp.ui.evidence.EvidenceScreen
import com.elderguard.familyapp.ui.faces.AddFaceScreen
import com.elderguard.familyapp.ui.faces.FacesScreen

@Composable
fun FamilyApp() {
    val navController = rememberNavController()
    val destinations = listOf(
        FamilyDestination.Home,
        FamilyDestination.Alerts,
        FamilyDestination.Confirm,
        FamilyDestination.Profile
    )
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination
    val showBottomBar = destinations.any { destination ->
        currentDestination?.hierarchy?.any { it.route == destination.route } == true
    }

    Scaffold(
        containerColor = Slate050,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            if (showBottomBar) {
                Surface(
                    modifier = Modifier
                        .navigationBarsPadding()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    shape = RoundedCornerShape(30.dp),
                    color = Color.White,
                    shadowElevation = FamilyElevation.navigation
                ) {
                    NavigationBar(containerColor = Color.Transparent, tonalElevation = 0.dp) {
                        destinations.forEach { destination ->
                            val icon = when (destination) {
                                FamilyDestination.Home -> Icons.Outlined.Home
                                FamilyDestination.Alerts -> Icons.Outlined.Notifications
                                FamilyDestination.Confirm -> Icons.AutoMirrored.Outlined.FactCheck
                                FamilyDestination.Profile -> Icons.Outlined.Person
                            else -> Icons.Outlined.Home
                            }
                            NavigationBarItem(
                                selected = currentDestination?.hierarchy?.any { it.route == destination.route } == true,
                                onClick = {
                                    navController.navigate(destination.route) {
                                        popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = Color.White,
                                    selectedTextColor = Navy700,
                                    indicatorColor = Navy700,
                                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                                ),
                                icon = { Icon(imageVector = icon, contentDescription = destination.label) },
                                label = { Text(text = destination.label) }
                            )
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = if (FamilySessionStore.isLoggedIn()) FamilyDestination.Home.route else FamilyDestination.GuideWelcome.route,
            modifier = Modifier.padding(innerPadding),
            enterTransition = { fadeIn(tween(200)) },
            exitTransition = { fadeOut(tween(180)) }
        ) {
            composable(FamilyDestination.GuideWelcome.route) {
                GuideWelcomeScreen { navController.navigate(FamilyDestination.GuideAuth.route) }
            }
            composable(FamilyDestination.GuideAuth.route) {
                GuideAuthScreen {
                    navController.navigate(FamilyDestination.Home.route) {
                        popUpTo(FamilyDestination.GuideWelcome.route) { inclusive = true }
                    }
                }
            }
            composable(FamilyDestination.Home.route) {
                HomeScreen(onOpenAlerts = { navController.navigate(FamilyDestination.Alerts.route) })
            }
            composable(FamilyDestination.Alerts.route) { AlertsScreen() }
            composable(FamilyDestination.Confirm.route) { ConfirmScreen() }
            composable(FamilyDestination.Profile.route) {
                ProfileScreen(
                    onOpenEvidence = { navController.navigate(FamilyDestination.Evidence.route) },
                    onOpenFaces = { navController.navigate(FamilyDestination.Faces.route) },
                    onLoggedOut = {
                        navController.navigate(FamilyDestination.GuideWelcome.route) {
                            popUpTo(FamilyDestination.Home.route) { inclusive = true }
                        }
                    }
                )
            }
            composable(FamilyDestination.Evidence.route) { EvidenceScreen(onBack = { navController.popBackStack() }) }
            composable(FamilyDestination.Faces.route) {
                FacesScreen(
                    onBack = { navController.popBackStack() },
                    onAddFace = { navController.navigate(FamilyDestination.AddFace.route) }
                )
            }
            composable(FamilyDestination.AddFace.route) { AddFaceScreen(onBack = { navController.popBackStack() }) }
        }
    }
}

package com.elderguard.familyapp.ui

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.FactCheck
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Call
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Timeline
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.elderguard.familyapp.data.LocalAuthenticationRepository
import com.elderguard.familyapp.ui.alerts.VerifyCenterScreen
import com.elderguard.familyapp.ui.auth.LoginScreen
import com.elderguard.familyapp.ui.auth.SplashScreen
import com.elderguard.familyapp.ui.companion.CompanionScreen
import com.elderguard.familyapp.ui.help.HelpCenterScreen
import com.elderguard.familyapp.ui.home.HomeScreen
import com.elderguard.familyapp.ui.learn.LearnScreen
import com.elderguard.familyapp.ui.navigation.BottomDestinations
import com.elderguard.familyapp.ui.navigation.FamilyDestination
import com.elderguard.familyapp.ui.sensor.SensorScreen
import com.elderguard.familyapp.ui.theme.CalmBlue

private enum class RootStage { Splash, Login, App }

@Composable
fun ElderApp() {
    val context = LocalContext.current
    val auth = remember(context) { LocalAuthenticationRepository(context) }
    var stage by rememberSaveable { mutableStateOf(RootStage.Splash) }

    when (stage) {
        RootStage.Splash -> SplashScreen { stage = if (auth.isSignedIn()) RootStage.App else RootStage.Login }
        RootStage.Login -> LoginScreen(auth) { stage = RootStage.App }
        RootStage.App -> MainNavigation(onSignOut = { auth.signOut(); stage = RootStage.Login })
    }
}

@Composable
private fun MainNavigation(onSignOut: () -> Unit) {
    val navController = rememberNavController()
    val destinations = BottomDestinations

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            Surface(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                shape = RoundedCornerShape(30.dp),
                color = Color.White,
                shadowElevation = 14.dp
            ) {
                NavigationBar(containerColor = Color.Transparent, tonalElevation = 0.dp) {
                    val entry by navController.currentBackStackEntryAsState()
                    val currentDestination = entry?.destination
                    destinations.forEach { destination ->
                        val icon = when (destination) {
                            FamilyDestination.Home -> Icons.Outlined.Home
                            FamilyDestination.Companion -> Icons.Outlined.ChatBubbleOutline
                            FamilyDestination.Verify -> Icons.AutoMirrored.Outlined.FactCheck
                            FamilyDestination.Help -> Icons.Outlined.Call
                            FamilyDestination.Learn -> Icons.AutoMirrored.Outlined.MenuBook
                            FamilyDestination.Sensor -> Icons.Outlined.Timeline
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
                                selectedTextColor = CalmBlue,
                                indicatorColor = CalmBlue,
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
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = FamilyDestination.Home.route,
            modifier = Modifier.padding(padding),
            enterTransition = { fadeIn(tween(200)) },
            exitTransition = { fadeOut(tween(180)) }
        ) {
            composable(FamilyDestination.Home.route) {
                HomeScreen(
                    onSignOut = onSignOut,
                    onOpenCompanion = { navController.navigate(FamilyDestination.Companion.route) },
                    onOpenVerify = { navController.navigate(FamilyDestination.Verify.route) },
                    onOpenSensor = { navController.navigate(FamilyDestination.Sensor.route) },
                    onOpenLearn = { navController.navigate(FamilyDestination.Learn.route) }
                )
            }
            composable(FamilyDestination.Companion.route) { CompanionScreen() }
            composable(FamilyDestination.Verify.route) { VerifyCenterScreen() }
            composable(FamilyDestination.Help.route) { HelpCenterScreen() }
            composable(FamilyDestination.Learn.route) { LearnScreen() }
            composable(FamilyDestination.Sensor.route) { SensorScreen() }
        }
    }
}

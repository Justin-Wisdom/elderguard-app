package com.elderguard.familyapp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.elderguard.familyapp.ui.FamilyApp
import com.elderguard.familyapp.ui.theme.ElderGuardFamilyTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            ElderGuardFamilyTheme {
                FamilyApp()
            }
        }
    }
}

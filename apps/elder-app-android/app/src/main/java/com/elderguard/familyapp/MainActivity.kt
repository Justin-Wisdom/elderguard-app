package com.elderguard.familyapp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.elderguard.familyapp.ui.ElderApp
import com.elderguard.familyapp.ui.theme.ElderGuardElderTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            ElderGuardElderTheme {
                ElderApp()
            }
        }
    }
}

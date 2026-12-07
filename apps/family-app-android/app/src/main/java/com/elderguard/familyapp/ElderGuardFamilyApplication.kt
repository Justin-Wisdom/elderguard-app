package com.elderguard.familyapp

import android.app.Application
import com.elderguard.familyapp.sdk.EzvizSdkManager
import com.elderguard.familyapp.data.FamilySessionStore

class ElderGuardFamilyApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        FamilySessionStore.initialize(this)
        EzvizSdkManager.initialize(this)
    }
}

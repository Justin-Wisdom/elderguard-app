package com.elderguard.familyapp.sdk

import android.app.Application
import android.util.Log
import com.elderguard.familyapp.BuildConfig
import com.videogo.openapi.EZOpenSDK

object EzvizSdkManager {
    private const val TAG = "EzvizSdkManager"

    private var initialized = false
    private var accessTokenConfigured = false

    fun initialize(application: Application) {
        if (BuildConfig.EZVIZ_APP_KEY.isBlank()) {
            Log.w(TAG, "EZVIZ SDK is disabled for this build. SDK init skipped.")
            initialized = false
            return
        }

        EZOpenSDK.showSDKLog(BuildConfig.DEBUG)
        initialized = EZOpenSDK.initLib(application, BuildConfig.EZVIZ_APP_KEY)
        Log.i(TAG, "EZVIZ SDK init result: $initialized")
    }

    fun isInitialized(): Boolean = initialized

    fun isAccessTokenConfigured(): Boolean = accessTokenConfigured

    fun updateAccessToken(token: String) {
        if (!initialized) {
            Log.w(TAG, "SDK not initialized. Ignore access token update.")
            return
        }
        if (token.isBlank()) {
            Log.w(TAG, "Empty access token. Ignore update.")
            return
        }

        EZOpenSDK.getInstance().setAccessToken(token)
        accessTokenConfigured = true
        Log.i(TAG, "EZVIZ access token configured.")
    }

    fun getSdkVersion(): String {
        if (BuildConfig.EZVIZ_APP_KEY.isBlank()) return "未启用（arm64 安装版）"
        return runCatching { EZOpenSDK.getVersion() }.getOrDefault("unknown")
    }

    fun getStatusSummary(): String {
        if (!initialized) {
            return "SDK not initialized. Set EZVIZ_APP_KEY first."
        }
        if (!accessTokenConfigured) {
            return "SDK initialized. Waiting for access token."
        }
        return "SDK initialized. Access token configured."
    }
}

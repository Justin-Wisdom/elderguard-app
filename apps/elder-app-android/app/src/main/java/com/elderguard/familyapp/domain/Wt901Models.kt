package com.elderguard.familyapp.domain

data class Wt901Vector(
    val x: Double,
    val y: Double,
    val z: Double
) {
    fun magnitude(): Double = kotlin.math.sqrt(x * x + y * y + z * z)

    fun maxAbs(): Double = maxOf(kotlin.math.abs(x), kotlin.math.abs(y), kotlin.math.abs(z))
}

data class Wt901Sample(
    val deviceName: String,
    val deviceAddress: String?,
    val sessionId: String? = null,
    val sampleIndex: Int? = null,
    val activityLabel: String? = null,
    val sceneLabel: String? = null,
    val wearPosition: String = "waist",
    val acceleration: Wt901Vector,
    val angularVelocity: Wt901Vector,
    val angle: Wt901Vector,
    val temperature: Double?,
    val battery: Int?,
    val riskLevel: String,
    val riskScore: Int,
    val riskSummary: String,
    val triggerReasons: List<String>,
    val sampleTime: String,
    val receivedAt: String,
    val rawHex: String?
)

enum class Wt901ConnectionStage {
    IDLE,
    SCANNING,
    CONNECTING,
    CONNECTED,
    STREAMING,
    DISCONNECTED,
    ERROR
}

data class Wt901UiState(
    val permissionsGranted: Boolean = false,
    val connectionStage: Wt901ConnectionStage = Wt901ConnectionStage.IDLE,
    val deviceName: String? = null,
    val deviceAddress: String? = null,
    val captureSessionId: String = "",
    val captureSampleIndex: Int = 0,
    val selectedActivityLabel: String = "日常行走",
    val selectedSceneLabel: String = "客厅",
    val selectedWearPosition: String = "waist",
    val statusMessage: String = "尚未开始连接",
    val lastError: String? = null,
    val latestSample: Wt901Sample? = null,
    val recentSamples: List<Wt901Sample> = emptyList(),
    val nearbyDevices: List<Wt901NearbyDevice> = emptyList(),
    val backendMessage: String? = null,
    val backendAvailable: Boolean = false
)

data class Wt901NearbyDevice(
    val name: String,
    val address: String,
    val rssi: Int,
    val lastSeenAt: String
)

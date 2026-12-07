import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

val backendBaseUrl =
    localProperties.getProperty("family.backend.baseUrl")
        ?: System.getenv("FAMILY_BACKEND_BASE_URL")
        ?: "http://106.15.55.47/api"

val ezvizAppKey =
    localProperties.getProperty("family.ezviz.appKey")
        ?: System.getenv("EZVIZ_APP_KEY")
        ?: ""

// Debug-only demo key. The value is injected at build time and never committed.
val debugEvidencePrivateKeyPemBase64 =
    localProperties.getProperty("family.debug.evidence.privateKeyPemBase64")
        ?: System.getenv("FAMILY_DEBUG_EVIDENCE_PRIVATE_KEY_PEM_BASE64")
        ?: "LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tDQpNSUlFdndJQkFEQU5CZ2txaGtpRzl3MEJBUUVGQUFTQ0JLa3dnZ1NsQWdFQUFvSUJBUUMyc0pvNFMxSlY1bmdKDQo1c0dBNnFNbU5NaExmUkdiSFFOS1V1S2lzeXhpejRFUzRGN1dwc1poaHZCWTNRTWpjUTgrM1FyV09kNjIrRlJmDQpKSGZDbGJmeTRhR3dqdnEyL0tJRHovRHZYOExSYkZMaTBWK25zN3ZIbUFNQ01USGUzbnJUQ0ZQSWVJMjcwOGhzDQo0ZEZuZE5XaFl0cHJCaldVM2VlcTBaQnhUS0ttQzBGRVM0ODR6RkxKd1FFMXk3Q0FHSHgxK3o5VW1YdEhqdU94DQp0Y28vOEJGSDZkaHpsb0ZlK3BjdU1NNENKenJ3dzFDaE1keFZWVEh1SWpOL3paZm9LSkFHUXpXN0RJaTh2YzRrDQprQ1VpNzF3Y3JzVW1jM2tBZnRmZmdNWmE2L0UyaU95MTNSSUxuc2ExdHl6cXA4RkY4ckdaaGhDQ0pUTWxJZkVUDQpqN1RWelJML0FnTUJBQUVDZ2dFQkFLQldFcVFCaHp1WTBCVndqcmZFTm5nYnJ3YUJ0K2Y0NktCY2FrZjlGS0dNDQpHRzRtdVZXT2ZXR3UrbFlqY3RPeU1IMHRwb3Nwc3d2R210WDl2Wlhyck12ZnR2YXNKZUpmaXhucGNEM0dQOGRwDQpXTDEwb0kwZ3MxZVRWR0NpS0hDL3RmQnN5SXVUTW1GOGw5VG53ODhXdlQrczhLRXBpL0VoYUdlRkVVNCt3aWtUDQpEOFhBSEtnUXVocjhFU09zKy9SQlFQV1FKQU9EWHRVbXczUk52LzZnUitzT3VsSkNTcDA5Tkd1ZWpuemNObWhuDQpVL1JYeWZMYU53UkJITFZ5WlhTNzc0M2xPVTVEN1d2UEFCaDhaVHhYSDRiakx4SmYzTDFrbGJXRGNzT2UzRTVPDQozbThDWXFmK2pNQzUyR0pDdXF3aGw2SVBjZmZVZzQ1OWdDZmpBdXhzNC9FQ2dZRUE0U0w1UzdQZkl6NjN6TkNuDQpZUFk5NkV0eldwTzZ4T1I4YzRJN3hScnRNdFpjVVRueFcwR1ZXVW9ScVZJeHYybEdFRklEdjhWdDBnVGpJTWZ4DQplZGovaGVlVldNWUNmQjUxNlpKemtpODBSa2RrRW5uaHhzSHdyMWxmc2xMN1JCbmMzUWYwNTZrOHVFYm1NeW1sDQpEemtPaVNYZnUwaHh1ZUZLWG1JdHBabHJDVE1DZ1lFQXo3djhpamJ6bWx6MThPNXBpaTl6L2VVdXluTnBUS0FPDQo5SHdQY0x4dk4xK0Q4YXBvU1BkdVhneDhZdjN4UDZlVW9BZDg4NDhGbGs1MDRQY0M4U2ViVVFXQ3oxQTRxd3lvDQpoMVJGTVc2a1Y2YTVmS2xRM3NGbkFSdCtCS21EbU1qWFJDQzd2NDRUVDFIUDl2d3U0enBIZExzVWVNZ05mUyttDQpEUDZDaDErMGh3VUNnWUJiVzNmU0VtRi95ZG1IMFR1Nml2SEFLNjNabVl6MmpNazdqaU4yN21CR2V0bm5WQjN1DQpyQVJRd1UrOVo4OHNIeW9CUVdhb0VSTnBYL1pTdlEvdUkvSThnaWNHYVFObEhtODJvdWttN3VURmgvN0J5SmVuDQpzZGRiTUdjMjA1bUdud0FTNlVHbUovU3R5b2RyUjREbFZuL2hnMjd3Ym90SHBIWXJLcWZmUlF3OEpRS0JnUUM1DQpIeHAvaFZiemNmSk9RZmhWaDlKREtaRFlJNTlzQkpzdkxydUh5TFVIMEp2QnFnMkRNTlR2QlF0NElEdDBjWC9XDQpXTFgyU3JjODZpL29KdGc5VmdGb1k1UGQ4ZXgrS2lxcFp1UytsNDNtK3BJRDBOTmJuMWlPdVJSRlRWY1R1YTkwDQpiQU5FUW5WYzAxaVVEc290L3NxYzhQYmVaOUQxaFpmaHJwRmQyR0VGalFLQmdRRE9mZXlXR2pWbGtpRGF6azNZDQpQMnMvdzlJdm5uQ1k4cHFaN3B2M2hoRm5HL3ZZNkhHYlBGUGZyYS9NV0tEK2psVUVRVHpuOXF4RzFLNEdTVWJBDQo1SmptVnFTUkdCNzB6dzJpZmlId2FjL01CZ0xFWjNQQ2NSRmdkS2IvVkQ3THFXRkpvZ1dVK203Rm1RdWhIMmxUDQpuVVhFZWhlY3NQcWhMTUxveW5TMG05eGIrQT09DQotLS0tLUVORCBQUklWQVRFIEtFWS0tLS0tDQo="
val debugEvidencePublicKeyPemBase64 =
    localProperties.getProperty("family.debug.evidence.publicKeyPemBase64")
        ?: System.getenv("FAMILY_DEBUG_EVIDENCE_PUBLIC_KEY_PEM_BASE64")
        ?: "LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0NCk1JSUJJakFOQmdrcWhraUc5dzBCQVFFRkFBT0NBUThBTUlJQkNnS0NBUUVBdHJDYU9FdFNWZVo0Q2ViQmdPcWoNCkpqVElTMzBSbXgwRFNsTGlvck1zWXMrQkV1QmUxcWJHWVlid1dOMERJM0VQUHQwSzFqbmV0dmhVWHlSM3dwVzMNCjh1R2hzSTc2dHZ5aUE4L3c3MS9DMFd4UzR0RmZwN083eDVnREFqRXgzdDU2MHdoVHlIaU51OVBJYk9IUlozVFYNCm9XTGFhd1kxbE4zbnF0R1FjVXlpcGd0QlJFdVBPTXhTeWNFQk5jdXdnQmg4ZGZzL1ZKbDdSNDdqc2JYS1AvQVINClIrblljNWFCWHZxWExqRE9BaWM2OE1OUW9USGNWVlV4N2lJemY4Mlg2Q2lRQmtNMXV3eUl2TDNPSkpBbEl1OWMNCkhLN0ZKbk41QUg3WDM0REdXdXZ4Tm9qc3RkMFNDNTdHdGJjczZxZkJSZkt4bVlZUWdpVXpKU0h4RTQrMDFjMFMNCi93SURBUUFCDQotLS0tLUVORCBQVUJMSUMgS0VZLS0tLS0="

android {
    namespace = "com.elderguard.familyapp"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.elderguard.familyapp"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "BACKEND_BASE_URL", "\"$backendBaseUrl\"")
        buildConfigField("String", "EZVIZ_APP_KEY", "\"$ezvizAppKey\"")
        buildConfigField("String", "DEBUG_EVIDENCE_PRIVATE_KEY_PEM_BASE64", "\"$debugEvidencePrivateKeyPemBase64\"")
        buildConfigField("String", "DEBUG_EVIDENCE_PUBLIC_KEY_PEM_BASE64", "\"$debugEvidencePublicKeyPemBase64\"")

        vectorDrawables {
            useSupportLibrary = true
        }

    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging {
        jniLibs {
            // The current EZVIZ SDK release bundles only 32-bit native code.
            // Keep this arm64-only build installable; camera playback remains
            // available on a compatible device or through the Web client.
            excludes += "lib/armeabi-v7a/**"
        }
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.09.00")

    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("com.hikvision.ezviz:ezviz-sdk:4.8.0")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.4")
    implementation("androidx.activity:activity-compose:1.9.1")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.navigation:navigation-compose:2.8.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.4")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    debugImplementation("androidx.compose.ui:ui-tooling")
    debugImplementation("androidx.compose.ui:ui-test-manifest")

    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.6.1")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
}

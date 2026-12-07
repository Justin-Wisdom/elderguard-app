package com.elderguard.familyapp

import android.os.SystemClock
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.net.HttpURLConnection
import java.net.URL

/**
 * 核验中心端到端测试：真实请求后端 /scam/analyze（模拟器经 127.0.0.1 访问宿主机）。
 * 运行前需先在宿主机启动 services/backend（npm run start，兜底模式即可）。
 */
@RunWith(AndroidJUnit4::class)
class VerifyCenterFlowTest {

    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun highRiskContent_showsHighRiskResultCard() {
        val verificationHitsBefore = countVerificationHits()

        composeRule.onNodeWithText("核验").performClick()
        composeRule.waitForIdle()

        composeRule.onAllNodes(hasSetTextAction())[0].performTextInput(
            "【公安局】你涉嫌洗钱案件，请立即配合调查，把资金转入安全账户，不要告诉任何人，否则立即逮捕。"
        )

        composeRule.onNodeWithText("马上核验").performClick()

        composeRule.waitUntil(timeoutMillis = 15000) {
            composeRule.onAllNodesWithText("核验结果").fetchSemanticsNodes().isNotEmpty()
        }

        composeRule.onNodeWithText("高风险").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("这像是：冒充公检法").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("一键求助").performScrollTo().assertIsDisplayed()

        val verificationHitsAfter = waitForVerificationHitsToSettle(
            minimumCount = verificationHitsBefore + 1
        )
        assertEquals(
            "一次高危核验只能创建一个 verification_hit",
            verificationHitsBefore + 1,
            verificationHitsAfter
        )
    }

    @Test
    fun normalContent_showsLowRiskResultCard() {
        composeRule.onNodeWithText("核验").performClick()
        composeRule.waitForIdle()

        composeRule.onAllNodes(hasSetTextAction())[0].performTextInput(
            "妈，周六我们回家吃饭，小宝说想吃你做的红烧肉。"
        )

        composeRule.onNodeWithText("马上核验").performClick()

        composeRule.waitUntil(timeoutMillis = 15000) {
            composeRule.onAllNodesWithText("核验结果").fetchSemanticsNodes().isNotEmpty()
        }

        composeRule.onNodeWithText("低风险").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("这像是：未见明显诈骗特征").performScrollTo().assertIsDisplayed()
    }

    private fun waitForVerificationHitsToSettle(
        minimumCount: Int,
        timeoutMillis: Long = 8_000
    ): Int {
        val deadline = SystemClock.elapsedRealtime() + timeoutMillis
        var previousCount = -1
        var stableReads = 0

        while (SystemClock.elapsedRealtime() < deadline) {
            val currentCount = countVerificationHits()
            if (currentCount >= minimumCount) {
                stableReads = if (currentCount == previousCount) stableReads + 1 else 0
                if (stableReads >= 3) {
                    return currentCount
                }
            }
            previousCount = currentCount
            SystemClock.sleep(250)
        }

        return countVerificationHits()
    }

    private fun countVerificationHits(): Int {
        val endpoint = "${BuildConfig.BACKEND_BASE_URL.trimEnd('/')}/scam/events/elder-001"
        val connection = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 5_000
            readTimeout = 5_000
            setRequestProperty("Accept", "application/json")
        }

        return try {
            check(connection.responseCode in 200..299) {
                "事件查询失败：HTTP ${connection.responseCode}"
            }
            val response = connection.inputStream
                .bufferedReader(Charsets.UTF_8)
                .use { it.readText() }
            val events = JSONObject(response)
                .getJSONObject("data")
                .getJSONArray("events")

            var count = 0
            for (index in 0 until events.length()) {
                if (events.getJSONObject(index).optString("type") == "verification_hit") {
                    count += 1
                }
            }
            count
        } finally {
            connection.disconnect()
        }
    }
}

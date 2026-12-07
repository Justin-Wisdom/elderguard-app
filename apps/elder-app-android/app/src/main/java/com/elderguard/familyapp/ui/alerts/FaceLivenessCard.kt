package com.elderguard.familyapp.ui.alerts

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.BuildConfig
import com.elderguard.familyapp.data.ElderBackendAuth
import com.elderguard.familyapp.ui.components.SectionCard
import com.elderguard.familyapp.ui.theme.Coral500
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL

@Composable
fun FaceLivenessCard() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var selectedUri by remember { mutableStateOf<Uri?>(null) }
    var selectedLabel by remember { mutableStateOf("尚未选择照片") }
    var resultText by remember { mutableStateOf<String?>(null) }
    var errorText by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        selectedUri = uri
        selectedLabel = if (uri == null) "尚未选择照片" else "已选择照片，可提交核验"
        resultText = null
        errorText = null
    }

    SectionCard(title = "人脸照片核验") {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("从相册选择一张人脸照片，进行真伪核验。")
            Button(
                onClick = { picker.launch("image/*") },
                modifier = Modifier.fillMaxWidth(),
                enabled = !loading
            ) {
                Text("选择照片")
            }
            Text(selectedLabel, style = MaterialTheme.typography.bodyMedium)
            Button(
                onClick = {
                    val uri = selectedUri ?: return@Button
                    loading = true
                    resultText = null
                    errorText = null
                    scope.launch {
                        runCatching { analyzeFacePhoto(context, uri) }
                            .onSuccess { resultText = it }
                            .onFailure { errorText = it.message ?: "暂时无法完成核验，请稍后重试" }
                        loading = false
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                enabled = selectedUri != null && !loading
            ) {
                if (loading) {
                    CircularProgressIndicator(
                        strokeWidth = 2.dp,
                        modifier = Modifier.padding(end = 8.dp)
                    )
                }
                Text(if (loading) "正在核验" else "提交照片核验")
            }
            errorText?.let { Text(it, color = Coral500) }
            resultText?.let { Text(it, style = MaterialTheme.typography.bodyLarge) }
        }
    }
}

private suspend fun analyzeFacePhoto(context: Context, uri: Uri): String = withContext(Dispatchers.IO) {
    val jpeg = readCompressedJpeg(context, uri)
    // The selected image is always transcoded to JPEG, including HEIC/WebP
    // sources. Keep the data URI MIME prefix so the server can validate it.
    val payload = JSONObject().put(
        "imageBase64",
        "data:image/jpeg;base64," + Base64.encodeToString(jpeg, Base64.NO_WRAP)
    )
    val endpoint = "${BuildConfig.BACKEND_BASE_URL.trimEnd('/')}/vision/deepfake"
    val connection = ElderBackendAuth.apply((URL(endpoint).openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 10_000
        readTimeout = 60_000
        doOutput = true
        setRequestProperty("Content-Type", "application/json; charset=UTF-8")
    })

    connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
    val responseCode = connection.responseCode
    val stream = if (responseCode in 200..299) connection.inputStream else connection.errorStream
    val responseText = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
    connection.disconnect()
    if (responseCode !in 200..299) {
        val message = runCatching { JSONObject(responseText).optString("message") }.getOrDefault("")
        error(if (message.isBlank()) "照片核验失败（$responseCode）" else message)
    }

    val item = JSONObject(responseText).getJSONObject("data").getJSONObject("item")
    val hasScore = !item.isNull("fakeScore")
    val score = item.optDouble("fakeScore", 0.0)
    val verdict = when (item.optString("verdict", "")) {
        "likely_real" -> "未发现明显深度伪造痕迹"
        "suspected_deepfake" -> "发现异常，建议人工复核"
        "unverifiable" -> "照片无法判定"
        else -> "核验结果未知"
    }
    val warning = when (item.optString("warning", "")) {
        "Research model result; use temporal aggregation and human review for fraud decisions.",
        "Single-image research-model result. It is an evidence signal, not a final deepfake or fraud decision." ->
            "单张图片只能作为参考，不能单独确认深度伪造或诈骗；请通过可信联系方式进一步核验。"
        else -> item.optString("warning", "")
    }
    buildString {
        append("核验结论：$verdict")
        if (hasScore) append("\n参考分：${"%.3f".format(score)}")
        if (warning.isNotBlank()) append("\n$warning")
    }
}

private fun readCompressedJpeg(context: Context, uri: Uri): ByteArray {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri).use { input ->
        BitmapFactory.decodeStream(input, null, bounds)
    }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) error("无法读取所选照片")

    var sampleSize = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sampleSize > 1280) {
        sampleSize *= 2
    }
    val options = BitmapFactory.Options().apply { inSampleSize = sampleSize }
    val bitmap = context.contentResolver.openInputStream(uri).use { input ->
        BitmapFactory.decodeStream(input, null, options)
    } ?: error("无法读取所选照片")

    val output = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.JPEG, 82, output)
    bitmap.recycle()
    val jpeg = output.toByteArray()
    if (jpeg.size > 5_500_000) error("照片过大，请选择较小的图片")
    return jpeg
}

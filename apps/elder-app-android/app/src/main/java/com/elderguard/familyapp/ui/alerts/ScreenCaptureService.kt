package com.elderguard.familyapp.ui.alerts

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.SystemClock
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import com.elderguard.familyapp.BuildConfig
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class ScreenCaptureService : Service() {
    private val uploadExecutor = Executors.newSingleThreadExecutor()
    private val analyzing = AtomicBoolean(false)
    private var workerThread: HandlerThread? = null
    private var projection: MediaProjection? = null
    private var imageReader: ImageReader? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var overlayView: View? = null
    private var overlayStatus: TextView? = null
    private var windowManager: WindowManager? = null
    private var lastFrameAt = 0L
    private var lastAlertAt = 0L

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> stopCapture("屏幕检测已停止")
            ACTION_START -> startCapture(intent)
        }
        return START_NOT_STICKY
    }

    private fun startCapture(intent: Intent) {
        if (projection != null) return
        val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, 0)
        val resultData = intent.parcelableIntentExtra(EXTRA_RESULT_DATA) ?: run {
            stopCapture("屏幕录制授权数据无效")
            return
        }
        startForeground(NOTIFICATION_ID, buildNotification())
        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        projection = manager.getMediaProjection(resultCode, resultData) ?: run {
            stopCapture("无法启动屏幕检测")
            return
        }
        projection?.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() = stopCapture("系统已停止屏幕录制")
        }, Handler(mainLooper))
        val metrics = resources.displayMetrics
        workerThread = HandlerThread("ScreenCaptureFrames").also { it.start() }
        imageReader = ImageReader.newInstance(metrics.widthPixels, metrics.heightPixels, PixelFormat.RGBA_8888, 2)
        virtualDisplay = projection?.createVirtualDisplay(
            "ElderGuardScreenCheck", metrics.widthPixels, metrics.heightPixels, metrics.densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, imageReader?.surface, null, null
        )
        imageReader?.setOnImageAvailableListener({ reader -> onImageAvailable(reader) }, Handler(workerThread!!.looper))
        isRunning = true
        showOverlay()
        publishStatus("屏幕检测已开启，正在等待画面", true)
    }

    private fun onImageAvailable(reader: ImageReader) {
        val now = SystemClock.elapsedRealtime()
        if (now - lastFrameAt < FRAME_INTERVAL_MS || !analyzing.compareAndSet(false, true)) {
            reader.acquireLatestImage()?.close()
            return
        }
        val image = reader.acquireLatestImage() ?: run { analyzing.set(false); return }
        lastFrameAt = now
        val jpeg = try { image.toJpeg() } catch (_: Exception) { null } finally { image.close() }
        if (jpeg == null) { analyzing.set(false); return }
        publishStatus("正在分析屏幕画面...", true)
        uploadExecutor.execute {
            try {
                val payload = org.json.JSONObject().put("imageBase64", Base64.encodeToString(jpeg, Base64.NO_WRAP))
                val connection = (URL(ucfAnalyzeUrl()).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 8_000
                    readTimeout = 60_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                }
                connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                val response = connection.inputStream.bufferedReader().use { it.readText() }
                val result = org.json.JSONObject(response)
                val verdict = result.optString("verdict", "unknown")
                val score = result.optDouble("fakeScore", -1.0)
                val alertState = if (score >= UCF_ALERT_THRESHOLD && now - lastAlertAt >= ALERT_INTERVAL_MS) {
                    if (reportHighRisk(score)) {
                        lastAlertAt = now
                        "；已上报预警中心"
                    } else {
                        "；预警上报失败"
                    }
                } else ""
                publishStatus("检测结果：$verdict，伪造分数 ${"%.3f".format(score)}$alertState", true)
                connection.disconnect()
            } catch (_: Exception) {
                publishStatus("无法完成反诈核验，请检查网络后重试", true)
            } finally {
                analyzing.set(false)
            }
        }
    }

    private fun Image.toJpeg(): ByteArray {
        val plane = planes[0]
        val paddedWidth = width + (plane.rowStride - plane.pixelStride * width) / plane.pixelStride
        val padded = Bitmap.createBitmap(paddedWidth, height, Bitmap.Config.ARGB_8888)
        padded.copyPixelsFromBuffer(plane.buffer)
        val bitmap = Bitmap.createBitmap(padded, 0, 0, width, height)
        val output = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, 75, output)
        bitmap.recycle()
        padded.recycle()
        return output.toByteArray()
    }

    private fun reportHighRisk(score: Double): Boolean {
        return try {
            val payload = org.json.JSONObject()
                .put("elderId", "elder-001")
                .put("sourceDeviceId", "elder-app-screen")
                .put("fakeScore", score)
            val connection = (URL("${BuildConfig.BACKEND_BASE_URL.trimEnd('/')}/alerts/ucf-screen").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8_000
                readTimeout = 15_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val successful = connection.responseCode in 200..299
            connection.disconnect()
            successful
        } catch (_: Exception) {
            false
        }
    }

    private fun stopCapture(message: String) {
        imageReader?.setOnImageAvailableListener(null, null)
        imageReader?.close(); imageReader = null
        virtualDisplay?.release(); virtualDisplay = null
        val activeProjection = projection
        projection = null
        activeProjection?.stop()
        workerThread?.quitSafely(); workerThread = null
        removeOverlay()
        isRunning = false
        publishStatus(message, false)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun publishStatus(message: String, running: Boolean) {
        Handler(mainLooper).post { overlayStatus?.text = message }
        sendBroadcast(Intent(ACTION_STATUS).setPackage(packageName).apply {
            putExtra(EXTRA_STATUS, message)
            putExtra(EXTRA_RUNNING, running)
        })
    }

    private fun showOverlay() {
        if (overlayView != null) return
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val density = resources.displayMetrics.density
        fun dp(value: Int) = (value * density).toInt()
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(10), dp(14), dp(10))
            background = GradientDrawable().apply {
                setColor(Color.argb(235, 28, 34, 43))
                cornerRadius = dp(12).toFloat()
            }
        }
        val title = TextView(this).apply {
            text = "老人守护 - 屏幕检测"
            setTextColor(Color.WHITE)
            textSize = 15f
        }
        overlayStatus = TextView(this).apply {
            text = "正在启动检测..."
            setTextColor(Color.rgb(210, 225, 235))
            textSize = 13f
            setPadding(0, dp(6), 0, dp(6))
        }
        val stop = Button(this).apply {
            text = "停止检测"
            setOnClickListener { stopCapture("屏幕检测已停止") }
        }
        card.addView(title)
        card.addView(overlayStatus)
        card.addView(stop, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(44)))
        val params = WindowManager.LayoutParams(
            dp(265), WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.END
            x = dp(12)
            y = dp(72)
        }
        try {
            windowManager?.addView(card, params)
            overlayView = card
        } catch (_: Exception) {
            publishStatus("无法显示悬浮窗，请检查悬浮窗权限", true)
        }
    }

    private fun removeOverlay() {
        val view = overlayView ?: return
        try { windowManager?.removeView(view) } catch (_: Exception) { }
        overlayView = null
        overlayStatus = null
        windowManager = null
    }

    private fun buildNotification() = NotificationCompat.Builder(this, CHANNEL_ID)
        .setSmallIcon(android.R.drawable.ic_menu_view)
        .setContentTitle("老人守护屏幕检测")
        .setContentText("正在分析已授权的屏幕画面")
        .setOngoing(true)
        .build()

    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "屏幕检测", NotificationManager.IMPORTANCE_LOW)
        )
    }

    override fun onDestroy() {
        if (projection != null) stopCapture("屏幕检测已停止")
        uploadExecutor.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun Intent.parcelableIntentExtra(name: String): Intent? =
        if (android.os.Build.VERSION.SDK_INT >= 33) getParcelableExtra(name, Intent::class.java)
        else @Suppress("DEPRECATION") getParcelableExtra(name)

    companion object {
        const val ACTION_START = "com.elderguard.familyapp.action.START_SCREEN_CHECK"
        const val ACTION_STOP = "com.elderguard.familyapp.action.STOP_SCREEN_CHECK"
        const val ACTION_STATUS = "com.elderguard.familyapp.action.SCREEN_CHECK_STATUS"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        const val EXTRA_STATUS = "status"
        const val EXTRA_RUNNING = "running"
        private const val CHANNEL_ID = "screen_detection"
        private const val NOTIFICATION_ID = 2401
        private const val FRAME_INTERVAL_MS = 3_000L
        private const val ALERT_INTERVAL_MS = 5 * 60 * 1000L
        private const val UCF_ALERT_THRESHOLD = 0.8
        @Volatile var isRunning = false
            private set
    }

    private fun ucfAnalyzeUrl(): String =
        "${BuildConfig.BACKEND_BASE_URL.trimEnd('/')}/face-security/analyze"
}

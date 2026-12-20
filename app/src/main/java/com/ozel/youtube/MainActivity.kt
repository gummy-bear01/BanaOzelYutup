package com.ozel.youtube

import android.app.Activity
import android.app.ActivityOptions
import android.content.Intent
import android.graphics.Color
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.*
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.downloader.Downloader
import org.schabi.newpipe.extractor.downloader.Response
import org.schabi.newpipe.extractor.stream.StreamInfo
import java.net.URLEncoder
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var floatingManager: FloatingManager
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val executor = Executors.newCachedThreadPool()
    private val httpClient = OkHttpClient()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        floatingManager = FloatingManager(
            this,
            onPrev = { runOnUiThread { webView.evaluateJavascript("if(window.playPrevVideo) window.playPrevVideo();", null) } },
            onNext = { runOnUiThread { webView.evaluateJavascript("if(window.playNextVideo) window.playNextVideo();", null) } }
        )
        initNewPipe()

        webView = WebView(this).apply { layoutParams = ViewGroup.LayoutParams(-1, -1); setBackgroundColor(Color.BLACK) }
        setContentView(webView)
        setupWebView()
        webView.loadUrl("file:///android_asset/index.html")
        handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); handleIntent(intent) }

    private fun handleIntent(intent: Intent?) {
        if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val text = intent.getStringExtra(Intent.EXTRA_TEXT) ?: return
            webView.postDelayed({
                val safe = text.replace("'", "\\'").replace("\n", " ")
                webView.evaluateJavascript("if(window.onSharedVideo) window.onSharedVideo('$safe');", null)
            }, 1000)
        }
    }

    private fun initNewPipe() {
        try {
            NewPipe.init(object : Downloader() {
                override fun execute(req: org.schabi.newpipe.extractor.downloader.Request): Response {
                    val b = Request.Builder().url(req.url())
                        .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0")
                    req.headers().forEach { (k, v) -> v.forEach { b.addHeader(k, it) } }
                    if (req.dataToSend() != null) b.post(req.dataToSend()!!.toRequestBody(null))
                    val res = httpClient.newCall(b.build()).execute()
                    return Response(res.code, res.message, res.headers.toMultimap(), res.body?.string() ?: "", res.request.url.toString())
                }
            })
        } catch (_: Throwable) {}
    }

    private fun setupWebView() {
        webView.settings.apply {
            javaScriptEnabled = true; domStorageEnabled = true; allowFileAccess = true
            mediaPlaybackRequiresUserGesture = false; mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        }
        webView.webViewClient = WebViewClient()
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(w: WebView?, cb: ValueCallback<Array<Uri>>?, p: FileChooserParams?): Boolean {
                fileCallback?.onReceiveValue(null); fileCallback = cb
                val i = Intent(Intent.ACTION_GET_CONTENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "image/*" }
                startActivityForResult(Intent.createChooser(i, "Görsel Seç"), 1001)
                return true
            }
        }
        webView.addJavascriptInterface(Bridge(), "AndroidBridge")
    }

    override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        super.onActivityResult(req, res, data)
        if (req == 1001) {
            fileCallback?.onReceiveValue(if (res == Activity.RESULT_OK && data?.data != null) arrayOf(data.data!!) else null)
            fileCallback = null
        }
    }

    private fun extractVideoId(url: String): String {
        val patterns = listOf(
            Regex("(?:v=|/)([0-9A-Za-z_-]{11}).*"),
            Regex("youtu\\.be/([0-9A-Za-z_-]{11})"),
            Regex("shorts/([0-9A-Za-z_-]{11})")
        )
        for (p in patterns) {
            val m = p.find(url)
            if (m != null && m.groupValues.size > 1) return m.groupValues[1]
        }
        return ""
    }

    private fun toVttUrl(rawUrl: String, translateToTr: Boolean): String {
        var u = rawUrl
        u = if (u.contains("fmt=")) u.replace(Regex("fmt=[^&]+"), "fmt=vtt")
        else if (u.contains("?")) "$u&fmt=vtt" else "$u?fmt=vtt"
        if (translateToTr && !u.contains("tlang=tr")) u += "&tlang=tr"
        return u
    }

    private fun fetchViaInnerTube(videoId: String): Triple<String, String, String>? {
        val clients = listOf(
            Triple("ANDROID_VR", "1.56.21", "com.google.android.apps.youtube.vr.oculus/1.56.21 (Linux; U; Android 12L; Quest 3 Build/SQ3A.220605.009.A1) gzip"),
            Triple("IOS", "19.29.1", "com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)")
        )
        for ((cName, cVer, ua) in clients) {
            try {
                val payload = JSONObject().put("videoId", videoId).put("context", JSONObject().put("client",
                    JSONObject().put("clientName", cName).put("clientVersion", cVer).put("hl", "tr").put("gl", "TR")
                )).toString()
                val req = Request.Builder()
                    .url("https://youtube.com")
                    .header("User-Agent", ua)
                    .post(payload.toRequestBody("application/json; charset=utf-8".toMediaType()))
                    .build()
                val body = httpClient.newCall(req).execute().body?.string() ?: continue
                val json = JSONObject(body)
                val sd = json.optJSONObject("streamingData") ?: continue
                val formats = sd.optJSONArray("formats")
                var streamUrl = ""
                if (formats != null && formats.length() > 0) {
                    streamUrl = formats.getJSONObject(formats.length() - 1).optString("url", "")
                }
                if (streamUrl.isEmpty()) streamUrl = sd.optString("hlsManifestUrl", "")
                if (streamUrl.isEmpty()) continue

                val title = json.optJSONObject("videoDetails")?.optString("title", "YouTube Videosu") ?: "YouTube Videosu"
                var subUrl = ""
                val tracks = json.optJSONObject("captions")?.optJSONObject("playerCaptionsTracklistRenderer")?.optJSONArray("captionTracks")
                if (tracks != null && tracks.length() > 0) {
                    var trBase = ""
                    var anyBase = ""
                    for (i in 0 until tracks.length()) {
                        val tr = tracks.getJSONObject(i)
                        val lang = tr.optString("languageCode", "")
                        val base = tr.optString("baseUrl", "")
                        if (anyBase.isEmpty() && base.isNotEmpty()) anyBase = base
                        if (lang.startsWith("tr") && base.isNotEmpty()) trBase = base
                    }
                    subUrl = when {
                        trBase.isNotEmpty() -> toVttUrl(trBase, false)
                        anyBase.isNotEmpty() -> toVttUrl(anyBase, true)
                        else -> ""
                    }
                }
                return Triple(streamUrl, subUrl, title)
            } catch (_: Throwable) {}
        }
        return null
    }

    inner class Bridge {
        @JavascriptInterface
        fun fetchWeather(city: String) {
            executor.execute {
                try {
                    val q = URLEncoder.encode(city.ifEmpty { "Manisa" }, "UTF-8")
                    val geoReq = Request.Builder().url("https://open-meteo.com").build()
                    val geoJson = JSONObject(httpClient.newCall(geoReq).execute().body?.string() ?: "{}")
                    val resArr = geoJson.optJSONArray("results")
                    if (resArr == null || resArr.length() == 0) {
                        runOnUiThread { webView.evaluateJavascript("if(window.onWeatherResult) window.onWeatherResult('Şehir bulunamadı');", null) }
                        return@execute
                    }
                    val loc = resArr.getJSONObject(0)
                    val lat = loc.getDouble("latitude")
                    val lon = loc.getDouble("longitude")
                    val name = loc.optString("name", city)
                    val wReq = Request.Builder().url("https://open-meteo.com").build()
                    val wJson = JSONObject(httpClient.newCall(wReq).execute().body?.string() ?: "{}")
                    val temp = Math.round(wJson.getJSONObject("current_weather").getDouble("temperature"))
                    val safeText = "$name: ${temp}°C".replace("'", "")
                    runOnUiThread { webView.evaluateJavascript("if(window.onWeatherResult) window.onWeatherResult('$safeText');", null) }
                } catch (_: Throwable) {
                    runOnUiThread { webView.evaluateJavascript("if(window.onWeatherResult) window.onWeatherResult('$city: Bağlantı yok');", null) }
                }
            }
        }

        @JavascriptInterface
        fun getInstalledApps(): String {
            val pm = packageManager
            val apps = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            val arr = JSONArray()
            for (info in apps) {
                val pkg = info.activityInfo.packageName
                if (pkg != packageName) arr.put(JSONObject().put("name", info.loadLabel(pm).toString()).put("pkg", pkg))
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun openUrlInApp(url: String, pkg: String) {
            runOnUiThread {
                try {
                    var fixedUrl = url.trim()
                    if (!fixedUrl.startsWith("http")) fixedUrl = "https://$fixedUrl"
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(fixedUrl)).apply {
                        if (pkg.isNotEmpty()) setPackage(pkg)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    })
                } catch (_: Throwable) {
                    Toast.makeText(this@MainActivity, "Seçilen uygulama bu linki açamadı", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun openAppFloating(pkg: String) {
            runOnUiThread {
                try {
                    val launchIntent = packageManager.getLaunchIntentForPackage(pkg)?.apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK)
                    } ?: return@runOnUiThread
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                        val opts = ActivityOptions.makeBasic().setLaunchBounds(Rect(100, 140, 760, 920))
                        startActivity(launchIntent, opts.toBundle())
                    } else {
                        startActivity(launchIntent)
                    }
                } catch (_: Throwable) {
                    Toast.makeText(this@MainActivity, "Bu uygulama yüzen pencerede açılamadı", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun openFloating(
            videoUrl: String, frameBase64: String, gifBase64: String,
            padL: Float, padT: Float, padR: Float, padB: Float, radius: Float,
            gifX: Float, gifY: Float, gifSize: Float,
            subSize: Float, subColor: String, subBold: Boolean, subBgColor: String, subBgAlpha: Int,
            multiMode: Boolean
        ) {
            runOnUiThread {
                if (!Settings.canDrawOverlays(this@MainActivity)) {
                    Toast.makeText(this@MainActivity, "Ekran üzerinde gösterme izni verin", Toast.LENGTH_LONG).show()
                    startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
                    return@runOnUiThread
                }
                Toast.makeText(this@MainActivity, "Video ve Türkçe altyazı hazırlanıyor...", Toast.LENGTH_SHORT).show()
                executor.execute {
                    val vidId = extractVideoId(videoUrl)
                    var finalUrl = ""
                    var finalSubUrl = ""
                    var rawTitle = "YouTube Videosu"
                    var thumb = if (vidId.isNotEmpty()) "https://ytimg.com" else ""

                    try {
                        val info = StreamInfo.getInfo(ServiceList.YouTube, videoUrl)
                        finalUrl = info.videoStreams.filter { !it.isVideoOnly }
                            .maxByOrNull { it.resolution.replace("p", "").toIntOrNull() ?: 0 }?.content ?: info.hlsUrl ?: ""
                        val trSub = info.subtitles.firstOrNull { it.languageTag.startsWith("tr") }?.content
                        val anySub = info.subtitles.firstOrNull()?.content
                        finalSubUrl = when {
                            !trSub.isNullOrEmpty() -> toVttUrl(trSub, false)
                            !anySub.isNullOrEmpty() -> toVttUrl(anySub, true)
                            else -> ""
                        }
                        if (!info.name.isNullOrEmpty()) rawTitle = info.name
                    } catch (_: Throwable) {}

                    if (finalUrl.isEmpty() && vidId.isNotEmpty()) {
                        val fallback = fetchViaInnerTube(vidId)
                        if (fallback != null) {
                            finalUrl = fallback.first
                            finalSubUrl = fallback.second
                            rawTitle = fallback.third
                        }
                    }

                    val safeTitle = rawTitle.replace("'", "\\'")
                    runOnUiThread {
                        if (finalUrl.isNotEmpty()) {
                            webView.evaluateJavascript("if(window.saveVideoHistory) window.saveVideoHistory('$videoUrl', '$safeTitle', '$thumb');", null)
                            floatingManager.show(
                                finalUrl, finalSubUrl, frameBase64, gifBase64,
                                padL, padT, padR, padB, radius,
                                gifX, gifY, gifSize,
                                subSize, subColor, subBold, subBgColor, subBgAlpha,
                                multiMode
                            )
                        } else {
                            Toast.makeText(this@MainActivity, "Video akışı alınamadı, farklı bir video deneyin", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }
    }

    override fun onDestroy() { floatingManager.removeAll(); super.onDestroy() }
}

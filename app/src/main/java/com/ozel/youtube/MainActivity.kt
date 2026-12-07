package com.ozel.youtube

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.*
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.downloader.Downloader
import org.schabi.newpipe.extractor.downloader.Response
import org.schabi.newpipe.extractor.stream.StreamInfo
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var floatingManager: FloatingManager
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val executor = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        floatingManager = FloatingManager(this)
        initNewPipe()

        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(-1, -1)
            setBackgroundColor(Color.BLACK)
        }
        setContentView(webView)
        setupWebView()
        webView.loadUrl("file:///android_asset/index.html")
        handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val text = intent.getStringExtra(Intent.EXTRA_TEXT) ?: return
            webView.postDelayed({
                val safe = text.replace("'", "\\'").replace("\n", " ")
                webView.evaluateJavascript("if(window.onSharedVideo) window.onSharedVideo('$safe');", null)
            }, 1200)
        }
    }

    private fun initNewPipe() {
        try {
            val client = OkHttpClient()
            NewPipe.init(object : Downloader() {
                override fun execute(req: org.schabi.newpipe.extractor.downloader.Request): Response {
                    val b = Request.Builder()
                        .url(req.url())
                        .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0")
                    req.headers().forEach { (k, v) -> v.forEach { b.addHeader(k, it) } }
                    if (req.dataToSend() != null) {
                        val body = okhttp3.RequestBody.create(null, req.dataToSend()!!)
                        b.post(body)
                    }
                    val res = client.newCall(b.build()).execute()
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

    inner class Bridge {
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
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                        if (pkg.isNotEmpty()) setPackage(pkg)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    })
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Uygulama açılamadı", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun openFloating(videoUrl: String, frameBase64: String) {
            runOnUiThread {
                if (!Settings.canDrawOverlays(this@MainActivity)) {
                    Toast.makeText(this@MainActivity, "Ekran üzerinde gösterme izni verin", Toast.LENGTH_LONG).show()
                    startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
                    return@runOnUiThread
                }
                Toast.makeText(this@MainActivity, "Reklamsız video hazırlanıyor...", Toast.LENGTH_SHORT).show()
                executor.execute {
                    try {
                        val info = StreamInfo.getInfo(ServiceList.YouTube, videoUrl)
                        val url = info.videoStreams.filter { !it.isVideoOnly }.maxByOrNull { it.resolution.replace("p", "").toIntOrNull() ?: 0 }?.content ?: info.hlsUrl
                        runOnUiThread {
                            if (!url.isNullOrEmpty()) floatingManager.show(url, frameBase64)
                            else Toast.makeText(this@MainActivity, "Akış alınamadı", Toast.LENGTH_SHORT).show()
                        }
                    } catch (e: Throwable) {
                        runOnUiThread { Toast.makeText(this@MainActivity, "Hata: ${e.message}", Toast.LENGTH_SHORT).show() }
                    }
                }
            }
        }
    }

    override fun onDestroy() { floatingManager.remove(); super.onDestroy() }
}

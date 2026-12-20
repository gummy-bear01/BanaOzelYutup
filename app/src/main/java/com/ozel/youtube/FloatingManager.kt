package com.ozel.youtube

import android.content.Context
import android.graphics.*
import android.graphics.drawable.AnimatedImageDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.TypedValue
import android.view.*
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.CaptionStyleCompat
import androidx.media3.ui.PlayerView
import java.nio.ByteBuffer

class FloatingManager(
    private val context: Context,
    private val onPrev: () -> Unit,
    private val onNext: () -> Unit
) {
    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private data class FloatingInstance(val view: View, val player: ExoPlayer, val handler: Handler)
    private val activeWindows = ArrayList<FloatingInstance>()

    fun show(
        streamUrl: String, subtitleUrl: String, frameBase64: String, gifBase64: String,
        padL: Float, padT: Float, padR: Float, padB: Float, radiusPct: Float,
        gifX: Float, gifY: Float, gifSize: Float,
        subSize: Float, subColor: String, subBold: Boolean, subBgColor: String, subBgAlpha: Int,
        multiMode: Boolean
    ) {
        if (!multiMode) removeAll()

        val dm = context.resources.displayMetrics
        val screenW = dm.widthPixels
        val screenH = dm.heightPixels
        val flag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE

        val offset = (activeWindows.size % 5) * 45
        val params = WindowManager.LayoutParams(640, 420, flag, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 50 + offset
            y = 110 + offset
        }

        val hideHandler = Handler(Looper.getMainLooper())
        var isLooping = false
        var subsEnabled = true

        val container = FrameLayout(context).apply { setBackgroundColor(Color.TRANSPARENT); elevation = 0f }

        val mediaBuilder = MediaItem.Builder().setUri(streamUrl)
        if (subtitleUrl.isNotEmpty()) {
            mediaBuilder.setSubtitleConfigurations(listOf(
                MediaItem.SubtitleConfiguration.Builder(Uri.parse(subtitleUrl))
                    .setMimeType(MimeTypes.TEXT_VTT).setLanguage("tr").setSelectionFlags(C.SELECTION_FLAG_DEFAULT).build()
            ))
        }

        val exoPlayer = ExoPlayer.Builder(context).build().apply {
            setMediaItem(mediaBuilder.build())
            repeatMode = Player.REPEAT_MODE_OFF
            volume = 1.0f
            addListener(object : Player.Listener {
                override fun onPlaybackStateChanged(state: Int) { if (state == Player.STATE_ENDED && !isLooping) onNext() }
            })
            prepare()
            playWhenReady = true
        }

        val instance = FloatingInstance(container, exoPlayer, hideHandler)
        activeWindows.add(instance)

        val videoWrapper = FrameLayout(context).apply { setBackgroundColor(Color.TRANSPARENT); clipToOutline = true }
        val playerView = PlayerView(context).apply {
            player = exoPlayer
            useController = false
            resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM
            setBackgroundColor(Color.TRANSPARENT)
            setShutterBackgroundColor(Color.TRANSPARENT)
            subtitleView?.apply {
                setFixedTextSize(TypedValue.COMPLEX_UNIT_SP, subSize)
                val txtCol = try { Color.parseColor(subColor) } catch (_: Exception) { Color.WHITE }
                val rawBg = try { Color.parseColor(subBgColor) } catch (_: Exception) { Color.BLACK }
                val alphaInt = ((subBgAlpha / 100f) * 255).toInt().coerceIn(0, 255)
                val finalBg = Color.argb(alphaInt, Color.red(rawBg), Color.green(rawBg), Color.blue(rawBg))
                val tf = if (subBold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
                setStyle(CaptionStyleCompat(txtCol, finalBg, Color.TRANSPARENT, CaptionStyleCompat.EDGE_TYPE_OUTLINE, Color.BLACK, tf))
            }
            layoutParams = FrameLayout.LayoutParams(-1, -1)
        }
        videoWrapper.addView(playerView)
        container.addView(videoWrapper)

        if (frameBase64.contains(",")) {
            try {
                val bytes = Base64.decode(frameBase64.substringAfter(","), Base64.DEFAULT)
                val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                container.addView(ImageView(context).apply {
                    layoutParams = FrameLayout.LayoutParams(-1, -1)
                    scaleType = ImageView.ScaleType.FIT_XY
                    setImageBitmap(bmp)
                    setBackgroundColor(Color.TRANSPARENT)
                    isClickable = false
                })
            } catch (_: Exception) {}
        }

        var gifImgView: ImageView? = null
        if (gifBase64.contains(",") && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                val gBytes = Base64.decode(gifBase64.substringAfter(","), Base64.DEFAULT)
                val drawable = ImageDecoder.decodeDrawable(ImageDecoder.createSource(ByteBuffer.wrap(gBytes)))
                gifImgView = ImageView(context).apply {
                    setImageDrawable(drawable)
                    setBackgroundColor(Color.TRANSPARENT)
                    isClickable = false
                }
                if (drawable is AnimatedImageDrawable) drawable.start()
                container.addView(gifImgView)
            } catch (_: Exception) {}
        }

        fun updateLayout(w: Int, h: Int) {
            val lp = videoWrapper.layoutParams as FrameLayout.LayoutParams
            lp.setMargins((w * (padL / 100f)).toInt(), (h * (padT / 100f)).toInt(), (w * (padR / 100f)).toInt(), (h * (padB / 100f)).toInt())
            videoWrapper.layoutParams = lp
            videoWrapper.outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: Outline) {
                    outline.setRoundRect(0, 0, view.width, view.height, (minOf(view.width, view.height) / 2f) * (radiusPct / 100f))
                }
            }
            videoWrapper.invalidateOutline()
            gifImgView?.let { gv ->
                val sizePx = (minOf(w, h) * (gifSize / 100f)).toInt().coerceAtLeast(36)
                gv.layoutParams = FrameLayout.LayoutParams(sizePx, sizePx).apply {
                    leftMargin = ((w - sizePx) * (gifX / 100f)).toInt().coerceAtLeast(0)
                    topMargin = ((h - sizePx) * (gifY / 100f)).toInt().coerceAtLeast(0)
                }
            }
        }
        updateLayout(params.width, params.height)

        fun btn(t: String, bg: String = "#99000000") = TextView(context).apply {
            text = t; textSize = 11f; setTextColor(Color.WHITE); gravity = Gravity.CENTER; setBackgroundColor(Color.parseColor(bg))
            layoutParams = LinearLayout.LayoutParams(44, 44).apply { setMargins(2, 0, 2, 0) }
        }

        val topBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = FrameLayout.LayoutParams(-2, -2).apply { gravity = Gravity.TOP or Gravity.END; setMargins(0, 6, 6, 0) }
        }
        val ccBtn = btn("CC", "#CC1D4ED8").apply {
            setOnClickListener {
                subsEnabled = !subsEnabled
                exoPlayer.trackSelectionParameters = exoPlayer.trackSelectionParameters.buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, !subsEnabled).build()
                setBackgroundColor(Color.parseColor(if (subsEnabled) "#CC1D4ED8" else "#99000000"))
            }
        }
        val loopBtn = btn("🔁", "#99000000").apply {
            setOnClickListener {
                isLooping = !isLooping
                exoPlayer.repeatMode = if (isLooping) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
                setBackgroundColor(Color.parseColor(if (isLooping) "#CC1D4ED8" else "#99000000"))
            }
        }
        topBar.addView(btn("⏮").apply { setOnClickListener { onPrev() } })
        topBar.addView(ccBtn); topBar.addView(loopBtn)
        topBar.addView(btn("⏭").apply { setOnClickListener { onNext() } })
        topBar.addView(btn("✕", "#CCDC2626").apply { setOnClickListener { removeOne(instance) } })
        container.addView(topBar)

        val midBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = FrameLayout.LayoutParams(-2, -2).apply { gravity = Gravity.CENTER }
        }
        val playPauseBtn = btn("⏸").apply {
            setOnClickListener {
                if (exoPlayer.isPlaying) { exoPlayer.pause(); text = "▶️" } else { exoPlayer.play(); text = "⏸" }
            }
        }
        midBar.addView(btn("-15").apply { setOnClickListener { exoPlayer.seekTo((exoPlayer.currentPosition - 15000).coerceAtLeast(0)) } })
        midBar.addView(playPauseBtn)
        midBar.addView(btn("+15").apply { setOnClickListener { exoPlayer.seekTo(exoPlayer.currentPosition + 15000) } })
        container.addView(midBar)

        val volBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#AA000000"))
            setPadding(10, 4, 10, 4)
            layoutParams = FrameLayout.LayoutParams(-2, 46).apply { gravity = Gravity.BOTTOM or Gravity.START; setMargins(6, 0, 64, 6) }
        }
        val volTxt = TextView(context).apply { text = "🔊100%"; textSize = 10f; setTextColor(Color.WHITE) }
        val volSeek = SeekBar(context).apply {
            max = 100
            progress = 100
            layoutParams = LinearLayout.LayoutParams(150, -2)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    exoPlayer.volume = p / 100f
                    volTxt.text = if (p == 0) "🔇0%" else "🔊$p%"
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            })
        }
        volTxt.setOnClickListener {
            if (volSeek.progress > 0) volSeek.progress = 0 else volSeek.progress = 100
        }
        volBar.addView(volTxt)
        volBar.addView(volSeek)
        container.addView(volBar)

        val resizeBtn = TextView(context).apply {
            text = "◢"; textSize = 14f; setTextColor(Color.WHITE); gravity = Gravity.CENTER; setBackgroundColor(Color.parseColor("#AA000000"))
            layoutParams = FrameLayout.LayoutParams(52, 52).apply { gravity = Gravity.BOTTOM or Gravity.END; setMargins(0, 0, 6, 6) }
        }
        container.addView(resizeBtn)

        val hideRun = Runnable { topBar.visibility = View.GONE; midBar.visibility = View.GONE; volBar.visibility = View.GONE; resizeBtn.visibility = View.GONE }
        fun showBtns() {
            topBar.visibility = View.VISIBLE; midBar.visibility = View.VISIBLE; volBar.visibility = View.VISIBLE; resizeBtn.visibility = View.VISIBLE
            hideHandler.removeCallbacks(hideRun); hideHandler.postDelayed(hideRun, 4000)
        }
        showBtns()

        var sW = 0; var sH = 0; var tX = 0f; var tY = 0f
        resizeBtn.setOnTouchListener { _, e ->
            showBtns()
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { sW = params.width; sH = params.height; tX = e.rawX; tY = e.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.width = (sW + (e.rawX - tX)).toInt().coerceIn(180, screenW - params.x)
                    params.height = (sH + (e.rawY - tY)).toInt().coerceIn(150, screenH - params.y)
                    updateLayout(params.width, params.height); windowManager.updateViewLayout(container, params); true
                }
                else -> false
            }
        }

        var iX = 0; var iY = 0; var itX = 0f; var itY = 0f
        container.setOnTouchListener { _, e ->
            showBtns()
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { iX = params.x; iY = params.y; itX = e.rawX; itY = e.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.x = (iX + (e.rawX - itX).toInt()).coerceIn(0, (screenW - params.width).coerceAtLeast(0))
                    params.y = (iY + (e.rawY - itY).toInt()).coerceIn(0, (screenH - params.height).coerceAtLeast(0))
                    windowManager.updateViewLayout(container, params); true
                }
                else -> false
            }
        }

        windowManager.addView(container, params)
    }

    private fun removeOne(inst: FloatingInstance) {
        inst.handler.removeCallbacksAndMessages(null)
        inst.player.release()
        try { windowManager.removeView(inst.view) } catch (_: Exception) {}
        activeWindows.remove(inst)
    }

    fun removeAll() {
        val copy = ArrayList(activeWindows)
        for (inst in copy) removeOne(inst)
    }
}

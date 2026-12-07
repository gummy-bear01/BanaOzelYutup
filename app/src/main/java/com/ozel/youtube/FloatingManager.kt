package com.ozel.youtube

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.TextView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView

class FloatingManager(private val context: Context) {
    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var floatingView: View? = null
    private var exoPlayer: ExoPlayer? = null

    fun show(streamUrl: String, frameBase64: String) {
        remove()
        val flag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            760, 460, flag,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 80; y = 140
        }

        val container = FrameLayout(context).apply {
            setBackgroundColor(Color.TRANSPARENT)
            elevation = 0f
        }

        exoPlayer = ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(streamUrl))
            prepare()
            playWhenReady = true
        }

        val playerView = PlayerView(context).apply {
            player = exoPlayer
            useController = true
            resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
            setBackgroundColor(Color.BLACK)
            layoutParams = FrameLayout.LayoutParams(-1, -1).apply { setMargins(28, 28, 28, 28) }
        }
        container.addView(playerView)

        if (frameBase64.contains(",")) {
            try {
                val bytes = Base64.decode(frameBase64.substringAfter(","), Base64.DEFAULT)
                val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                val frameImg = ImageView(context).apply {
                    layoutParams = FrameLayout.LayoutParams(-1, -1)
                    scaleType = ImageView.ScaleType.FIT_XY
                    setImageBitmap(bmp)
                    setBackgroundColor(Color.TRANSPARENT)
                    isClickable = false
                }
                container.addView(frameImg)
            } catch (_: Exception) {}
        }

        val closeBtn = Button(context).apply {
            text = "✕"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#AA000000"))
            layoutParams = FrameLayout.LayoutParams(85, 85).apply {
                gravity = Gravity.TOP or Gravity.END; setMargins(0, 8, 8, 0)
            }
            setOnClickListener { remove() }
        }
        container.addView(closeBtn)

        val resizeBtn = TextView(context).apply {
            text = "◢"
            textSize = 18f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#99000000"))
            layoutParams = FrameLayout.LayoutParams(85, 85).apply {
                gravity = Gravity.BOTTOM or Gravity.END; setMargins(0, 0, 8, 8)
            }
        }
        container.addView(resizeBtn)

        var sW = 0; var sH = 0; var tX = 0f; var tY = 0f
        resizeBtn.setOnTouchListener { _, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { sW = params.width; sH = params.height; tX = e.rawX; tY = e.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.width = (sW + (e.rawX - tX)).toInt().coerceIn(360, 1600)
                    params.height = (sH + (e.rawY - tY)).toInt().coerceIn(220, 1000)
                    windowManager.updateViewLayout(container, params); true
                }
                else -> false
            }
        }

        var iX = 0; var iY = 0; var itX = 0f; var itY = 0f
        container.setOnTouchListener { _, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { iX = params.x; iY = params.y; itX = e.rawX; itY = e.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.x = iX + (e.rawX - itX).toInt()
                    params.y = iY + (e.rawY - itY).toInt()
                    windowManager.updateViewLayout(container, params); true
                }
                else -> false
            }
        }

        floatingView = container
        windowManager.addView(container, params)
    }

    fun remove() {
        exoPlayer?.release(); exoPlayer = null
        floatingView?.let { windowManager.removeView(it); floatingView = null }
    }
}

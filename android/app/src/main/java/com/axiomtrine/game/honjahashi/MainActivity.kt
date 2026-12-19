package com.axiomtrine.game.honjahashi

import android.annotation.SuppressLint
import android.content.pm.ActivityInfo
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

  private lateinit var webView: WebView
  private lateinit var adMobController: AdMobController
  private var lastBackPressMs = 0L

  @SuppressLint("SetJavaScriptEnabled", "SourceLockedOrientationActivity")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    setContentView(R.layout.activity_main)

    webView = findViewById(R.id.game_webview)
    val bannerContainer = findViewById<FrameLayout>(R.id.ad_banner_container)

    adMobController = AdMobController(this, bannerContainer)
    adMobController.initializeWithConsent()

    val assetLoader = WebViewAssetLoader.Builder()
      .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
      .build()

    webView.webViewClient = object : WebViewClientCompat() {
      override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest
      ): WebResourceResponse? {
        return assetLoader.shouldInterceptRequest(request.url)
      }
    }

    with(webView.settings) {
      javaScriptEnabled = true
      domStorageEnabled = true
      databaseEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      mediaPlaybackRequiresUserGesture = false
      cacheMode = WebSettings.LOAD_DEFAULT
    }

    webView.addJavascriptInterface(AdMobJsBridge(), "AndroidAdMob")
    webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")

    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          if (webView.canGoBack()) {
            lastBackPressMs = 0L
            webView.goBack()
            return
          }
          webView.evaluateJavascript(
            "(function(){ var fn = window.__solitaryHandleBack || window.__handleAppBack; return typeof fn === 'function' ? fn() : 'exit'; })();"
          ) { rawResult ->
            val result = rawResult?.trim()?.trim('"')
            if (result == "exit") {
              handleExitBackPress()
            } else {
              lastBackPressMs = 0L
            }
          }
        }
      }
    )
  }

  private fun handleExitBackPress() {
    val now = System.currentTimeMillis()
    if (now - lastBackPressMs < 2000L) {
      finish()
    } else {
      lastBackPressMs = now
      Toast.makeText(
        this@MainActivity,
        getString(R.string.back_press_exit),
        Toast.LENGTH_SHORT
      ).show()
    }
  }

  private fun notifyJsAdResult(callbackId: String, success: Boolean) {
    val safeId = JSONObject.quote(callbackId)
    val js = "window.__onNativeAdResult && window.__onNativeAdResult($safeId, $success);"
    runOnUiThread {
      webView.evaluateJavascript(js, null)
    }
  }

  inner class AdMobJsBridge {
    @JavascriptInterface
    fun showInterstitial(placementName: String, callbackId: String) {
      runOnUiThread {
        adMobController.showInterstitial { shown ->
          notifyJsAdResult(callbackId, shown)
        }
      }
    }

    @JavascriptInterface
    fun showRewarded(rewardType: String, callbackId: String) {
      runOnUiThread {
        adMobController.showRewarded { rewarded ->
          notifyJsAdResult(callbackId, rewarded)
        }
      }
    }
  }

  override fun onResume() {
    super.onResume()
    webView.onResume()
    adMobController.onResume()
  }

  override fun onPause() {
    adMobController.onPause()
    webView.onPause()
    super.onPause()
  }

  override fun onDestroy() {
    adMobController.onDestroy()
    webView.destroy()
    super.onDestroy()
  }
}

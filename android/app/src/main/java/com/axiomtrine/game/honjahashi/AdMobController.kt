package com.axiomtrine.game.honjahashi

import android.app.Activity
import android.util.Log
import android.widget.FrameLayout
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.RequestConfiguration
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Manages Google UMP consent, MobileAds SDK initialization,
 * Anchored Adaptive Banner, Interstitial, and Rewarded ads.
 */
class AdMobController(
  private val activity: Activity,
  private val bannerContainer: FrameLayout
) {
  companion object {
    private const val TAG = "AdMobController"
  }

  private val adsInitialized = AtomicBoolean(false)
  private var bannerView: AdView? = null
  private var interstitialAd: InterstitialAd? = null
  private var rewardedAd: RewardedAd? = null
  private var isLoadingInterstitial = false
  private var isLoadingRewarded = false

  fun initializeWithConsent() {
    val params = ConsentRequestParameters.Builder().build()
    val consentInfo = UserMessagingPlatform.getConsentInformation(activity)

    consentInfo.requestConsentInfoUpdate(
      activity,
      params,
      {
        UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { formError ->
          if (formError != null) {
            Log.w(TAG, "UMP consent form error: ${formError.message}")
          }
          if (consentInfo.canRequestAds()) {
            initializeMobileAds()
          }
        }
      },
      { requestError ->
        Log.w(TAG, "UMP consent info update error: ${requestError.message}")
        if (consentInfo.canRequestAds()) {
          initializeMobileAds()
        }
      }
    )

    if (consentInfo.canRequestAds()) {
      initializeMobileAds()
    }
  }

  private fun initializeMobileAds() {
    if (adsInitialized.getAndSet(true)) return

    val requestConfig = RequestConfiguration.Builder()
      .setTestDeviceIds(listOf("9282036C26AE97CCA57DDA9897B265DD"))
      .build()
    MobileAds.setRequestConfiguration(requestConfig)

    MobileAds.initialize(activity) {
      activity.runOnUiThread {
        loadBanner()
        preloadInterstitial()
        preloadRewarded()
      }
    }
  }

  private fun loadBanner() {
    bannerContainer.post {
      val adWidthPx = if (bannerContainer.width > 0) {
        bannerContainer.width
      } else {
        activity.resources.displayMetrics.widthPixels
      }
      val density = activity.resources.displayMetrics.density
      val adWidthDp = (adWidthPx / density).toInt().coerceAtLeast(320)

      val adView = AdView(activity).apply {
        adUnitId = BuildConfig.ADMOB_BANNER_ID
        setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, adWidthDp))
      }

      bannerContainer.removeAllViews()
      bannerContainer.addView(adView)
      adView.loadAd(AdRequest.Builder().build())
      bannerView = adView
    }
  }

  fun preloadInterstitial() {
    if (isLoadingInterstitial || interstitialAd != null) return
    isLoadingInterstitial = true

    InterstitialAd.load(
      activity,
      BuildConfig.ADMOB_INTERSTITIAL_ID,
      AdRequest.Builder().build(),
      object : InterstitialAdLoadCallback() {
        override fun onAdLoaded(ad: InterstitialAd) {
          isLoadingInterstitial = false
          interstitialAd = ad
        }

        override fun onAdFailedToLoad(error: LoadAdError) {
          isLoadingInterstitial = false
          interstitialAd = null
          Log.w(TAG, "Interstitial failed to load: ${error.message}")
        }
      }
    )
  }

  fun preloadRewarded() {
    if (isLoadingRewarded || rewardedAd != null) return
    isLoadingRewarded = true

    RewardedAd.load(
      activity,
      BuildConfig.ADMOB_REWARDED_ID,
      AdRequest.Builder().build(),
      object : RewardedAdLoadCallback() {
        override fun onAdLoaded(ad: RewardedAd) {
          isLoadingRewarded = false
          rewardedAd = ad
        }

        override fun onAdFailedToLoad(error: LoadAdError) {
          isLoadingRewarded = false
          rewardedAd = null
          Log.w(TAG, "Rewarded failed to load: ${error.message}")
        }
      }
    )
  }

  fun showInterstitial(onDone: (Boolean) -> Unit) {
    val ad = interstitialAd
    if (ad == null) {
      preloadInterstitial()
      onDone(false)
      return
    }

    ad.fullScreenContentCallback = object : FullScreenContentCallback() {
      override fun onAdDismissedFullScreenContent() {
        interstitialAd = null
        preloadInterstitial()
        onDone(true)
      }

      override fun onAdFailedToShowFullScreenContent(error: AdError) {
        interstitialAd = null
        preloadInterstitial()
        onDone(false)
      }
    }
    ad.show(activity)
  }

  fun showRewarded(onDone: (Boolean) -> Unit) {
    val ad = rewardedAd
    if (ad == null) {
      preloadRewarded()
      onDone(false)
      return
    }

    var earnedReward = false
    ad.fullScreenContentCallback = object : FullScreenContentCallback() {
      override fun onAdDismissedFullScreenContent() {
        rewardedAd = null
        preloadRewarded()
        onDone(earnedReward)
      }

      override fun onAdFailedToShowFullScreenContent(error: AdError) {
        rewardedAd = null
        preloadRewarded()
        onDone(false)
      }
    }

    ad.show(activity) {
      earnedReward = true
    }
  }

  fun onResume() {
    bannerView?.resume()
  }

  fun onPause() {
    bannerView?.pause()
  }

  fun onDestroy() {
    bannerView?.destroy()
    bannerView = null
  }
}

/**
 * Solitary Hashi (혼자쟁이 다리 잇기) - Ad Monetization Configuration
 */

export const ADS_CONFIG = {
  // 'demo'          : Built-in interactive ad simulator (for web/dev testing)
  // 'adsense_h5'    : Google AdSense + H5 Games Ads (adBreak / adConfig API)
  // 'admob_webview' : Android WebView native AdMob JS bridge (window.AndroidAdMob)
  mode: 'admob_webview',

  adsense: {
    publisherId: 'ca-pub-XXXXXXXXXXXXXXXX',
    bannerSlotId: '1234567890',
    testMode: true,
  },

  frequencyCap: {
    interstitialCooldownSec: 150,
    graceGamesBeforeInterstitial: 1,
    bannerRefreshSec: 45,
  },

  demoDurations: {
    interstitialSec: 3,
    rewardedSec: 5,
  },

  estimatedEcpmKrw: {
    banner: 850,
    interstitial: 6500,
    rewarded: 16500,
  },
};

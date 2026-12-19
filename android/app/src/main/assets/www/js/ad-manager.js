/**
 * Solitary Hashi (혼자쟁이 다리 잇기) - Unified Ad Monetization Manager
 */

import { ADS_CONFIG } from './ads-config.js';
import { loadAdMetrics, saveAdMetrics } from './storage.js';

const DEMO_BANNERS = [
  {
    tag: 'AD',
    title: '두뇌 트레이닝 프리미엄 퍼즐',
    desc: '하루 10분 논리 추론력 강화 컬렉션',
    cta: '설치하기',
    accent: '#06b6d4',
  },
  {
    tag: 'AD',
    title: '집중력을 높이는 오션 백색소음',
    desc: '다리 잇기 퍼즐 풀 때 듣기 좋은 파도 소리',
    cta: '무료 체험',
    accent: '#0e7490',
  },
  {
    tag: 'AD',
    title: '인기 클래식 논리 퍼즐 무료 다운로드',
    desc: '오프라인에서도 즐기는 혼자쟁이 시리즈',
    cta: '지금 플레이',
    accent: '#d97706',
  },
];

const DEMO_REWARDED_CREATIVES = {
  hint: {
    brand: 'BrainSpark Puzzle',
    headline: '막힌 섬이 있나요? 스마트 힌트로 다리를 이어보세요!',
    sub: '광고를 끝까지 시청하면 스마트 힌트 +2개가 즉시 지급됩니다.',
  },
  revive: {
    brand: 'CloudFocus Studio',
    headline: '아쉽게 멈췄나요? 이어서 도전할 수 있어요',
    sub: '광고를 끝까지 시청하면 게임이 바로 이어집니다.',
  },
};

export class AdManager {
  constructor() {
    this.config = ADS_CONFIG;
    this.metrics = loadAdMetrics();
    this.lastInterstitialTs = 0;
    this.gamesCompletedThisSession = 0;
    this.bannerIdx = 0;
    this.bannerTimer = null;
    this.isAdShowing = false;
    this.onMetricsChange = null;
    this._nativeCallbacks = new Map();
    this._cbSeq = 1;

    window.__onNativeAdResult = (callbackId, success) => {
      const resolver = this._nativeCallbacks.get(callbackId);
      if (resolver) {
        this._nativeCallbacks.delete(callbackId);
        resolver(Boolean(success));
      }
    };
  }

  _callNativeBridge(method, arg, timeoutMs = 45000) {
    return new Promise((resolve) => {
      const bridge = window.AndroidAdMob;
      if (!bridge || typeof bridge[method] !== 'function') {
        resolve(false);
        return;
      }
      const cbId = `cb_${this._cbSeq++}_${Date.now()}`;
      const timer = setTimeout(() => {
        if (this._nativeCallbacks.has(cbId)) {
          this._nativeCallbacks.delete(cbId);
          resolve(false);
        }
      }, timeoutMs);

      this._nativeCallbacks.set(cbId, (ok) => {
        clearTimeout(timer);
        resolve(ok);
      });

      try {
        bridge[method](String(arg || ''), cbId);
      } catch (err) {
        console.warn(`[AdManager] Native bridge ${method} failed:`, err);
        clearTimeout(timer);
        this._nativeCallbacks.delete(cbId);
        resolve(false);
      }
    });
  }

  init() {
    if (this.config.mode === 'admob_webview' || window.AndroidAdMob) {
      this.config.mode = 'admob_webview';
      document.documentElement.classList.add('native-admob');
    } else if (this.config.mode === 'adsense_h5') {
      this._initAdSenseH5();
    }
    this.renderBanner();
    if (
      this.config.mode !== 'admob_webview' &&
      this.config.frequencyCap.bannerRefreshSec > 0
    ) {
      this.bannerTimer = setInterval(() => {
        if (!document.hidden && !this.isAdShowing) {
          this.bannerIdx = (this.bannerIdx + 1) % DEMO_BANNERS.length;
          this.renderBanner();
        }
      }, this.config.frequencyCap.bannerRefreshSec * 1000);
    }
  }

  _initAdSenseH5() {
    if (typeof window.adConfig === 'function') {
      window.adConfig({
        preloadAdBreaks: 'on',
        sound: 'on',
      });
    }
  }

  _recordImpression(type) {
    this.metrics[type] = (this.metrics[type] || 0) + 1;
    this.metrics.lastUpdated = Date.now();
    saveAdMetrics(this.metrics);
    if (typeof this.onMetricsChange === 'function') {
      this.onMetricsChange(this.getRevenueSummary());
    }
  }

  getRevenueSummary() {
    const ecpm = this.config.estimatedEcpmKrw;
    const bannerRev = ((this.metrics.banner || 0) / 1000) * ecpm.banner;
    const interRev = ((this.metrics.interstitial || 0) / 1000) * ecpm.interstitial;
    const rewardRev = ((this.metrics.rewarded || 0) / 1000) * ecpm.rewarded;
    const totalKrw = bannerRev + interRev + rewardRev;

    return {
      mode: this.config.mode,
      bannerImpressions: this.metrics.banner || 0,
      interstitialImpressions: this.metrics.interstitial || 0,
      rewardedImpressions: this.metrics.rewarded || 0,
      totalImpressions:
        (this.metrics.banner || 0) +
        (this.metrics.interstitial || 0) +
        (this.metrics.rewarded || 0),
      estimatedKrw: totalKrw,
      estimatedUsd: totalKrw / 1380,
      ecpm,
    };
  }

  renderBanner() {
    const slot = document.getElementById('ad-banner-slot');
    if (!slot) return;

    if (this.config.mode === 'adsense_h5') {
      if (!slot.dataset.adsenseLoaded) {
        slot.dataset.adsenseLoaded = '1';
        slot.innerHTML = `
          <ins class="adsbygoogle"
            style="display:block;width:100%;height:50px"
            data-ad-client="${this.config.adsense.publisherId}"
            data-ad-slot="${this.config.adsense.bannerSlotId}"
            ${this.config.adsense.testMode ? 'data-adtest="on"' : ''}></ins>
        `;
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          this._recordImpression('banner');
        } catch (err) {
          console.warn('[AdManager] AdSense banner fallback:', err);
        }
      }
      return;
    }

    if (this.config.mode === 'admob_webview') {
      slot.innerHTML = '';
      this._recordImpression('banner');
      return;
    }

    const creative = DEMO_BANNERS[this.bannerIdx % DEMO_BANNERS.length];
    slot.innerHTML = `
      <div class="demo-banner" role="region" aria-label="Sponsored Advertisement">
        <span class="demo-banner-badge">${creative.tag}</span>
        <div class="demo-banner-copy">
          <strong>${creative.title}</strong>
          <span>${creative.desc}</span>
        </div>
        <button type="button" class="demo-banner-cta" style="background:${creative.accent}">
          ${creative.cta}
        </button>
      </div>
    `;
    const ctaBtn = slot.querySelector('.demo-banner-cta');
    if (ctaBtn) {
      ctaBtn.addEventListener('click', () => {
        this.metrics.clicks = (this.metrics.clicks || 0) + 1;
        saveAdMetrics(this.metrics);
        ctaBtn.textContent = '시뮬레이션 클릭됨';
        setTimeout(() => {
          ctaBtn.textContent = creative.cta;
        }, 1200);
      });
    }
    this._recordImpression('banner');
  }

  notifyGameCompleted() {
    this.gamesCompletedThisSession++;
  }

  canShowInterstitial() {
    if (this.isAdShowing) return false;
    if (
      this.gamesCompletedThisSession <
      this.config.frequencyCap.graceGamesBeforeInterstitial
    ) {
      return false;
    }
    const elapsedSec = (Date.now() - this.lastInterstitialTs) / 1000;
    return elapsedSec >= this.config.frequencyCap.interstitialCooldownSec;
  }

  async showInterstitial(placementName = 'next_game') {
    if (!this.canShowInterstitial()) {
      return { shown: false, reason: 'frequency_capped' };
    }

    this.isAdShowing = true;
    try {
      if (
        this.config.mode === 'adsense_h5' &&
        typeof window.adBreak === 'function'
      ) {
        return await new Promise((resolve) => {
          window.adBreak({
            type: 'next',
            name: placementName,
            afterAd: () => {
              this.lastInterstitialTs = Date.now();
              this._recordImpression('interstitial');
              resolve({ shown: true });
            },
            adBreakDone: (info) => {
              if (info?.breakStatus !== 'viewed') {
                resolve({ shown: false, reason: info?.breakStatus || 'not_viewed' });
              }
            },
          });
        });
      }

      if (this.config.mode === 'admob_webview') {
        const shown = await this._callNativeBridge('showInterstitial', placementName);
        if (shown) {
          this.lastInterstitialTs = Date.now();
          this._recordImpression('interstitial');
        }
        return { shown };
      }

      const shown = await this._runDemoOverlay({
        type: 'interstitial',
        durationSec: this.config.demoDurations.interstitialSec,
        brand: 'Solitary Hashi Partner Ad',
        headline: '다음 다리 잇기 퍼즐을 준비하는 중입니다',
        sub: '전면 광고 (빈도 제한: 150초마다 최대 1회 노출)',
        allowEarlyClose: false,
      });

      if (shown) {
        this.lastInterstitialTs = Date.now();
        this._recordImpression('interstitial');
      }
      return { shown };
    } finally {
      this.isAdShowing = false;
    }
  }

  async showRewarded(rewardType = 'hint') {
    if (this.isAdShowing) return { rewarded: false };
    this.isAdShowing = true;

    try {
      if (
        this.config.mode === 'adsense_h5' &&
        typeof window.adBreak === 'function'
      ) {
        return await new Promise((resolve) => {
          let granted = false;
          window.adBreak({
            type: 'reward',
            name: `reward_${rewardType}`,
            beforeReward: (showAdFn) => {
              showAdFn();
            },
            adDismissed: () => {
              resolve({ rewarded: false });
            },
            adViewed: () => {
              granted = true;
              this._recordImpression('rewarded');
              resolve({ rewarded: true });
            },
            adBreakDone: (info) => {
              if (!granted && info?.breakStatus !== 'viewed') {
                resolve({ rewarded: false, reason: info?.breakStatus });
              }
            },
          });
        });
      }

      if (this.config.mode === 'admob_webview') {
        const ok = await this._callNativeBridge('showRewarded', rewardType);
        if (ok) this._recordImpression('rewarded');
        return { rewarded: Boolean(ok) };
      }

      const creative =
        DEMO_REWARDED_CREATIVES[rewardType] || DEMO_REWARDED_CREATIVES.hint;

      const completed = await this._runDemoOverlay({
        type: 'rewarded',
        durationSec: this.config.demoDurations.rewardedSec,
        brand: creative.brand,
        headline: creative.headline,
        sub: creative.sub,
        allowEarlyClose: true,
      });

      if (completed) {
        this._recordImpression('rewarded');
      }
      return { rewarded: completed };
    } finally {
      this.isAdShowing = false;
    }
  }

  _runDemoOverlay({
    type,
    durationSec,
    brand,
    headline,
    sub,
    allowEarlyClose,
  }) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('ad-overlay');
      const badgeEl = document.getElementById('ad-overlay-badge');
      const timerEl = document.getElementById('ad-overlay-timer');
      const closeBtn = document.getElementById('ad-overlay-close');
      const brandEl = document.getElementById('ad-overlay-brand');
      const headlineEl = document.getElementById('ad-overlay-headline');
      const subEl = document.getElementById('ad-overlay-sub');
      const progressFill = document.getElementById('ad-overlay-progress-fill');

      if (!overlay) {
        resolve(true);
        return;
      }

      badgeEl.textContent =
        type === 'rewarded' ? '보상형 광고 (DEMO)' : '전면 광고 (DEMO)';
      brandEl.textContent = brand;
      headlineEl.textContent = headline;
      subEl.textContent = sub;

      let remaining = durationSec;
      let finished = false;
      progressFill.style.width = '0%';

      const updateTimerUi = () => {
        if (remaining > 0) {
          timerEl.textContent =
            type === 'rewarded'
              ? `보상 지급까지 ${remaining}초`
              : `${remaining}초 후 닫기 가능`;
          closeBtn.textContent = allowEarlyClose ? '건너뛰기 (보상 없음)' : `${remaining}초`;
          closeBtn.disabled = !allowEarlyClose;
          closeBtn.classList.toggle('ready', false);
        } else {
          timerEl.textContent =
            type === 'rewarded' ? '보상 획득 완료!' : '광고 종료';
          closeBtn.textContent = type === 'rewarded' ? '보상 받고 닫기' : '닫기';
          closeBtn.disabled = false;
          closeBtn.classList.toggle('ready', true);
        }
      };

      updateTimerUi();
      overlay.classList.remove('hidden');

      const totalMs = durationSec * 1000;
      const startTime = Date.now();

      const interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const pct = Math.min(100, (elapsed / totalMs) * 100);
        progressFill.style.width = `${pct}%`;

        const nextRem = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
        if (nextRem !== remaining) {
          remaining = nextRem;
          updateTimerUi();
        }
        if (elapsed >= totalMs) {
          finished = true;
          clearInterval(interval);
          updateTimerUi();
        }
      }, 100);

      const cleanup = (result) => {
        clearInterval(interval);
        closeBtn.removeEventListener('click', onClose);
        overlay.classList.add('hidden');
        resolve(result);
      };

      const onClose = () => {
        if (finished) {
          cleanup(true);
        } else if (allowEarlyClose) {
          cleanup(false);
        }
      };

      closeBtn.addEventListener('click', onClose);
    });
  }
}

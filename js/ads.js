// ============================================================================
// ads.js — Rewarded-Only Async Google AdMob Service (Capacitor 8 Android)
// Uses @capacitor-community/admob v8 via injected Capacitor bridge (no bare
// ES imports so vanilla web browsers remain 100% error-free!).
//
// POLICY & SCOPE:
// - Rewarded ads ONLY (zero banner requests, zero interstitial requests).
// - Official Google UMP Consent flow (requests ads ONLY when canRequestAds).
// - Privacy Options form trigger preserved for Settings.
// - Strict single-use attempt tokens prevent duplicate reward callbacks.
// - Shared daily cap (8/day = 4,000 coins max) & 15s cooldown enforced.
// - Safe Promise/sync-handle listener helper (matches Capacitor 8 JSExport).
// - Zero blocking of Three.js startup; graceful offline/error/resume handling.
// ============================================================================

import { ADMOB_CONFIG, getActiveAdConfig } from './ads_config.js';

const REWARD_EVENTS = {
  Loaded: 'onRewardedVideoAdLoaded',
  FailedToLoad: 'onRewardedVideoAdFailedToLoad',
  Dismissed: 'onRewardedVideoAdDismissed',
  FailedToShow: 'onRewardedVideoAdFailedToShow',
  Rewarded: 'onRewardedVideoAdReward',
};

/**
 * Safely attaches a Capacitor listener handling BOTH Promise return
 * (official ESM wrapper) and synchronous handle return (raw Android JSExport).
 */
function safeAddListener(plugin, eventName, handler) {
  if (!plugin || typeof plugin.addListener !== 'function') return null;
  try {
    const res = plugin.addListener(eventName, handler);
    if (res && typeof res.then === 'function') {
      let resolved = null;
      res.then((h) => { resolved = h; }).catch(() => {});
      return {
        remove() {
          if (resolved && typeof resolved.remove === 'function') {
            try {
              const r = resolved.remove();
              if (r && typeof r.catch === 'function') r.catch(() => {});
            } catch {}
          }
        },
      };
    }
    if (res && typeof res.remove === 'function') return res;
  } catch (err) {
    console.warn(`[AdMob] Failed to add listener "${eventName}":`, err);
  }
  return null;
}

function getNativeAdMob() {
  if (typeof window === 'undefined') return null;
  const cap = window.Capacitor;
  if (
    !cap ||
    typeof cap.isNativePlatform !== 'function' ||
    !cap.isNativePlatform() ||
    typeof cap.getPlatform !== 'function' ||
    cap.getPlatform() !== 'android'
  ) {
    return null;
  }
  return cap.Plugins?.AdMob || null;
}

export function createAdMobService({ save, onFullScreenAdStateChange, pluginOverride = null, configOverride = null } = {}) {
  const cfg = getActiveAdConfig(configOverride || ADMOB_CONFIG);
  const plugin = pluginOverride || getNativeAdMob();
  const isAvailable = Boolean(plugin);

  let initialized = false;
  let initializing = false;
  let canRequestAds = false;
  let privacyOptionsRequired = false;
  let npa = false;

  let rewardedReady = false;
  let rewardedLoading = false;
  let fullScreenShowing = false;
  let startingShow = false;
  let lastRewardedCompletedAt = 0;

  let initTimer = null;
  let preloadTimer = null;

  // Duplicate-reward protection per active attempt
  let activeAttempt = null; // { attemptId, earned, settled, resolve }
  const grantedAttemptIds = new Set();
  const listenerHandles = [];

  function clearPreloadTimer() {
    if (preloadTimer) {
      clearTimeout(preloadTimer);
      preloadTimer = null;
    }
  }

  function schedulePreload(delayMs) {
    clearPreloadTimer();
    preloadTimer = setTimeout(() => {
      preloadTimer = null;
      prepareRewarded();
    }, delayMs);
  }

  function setFullScreenOpen(open) {
    fullScreenShowing = Boolean(open);
    if (typeof onFullScreenAdStateChange === 'function') {
      onFullScreenAdStateChange(fullScreenShowing);
    }
  }

  function isOnline() {
    if (typeof navigator === 'undefined') return false;
    return navigator.onLine !== false;
  }

  function isAgeEligible() {
    // Conservative mixed-age default: if age gate helper is missing or age is
    // unset/unknown/child/teen, BLOCK all AdMob/UMP SDK initialization & calls!
    return Boolean(save && typeof save.isAdEligibleAge === 'function' && save.isAdEligibleAge());
  }

  function getAgeRestrictionReason() {
    const status = save?.getAgeStatus ? save.getAgeStatus() : 'unknown';
    if (status === 'child' || status === 'teen') {
      return 'Optional rewarded ads are disabled for this age group. Earn coins by racing, missions, and daily rewards!';
    }
    if (status === 'unset' || status === 'unknown') {
      return 'Ads are disabled because your age group was not provided. Ordinary gameplay and coin earning remain available!';
    }
    return '';
  }

  function buildConsentRequestParams() {
    const params = {
      tagForUnderAgeOfConsent: cfg.tagForUnderAgeOfConsent,
    };
    // Test-only UMP debug geography overrides (excluded automatically in production mode)
    if (cfg.isTesting && cfg.umpDebug?.enabled) {
      params.debugGeography = cfg.umpDebug.debugGeography;
      if (Array.isArray(cfg.umpDebug.testDeviceIdentifiers) && cfg.umpDebug.testDeviceIdentifiers.length > 0) {
        params.testDeviceIdentifiers = cfg.umpDebug.testDeviceIdentifiers;
      }
    }
    return params;
  }

  function settleAttempt(result) {
    if (!activeAttempt || activeAttempt.settled) return;
    const att = activeAttempt;
    att.settled = true;
    activeAttempt = null;
    startingShow = false;
    setFullScreenOpen(false);
    att.resolve(result);
  }

  // Safely keep rewarded state consistent when app backgrounds & resumes during an ad
  function handleVisibilityChange() {
    if (typeof document === 'undefined') return;
    if (!document.hidden && isAgeEligible() && initialized && canRequestAds && !fullScreenShowing && !rewardedReady && !rewardedLoading && isOnline()) {
      schedulePreload(600);
    }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  function attachListeners() {
    if (!plugin || listenerHandles.length > 0) return;

    const add = (evt, fn) => {
      const h = safeAddListener(plugin, evt, fn);
      if (h) listenerHandles.push(h);
    };

    add(REWARD_EVENTS.Loaded, () => {
      rewardedReady = true;
      rewardedLoading = false;
    });
    add(REWARD_EVENTS.FailedToLoad, (err) => {
      rewardedReady = false;
      rewardedLoading = false;
      console.warn('[AdMob] Rewarded load failed:', err?.message || err);
    });
    add(REWARD_EVENTS.Rewarded, () => {
      if (!activeAttempt || activeAttempt.earned || activeAttempt.settled) return;
      if (grantedAttemptIds.has(activeAttempt.attemptId)) return;
      // Grant ONLY after the official SDK reward callback confirms completion
      activeAttempt.earned = true;
    });
    add(REWARD_EVENTS.Dismissed, () => {
      rewardedReady = false;
      if (activeAttempt && !activeAttempt.settled) {
        const att = activeAttempt;
        if (att.earned && !grantedAttemptIds.has(att.attemptId)) {
          grantedAttemptIds.add(att.attemptId);
          lastRewardedCompletedAt = Date.now();
          settleAttempt({
            rewarded: true,
            attemptId: att.attemptId,
            amount: cfg.rewarded.coinReward,
          });
        } else {
          settleAttempt({
            rewarded: false,
            reason: 'Ad closed before reward was earned. No coins were added.',
          });
        }
      } else {
        startingShow = false;
        setFullScreenOpen(false);
      }
      schedulePreload(1200);
    });
    add(REWARD_EVENTS.FailedToShow, (err) => {
      rewardedReady = false;
      console.warn('[AdMob] Rewarded show failed:', err?.message || err);
      settleAttempt({
        rewarded: false,
        reason: 'Unable to display ad right now. Please try again later.',
      });
      schedulePreload(2500);
    });
  }

  async function init() {
    if (!plugin || initialized || initializing) return initialized;
    // HARD COMPLIANCE GATE: Never initialize AdMob/UMP or transmit identifiers
    // for children, teens (no TFAT TEEN in plugin v8.5.1), or unknown/unset ages.
    if (!isAgeEligible()) {
      canRequestAds = false;
      privacyOptionsRequired = false;
      return false;
    }
    if (!isOnline()) return false;
    initializing = true;

    try {
      attachListeners();

      // 1. Official Google UMP Consent flow — request ads ONLY if allowed!
      try {
        let consentInfo = await plugin.requestConsentInfo(buildConsentRequestParams());
        if (consentInfo?.isConsentFormAvailable && consentInfo?.status === 'REQUIRED') {
          consentInfo = await plugin.showConsentForm();
        }
        canRequestAds = Boolean(consentInfo?.canRequestAds);
        privacyOptionsRequired = consentInfo?.privacyOptionsRequirementStatus === 'REQUIRED';
        npa = consentInfo?.status === 'REQUIRED';
      } catch (consentErr) {
        console.warn('[AdMob] Consent info unavailable:', consentErr?.message || consentErr);
        canRequestAds = false;
      }

      if (!canRequestAds || !isAgeEligible()) {
        canRequestAds = false;
        initializing = false;
        return false;
      }

      // 2. Initialize AdMob SDK using supported @capacitor-community/admob@8.5.1 flags
      // Note: TFAT is NOT exposed by plugin v8.5.1 yet; children/teens/unknown are blocked above.
      // Designated testingDevices always receive test ads even in future production testing.
      const useTestingFlag = cfg.isTesting || cfg.testingDevices.length > 0;
      const initOpts = {
        initializeForTesting: useTestingFlag,
        maxAdContentRating: cfg.maxAdContentRating,
        tagForChildDirectedTreatment: cfg.tagForChildDirectedTreatment,
        tagForUnderAgeOfConsent: cfg.tagForUnderAgeOfConsent,
      };
      if (cfg.testingDevices.length > 0) initOpts.testingDevices = cfg.testingDevices;
      await plugin.initialize(initOpts);

      initialized = true;
      initializing = false;

      // 3. Preload rewarded ad asynchronously (no banner or interstitial requests!)
      prepareRewarded();
      return true;
    } catch (err) {
      initializing = false;
      console.warn('[AdMob] Init skipped safely:', err?.message || err);
      return false;
    }
  }

  async function prepareRewarded() {
    if (!plugin || !isAgeEligible() || !initialized || !canRequestAds || rewardedReady || rewardedLoading || !isOnline()) return false;
    rewardedLoading = true;
    try {
      await plugin.prepareRewardVideoAd({
        adId: cfg.rewardedId,
        isTesting: cfg.isTesting,
        npa,
        immersiveMode: true,
        ssv: {
          userId: String(save?.data?.playerId || 'guest').slice(0, 64),
          customData: `nr3d_${Date.now().toString(36)}`,
        },
      });
      rewardedReady = true;
      return true;
    } catch (err) {
      rewardedReady = false;
      console.warn('[AdMob] prepareRewardVideoAd failed:', err?.message || err);
      return false;
    } finally {
      rewardedLoading = false;
    }
  }

  return {
    get isAvailable() { return isAvailable; },
    get isAgeEligible() { return isAgeEligible(); },
    get ageRestrictionReason() { return getAgeRestrictionReason(); },
    get isTestMode() { return cfg.isTesting; },
    get canRequestAds() { return canRequestAds; },
    get privacyOptionsRequired() { return privacyOptionsRequired; },
    get maxAdContentRating() { return cfg.maxAdContentRating; },
    get rewardAmount() { return cfg.rewarded.coinReward; },
    get dailyLimit() { return cfg.rewarded.dailyLimit; },
    get cooldownMs() { return cfg.rewarded.cooldownMs; },
    get privacyPolicyUrl() { return cfg.privacyPolicyUrl; },
    get activeRewardedId() { return cfg.rewardedId; },

    initAsync() {
      if (!plugin || initTimer || !isAgeEligible()) return;
      // Never block Three.js startup
      initTimer = setTimeout(() => {
        initTimer = null;
        init().catch(() => {});
      }, 800);
    },

    notifyAgeEligibilityChanged() {
      if (!isAgeEligible()) {
        clearPreloadTimer();
        canRequestAds = false;
        rewardedReady = false;
        privacyOptionsRequired = false;
        return;
      }
      if (plugin && !initialized && !initializing && !initTimer && isOnline()) {
        initTimer = setTimeout(() => {
          initTimer = null;
          init().catch(() => {});
        }, 400);
      }
    },

    async resetConsentForTesting() {
      if (!cfg.isTesting || !plugin || typeof plugin.resetConsentInfo !== 'function') {
        return { ok: false, reason: 'Consent reset is available only in test mode on Android.' };
      }
      try {
        await plugin.resetConsentInfo();
        initialized = false;
        canRequestAds = false;
        rewardedReady = false;
        privacyOptionsRequired = false;
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err?.message || 'Unable to reset consent info.' };
      }
    },

    async showRewardedAd() {
      if (!isAgeEligible()) {
        return { rewarded: false, reason: getAgeRestrictionReason() };
      }
      if (!isAvailable) {
        return { rewarded: false, reason: 'Rewarded video ads are available in the Android app.' };
      }
      if (!isOnline()) {
        return { rewarded: false, reason: 'No internet connection. Please connect and try again.' };
      }
      if (startingShow || activeAttempt || fullScreenShowing) {
        return { rewarded: false, reason: 'An ad is already open. Please wait.' };
      }
      const dailyCount = save?.getRewardedAdCountToday ? save.getRewardedAdCountToday() : 0;
      if (dailyCount >= cfg.rewarded.dailyLimit) {
        return { rewarded: false, reason: `Daily limit reached (${cfg.rewarded.dailyLimit}/${cfg.rewarded.dailyLimit}). Come back tomorrow!` };
      }
      const elapsed = Date.now() - lastRewardedCompletedAt;
      if (lastRewardedCompletedAt > 0 && elapsed < cfg.rewarded.cooldownMs) {
        const waitSec = Math.ceil((cfg.rewarded.cooldownMs - elapsed) / 1000);
        return { rewarded: false, reason: `Please wait ${waitSec}s before watching another ad.` };
      }

      startingShow = true;
      try {
        if (!initialized) {
          await init();
        }
        if (!canRequestAds) {
          startingShow = false;
          return { rewarded: false, reason: 'Ad consent is required before loading ads. Check Privacy Options in Settings.' };
        }
        if (!rewardedReady) {
          await prepareRewarded();
        }
        if (!rewardedReady) {
          startingShow = false;
          return { rewarded: false, reason: 'No ad available right now. Please try again in a few seconds.' };
        }
      } catch {
        startingShow = false;
        return { rewarded: false, reason: 'No ad available right now. Please try again shortly.' };
      }

      const attemptId = `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      return new Promise((resolve) => {
        activeAttempt = { attemptId, earned: false, settled: false, resolve };
        setFullScreenOpen(true);

        try {
          const showRes = plugin.showRewardVideoAd();
          if (showRes && typeof showRes.then === 'function') {
            showRes
              .then((rewardItem) => {
                if (activeAttempt && !activeAttempt.earned && rewardItem && Number(rewardItem.amount) > 0) {
                  activeAttempt.earned = true;
                }
              })
              .catch((err) => {
                rewardedReady = false;
                console.warn('[AdMob] showRewardVideoAd rejected:', err?.message || err);
                settleAttempt({
                  rewarded: false,
                  reason: 'Ad could not be shown. No coins were added.',
                });
                schedulePreload(2500);
              });
          }
        } catch (err) {
          rewardedReady = false;
          console.warn('[AdMob] showRewardVideoAd threw:', err?.message || err);
          settleAttempt({
            rewarded: false,
            reason: 'Ad could not be shown. No coins were added.',
          });
          schedulePreload(2500);
        }
      });
    },

    async showPrivacyOptions() {
      if (!isAgeEligible()) {
        return { ok: false, reason: 'Advertising and ad tracking are disabled for this age group.' };
      }
      if (!plugin) return { ok: false, reason: 'Privacy options form is available in the Android app.' };
      if (!isOnline()) {
        return { ok: false, reason: 'No internet connection. Please connect to update privacy choices.' };
      }
      try {
        // 1. Refresh consent status before attempting to show the UMP form
        const info = await plugin.requestConsentInfo(buildConsentRequestParams());
        canRequestAds = Boolean(info?.canRequestAds);
        privacyOptionsRequired = info?.privacyOptionsRequirementStatus === 'REQUIRED';
        npa = info?.status === 'REQUIRED';

        // 2. Only call showPrivacyOptionsForm() when UMP actually requires & provides a form
        if (!privacyOptionsRequired) {
          return {
            ok: false,
            reason: 'No additional ad privacy choices are required in your region right now.',
          };
        }
        if (info?.isConsentFormAvailable === false) {
          return {
            ok: false,
            reason: 'Privacy consent form is currently unavailable. Please try again later.',
          };
        }

        await plugin.showPrivacyOptionsForm();
        const updated = await plugin.requestConsentInfo(buildConsentRequestParams());
        canRequestAds = Boolean(updated?.canRequestAds);
        privacyOptionsRequired = updated?.privacyOptionsRequirementStatus === 'REQUIRED';
        npa = updated?.status === 'REQUIRED';
        if (canRequestAds && !initialized) await init();
        if (canRequestAds && initialized && !rewardedReady) schedulePreload(500);
        return { ok: true };
      } catch (err) {
        console.warn('[AdMob] Privacy options form unavailable:', err?.message || err);
        return {
          ok: false,
          reason: 'Privacy options form is not available right now. Please try again later.',
        };
      }
    },

    dispose() {
      if (initTimer) { clearTimeout(initTimer); initTimer = null; }
      clearPreloadTimer();
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (activeAttempt && !activeAttempt.settled) {
        settleAttempt({ rewarded: false, reason: 'Ad interrupted. No coins were added.' });
      }
      while (listenerHandles.length > 0) {
        const h = listenerHandles.pop();
        try { h?.remove?.(); } catch {}
      }
    },
  };
}

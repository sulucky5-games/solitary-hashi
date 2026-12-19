/**
 * Solitary Hashi (혼자쟁이 다리 잇기) - LocalStorage Persistence
 */

const KEYS = {
  ACTIVE_GAME: 'honja_hashi_active_game_v1',
  STATS: 'honja_hashi_stats_v1',
  SETTINGS: 'honja_hashi_settings_v1',
  DAILY_SAVES: 'honja_hashi_daily_saves_v1',
  AD_METRICS: 'honja_hashi_ad_metrics_v1',
};

const MAX_DAILY_SAVES = 60;

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[Storage] Failed to write ${key}:`, err);
  }
}

export function getDefaultStats() {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    bestTimeSec: null,
    totalSolvedTimeSec: 0,
    currentStreak: 0,
    bestStreak: 0,
    lastDailyDate: null,
    completedDailyDates: [],
    dailyRecords: {},
    highestUnlockedStage: 1,
    clearedStages: {},
  };
}

export function loadStats() {
  const defaults = getDefaultStats();
  const saved = safeParse(localStorage.getItem(KEYS.STATS), null);
  if (!saved) return defaults;
  return {
    ...defaults,
    ...saved,
    completedDailyDates: Array.isArray(saved.completedDailyDates)
      ? saved.completedDailyDates
      : [],
    dailyRecords:
      saved.dailyRecords && typeof saved.dailyRecords === 'object'
        ? saved.dailyRecords
        : {},
    clearedStages:
      saved.clearedStages && typeof saved.clearedStages === 'object'
        ? saved.clearedStages
        : {},
  };
}

export function saveStats(stats) {
  safeWrite(KEYS.STATS, stats);
}

export function resetStats() {
  const fresh = getDefaultStats();
  saveStats(fresh);
  return fresh;
}

export function loadSettings() {
  const defaults = {
    language: null,
    theme: 'dark',
    soundEnabled: true,
    highlightConflicts: true,
  };
  const saved = safeParse(localStorage.getItem(KEYS.SETTINGS), null);
  return saved ? { ...defaults, ...saved } : defaults;
}

export function saveSettings(settings) {
  safeWrite(KEYS.SETTINGS, settings);
}

export function loadActiveGame() {
  return safeParse(localStorage.getItem(KEYS.ACTIVE_GAME), null);
}

export function saveActiveGame(state) {
  if (!state) {
    clearActiveGame();
    return;
  }
  safeWrite(KEYS.ACTIVE_GAME, { ...state, savedAt: Date.now() });
}

export function clearActiveGame() {
  try {
    localStorage.removeItem(KEYS.ACTIVE_GAME);
  } catch {
    // ignore
  }
}

export function loadDailySaves() {
  const saves = safeParse(localStorage.getItem(KEYS.DAILY_SAVES), {});
  return saves && typeof saves === 'object' ? saves : {};
}

export function getDailySave(dateKey) {
  const saves = loadDailySaves();
  return saves[dateKey] || null;
}

export function saveDailyGame(dateKey, state) {
  if (!dateKey || !state) return;
  const saves = loadDailySaves();
  saves[dateKey] = {
    ...state,
    dateKey,
    savedAt: Date.now(),
  };

  const entries = Object.entries(saves);
  if (entries.length > MAX_DAILY_SAVES) {
    entries.sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0));
    const trimmed = Object.fromEntries(entries.slice(0, MAX_DAILY_SAVES));
    safeWrite(KEYS.DAILY_SAVES, trimmed);
    return;
  }
  safeWrite(KEYS.DAILY_SAVES, saves);
}

export function removeDailySave(dateKey) {
  if (!dateKey) return;
  const saves = loadDailySaves();
  if (dateKey in saves) {
    delete saves[dateKey];
    safeWrite(KEYS.DAILY_SAVES, saves);
  }
}

export function loadAdMetrics() {
  const defaults = {
    banner: 0,
    interstitial: 0,
    rewarded: 0,
    clicks: 0,
    lastUpdated: 0,
  };
  const saved = safeParse(localStorage.getItem(KEYS.AD_METRICS), null);
  return saved ? { ...defaults, ...saved } : defaults;
}

export function saveAdMetrics(metrics) {
  safeWrite(KEYS.AD_METRICS, metrics);
}

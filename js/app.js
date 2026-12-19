/**
 * Solitary Hashi (혼자쟁이 다리 잇기) - Main Application Controller
 */

import {
  TOTAL_STAGES,
  CHAPTERS,
  getChapterForStage,
  generateStagePuzzle,
  generateDailyPuzzle,
  generateFreePuzzle,
  createEmptyBridges,
  getCrossingActiveEdges,
  evaluateBoard,
  findSmartHint,
  makeEdgeId,
  getTodayDateKey,
} from './hashi-engine.js';
import {
  loadStats,
  saveStats,
  resetStats,
  loadSettings,
  saveSettings,
  loadActiveGame,
  saveActiveGame,
  loadDailySaves,
  getDailySave,
  saveDailyGame,
  removeDailySave,
} from './storage.js';
import { detectLanguage, t } from './i18n.js';
import { soundFX } from './sound.js';
import { AdManager } from './ad-manager.js';

const SUBPAGE_SIZE = 50;
const INITIAL_HINTS = 3;
const SVG_NS = 'http://www.w3.org/2000/svg';

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getPrevDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

class HashiApp {
  constructor() {
    this.settings = loadSettings();
    this.lang = detectLanguage(this.settings.language);
    this.stats = loadStats();
    this.adManager = new AdManager();

    this.puzzle = null;
    this.bridgeCounts = {};
    this.undoStack = [];
    this.selectedIslandId = null;
    this.moves = 0;
    this.hintsRemaining = INITIAL_HINTS;
    this.hintsUsed = 0;
    this.elapsedSec = 0;
    this.completed = false;
    this.timerHandle = null;

    // Drag gesture state
    this.dragState = null;

    // UI state
    this.splashVisible = true;
    this.activeChapterIdx = 0;
    this.activeSubPageIdx = 0;
    this.calYear = new Date().getFullYear();
    this.calMonth = new Date().getMonth();
    this.freeSize = 6;
    this.toastTimer = null;

    this._cacheDom();
    this._bindEvents();
    this._applyTheme(this.settings.theme || 'dark');
    this._applySoundSetting();
    this._applyTranslations();
    this.adManager.init();
    this._registerServiceWorker();

    this._initSession();

    window.__hashiApp = this;
    window.__sudokuApp = this;
  }

  _cacheDom() {
    this.el = {
      splash: document.getElementById('splash-screen'),
      btnSplashStart: document.getElementById('btn-splash-start'),
      btnSplashStages: document.getElementById('btn-splash-stages'),
      btnSplashDaily: document.getElementById('btn-splash-daily'),

      sessionSubtitle: document.getElementById('session-subtitle'),
      btnHowto: document.getElementById('btn-howto'),
      btnStats: document.getElementById('btn-stats'),
      btnSettings: document.getElementById('btn-settings'),

      modePills: document.querySelectorAll('.mode-pill'),
      btnModeStages: document.getElementById('btn-mode-stages'),
      btnModeDaily: document.getElementById('btn-mode-daily'),
      btnModeFree: document.getElementById('btn-mode-free'),

      statusStageVal: document.getElementById('status-stage-val'),
      statusMovesVal: document.getElementById('status-moves-val'),
      statusHintsVal: document.getElementById('status-hints-val'),
      statusTimeVal: document.getElementById('status-time-val'),

      chipNums: document.getElementById('chip-nums'),
      chipCross: document.getElementById('chip-cross'),
      chipConn: document.getElementById('chip-conn'),

      board: document.getElementById('hashi-board'),

      btnUndo: document.getElementById('btn-undo'),
      btnHint: document.getElementById('btn-hint'),
      hintBadge: document.getElementById('hint-badge'),
      btnRestart: document.getElementById('btn-restart'),

      toast: document.getElementById('toast'),

      // Stages modal
      modalStages: document.getElementById('modal-stages'),
      stagesSubText: document.getElementById('stages-sub-text'),
      stageChapterTabs: document.getElementById('stage-chapter-tabs'),
      stageSubpageTabs: document.getElementById('stage-subpage-tabs'),
      stageGrid: document.getElementById('stage-grid'),

      // Daily modal
      modalDaily: document.getElementById('modal-daily'),
      btnPlayToday: document.getElementById('btn-play-today'),
      calPrev: document.getElementById('cal-prev'),
      calNext: document.getElementById('cal-next'),
      calMonthLabel: document.getElementById('cal-month-label'),
      calWeekdays: document.getElementById('cal-weekdays'),
      calGrid: document.getElementById('cal-grid'),
      dailySavesList: document.getElementById('daily-saves-list'),

      // Free modal
      modalFree: document.getElementById('modal-free'),
      freeSizeCards: document.querySelectorAll('#modal-free .free-diff-card'),
      btnFreeStart: document.getElementById('btn-free-start'),

      // Victory modal
      modalVictory: document.getElementById('modal-victory'),
      victoryStars: document.getElementById('victory-stars'),
      victorySub: document.getElementById('victory-sub'),
      victoryTimeVal: document.getElementById('victory-time-val'),
      victoryMovesVal: document.getElementById('victory-moves-val'),
      victoryHintsVal: document.getElementById('victory-hints-val'),
      btnVictoryNext: document.getElementById('btn-victory-next'),

      // Stats modal
      modalStats: document.getElementById('modal-stats'),
      statsGrid: document.getElementById('stats-grid'),
      btnResetStats: document.getElementById('btn-reset-stats'),

      // Settings modal
      modalSettings: document.getElementById('modal-settings'),
      modalHowto: document.getElementById('modal-howto'),
      toggleSound: document.getElementById('toggle-sound'),
      toggleConflicts: document.getElementById('toggle-conflicts'),
      langBtns: document.querySelectorAll('#lang-options .seg-btn'),
      themeBtns: document.querySelectorAll('#theme-options .seg-btn'),
    };
  }

  _bindEvents() {
    // Splash actions
    this.el.btnSplashStart?.addEventListener('click', () => {
      soundFX.tap();
      this._hideSplash();
    });
    this.el.btnSplashStages?.addEventListener('click', () => {
      window.__solitarySplashModalActive = true;
      soundFX.tap();
      this.openStagesModal();
    });
    this.el.btnSplashDaily?.addEventListener('click', () => {
      window.__solitarySplashModalActive = true;
      soundFX.tap();
      this.openDailyModal();
    });

    // Header actions
    this.el.btnHowto?.addEventListener('click', () => {
      soundFX.tap();
      this.el.modalHowto?.classList.remove('hidden');
    });
    this.el.btnStats?.addEventListener('click', () => {
      soundFX.tap();
      this.openStatsModal();
    });
    this.el.btnSettings?.addEventListener('click', () => {
      soundFX.tap();
      this.openSettingsModal();
    });

    // Mode tabs
    this.el.btnModeStages?.addEventListener('click', () => {
      soundFX.tap();
      this.openStagesModal();
    });
    this.el.btnModeDaily?.addEventListener('click', () => {
      soundFX.tap();
      this.openDailyModal();
    });
    this.el.btnModeFree?.addEventListener('click', () => {
      soundFX.tap();
      this.openFreeModal();
    });

    // Controls
    this.el.btnUndo?.addEventListener('click', () => this.undo());
    this.el.btnHint?.addEventListener('click', () => this.useHint());
    this.el.btnRestart?.addEventListener('click', () => this.restartBoard());

    // Modal close buttons & backdrop clicks
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        const id = btn.getAttribute('data-close-modal');
        document.getElementById(id)?.classList.add('hidden');
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
        }
      });
    });

    // Daily calendar navigation
    this.el.calPrev?.addEventListener('click', () => {
      soundFX.tap();
      this.calMonth--;
      if (this.calMonth < 0) {
        this.calMonth = 11;
        this.calYear--;
      }
      this._renderCalendar();
    });
    this.el.calNext?.addEventListener('click', () => {
      soundFX.tap();
      this.calMonth++;
      if (this.calMonth > 11) {
        this.calMonth = 0;
        this.calYear++;
      }
      this._renderCalendar();
    });
    this.el.btnPlayToday?.addEventListener('click', () => {
      soundFX.tap();
      this._closeModal('modal-daily');
      this._hideSplash();
      this.startDaily(getTodayDateKey());
    });

    // Free play selector
    this.el.freeSizeCards.forEach((card) => {
      card.addEventListener('click', () => {
        soundFX.tap();
        this.freeSize = Number(card.dataset.size) || 6;
        this.el.freeSizeCards.forEach((c) => c.classList.toggle('active', c === card));
      });
    });
    this.el.btnFreeStart?.addEventListener('click', () => {
      soundFX.tap();
      this._closeModal('modal-free');
      this._hideSplash();
      this.startFree(this.freeSize);
    });

    // Victory next
    this.el.btnVictoryNext?.addEventListener('click', async () => {
      soundFX.tap();
      this._closeModal('modal-victory');
      await this.adManager.showInterstitial('victory_next');

      if (this.puzzle.mode === 'stage') {
        const nextStage = Math.min(TOTAL_STAGES, (this.puzzle.stageNum || 1) + 1);
        this.startStage(nextStage);
      } else if (this.puzzle.mode === 'daily') {
        this.openDailyModal();
      } else {
        this.startFree(this.puzzle.size);
      }
    });

    // Stats reset
    this.el.btnResetStats?.addEventListener('click', () => {
      if (window.confirm(t(this.lang, 'confirm_reset_stats'))) {
        this.stats = resetStats();
        this._renderStats();
        this.showToast(t(this.lang, 'toast_stats_reset'));
      }
    });

    // Settings
    this.el.toggleSound?.addEventListener('change', (e) => {
      this.settings.soundEnabled = e.target.checked;
      saveSettings(this.settings);
      this._applySoundSetting();
      if (this.settings.soundEnabled) soundFX.tap();
    });
    this.el.toggleConflicts?.addEventListener('change', (e) => {
      this.settings.highlightConflicts = e.target.checked;
      saveSettings(this.settings);
      this._renderBoardState();
    });
    this.el.langBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        const nextLang = btn.dataset.lang;
        if (!nextLang) return;
        this.lang = nextLang;
        this.settings.language = nextLang;
        saveSettings(this.settings);
        this._applyTranslations();
        this._updateSettingsUI();
        this._updateHeaderAndStatus();
      });
    });
    this.el.themeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        const theme = btn.dataset.themeVal || 'dark';
        this.settings.theme = theme;
        saveSettings(this.settings);
        this._applyTheme(theme);
        this._updateSettingsUI();
      });
    });

    // Board pointer events for drag-between-islands
    this.el.board?.addEventListener('pointermove', (e) => this._onBoardPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onBoardPointerUp(e));
    window.addEventListener('pointercancel', () => this._cancelDrag());

    // Visibility / lifecycle autosave
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.saveState();
      }
    });
    window.addEventListener('beforeunload', () => this.saveState());
  }

  _initSession() {
    const saved = loadActiveGame();
    if (saved && saved.mode && !saved.completed) {
      let puzzle = null;
      if (saved.mode === 'stage' && saved.stageNum) {
        puzzle = generateStagePuzzle(saved.stageNum);
      } else if (saved.mode === 'daily' && saved.dateKey) {
        puzzle = generateDailyPuzzle(saved.dateKey);
      } else if (saved.mode === 'free' && saved.size && saved.seed != null) {
        puzzle = generateFreePuzzle(saved.size, saved.seed);
      }
      if (puzzle && saved.bridgeCounts && typeof saved.bridgeCounts === 'object') {
        this._loadPuzzle(puzzle, {
          bridgeCounts: { ...saved.bridgeCounts },
          moves: saved.moves || 0,
          elapsedSec: saved.elapsedSec || 0,
          hintsRemaining: saved.hintsRemaining ?? INITIAL_HINTS,
          hintsUsed: saved.hintsUsed || 0,
          isResume: true,
        });
        return;
      }
    }

    const initialStage = Math.min(TOTAL_STAGES, Math.max(1, this.stats.highestUnlockedStage || 1));
    this.startStage(initialStage, { silent: true });
  }

  startStage(stageNum, { silent = false } = {}) {
    const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageNum || 1)));
    const puzzle = generateStagePuzzle(s);
    this._loadPuzzle(puzzle, { silent });
  }

  startDaily(dateKey) {
    const key = dateKey || getTodayDateKey();
    const puzzle = generateDailyPuzzle(key);
    const saved = getDailySave(key);
    if (saved && !saved.completed && saved.bridgeCounts) {
      this._loadPuzzle(puzzle, {
        bridgeCounts: { ...saved.bridgeCounts },
        moves: saved.moves || 0,
        elapsedSec: saved.elapsedSec || 0,
        hintsRemaining: saved.hintsRemaining ?? INITIAL_HINTS,
        hintsUsed: saved.hintsUsed || 0,
        isResume: true,
      });
    } else {
      this._loadPuzzle(puzzle);
    }
  }

  startFree(size = 6) {
    const puzzle = generateFreePuzzle(size);
    this._loadPuzzle(puzzle);
  }

  _loadPuzzle(
    puzzle,
    {
      bridgeCounts = null,
      moves = 0,
      elapsedSec = 0,
      hintsRemaining = INITIAL_HINTS,
      hintsUsed = 0,
      isResume = false,
      silent = false,
    } = {}
  ) {
    this.puzzle = puzzle;
    this.bridgeCounts = bridgeCounts || createEmptyBridges();
    this.undoStack = [];
    this.selectedIslandId = null;
    this.dragState = null;
    this.moves = moves;
    this.elapsedSec = elapsedSec;
    this.hintsRemaining = hintsRemaining;
    this.hintsUsed = hintsUsed;
    this.completed = false;

    if (!isResume && !silent) {
      this.stats.gamesPlayed = (this.stats.gamesPlayed || 0) + 1;
      saveStats(this.stats);
    }

    this._buildBoardDOM();
    this._renderBoardState();
    this._updateHeaderAndStatus();
    this._startTimer();
    this.saveState();
  }

  /* ==================== Board Rendering ==================== */

  _islandCenter(isl) {
    return { x: isl.c * 100 + 50, y: isl.r * 100 + 50 };
  }

  _buildBoardDOM() {
    const board = this.el.board;
    if (!board || !this.puzzle) return;

    const N = this.puzzle.size;
    const vbSize = N * 100;
    board.innerHTML = '';
    board.dataset.size = String(N);

    const svg = createSvgEl('svg', {
      class: 'hashi-svg',
      viewBox: `0 0 ${vbSize} ${vbSize}`,
      preserveAspectRatio: 'xMidYMid meet',
    });

    // Subtle water grid dots at intersections
    const gridGroup = createSvgEl('g', { class: 'hashi-grid-dots' });
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        gridGroup.appendChild(
          createSvgEl('circle', {
            cx: c * 100 + 50,
            cy: r * 100 + 50,
            r: 3.2,
            class: 'grid-dot',
          })
        );
      }
    }
    svg.appendChild(gridGroup);

    // Bridge lanes + rendered bridges
    const lanesGroup = createSvgEl('g', { class: 'hashi-lanes' });
    const bridgesGroup = createSvgEl('g', { class: 'hashi-bridges' });

    this._bridgeEls = {};
    this._laneEls = {};

    for (const edge of this.puzzle.possibleEdges) {
      const p1 = this._islandCenter(this.puzzle.islands[edge.a]);
      const p2 = this._islandCenter(this.puzzle.islands[edge.b]);

      // Dashed guide lane
      const guide = createSvgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        class: 'bridge-lane-guide',
      });
      lanesGroup.appendChild(guide);
      this._laneEls[edge.id] = guide;

      // Invisible wide clickable hit lane
      const hit = createSvgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        class: 'bridge-lane-hit',
        'data-edge-id': edge.id,
      });
      hit.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedIslandId = null;
        this._cycleEdge(edge.id);
      });
      lanesGroup.appendChild(hit);

      // Bridge visual group (contains single + double lines)
      const bg = createSvgEl('g', {
        class: 'bridge-group',
        'data-edge-id': edge.id,
      });

      const isH = edge.dir === 'h';
      const offset = 10.5;

      // Single bridge line
      const singleLine = createSvgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        class: 'bridge-line bridge-single',
      });
      // Double bridge parallel lines
      const dbl1 = createSvgEl('line', {
        x1: isH ? p1.x : p1.x - offset,
        y1: isH ? p1.y - offset : p1.y,
        x2: isH ? p2.x : p2.x - offset,
        y2: isH ? p2.y - offset : p2.y,
        class: 'bridge-line bridge-double',
      });
      const dbl2 = createSvgEl('line', {
        x1: isH ? p1.x : p1.x + offset,
        y1: isH ? p1.y + offset : p1.y,
        x2: isH ? p2.x : p2.x + offset,
        y2: isH ? p2.y + offset : p2.y,
        class: 'bridge-line bridge-double',
      });

      bg.appendChild(singleLine);
      bg.appendChild(dbl1);
      bg.appendChild(dbl2);
      bridgesGroup.appendChild(bg);
      this._bridgeEls[edge.id] = bg;
    }

    svg.appendChild(lanesGroup);
    svg.appendChild(bridgesGroup);

    // Drag preview line
    this._dragPreviewLine = createSvgEl('line', {
      class: 'drag-preview-line hidden',
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
    });
    svg.appendChild(this._dragPreviewLine);

    board.appendChild(svg);

    // HTML Island Node Layer (crisp typography & accessible buttons)
    const nodesLayer = document.createElement('div');
    nodesLayer.className = 'hashi-nodes-layer';
    this._islandEls = {};

    const nodePct = Math.max(8.8, Math.min(14.6, (76 / N)));
    for (const isl of this.puzzle.islands) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'island-node';
      btn.dataset.islandId = String(isl.id);
      btn.style.left = `${((isl.c + 0.5) / N) * 100}%`;
      btn.style.top = `${((isl.r + 0.5) / N) * 100}%`;
      btn.style.width = `${nodePct}%`;
      btn.style.height = `${nodePct}%`;
      btn.setAttribute('aria-label', `Island ${isl.target}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'island-num';
      numSpan.textContent = String(isl.target);
      btn.appendChild(numSpan);

      btn.addEventListener('pointerdown', (e) => this._onIslandPointerDown(e, isl.id));
      nodesLayer.appendChild(btn);
      this._islandEls[isl.id] = btn;
    }

    board.appendChild(nodesLayer);
  }

  /* ==================== Touch / Drag / Tap Controls ==================== */

  _getNeighborIslandInDir(islandId, dr, dc) {
    const u = this.puzzle.islands[islandId];
    for (const eid of this.puzzle.incidentEdges[islandId]) {
      const edge = this.puzzle.edgeMap[eid];
      const vId = edge.a === islandId ? edge.b : edge.a;
      const v = this.puzzle.islands[vId];
      const vr = Math.sign(v.r - u.r);
      const vc = Math.sign(v.c - u.c);
      if (vr === dr && vc === dc) {
        return { neighborId: vId, edgeId: eid };
      }
    }
    return null;
  }

  _onIslandPointerDown(e, islandId) {
    if (this.completed) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();

    this.dragState = {
      pointerId: e.pointerId,
      fromId: islandId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      targetNeighbor: null,
    };
  }

  _onBoardPointerMove(e) {
    if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
    const dx = e.clientX - this.dragState.startX;
    const dy = e.clientY - this.dragState.startY;
    const dist = Math.hypot(dx, dy);

    if (dist < 16) {
      this._dragPreviewLine?.classList.add('hidden');
      this.dragState.targetNeighbor = null;
      return;
    }

    this.dragState.moved = true;
    const dr = Math.abs(dy) >= Math.abs(dx) ? Math.sign(dy) : 0;
    const dc = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
    const hit = this._getNeighborIslandInDir(this.dragState.fromId, dr, dc);
    this.dragState.targetNeighbor = hit;

    if (hit && this._dragPreviewLine) {
      const p1 = this._islandCenter(this.puzzle.islands[this.dragState.fromId]);
      const p2 = this._islandCenter(this.puzzle.islands[hit.neighborId]);
      this._dragPreviewLine.setAttribute('x1', String(p1.x));
      this._dragPreviewLine.setAttribute('y1', String(p1.y));
      this._dragPreviewLine.setAttribute('x2', String(p2.x));
      this._dragPreviewLine.setAttribute('y2', String(p2.y));
      this._dragPreviewLine.classList.remove('hidden');
    } else {
      this._dragPreviewLine?.classList.add('hidden');
    }
  }

  _onBoardPointerUp(e) {
    if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
    const st = this.dragState;
    this._cancelDrag();

    if (st.moved) {
      // Drag gesture completed
      if (st.targetNeighbor) {
        this.selectedIslandId = null;
        this._cycleEdge(st.targetNeighbor.edgeId);
      } else {
        this._renderBoardState();
      }
      return;
    }

    // Simple tap on island st.fromId
    const tappedId = st.fromId;
    if (this.selectedIslandId === null) {
      this.selectedIslandId = tappedId;
      soundFX.tap();
      this._renderBoardState();
      return;
    }

    if (this.selectedIslandId === tappedId) {
      this.selectedIslandId = null;
      soundFX.tap();
      this._renderBoardState();
      return;
    }

    // Check if tappedId is an orthogonal visible neighbor of selectedIslandId
    const eid = makeEdgeId(this.selectedIslandId, tappedId);
    if (this.puzzle.edgeMap[eid]) {
      this.selectedIslandId = null;
      this._cycleEdge(eid);
    } else {
      // Switch selection to tappedId
      this.selectedIslandId = tappedId;
      soundFX.tap();
      this._renderBoardState();
    }
  }

  _cancelDrag() {
    this.dragState = null;
    this._dragPreviewLine?.classList.add('hidden');
  }

  _cycleEdge(edgeId) {
    if (this.completed || !this.puzzle?.edgeMap[edgeId]) return;
    const cur = this.bridgeCounts[edgeId] || 0;
    const next = (cur + 1) % 3; // 0 -> 1 -> 2 -> 0

    // Prevent crossing bridges when building (0 -> 1)
    if (cur === 0 && next > 0) {
      const blockers = getCrossingActiveEdges(this.puzzle, this.bridgeCounts, edgeId);
      if (blockers.length > 0) {
        soundFX.error();
        this.showToast(t(this.lang, 'toast_crossing'));
        this._flashCrossingError(blockers);
        this._renderBoardState();
        return;
      }
    }

    this.undoStack.push({ edgeId, prev: cur });
    if (next === 0) {
      delete this.bridgeCounts[edgeId];
      soundFX.clear();
    } else {
      this.bridgeCounts[edgeId] = next;
      if (next === 1) soundFX.bridge1();
      else soundFX.bridge2();
    }

    this.moves++;
    const evalRes = this._renderBoardState();
    this._updateStatusCounts();
    this.saveState();

    if (evalRes.solved) {
      this._handleVictory();
    }
  }

  _flashCrossingError(blockerEdgeIds) {
    for (const bid of blockerEdgeIds) {
      const el = this._bridgeEls?.[bid];
      if (el) {
        el.classList.remove('bridge-shake');
        void el.getBoundingClientRect();
        el.classList.add('bridge-shake');
        setTimeout(() => el.classList.remove('bridge-shake'), 480);
      }
    }
    if (this.el.chipCross) {
      this.el.chipCross.className = 'rule-chip err';
      setTimeout(() => {
        if (this.el.chipCross) this.el.chipCross.className = 'rule-chip ok';
      }, 900);
    }
  }

  _renderBoardState() {
    if (!this.puzzle) return { solved: false };
    const evalRes = evaluateBoard(this.puzzle, this.bridgeCounts);
    const showStatus = this.settings.highlightConflicts !== false;

    // Neighbor set for selected island
    const reachableFromSelected = new Set();
    const highlightEdges = new Set();
    if (this.selectedIslandId !== null) {
      for (const eid of this.puzzle.incidentEdges[this.selectedIslandId]) {
        const edge = this.puzzle.edgeMap[eid];
        const blockers = getCrossingActiveEdges(this.puzzle, this.bridgeCounts, eid);
        if (blockers.length === 0 || (this.bridgeCounts[eid] || 0) > 0) {
          const otherId = edge.a === this.selectedIslandId ? edge.b : edge.a;
          reachableFromSelected.add(otherId);
          highlightEdges.add(eid);
        }
      }
    }

    // Update bridges and lanes
    for (const edge of this.puzzle.possibleEdges) {
      const cnt = this.bridgeCounts[edge.id] || 0;
      const bg = this._bridgeEls?.[edge.id];
      if (bg) {
        bg.classList.toggle('count-1', cnt === 1);
        bg.classList.toggle('count-2', cnt === 2);
        const bothSat =
          showStatus &&
          evalRes.satisfiedIslands.has(edge.a) &&
          evalRes.satisfiedIslands.has(edge.b);
        bg.classList.toggle('bridge-satisfied', cnt > 0 && bothSat);
      }
      const lane = this._laneEls?.[edge.id];
      if (lane) {
        lane.classList.toggle('lane-active', highlightEdges.has(edge.id));
        lane.classList.toggle('lane-hidden', cnt > 0);
      }
    }

    // Update islands
    for (const isl of this.puzzle.islands) {
      const node = this._islandEls?.[isl.id];
      if (!node) continue;
      const isSelected = this.selectedIslandId === isl.id;
      const isNeighbor = reachableFromSelected.has(isl.id);
      const isSat = showStatus && evalRes.satisfiedIslands.has(isl.id);
      const isOver = showStatus && evalRes.overloadedIslands.has(isl.id);

      node.classList.toggle('is-selected', isSelected);
      node.classList.toggle('is-neighbor', isNeighbor);
      node.classList.toggle('is-satisfied', isSat);
      node.classList.toggle('is-overloaded', isOver);
    }

    // Update 3-rule status chips
    if (this.el.chipNums) {
      if (evalRes.overloadedIslands.size > 0) {
        this.el.chipNums.className = 'rule-chip err';
      } else if (evalRes.allNumbersMatched) {
        this.el.chipNums.className = 'rule-chip ok';
      } else {
        this.el.chipNums.className = 'rule-chip warn';
      }
    }
    if (this.el.chipCross) {
      this.el.chipCross.className = evalRes.hasCrossings ? 'rule-chip err' : 'rule-chip ok';
    }
    if (this.el.chipConn) {
      this.el.chipConn.className = evalRes.allConnected ? 'rule-chip ok' : 'rule-chip warn';
    }

    return evalRes;
  }

  /* ==================== Undo / Hint / Restart ==================== */

  undo() {
    if (this.completed || this.undoStack.length === 0) return;
    const last = this.undoStack.pop();
    if (last.prev === 0) {
      delete this.bridgeCounts[last.edgeId];
    } else {
      this.bridgeCounts[last.edgeId] = last.prev;
    }
    this.selectedIslandId = null;
    soundFX.tap();
    this._renderBoardState();
    this._updateStatusCounts();
    this.saveState();
  }

  async useHint() {
    if (this.completed || !this.puzzle) return;

    if (this.hintsRemaining <= 0) {
      const res = await this.adManager.showRewarded('hint');
      if (res.rewarded) {
        this.hintsRemaining += 2;
        this._updateStatusCounts();
        this.showToast(t(this.lang, 'toast_hint_recharged'));
      }
      return;
    }

    const hint = findSmartHint(this.puzzle, this.bridgeCounts);
    if (!hint) {
      this.showToast(t(this.lang, 'toast_hint_none'));
      return;
    }

    const prev = this.bridgeCounts[hint.edgeId] || 0;
    this.undoStack.push({ edgeId: hint.edgeId, prev });
    if (hint.targetCount === 0) {
      delete this.bridgeCounts[hint.edgeId];
    } else {
      this.bridgeCounts[hint.edgeId] = hint.targetCount;
    }

    this.hintsRemaining--;
    this.hintsUsed++;
    this.moves++;
    this.selectedIslandId = null;
    soundFX.hint();

    const evalRes = this._renderBoardState();
    this._updateStatusCounts();
    this.showToast(t(this.lang, 'toast_hint_used'));

    // Highlight hinted bridge & islands
    const bg = this._bridgeEls?.[hint.edgeId];
    if (bg) {
      bg.classList.add('bridge-hint-flash');
      setTimeout(() => bg.classList.remove('bridge-hint-flash'), 1200);
    }
    [hint.a, hint.b].forEach((id) => {
      const n = this._islandEls?.[id];
      if (n) {
        n.classList.add('island-hint-flash');
        setTimeout(() => n.classList.remove('island-hint-flash'), 1200);
      }
    });

    this.saveState();
    if (evalRes.solved) {
      this._handleVictory();
    }
  }

  restartBoard() {
    if (!this.puzzle) return;
    soundFX.tap();
    this.bridgeCounts = createEmptyBridges();
    this.undoStack = [];
    this.selectedIslandId = null;
    this.moves = 0;
    this.completed = false;
    this._renderBoardState();
    this._updateStatusCounts();
    this.saveState();
    this.showToast(t(this.lang, 'toast_restarted'));
  }

  /* ==================== Victory & Persistence ==================== */

  _handleVictory() {
    this.completed = true;
    this._stopTimer();
    soundFX.victory();
    this.adManager.notifyGameCompleted();

    const stars = this.hintsUsed === 0 ? 3 : this.hintsUsed === 1 ? 2 : 1;

    this.stats.gamesWon = (this.stats.gamesWon || 0) + 1;
    this.stats.totalSolvedTimeSec = (this.stats.totalSolvedTimeSec || 0) + this.elapsedSec;
    if (this.stats.bestTimeSec === null || this.elapsedSec < this.stats.bestTimeSec) {
      this.stats.bestTimeSec = this.elapsedSec;
    }

    if (this.puzzle.mode === 'stage') {
      const s = this.puzzle.stageNum;
      const prevRec = this.stats.clearedStages[s];
      this.stats.clearedStages[s] = {
        stars: Math.max(stars, prevRec?.stars || 0),
        bestTime: prevRec?.bestTime != null ? Math.min(prevRec.bestTime, this.elapsedSec) : this.elapsedSec,
      };
      if (s >= (this.stats.highestUnlockedStage || 1) && s < TOTAL_STAGES) {
        this.stats.highestUnlockedStage = s + 1;
      }
    } else if (this.puzzle.mode === 'daily') {
      const dk = this.puzzle.dateKey;
      if (!this.stats.completedDailyDates.includes(dk)) {
        this.stats.completedDailyDates.push(dk);
      }
      const prevRec = this.stats.dailyRecords[dk];
      this.stats.dailyRecords[dk] = {
        stars: Math.max(stars, prevRec?.stars || 0),
        bestTime: prevRec?.bestTime != null ? Math.min(prevRec.bestTime, this.elapsedSec) : this.elapsedSec,
      };
      if (this.stats.lastDailyDate !== dk) {
        if (this.stats.lastDailyDate === getPrevDateKey(dk)) {
          this.stats.currentStreak = (this.stats.currentStreak || 0) + 1;
        } else {
          this.stats.currentStreak = 1;
        }
        this.stats.bestStreak = Math.max(this.stats.bestStreak || 0, this.stats.currentStreak);
        this.stats.lastDailyDate = dk;
      }
      removeDailySave(dk);
    }

    saveStats(this.stats);
    this.saveState();

    // Populate Victory Modal
    if (this.el.victoryStars) {
      this.el.victoryStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    }
    if (this.el.victorySub) {
      if (this.puzzle.mode === 'stage') {
        this.el.victorySub.textContent = t(this.lang, 'victory_stage_sub', {
          stage: this.puzzle.stageNum,
          size: this.puzzle.size,
        });
      } else if (this.puzzle.mode === 'daily') {
        this.el.victorySub.textContent = t(this.lang, 'victory_daily_sub', {
          date: this.puzzle.dateKey,
        });
      } else {
        this.el.victorySub.textContent = t(this.lang, 'victory_free_sub', {
          size: this.puzzle.size,
        });
      }
    }
    if (this.el.victoryTimeVal) this.el.victoryTimeVal.textContent = formatTime(this.elapsedSec);
    if (this.el.victoryMovesVal) this.el.victoryMovesVal.textContent = String(this.moves);
    if (this.el.victoryHintsVal) this.el.victoryHintsVal.textContent = String(this.hintsUsed);

    if (this.el.btnVictoryNext) {
      const nextKey =
        this.puzzle.mode === 'stage'
          ? 'btn_next_stage'
          : this.puzzle.mode === 'daily'
          ? 'btn_back_daily'
          : 'btn_next_free';
      this.el.btnVictoryNext.textContent = t(this.lang, nextKey);
    }

    setTimeout(() => {
      this.el.modalVictory?.classList.remove('hidden');
    }, 360);
  }

  saveState() {
    if (!this.puzzle) return;
    const activeBridgeCount = Object.values(this.bridgeCounts).reduce((a, b) => a + b, 0);
    const snapshot = {
      mode: this.puzzle.mode,
      stageNum: this.puzzle.stageNum,
      dateKey: this.puzzle.dateKey,
      size: this.puzzle.size,
      seed: this.puzzle.seed,
      bridgeCounts: { ...this.bridgeCounts },
      activeBridgeCount,
      moves: this.moves,
      elapsedSec: this.elapsedSec,
      hintsRemaining: this.hintsRemaining,
      hintsUsed: this.hintsUsed,
      completed: this.completed,
    };
    saveActiveGame(snapshot);

    if (this.puzzle.mode === 'daily' && this.puzzle.dateKey && !this.completed && activeBridgeCount > 0) {
      saveDailyGame(this.puzzle.dateKey, snapshot);
    }
  }

  /* ==================== Timer & Status Bar ==================== */

  _startTimer() {
    this._stopTimer();
    this.timerHandle = setInterval(() => {
      if (this.completed || this.splashVisible || document.hidden || this._hasOpenModal()) {
        return;
      }
      this.elapsedSec++;
      if (this.el.statusTimeVal) {
        this.el.statusTimeVal.textContent = formatTime(this.elapsedSec);
      }
    }, 1000);
  }

  _stopTimer() {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  _hasOpenModal() {
    const modals = document.querySelectorAll('.modal-backdrop');
    for (const m of modals) {
      if (!m.classList.contains('hidden')) return true;
    }
    return false;
  }

  _updateHeaderAndStatus() {
    if (!this.puzzle) return;

    let sub = '';
    let stageVal = '';
    if (this.puzzle.mode === 'stage') {
      sub = t(this.lang, 'stage_label', { stage: this.puzzle.stageNum });
      stageVal = `#${this.puzzle.stageNum}`;
    } else if (this.puzzle.mode === 'daily') {
      sub = t(this.lang, 'daily_label', { date: this.puzzle.dateKey });
      stageVal = this.puzzle.dateKey.slice(5);
    } else {
      sub = t(this.lang, 'free_label', { size: this.puzzle.size });
      stageVal = `${this.puzzle.size}×${this.puzzle.size}`;
    }

    if (this.el.sessionSubtitle) this.el.sessionSubtitle.textContent = sub;
    if (this.el.statusStageVal) this.el.statusStageVal.textContent = stageVal;

    this.el.modePills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.modeTab === this.puzzle.mode);
    });

    this._updateStatusCounts();
  }

  _updateStatusCounts() {
    if (this.el.statusMovesVal) this.el.statusMovesVal.textContent = String(this.moves);
    if (this.el.statusHintsVal) this.el.statusHintsVal.textContent = String(this.hintsRemaining);
    if (this.el.hintBadge) this.el.hintBadge.textContent = this.hintsRemaining > 0 ? String(this.hintsRemaining) : '+AD';
    if (this.el.statusTimeVal) this.el.statusTimeVal.textContent = formatTime(this.elapsedSec);
    if (this.el.btnUndo) this.el.btnUndo.disabled = this.undoStack.length === 0;
  }

  /* ==================== Modals: 1000 Stages ==================== */

  openStagesModal() {
    const currentStage =
      this.puzzle?.mode === 'stage'
        ? this.puzzle.stageNum
        : Math.min(TOTAL_STAGES, this.stats.highestUnlockedStage || 1);
    const ch = getChapterForStage(currentStage);
    this.activeChapterIdx = Math.max(0, CHAPTERS.indexOf(ch));
    this.activeSubPageIdx = Math.floor((currentStage - ch.start) / SUBPAGE_SIZE);

    this._renderStagesModal();
    this.el.modalStages?.classList.remove('hidden');
  }

  _renderStagesModal() {
    const clearedCount = Object.keys(this.stats.clearedStages || {}).length;
    if (this.el.stagesSubText) {
      this.el.stagesSubText.textContent = t(this.lang, 'stages_progress', {
        cleared: clearedCount,
        total: TOTAL_STAGES,
      });
    }

    // Chapter tabs
    if (this.el.stageChapterTabs) {
      this.el.stageChapterTabs.innerHTML = '';
      CHAPTERS.forEach((ch, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chapter-tab ${idx === this.activeChapterIdx ? 'active' : ''}`;
        btn.innerHTML = `<strong>${t(this.lang, ch.key)}</strong><span>${ch.size}×${ch.size} · ${ch.start}–${ch.end}</span>`;
        btn.addEventListener('click', () => {
          soundFX.tap();
          this.activeChapterIdx = idx;
          this.activeSubPageIdx = 0;
          this._renderStagesModal();
        });
        this.el.stageChapterTabs.appendChild(btn);
      });
    }

    const ch = CHAPTERS[this.activeChapterIdx] || CHAPTERS[0];
    const chCount = ch.end - ch.start + 1;
    const subPages = Math.ceil(chCount / SUBPAGE_SIZE);
    if (this.activeSubPageIdx >= subPages) this.activeSubPageIdx = 0;

    // Subpage tabs (50 per page)
    if (this.el.stageSubpageTabs) {
      this.el.stageSubpageTabs.innerHTML = '';
      for (let p = 0; p < subPages; p++) {
        const s0 = ch.start + p * SUBPAGE_SIZE;
        const s1 = Math.min(ch.end, s0 + SUBPAGE_SIZE - 1);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `subpage-tab ${p === this.activeSubPageIdx ? 'active' : ''}`;
        btn.textContent = `${s0}–${s1}`;
        btn.addEventListener('click', () => {
          soundFX.tap();
          this.activeSubPageIdx = p;
          this._renderStagesModal();
        });
        this.el.stageSubpageTabs.appendChild(btn);
      }
    }

    // Stage grid
    if (this.el.stageGrid) {
      this.el.stageGrid.innerHTML = '';
      const s0 = ch.start + this.activeSubPageIdx * SUBPAGE_SIZE;
      const s1 = Math.min(ch.end, s0 + SUBPAGE_SIZE - 1);
      const maxUnlocked = Math.max(1, this.stats.highestUnlockedStage || 1);

      for (let s = s0; s <= s1; s++) {
        const rec = this.stats.clearedStages?.[s];
        const isCleared = Boolean(rec);
        const isUnlocked = s <= maxUnlocked || isCleared;
        const isCurrent = this.puzzle?.mode === 'stage' && this.puzzle.stageNum === s;

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `stage-tile ${isCleared ? 'cleared' : ''} ${isCurrent ? 'current' : ''} ${!isUnlocked ? 'locked' : ''}`;
        tile.dataset.stage = String(s);
        tile.innerHTML = `
          <span class="st-num">${s}</span>
          <span class="st-stars">${isCleared ? '★'.repeat(rec.stars || 3) : isUnlocked ? '·' : '🔒'}</span>
        `;
        tile.addEventListener('click', () => {
          if (!isUnlocked) {
            soundFX.error();
            this.showToast(t(this.lang, 'toast_locked'));
            return;
          }
          soundFX.tap();
          this._closeModal('modal-stages');
          this._hideSplash();
          this.startStage(s);
        });
        this.el.stageGrid.appendChild(tile);
      }
    }
  }

  /* ==================== Modals: Daily Calendar ==================== */

  openDailyModal() {
    const today = new Date();
    this.calYear = today.getFullYear();
    this.calMonth = today.getMonth();
    this._renderCalendar();
    this._renderDailySavesList();
    this.el.modalDaily?.classList.remove('hidden');
  }

  _renderCalendar() {
    const todayKey = getTodayDateKey();
    const isTodayDone = this.stats.completedDailyDates.includes(todayKey);
    const todaySave = getDailySave(todayKey);

    if (this.el.btnPlayToday) {
      const btnKey = isTodayDone
        ? 'daily_replay_today'
        : todaySave
        ? 'daily_resume_today'
        : 'daily_play_today';
      this.el.btnPlayToday.textContent = t(this.lang, btnKey, { date: todayKey });
    }

    if (this.el.calMonthLabel) {
      this.el.calMonthLabel.textContent = t(this.lang, 'month_fmt', {
        year: this.calYear,
        month: this.calMonth + 1,
      });
    }

    if (this.el.calWeekdays) {
      const wds = t(this.lang, 'weekdays');
      this.el.calWeekdays.innerHTML = (Array.isArray(wds) ? wds : ['S', 'M', 'T', 'W', 'T', 'F', 'S'])
        .map((w) => `<span>${w}</span>`)
        .join('');
    }

    if (!this.el.calGrid) return;
    this.el.calGrid.innerHTML = '';

    const firstDay = new Date(this.calYear, this.calMonth, 1).getDay();
    const daysInMonth = new Date(this.calYear, this.calMonth + 1, 0).getDate();
    const saves = loadDailySaves();

    for (let i = 0; i < firstDay; i++) {
      const blank = document.createElement('span');
      blank.className = 'cal-cell cal-blank';
      this.el.calGrid.appendChild(blank);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${this.calYear}-${String(this.calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isFuture = dateKey > todayKey;
      const isToday = dateKey === todayKey;
      const isDone = this.stats.completedDailyDates.includes(dateKey);
      const isInProgress = Boolean(saves[dateKey] && !isDone);

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `cal-cell ${isToday ? 'today' : ''} ${isDone ? 'done' : ''} ${isInProgress ? 'in-progress' : ''} ${isFuture ? 'future' : ''}`;
      cell.disabled = isFuture;
      cell.dataset.date = dateKey;
      cell.innerHTML = `<span>${d}</span>${isDone ? '<i class="cal-dot">★</i>' : isInProgress ? '<i class="cal-dot">●</i>' : ''}`;

      cell.addEventListener('click', () => {
        if (isFuture) return;
        soundFX.tap();
        this._closeModal('modal-daily');
        this._hideSplash();
        this.startDaily(dateKey);
      });
      this.el.calGrid.appendChild(cell);
    }
  }

  _renderDailySavesList() {
    if (!this.el.dailySavesList) return;
    const saves = Object.values(loadDailySaves()).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    if (saves.length === 0) {
      this.el.dailySavesList.innerHTML = `<p class="empty-note">${t(this.lang, 'daily_no_saves')}</p>`;
      return;
    }

    this.el.dailySavesList.innerHTML = '';
    for (const item of saves.slice(0, 8)) {
      const isDone = this.stats.completedDailyDates.includes(item.dateKey);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'daily-save-row';
      row.dataset.date = item.dateKey;
      row.innerHTML = `
        <div>
          <strong>${item.dateKey}</strong>
          <span>${item.size}×${item.size} · ${formatTime(item.elapsedSec || 0)}</span>
        </div>
        <span class="ds-badge ${isDone ? 'done' : ''}">${t(this.lang, isDone ? 'daily_status_done' : 'daily_status_progress')}</span>
      `;
      row.addEventListener('click', () => {
        soundFX.tap();
        this._closeModal('modal-daily');
        this._hideSplash();
        this.startDaily(item.dateKey);
      });
      this.el.dailySavesList.appendChild(row);
    }
  }

  /* ==================== Modals: Free / Stats / Settings ==================== */

  openFreeModal() {
    this.el.freeSizeCards.forEach((c) =>
      c.classList.toggle('active', Number(c.dataset.size) === this.freeSize)
    );
    this.el.modalFree?.classList.remove('hidden');
  }

  openStatsModal() {
    this._renderStats();
    this.el.modalStats?.classList.remove('hidden');
  }

  _renderStats() {
    if (!this.el.statsGrid) return;
    const clearedStages = Object.keys(this.stats.clearedStages || {}).length;
    const cards = [
      { label: t(this.lang, 'stat_played'), val: this.stats.gamesPlayed || 0 },
      { label: t(this.lang, 'stat_won'), val: this.stats.gamesWon || 0 },
      {
        label: t(this.lang, 'stat_best_time'),
        val: this.stats.bestTimeSec != null ? formatTime(this.stats.bestTimeSec) : '--:--',
      },
      { label: t(this.lang, 'stat_streak'), val: this.stats.currentStreak || 0 },
      { label: t(this.lang, 'stat_best_streak'), val: this.stats.bestStreak || 0 },
      { label: t(this.lang, 'stat_stages_cleared'), val: `${clearedStages} / ${TOTAL_STAGES}` },
    ];
    this.el.statsGrid.innerHTML = cards
      .map(
        (c) => `
      <div class="stat-card">
        <span>${c.label}</span>
        <strong>${c.val}</strong>
      </div>`
      )
      .join('');
  }

  openSettingsModal() {
    this._updateSettingsUI();
    this.el.modalSettings?.classList.remove('hidden');
  }

  _updateSettingsUI() {
    if (this.el.toggleSound) this.el.toggleSound.checked = this.settings.soundEnabled !== false;
    if (this.el.toggleConflicts)
      this.el.toggleConflicts.checked = this.settings.highlightConflicts !== false;
    this.el.langBtns.forEach((b) => b.classList.toggle('active', b.dataset.lang === this.lang));
    this.el.themeBtns.forEach((b) =>
      b.classList.toggle('active', b.dataset.themeVal === (this.settings.theme || 'dark'))
    );
  }

  /* ==================== Theme / Sound / i18n / Helpers ==================== */

  _applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'light' ? '#eef8fa' : theme === 'sepia' ? '#f5efe4' : '#0c1926'
      );
    }
  }

  _applySoundSetting() {
    soundFX.setEnabled(this.settings.soundEnabled !== false);
  }

  _applyTranslations() {
    document.documentElement.lang = this.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(this.lang, key);
    });
  }

  _hideSplash() {
    this.splashVisible = false;
    if (!this.el.splash) return;
    this.el.splash.classList.add('fade-out');
    setTimeout(() => {
      if (this.el.splash?.classList.contains('fade-out')) {
        this.el.splash.classList.add('hidden');
      }
    }, 360);
  }

  _closeModal(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  showToast(msg) {
    if (!this.el.toast) return;
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast?.classList.add('hidden');
    }, 2200);
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new HashiApp();
});

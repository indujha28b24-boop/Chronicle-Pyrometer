import { GAME_STATES } from './config.js';
import { GameEngine } from './game.js';

const SETTINGS_KEY = 'chronicle_pyrometer_settings';

const DEFAULT_SETTINGS = {
  sfxEnabled: true,
  musicEnabled: true,
  volume: 80,
  reducedMotion: false,
  highContrast: false,
};

const LEVEL_LABELS = { 1: 'I', 2: 'II', 3: 'III', 4: 'FINAL' };

function getObjectiveText(levelNum, score, tutorialProgress) {
  if (levelNum === 1) {
    return `Objective: Align Kiln I with its target seal (${Math.round(tutorialProgress)}%)`;
  }
  if (levelNum === 2) {
    return `Objective: Regulate 3 split lanes — reach 300 pts for Chamber III (${score} / 300)`;
  }
  if (levelNum === 3) {
    return `Objective: Survive surges & fading ink [R] — reach 750 pts for Final (${score} / 750)`;
  }
  return `Objective: Seal the Grand Pyrometer — reach 1,200 pts (${score} / 1,200)`;
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getPerformanceRank(level, score) {
  if (level >= 4 || score >= 900) return 'Grand Pyrometer';
  if (level >= 3 || score >= 450) return 'Master Illuminator';
  if (level >= 2 || score >= 150) return 'Kiln Artisan';
  return 'Apprentice Scribe';
}

function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(100, parsed.volume))
          : 80,
      reducedMotion: Boolean(parsed.reducedMotion),
      highContrast: Boolean(parsed.highContrast),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors (private mode, quota exceeded, etc.)
  }
}

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const engine = new GameEngine(canvas);

  // HUD elements
  const hudScore = document.getElementById('hud-score');
  const hudBest = document.getElementById('hud-best');
  const hudTime = document.getElementById('hud-time');
  const hudLevel = document.getElementById('hud-level');
  const hudWater = document.getElementById('hud-water');
  const hudInk = document.getElementById('hud-ink');
  const hudObjective = document.getElementById('hud-objective');
  const hudHeatFill = document.getElementById('hud-heat-fill');
  const hudHeatValue = document.getElementById('hud-heat-value');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');

  // Menu elements
  const menuBestScore = document.getElementById('menu-best-score');

  // Overlays
  const overlayMenu = document.getElementById('overlay-menu');
  const overlayLevels = document.getElementById('overlay-levels');
  const overlayInstructions = document.getElementById('overlay-instructions');
  const overlaySettings = document.getElementById('overlay-settings');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameOver = document.getElementById('overlay-gameover');

  // Final stats
  const gameoverEyebrow = document.getElementById('gameover-eyebrow');
  const gameoverTitle = document.getElementById('gameover-title');
  const finalScore = document.getElementById('final-score');
  const finalBest = document.getElementById('final-best');
  const finalTime = document.getElementById('final-time');
  const finalRank = document.getElementById('final-rank');

  // Settings controls
  const inputSfx = document.getElementById('setting-sfx');
  const inputMusic = document.getElementById('setting-music');
  const inputVolume = document.getElementById('setting-volume');
  const volumeValue = document.getElementById('setting-volume-value');
  const inputReducedMotion = document.getElementById('setting-reduced-motion');
  const inputHighContrast = document.getElementById('setting-high-contrast');
  const btnResetBest = document.getElementById('btn-reset-best');

  // Navigation sub-view state: null | 'levels' | 'instructions' | 'settings'
  let activeSubView = null;
  let resetConfirmTimer = null;
  let latestSnapshot = engine.stateManager.getSnapshot();
  const hudCache = {};

  function setTextCached(key, el, value) {
    if (hudCache[key] !== value) {
      hudCache[key] = value;
      el.textContent = value;
    }
  }

  function setColorCached(key, el, color) {
    if (hudCache[key] !== color) {
      hudCache[key] = color;
      el.style.color = color;
    }
  }

  const settings = loadSettings();

  function applySettings() {
    engine.sound.setSettings({
      sfxEnabled: settings.sfxEnabled,
      musicEnabled: settings.musicEnabled,
      volume: settings.volume / 100,
    });
    engine.setDisplaySettings({
      reducedMotion: settings.reducedMotion,
      highContrast: settings.highContrast,
    });
    document.body.classList.toggle('reduced-motion', settings.reducedMotion);

    inputSfx.checked = settings.sfxEnabled;
    inputMusic.checked = settings.musicEnabled;
    inputVolume.value = String(settings.volume);
    volumeValue.textContent = `${settings.volume}%`;
    inputReducedMotion.checked = settings.reducedMotion;
    inputHighContrast.checked = settings.highContrast;

    const muted = !settings.sfxEnabled && !settings.musicEnabled;
    btnMute.textContent = muted ? '✕' : '♪';
    btnMute.setAttribute('aria-pressed', String(muted));
    btnMute.title = muted ? 'Unmute Sound' : 'Mute Sound';
    saveSettings(settings);
  }

  function syncOverlays(snap) {
    const isPlaying = snap.state === GAME_STATES.PLAYING;
    const isPaused = snap.state === GAME_STATES.PAUSED;
    const isMenu = snap.state === GAME_STATES.MENU;
    const isGameOver = snap.state === GAME_STATES.GAME_OVER;

    const showLevels = activeSubView === 'levels' && (isMenu || isGameOver);
    const showInstructions = activeSubView === 'instructions' && isMenu;
    const showSettings = activeSubView === 'settings' && (isMenu || isPaused);

    overlayMenu.classList.toggle('overlay--visible', isMenu && !activeSubView);
    overlayLevels.classList.toggle('overlay--visible', showLevels);
    overlayInstructions.classList.toggle('overlay--visible', showInstructions);
    overlaySettings.classList.toggle('overlay--visible', showSettings);
    overlayPause.classList.toggle('overlay--visible', isPaused && !showSettings);
    overlayGameOver.classList.toggle('overlay--visible', isGameOver && !showLevels);

    const btnLevelsBack = document.getElementById('btn-levels-back');
    if (btnLevelsBack) {
      btnLevelsBack.textContent = isGameOver ? 'Back to Results' : 'Back to Menu';
    }

    btnPause.disabled = !(isPlaying || isPaused) || showSettings;
    btnPause.textContent = isPaused ? 'Resume' : 'Pause';
  }

  function clearResetConfirm() {
    if (resetConfirmTimer) {
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = null;
    }
    btnResetBest.textContent = 'Reset Best';
    btnResetBest.classList.remove('btn--danger-confirm');
  }

  function openSubView(view) {
    engine.sound.playUiClick();
    activeSubView = view;
    clearResetConfirm();
    syncOverlays(latestSnapshot);
  }

  function closeSubView() {
    engine.sound.playUiClick();
    activeSubView = null;
    clearResetConfirm();
    syncOverlays(latestSnapshot);
  }

  // Apply initial settings
  applySettings();

  // Sync UI with game state (DOM updates only on value change)
  engine.stateManager.subscribe((snap) => {
    latestSnapshot = snap;
    const levelNum = engine.level ?? 1;
    const waterPct = Math.round(engine.waterLevel ?? 0);
    const inkPct = Math.round(engine.inkClarity ?? 100);
    const heatDeg = Math.round(snap.heat);

    setTextCached('score', hudScore, String(snap.score));
    setTextCached('best', hudBest, String(snap.bestScore));
    setTextCached('menuBest', menuBestScore, String(snap.bestScore));
    setTextCached('time', hudTime, formatTime(snap.elapsedTime));
    setTextCached('level', hudLevel, LEVEL_LABELS[levelNum] ?? String(levelNum));
    setTextCached('water', hudWater, `${waterPct}%`);
    setTextCached('ink', hudInk, `${inkPct}%`);
    setTextCached(
      'objective',
      hudObjective,
      getObjectiveText(levelNum, snap.score, engine.tutorialProgress ?? 0)
    );
    setTextCached('heatText', hudHeatValue, `${heatDeg}°`);

    setColorCached('waterColor', hudWater, waterPct >= 70 ? '#8f2419' : '');
    setColorCached('inkColor', hudInk, inkPct < 35 ? '#8f2419' : '');
    setColorCached('heatColor', hudHeatValue, heatDeg >= 75 ? '#8f2419' : '');

    const heatWidth = `${Math.round(snap.heat)}%`;
    if (hudCache.heatWidth !== heatWidth) {
      hudCache.heatWidth = heatWidth;
      hudHeatFill.style.width = heatWidth;
    }

    if (snap.state === GAME_STATES.PLAYING && activeSubView !== null) {
      activeSubView = null;
    }

    syncOverlays(snap);

    if (snap.state === GAME_STATES.GAME_OVER) {
      if (engine.victory) {
        gameoverEyebrow.textContent = 'Grand Manuscript Sealed';
        gameoverTitle.textContent = 'Victory!';
      } else {
        gameoverEyebrow.textContent = 'Run Complete';
        gameoverTitle.textContent = 'Game Over';
      }
      finalScore.textContent = String(snap.score);
      finalBest.textContent = String(snap.bestScore);
      finalTime.textContent = formatTime(snap.elapsedTime);
      finalRank.textContent = engine.gameOverReason
        ? `${engine.gameOverReason} • Chamber ${LEVEL_LABELS[levelNum] ?? levelNum} (${getPerformanceRank(levelNum, snap.score)})`
        : `Chamber ${LEVEL_LABELS[levelNum] ?? levelNum} • ${getPerformanceRank(levelNum, snap.score)}`;
    }
  });

  // Escape closes open sub-menus cleanly before InputManager toggles pause
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.code === 'Escape' && activeSubView !== null) {
        event.stopImmediatePropagation();
        event.preventDefault();
        closeSubView();
      }
    },
    { capture: true }
  );

  // Main menu buttons
  document.getElementById('btn-start').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.startLevel(1);
  });
  document.getElementById('btn-open-levels').addEventListener('click', () => {
    openSubView('levels');
  });
  document.getElementById('btn-open-instructions').addEventListener('click', () => {
    openSubView('instructions');
  });
  document.getElementById('btn-open-settings').addEventListener('click', () => {
    openSubView('settings');
  });

  // Level selection cards
  document.querySelectorAll('.chamber-card[data-level]').forEach((card) => {
    card.addEventListener('click', () => {
      const level = Number.parseInt(card.getAttribute('data-level') ?? '1', 10);
      engine.sound.playUiClick();
      activeSubView = null;
      engine.startLevel(level);
    });
  });
  document.getElementById('btn-levels-back').addEventListener('click', closeSubView);

  // Instructions buttons
  document.getElementById('btn-instructions-back').addEventListener('click', closeSubView);
  document.getElementById('btn-instructions-start').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.startLevel(1);
  });

  // Settings controls
  inputSfx.addEventListener('change', () => {
    settings.sfxEnabled = inputSfx.checked;
    applySettings();
    if (settings.sfxEnabled) engine.sound.playUiClick();
  });
  inputMusic.addEventListener('change', () => {
    settings.musicEnabled = inputMusic.checked;
    applySettings();
    engine.sound.playUiClick();
  });
  inputVolume.addEventListener('input', () => {
    settings.volume = Number.parseInt(inputVolume.value, 10);
    applySettings();
  });
  inputReducedMotion.addEventListener('change', () => {
    settings.reducedMotion = inputReducedMotion.checked;
    applySettings();
    engine.sound.playUiClick();
  });
  inputHighContrast.addEventListener('change', () => {
    settings.highContrast = inputHighContrast.checked;
    applySettings();
    engine.sound.playUiClick();
  });
  btnResetBest.addEventListener('click', () => {
    if (!resetConfirmTimer) {
      engine.sound.playUiClick();
      btnResetBest.textContent = 'Confirm Reset';
      btnResetBest.classList.add('btn--danger-confirm');
      resetConfirmTimer = window.setTimeout(clearResetConfirm, 3500);
      return;
    }
    engine.stateManager.resetBestScore();
    engine.sound.playUiClick();
    clearResetConfirm();
  });
  document.getElementById('btn-settings-back').addEventListener('click', closeSubView);

  // HUD quick mute & pause
  btnMute.addEventListener('click', () => {
    const currentlyMuted = !settings.sfxEnabled && !settings.musicEnabled;
    if (currentlyMuted) {
      settings.sfxEnabled = true;
      settings.musicEnabled = true;
    } else {
      settings.sfxEnabled = false;
      settings.musicEnabled = false;
    }
    applySettings();
    if (currentlyMuted) engine.sound.playUiClick();
  });
  btnPause.addEventListener('click', () => {
    engine.sound.playUiClick();
    engine.togglePause();
  });

  // Pause overlay buttons
  document.getElementById('btn-resume').addEventListener('click', () => {
    engine.sound.playUiClick();
    engine.togglePause();
  });
  document.getElementById('btn-restart-chamber').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.startLevel(engine.level ?? 1);
  });
  document.getElementById('btn-pause-settings').addEventListener('click', () => {
    openSubView('settings');
  });
  document.getElementById('btn-restart-pause').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.startLevel(1);
  });
  document.getElementById('btn-menu-pause').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.returnToMenu();
  });

  // Game Over / Victory overlay buttons
  document.getElementById('btn-retry-chamber').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.startLevel(engine.level ?? 1);
  });
  document.getElementById('btn-restart').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.startLevel(1);
  });
  document.getElementById('btn-gameover-levels').addEventListener('click', () => {
    openSubView('levels');
  });
  document.getElementById('btn-menu').addEventListener('click', () => {
    engine.sound.playUiClick();
    activeSubView = null;
    engine.returnToMenu();
  });

  engine.init();
}

bootstrap();

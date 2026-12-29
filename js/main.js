import { GAME_STATES } from './config.js';
import { GameEngine } from './game.js';

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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

  // Overlays
  const overlayMenu = document.getElementById('overlay-menu');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameOver = document.getElementById('overlay-gameover');

  // Final stats
  const finalScore = document.getElementById('final-score');
  const finalBest = document.getElementById('final-best');
  const finalTime = document.getElementById('final-time');
  const finalRank = document.getElementById('final-rank');

  const LEVEL_LABELS = { 1: 'I', 2: 'II', 3: 'III', 4: 'FINAL' };
  const LEVEL_OBJECTIVES = {
    1: 'Objective: Align Kiln I with its target seal to advance',
    2: 'Objective: Regulate all 3 split lanes & drain rising water (300 pts for III)',
    3: 'Objective: Survive rapid shifts, fading ink [R], and surges (750 pts for Final)',
    4: 'Objective: Master the Grand Pyrometer & keep all fragile cores intact',
  };

  function getPerformanceRank(level, score) {
    if (level >= 4 || score >= 900) return 'Grand Pyrometer';
    if (level >= 3 || score >= 450) return 'Master Illuminator';
    if (level >= 2 || score >= 150) return 'Kiln Artisan';
    return 'Apprentice Scribe';
  }

  // Sync UI with game state
  engine.stateManager.subscribe((snap) => {
    const levelNum = engine.level ?? 1;
    hudScore.textContent = String(snap.score);
    hudBest.textContent = String(snap.bestScore);
    hudTime.textContent = formatTime(snap.elapsedTime);
    hudLevel.textContent = LEVEL_LABELS[levelNum] ?? String(levelNum);
    hudWater.textContent = `${Math.round(engine.waterLevel ?? 0)}%`;
    hudInk.textContent = `${Math.round(engine.inkClarity ?? 100)}%`;
    hudObjective.textContent = LEVEL_OBJECTIVES[levelNum] ?? LEVEL_OBJECTIVES[1];
    hudHeatFill.style.width = `${snap.heat}%`;
    hudHeatValue.textContent = `${Math.round(snap.heat)}°`;

    const isPlaying = snap.state === GAME_STATES.PLAYING;
    const isPaused = snap.state === GAME_STATES.PAUSED;
    const isMenu = snap.state === GAME_STATES.MENU;
    const isGameOver = snap.state === GAME_STATES.GAME_OVER;

    overlayMenu.classList.toggle('overlay--visible', isMenu);
    overlayPause.classList.toggle('overlay--visible', isPaused);
    overlayGameOver.classList.toggle('overlay--visible', isGameOver);

    btnPause.disabled = !(isPlaying || isPaused);
    btnPause.textContent = isPaused ? 'Resume' : 'Pause';

    if (isGameOver) {
      const titleEl = overlayGameOver.querySelector('.panel__title');
      const eyebrowEl = overlayGameOver.querySelector('.panel__eyebrow');
      if (engine.victory) {
        if (eyebrowEl) eyebrowEl.textContent = 'Grand Manuscript Sealed';
        if (titleEl) titleEl.textContent = 'Victory!';
      } else {
        if (eyebrowEl) eyebrowEl.textContent = 'Run Complete';
        if (titleEl) titleEl.textContent = 'Game Over';
      }
      finalScore.textContent = String(snap.score);
      finalBest.textContent = String(snap.bestScore);
      finalTime.textContent = formatTime(snap.elapsedTime);
      finalRank.textContent = `Chamber ${LEVEL_LABELS[levelNum] ?? levelNum} • ${getPerformanceRank(levelNum, snap.score)}`;
    }
  });

  // Button bindings
  document.getElementById('btn-start').addEventListener('click', () => {
    engine.startGame();
  });
  document.getElementById('btn-pause').addEventListener('click', () => {
    engine.togglePause();
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    engine.togglePause();
  });
  document.getElementById('btn-restart-pause').addEventListener('click', () => {
    engine.startGame();
  });
  document.getElementById('btn-menu-pause').addEventListener('click', () => {
    engine.returnToMenu();
  });
  document.getElementById('btn-restart').addEventListener('click', () => {
    engine.startGame();
  });
  document.getElementById('btn-menu').addEventListener('click', () => {
    engine.returnToMenu();
  });

  engine.init();
}

bootstrap();

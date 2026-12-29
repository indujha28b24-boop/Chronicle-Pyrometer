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

  // Sync UI with game state
  engine.stateManager.subscribe((snap) => {
    hudScore.textContent = String(snap.score);
    hudBest.textContent = String(snap.bestScore);
    hudTime.textContent = formatTime(snap.elapsedTime);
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
      finalScore.textContent = String(snap.score);
      finalBest.textContent = String(snap.bestScore);
      finalTime.textContent = formatTime(snap.elapsedTime);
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

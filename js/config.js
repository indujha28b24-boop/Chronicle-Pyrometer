/**
 * Centralized game configuration and constants.
 */
export const GAME_CONFIG = {
  // Virtual coordinate space (16:9). Renderer scales cleanly to any viewport.
  WORLD_WIDTH: 960,
  WORLD_HEIGHT: 540,

  // Timing
  MAX_DELTA_TIME: 0.05, // Clamp dt (seconds) to avoid tunneling on tab switch

  // Player defaults
  PLAYER_RADIUS: 18,
  PLAYER_SPEED: 300,

  // Pyrometer / heat settings
  MAX_HEAT: 100,
  HEAT_DECAY_PER_SEC: 4.5,
  HEAT_PULSE_AMOUNT: 22,
  OVERHEAT_THRESHOLD: 100,

  // Storage
  HIGH_SCORE_KEY: 'chronicle_pyrometer_high_score',

  // Palette
  COLORS: {
    bgTop: '#10141f',
    bgBottom: '#080a10',
    gridLine: 'rgba(255, 255, 255, 0.045)',
    border: 'rgba(255, 122, 51, 0.22)',
    playerCore: '#ff8a42',
    playerGlow: 'rgba(255, 122, 51, 0.35)',
    playerOutline: '#ffd5b8',
    ember: '#ffb347',
    textMuted: 'rgba(243, 245, 249, 0.45)',
  },
};

export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
});

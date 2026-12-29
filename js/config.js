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

  // Illuminated Manuscript Palette
  COLORS: {
    deskBg: '#19120c',
    parchmentLight: '#f6ebd1',
    parchmentMid: '#ebd9b4',
    parchmentEdge: '#cbb07c',
    inkFaint: 'rgba(92, 67, 44, 0.14)',
    inkMedium: 'rgba(72, 48, 26, 0.38)',
    inkDark: '#2b1d12',
    rubric: '#8f2419',
    lapis: '#1f3c6b',
    goldBright: '#f4d27a',
    goldMid: '#c89b3c',
    goldDeep: '#8c641f',
    playerCore: '#a82e21',
    playerGlow: 'rgba(224, 141, 46, 0.42)',
    playerOutline: '#f4d27a',
    ember: '#d98a2b',
  },
};

export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
});

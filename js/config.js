/**
 * Centralized game configuration and constants.
 */
export const FILAMENT_COLORS = Object.freeze([
  { id: 'vermilion', name: 'Vermilion', hex: '#b82924', glow: 'rgba(184, 41, 36, 0.45)' },
  { id: 'gold', name: 'Gold', hex: '#d99b26', glow: 'rgba(217, 155, 38, 0.48)' },
  { id: 'lapis', name: 'Lapis', hex: '#1f4f8c', glow: 'rgba(31, 79, 140, 0.45)' },
  { id: 'verdigris', name: 'Verdigris', hex: '#2a7b5c', glow: 'rgba(42, 123, 92, 0.45)' },
]);

export const GAME_CONFIG = {
  // Virtual coordinate space (16:9). Renderer scales cleanly to any viewport.
  WORLD_WIDTH: 960,
  WORLD_HEIGHT: 540,

  // Timing
  MAX_DELTA_TIME: 0.05, // Clamp dt (seconds) to avoid tunneling on tab switch

  // Kiln zone & pyrometer settings
  MAX_HEAT: 100,
  OVERHEAT_THRESHOLD: 100,
  HEAT_RISE_PER_MISMATCH: 4.2,
  HEAT_COOL_WHEN_ALIGNED: 6.5,
  PULSE_COOL_AMOUNT: 14,
  SCORE_PER_ALIGNED_ZONE: 3.5,
  SCORE_ALL_ALIGNED_BONUS: 8,
  TARGET_SHIFT_MIN: 4.5,
  TARGET_SHIFT_MAX: 8.2,

  // Layout of the 3 kiln zones in virtual space with individual target ranges (°C) and core max limits
  ZONE_POSITIONS: [
    { label: 'Zone I', key: '1', x: 210, y: 270, sealX: 210, sealY: 132, targetMin: 420, targetMax: 520, initialTemp: 470, maxTemp: 720 },
    { label: 'Zone II', key: '2', x: 480, y: 378, sealX: 480, sealY: 120, targetMin: 560, targetMax: 660, initialTemp: 610, maxTemp: 820 },
    { label: 'Zone III', key: '3', x: 750, y: 270, sealX: 750, sealY: 132, targetMin: 340, targetMax: 440, initialTemp: 390, maxTemp: 640 },
  ],
  ZONE_TEMP_MIN: 200,
  ZONE_TEMP_MAX: 900,
  ZONE_DRIFT_RATE: 32,       // °C/sec when mismatched
  ZONE_REGULATE_RATE: 58,    // °C/sec pull toward target midpoint when matched
  CORE_MELT_RATE: 22,        // Integrity % lost per second when temp >= maxTemp
  CORE_RECOVER_RATE: 4,      // Integrity % recovered per second when safely in range
  CORE_WARNING_RATIO: 0.85,  // Fraction of maxTemp where danger warnings begin

  // Rising water settings (0 = empty at bottom, 100 = flooded up to upper seals)
  WATER_MIN_LEVEL: 0,
  WATER_MAX_LEVEL: 100,
  WATER_BASE_RISE_RATE: 1.4,     // % per second when not stabilized
  WATER_ALIGNED_DRAIN_RATE: 3.0, // % drained per second when all zones are aligned
  WATER_PARTIAL_DRAIN_RATE: 1.8, // % drained per second when all accessible zones are aligned
  WATER_MATCH_RELIEF: 4,         // % boiled off on each fresh filament match
  WATER_SURGE_INTERVAL: 10,      // Automatic surge every 10 seconds
  WATER_SURGE_AMOUNT: 18,        // % added per automatic surge in Level 2
  WATER_VENT_AMOUNT: 15,         // % drained by emergency steam vent when dials are submerged
  WATER_TOP_Y: 220,              // Highest water Y coordinate in virtual world
  WATER_BOTTOM_Y: 516,           // Empty water Y coordinate near bottom border

  // Fading manuscript ink settings (0 = faded, 100 = crisp)
  INK_FADE_RATE: 3.4,            // % lost per second
  INK_HEAT_FADE_BONUS: 2.2,      // Extra %/s lost when heat >= 65%
  INK_RESTORE_AMOUNT: 42,        // % restored when pressing R to re-ink
  INK_LOW_THRESHOLD: 35,         // % where low-ink warning displays
  SEAL_RADIUS: 34,
  NODE_RADIUS: 42,
  CENTER_X: 480,
  CENTER_Y: 256,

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
    ember: '#d98a2b',
  },
};

export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
});

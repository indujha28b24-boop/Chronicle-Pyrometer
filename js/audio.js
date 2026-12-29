/**
 * Lightweight Web Audio synthesizer for original illuminated-manuscript
 * sound effects and gentle ambient background music.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.step = 0;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.volume = 0.8;
    this.musicPaused = false;
    this.musicShouldPlay = false;
  }

  get muted() {
    return !this.sfxEnabled && !this.musicEnabled;
  }

  setSettings({ sfxEnabled, musicEnabled, volume } = {}) {
    if (typeof sfxEnabled === 'boolean') this.sfxEnabled = sfxEnabled;
    if (typeof musicEnabled === 'boolean') this.musicEnabled = musicEnabled;
    if (typeof volume === 'number' && Number.isFinite(volume)) {
      this.volume = Math.max(0, Math.min(1, volume));
    }

    if (!this.musicEnabled) {
      this.stopMusic();
    } else if (this.musicPaused === false && this.musicShouldPlay) {
      this.startMusic();
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  startMusic() {
    this.musicShouldPlay = true;
    this.musicPaused = false;
    this.unlock();
    if (this.musicTimer || !this.ctx || !this.musicEnabled) return;

    // Gentle D-Dorian medieval harp progression
    const notes = [293.66, 349.23, 440.0, 392.0, 329.63, 293.66, 261.63, 329.63];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || this.musicPaused || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const freq = notes[this.step % notes.length];
      this.step += 1;
      this.#playTone(freq, 0.9, 'triangle', 0.035, null, 'music');
    }, 850);
  }

  setMusicPaused(paused) {
    this.musicPaused = Boolean(paused);
  }

  stopMusic() {
    this.musicShouldPlay = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playUiClick() {
    this.unlock();
    this.#playTone(620, 0.055, 'sine', 0.04, 740, 'sfx');
  }

  playRotate() {
    this.unlock();
    this.#playTone(520, 0.08, 'sine', 0.06, 620, 'sfx');
  }

  playAlign() {
    this.unlock();
    this.#playTone(587.33, 0.14, 'triangle', 0.09, null, 'sfx');
    setTimeout(() => this.#playTone(880.0, 0.22, 'triangle', 0.09, null, 'sfx'), 70);
  }

  playLocked() {
    this.unlock();
    this.#playTone(165, 0.14, 'sawtooth', 0.05, 110, 'sfx');
  }

  playReInk() {
    this.unlock();
    this.#playTone(392, 0.12, 'sine', 0.06, 587, 'sfx');
  }

  playSurge() {
    this.unlock();
    this.#playTone(210, 0.35, 'sine', 0.07, 130, 'sfx');
  }

  playLevelUp() {
    this.unlock();
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      setTimeout(() => this.#playTone(f, 0.28, 'triangle', 0.09, null, 'sfx'), i * 95);
    });
  }

  playGameOver() {
    this.unlock();
    [330, 293.66, 220].forEach((f, i) => {
      setTimeout(() => this.#playTone(f, 0.36, 'sawtooth', 0.06, null, 'sfx'), i * 140);
    });
  }

  #playTone(freq, duration, type = 'sine', baseVolume = 0.06, endFreq = null, channel = 'sfx') {
    if (channel === 'sfx' && !this.sfxEnabled) return;
    if (channel === 'music' && !this.musicEnabled) return;
    const volume = baseVolume * this.volume;
    if (volume <= 0.0005 || !this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}

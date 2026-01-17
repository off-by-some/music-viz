import { VISUALIZATION_CONFIG } from '../config.js';
import { findKickIndex, deterministicRandom } from '../utils.js';
import { AudioSystem } from '../audio.js';
import { BackgroundManager } from '../background.js';

export interface SpectralFeatures {
  readonly rms: number;
  readonly centroid: number;
  readonly rolloff: number;
  readonly flux: number;
  readonly chroma: readonly number[];
  readonly zcr: number;
  readonly time?: number;
}

export const DEFAULT_FEATURES: SpectralFeatures = {
  rms: 0.5,
  centroid: 0.5,
  rolloff: 0.5,
  flux: 0,
  chroma: new Array(12).fill(0),
  zcr: 0
};

export interface FrequencyBands {
  readonly bass: number;
  readonly mids: number;
  readonly highs: number;
}

export interface VisualizationState {
  readonly centerX: number;
  readonly centerY: number;
  readonly baseRadius: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly rotation: number;
  readonly shakeAmount: number;
  readonly pulse: number;
  readonly avgEnergy: number;
  readonly brightnessShift: number;
  readonly rmsScale: number;
  readonly currentTime: number;
  readonly features: SpectralFeatures;
}

/**
 * Base class for all visualization renderers.
 * 
 * Handles common functionality including:
 * - Audio data processing and frequency band analysis
 * - Energy smoothing and state management
 * - Beat detection and visual effects (shake, pulse)
 * - Caching infrastructure
 * - Canvas setup and context management
 * 
 * Subclasses should implement `renderVisualization()` to define
 * the specific rendering logic for their visualization type.
 */
export abstract class BaseVisualizationRenderer {
  protected readonly canvas: HTMLCanvasElement;
  protected readonly ctx: CanvasRenderingContext2D;
  protected readonly audioSystem: AudioSystem;
  
  protected kickTimes: readonly number[] = [];
  protected spectralData: readonly SpectralFeatures[] = [];
  protected nextKickIndex: number = 0;
  protected currentFeatureIndex: number = 0;
  protected shakeAmount: number = 0;
  protected pulse: number = 0;
  protected rotation: number = 0;
  protected cachedAvgEnergy: number = 0;
  
  protected smoothedBassEnergy: number = 0;
  protected smoothedMidsEnergy: number = 0;
  protected smoothedHighsEnergy: number = 0;
  
  protected frameIndex: number = 0;
  protected isRecording: boolean = false;
  
  protected readonly colorCache: Map<number, string> = new Map();
  protected readonly shadowColorCache: Map<number, string> = new Map();
  protected cacheCleanupCounter: number = 0;

  constructor(canvas: HTMLCanvasElement, audioSystem: AudioSystem) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D rendering context from canvas');
    }
    this.ctx = context;
    this.audioSystem = audioSystem;
  }

  /**
   * Set the kick times array for beat detection.
   */
  setKickTimes(kickTimes: readonly number[]): void {
    this.kickTimes = kickTimes;
    this.nextKickIndex = 0;
  }

  /**
   * Set the spectral features data array.
   */
  setSpectralData(spectralData: readonly SpectralFeatures[]): void {
    this.spectralData = spectralData;
    this.currentFeatureIndex = 0;
  }

  /**
   * Reset all visualization state to initial values.
   */
  reset(): void {
    this.nextKickIndex = 0;
    this.currentFeatureIndex = 0;
    this.shakeAmount = 0;
    this.pulse = 0;
    this.rotation = 0;
    this.frameIndex = 0;
  }

  /**
   * Initialize or clear all caches.
   */
  initializeCaches(): void {
    this.colorCache.clear();
    this.shadowColorCache.clear();
    this.cacheCleanupCounter = 0;
  }

  /**
   * Main render method that orchestrates the rendering pipeline.
   * 
   * Subclasses should not override this; instead override `renderVisualization().
   */
  render(backgroundManager: BackgroundManager, trackName: string): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (this.isRecording || backgroundManager.adjusting) {
      backgroundManager.draw(this.ctx);
      
      this.ctx.save();
      this.ctx.fillStyle = 'white';
      this.ctx.font = 'bold 96px -apple-system, BlinkMacSystemFont, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.shadowColor = 'rgba(138, 43, 226, 0.5)';
      this.ctx.shadowBlur = 40;
      this.ctx.fillText(trackName || 'AUDIO VISUALIZER', this.canvas.width / 2, 160);
      this.ctx.restore();
    }

    if (backgroundManager.adjusting) {
      return;
    }

    if (!this.isRecording && !this.audioSystem.isPlaying) {
      return;
    }

    const dataArray = this.audioSystem.getFrequencyData();
    if (!dataArray) {
      return;
    }

    const state = this.processAudioData(dataArray);
    const currentTime = this.audioSystem.getCurrentTime();
    this.updateBeatEffects(currentTime);
    this.updateRotation();
    
    const visualizationState = this.buildVisualizationState(state, dataArray);
    
    this.renderVisualization(visualizationState, state);
    
    this.cleanupCaches();
    
    if (this.isRecording) {
      this.frameIndex++;
    }
  }

  /**
   * Process audio frequency data and calculate energy bands.
   * 
   * @param dataArray - Frequency data array from audio analyser
   * @returns Processed frequency bands and current features
   */
  protected processAudioData(dataArray: Uint8Array): FrequencyBands & { features: SpectralFeatures } {
    const nyquist = this.audioSystem.getSampleRate() / 2;
    const bufferLength = this.audioSystem.bufferLength;
    if (bufferLength === 0) {
      return { bass: 0, mids: 0, highs: 0, features: DEFAULT_FEATURES };
    }
    
    const binWidth = nyquist / bufferLength;
    const bassEnd = Math.floor(VISUALIZATION_CONFIG.BASS_CUTOFF_HZ / binWidth);
    const midsEnd = Math.floor(VISUALIZATION_CONFIG.MIDS_CUTOFF_HZ / binWidth);
    
    let bassEnergy = 0;
    let midsEnergy = 0;
    let highsEnergy = 0;
    
    for (let i = 0; i < bassEnd; i++) {
      bassEnergy += dataArray[i];
    }
    bassEnergy /= bassEnd;
    
    for (let i = bassEnd; i < midsEnd; i++) {
      midsEnergy += dataArray[i];
    }
    midsEnergy /= (midsEnd - bassEnd);
    
    for (let i = midsEnd; i < Math.min(bufferLength, midsEnd + 200); i++) {
      highsEnergy += dataArray[i];
    }
    highsEnergy /= Math.min(200, bufferLength - midsEnd);
    
    bassEnergy /= 255;
    midsEnergy /= 255;
    highsEnergy /= 255;

    this.updateSmoothedEnergy(bassEnergy, midsEnergy, highsEnergy);

    const currentTime = this.audioSystem.getCurrentTime();
    const features = this.getCurrentFeatures(currentTime);

    return {
      bass: bassEnergy,
      mids: midsEnergy,
      highs: highsEnergy,
      features
    };
  }

  /**
   * Update smoothed energy values with fast decay.
   */
  protected updateSmoothedEnergy(bassEnergy: number, midsEnergy: number, highsEnergy: number): void {
    const fastDecayFactor = VISUALIZATION_CONFIG.FAST_DECAY_FACTOR;

    if (bassEnergy > this.smoothedBassEnergy) {
      this.smoothedBassEnergy = bassEnergy;
    } else {
      this.smoothedBassEnergy = this.smoothedBassEnergy * (1 - fastDecayFactor) + bassEnergy * fastDecayFactor;
    }

    if (midsEnergy > this.smoothedMidsEnergy) {
      this.smoothedMidsEnergy = midsEnergy;
    } else {
      this.smoothedMidsEnergy = this.smoothedMidsEnergy * (1 - fastDecayFactor) + midsEnergy * fastDecayFactor;
    }

    if (highsEnergy > this.smoothedHighsEnergy) {
      this.smoothedHighsEnergy = highsEnergy;
    } else {
      this.smoothedHighsEnergy = this.smoothedHighsEnergy * (1 - fastDecayFactor) + highsEnergy * fastDecayFactor;
    }
  }

  /**
   * Get current spectral features based on playback time.
   */
  protected getCurrentFeatures(currentTime: number): SpectralFeatures {
    if (this.spectralData.length > 0) {
      this.currentFeatureIndex = Math.min(this.currentFeatureIndex, this.spectralData.length - 1);
      while (this.currentFeatureIndex < this.spectralData.length - 1 &&
             this.spectralData[this.currentFeatureIndex + 1].time !== undefined &&
             this.spectralData[this.currentFeatureIndex + 1].time! <= currentTime) {
        this.currentFeatureIndex++;
      }
    }

    return this.spectralData[this.currentFeatureIndex] || DEFAULT_FEATURES;
  }

  /**
   * Update beat detection effects (shake and pulse).
   */
  protected updateBeatEffects(currentTime: number): void {
    const targetKickIndex = this.kickTimes.length > 0 ? findKickIndex(this.kickTimes, currentTime) : -1;
    if (targetKickIndex > this.nextKickIndex) {
      this.shakeAmount = 16;
      this.pulse = 50;
      this.nextKickIndex = targetKickIndex;
    }

    const features = this.getCurrentFeatures(currentTime);
    if (features.flux > VISUALIZATION_CONFIG.ENERGY_SMOOTHING_FACTOR) {
      this.shakeAmount = Math.max(this.shakeAmount, features.flux * 5);
    }

    this.shakeAmount *= VISUALIZATION_CONFIG.SHAKE_DECAY;
    this.pulse *= VISUALIZATION_CONFIG.PULSE_DECAY;
  }

  /**
   * Update rotation value for animated effects.
   */
  protected updateRotation(): void {
    this.rotation += 0.2;
  }

  /**
   * Build the complete visualization state object.
   */
  protected buildVisualizationState(
    frequencyData: FrequencyBands & { features: SpectralFeatures },
    dataArray: Uint8Array
  ): VisualizationState {
    const currentTime = this.audioSystem.getCurrentTime();

    let offsetX: number;
    let offsetY: number;
    if (this.isRecording) {
      const seed1 = this.frameIndex * 0.1 + this.shakeAmount;
      const seed2 = this.frameIndex * 0.1 + this.shakeAmount + 1000;
      offsetX = (deterministicRandom(seed1) - 0.5) * this.shakeAmount;
      offsetY = (deterministicRandom(seed2) - 0.5) * this.shakeAmount;
    } else {
      offsetX = (Math.random() - 0.5) * this.shakeAmount;
      offsetY = (Math.random() - 0.5) * this.shakeAmount;
    }

    const rmsScale = VISUALIZATION_CONFIG.RMS_BASE_SCALE + frequencyData.features.rms * VISUALIZATION_CONFIG.RMS_SCALE_FACTOR;
    const centerX = this.canvas.width / 2 + offsetX;
    const centerY = this.canvas.height / 2 + offsetY;
    const baseRadius = (320 + this.pulse) * rmsScale;

    let totalEnergy = 0;
    const sampleSize = 32;
    for (let i = 0; i < sampleSize; i++) {
      totalEnergy += dataArray[i];
    }
    const instantAvgEnergy = totalEnergy / sampleSize / 255;
    this.cachedAvgEnergy = this.cachedAvgEnergy * (1 - VISUALIZATION_CONFIG.ENERGY_SMOOTHING_FACTOR) + instantAvgEnergy * VISUALIZATION_CONFIG.ENERGY_SMOOTHING_FACTOR;
    const avgEnergy = this.cachedAvgEnergy;

    const brightnessShift = (frequencyData.features.centroid - 0.5) * VISUALIZATION_CONFIG.CENTROID_SCALE;

    return {
      centerX,
      centerY,
      baseRadius,
      offsetX,
      offsetY,
      rotation: this.rotation,
      shakeAmount: this.shakeAmount,
      pulse: this.pulse,
      avgEnergy,
      brightnessShift,
      rmsScale,
      currentTime,
      features: frequencyData.features
    };
  }

  /**
   * Render the specific visualization.
   * 
   * This method must be implemented by subclasses to define
   * the actual rendering logic for their visualization type.
   * 
   * @param state - Complete visualization state including position, energy, etc.
   * @param frequencyData - Processed frequency band data
   */
  protected abstract renderVisualization(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void;

  /**
   * Get cached color string for HSL values.
   */
  protected getCachedColor(hue: number, sat: number, bright: number): string {
    const key = (hue << 16) | (sat << 8) | bright;
    let color = this.colorCache.get(key);
    if (!color) {
      color = `hsl(${hue}, ${sat}%, ${bright}%)`;
      this.colorCache.set(key, color);
    }
    return color;
  }

  /**
   * Get cached shadow color string for hue value.
   */
  protected getCachedShadowColor(hue: number): string {
    let color = this.shadowColorCache.get(hue);
    if (!color) {
      color = `hsl(${hue}, 100%, 50%)`;
      this.shadowColorCache.set(hue, color);
    }
    return color;
  }

  /**
   * Periodic cache cleanup to prevent memory leaks.
   */
  protected cleanupCaches(): void {
    this.cacheCleanupCounter++;
    if (this.cacheCleanupCounter > VISUALIZATION_CONFIG.CACHE_CLEANUP_INTERVAL) {
      this.colorCache.clear();
      this.shadowColorCache.clear();
      this.cacheCleanupCounter = 0;
    }
  }

  get recording(): boolean {
    return this.isRecording;
  }

  set recording(value: boolean) {
    this.isRecording = value;
  }

  get currentFrameIndex(): number {
    return this.frameIndex;
  }

  set currentFrameIndex(value: number) {
    this.frameIndex = value;
  }
}

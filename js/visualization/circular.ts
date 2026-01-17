import { VISUALIZATION_CONFIG } from '../config.js';
import { BaseVisualizationRenderer, VisualizationState, FrequencyBands, SpectralFeatures } from './base.js';

/**
 * Circular bar visualization renderer.
 * 
 * Renders frequency data as bars arranged in a circle around a central point.
 * Bars are color-coded by frequency band (bass=red-yellow, mids=yellow-cyan, highs=cyan-red)
 * with dynamic height based on frequency amplitude.
 */
export class CircularVisualization extends BaseVisualizationRenderer {
  private readonly barAngles: Float32Array;
  private readonly barCos: Float32Array;
  private readonly barSin: Float32Array;
  
  private mainGradient: CanvasGradient | null = null;
  private glowGradient: CanvasGradient | null = null;
  private lastMainGradientKey: string | null = null;
  private lastGlowGradientKey: string | null = null;

  constructor(canvas: HTMLCanvasElement, audioSystem: import('../audio.js').AudioSystem) {
    super(canvas, audioSystem);
    
    this.barAngles = new Float32Array(VISUALIZATION_CONFIG.BAR_COUNT);
    this.barCos = new Float32Array(VISUALIZATION_CONFIG.BAR_COUNT);
    this.barSin = new Float32Array(VISUALIZATION_CONFIG.BAR_COUNT);
    
    this.precomputeTrigValues();
  }

  /**
   * Precompute trigonometric values for all bar angles.
   * Eliminates repeated cos/sin calculations during rendering.
   */
  private precomputeTrigValues(): void {
    const angleStep = (Math.PI * 2) / VISUALIZATION_CONFIG.BAR_COUNT;
    for (let i = 0; i < VISUALIZATION_CONFIG.BAR_COUNT; i++) {
      this.barAngles[i] = angleStep * i;
      this.barCos[i] = Math.cos(this.barAngles[i]);
      this.barSin[i] = Math.sin(this.barAngles[i]);
    }
  }

  /**
   * Initialize or clear gradient caches.
   */
  initializeCaches(): void {
    super.initializeCaches();
    this.mainGradient = null;
    this.glowGradient = null;
    this.lastMainGradientKey = null;
    this.lastGlowGradientKey = null;
  }

  /**
   * Render the circular bar visualization.
   */
  protected renderVisualization(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void {
    this.renderCenterGradient(state);
    this.renderFrequencyBars(state, frequencyData);
    this.renderRings(state);
    this.renderGlowEffect(state);
    this.renderWatermark();
  }

  /**
   * Render the central radial gradient circle.
   */
  private renderCenterGradient(state: VisualizationState): void {
    const quantizeStep = this.isRecording ? 50 : 20;
    const mainGradientKey = `main_${Math.floor(state.centerX / quantizeStep)}_${Math.floor(state.centerY / quantizeStep)}_${Math.floor(state.baseRadius / 10)}_${Math.floor(state.brightnessShift / 5)}`;
    
    if (!this.mainGradient || this.lastMainGradientKey !== mainGradientKey) {
      this.mainGradient = this.ctx.createRadialGradient(
        state.centerX,
        state.centerY,
        state.baseRadius - 40,
        state.centerX,
        state.centerY,
        state.baseRadius
      );
      const baseHue = 270 + state.brightnessShift;
      this.mainGradient.addColorStop(0, `hsla(${baseHue | 0}, ${VISUALIZATION_CONFIG.PURPLE_SATURATION}%, ${(30 + state.features.rolloff * VISUALIZATION_CONFIG.ROLLOFF_SCALE) | 0}%, ${(0.1 + state.avgEnergy * VISUALIZATION_CONFIG.ENERGY_SMOOTHING_FACTOR).toFixed(2)})`);
      this.mainGradient.addColorStop(1, `hsla(${(baseHue - 30) | 0}, 70%, 20%, 0)`);
      this.lastMainGradientKey = mainGradientKey;
    }

    this.ctx.fillStyle = this.mainGradient;
    this.ctx.beginPath();
    this.ctx.arc(state.centerX, state.centerY, state.baseRadius, 0, Math.PI * 2);
    this.ctx.fill();
  }

  /**
   * Render frequency bars arranged in a circle.
   */
  private renderFrequencyBars(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void {
    const dataArray = this.audioSystem.getFrequencyData();
    if (!dataArray) return;

    const nyquist = this.audioSystem.getSampleRate() / 2;
    const bufferLength = this.audioSystem.bufferLength;
    const binWidth = nyquist / bufferLength;
    const bassEnd = Math.floor(VISUALIZATION_CONFIG.BASS_CUTOFF_HZ / binWidth);
    const midsEnd = Math.floor(VISUALIZATION_CONFIG.MIDS_CUTOFF_HZ / binWidth);
    
    const barsPerBand = Math.floor(VISUALIZATION_CONFIG.BAR_COUNT / 3);
    const rotationOffset = state.rotation * 0.01;
    const cosRot = Math.cos(rotationOffset);
    const sinRot = Math.sin(rotationOffset);

    this.ctx.lineCap = 'round';

    const bassAvgGlow = 32 + this.smoothedBassEnergy * 32;
    const midsAvgGlow = 28 + this.smoothedMidsEnergy * 28;
    const highsAvgGlow = 24 + this.smoothedHighsEnergy * 32;

    this.renderBassBars(state, dataArray, bassEnd, barsPerBand, cosRot, sinRot, bassAvgGlow);
    this.renderMidsBars(state, dataArray, bassEnd, midsEnd, barsPerBand, cosRot, sinRot, midsAvgGlow);
    this.renderHighsBars(state, dataArray, midsEnd, bufferLength, barsPerBand, cosRot, sinRot, highsAvgGlow, state.brightnessShift);

    this.ctx.globalAlpha = 1;
    this.ctx.shadowBlur = 0;
    this.ctx.lineWidth = 4;
  }

  /**
   * Render bass frequency bars (red to yellow).
   */
  private renderBassBars(
    state: VisualizationState,
    dataArray: Uint8Array,
    bassEnd: number,
    barsPerBand: number,
    cosRot: number,
    sinRot: number,
    shadowBlur: number
  ): void {
    this.ctx.shadowBlur = shadowBlur;
    
    for (let i = 0; i < barsPerBand; i++) {
      const dataIndex = Math.min(Math.floor((i / barsPerBand) * bassEnd), bassEnd - 1);
      const value = dataArray[dataIndex];
      const normalizedValue = value / 255;
      const barHeight = normalizedValue * VISUALIZATION_CONFIG.BASS_BAR_HEIGHT * state.rmsScale * (1 + this.smoothedBassEnergy * VISUALIZATION_CONFIG.BASS_ENERGY_MULTIPLIER);

      const cosAngle = this.barCos[i] * cosRot - this.barSin[i] * sinRot;
      const sinAngle = this.barSin[i] * cosRot + this.barCos[i] * sinRot;

      const x1 = state.centerX + cosAngle * state.baseRadius;
      const y1 = state.centerY + sinAngle * state.baseRadius;
      const x2 = state.centerX + cosAngle * (state.baseRadius + barHeight);
      const y2 = state.centerY + sinAngle * (state.baseRadius + barHeight);

      const hue = ((i / barsPerBand) * 60) | 0;
      const brightness = (50 + normalizedValue * 50) | 0;
      const saturation = (85 + normalizedValue * 15) | 0;
      const alpha = 0.7 + normalizedValue * 0.3;

      this.ctx.strokeStyle = this.getCachedColor(hue, saturation, brightness);
      this.ctx.globalAlpha = alpha;
      this.ctx.lineWidth = 6 + this.smoothedBassEnergy * 3;
      this.ctx.shadowColor = this.getCachedShadowColor(hue);

      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    }
  }

  /**
   * Render mid frequency bars (yellow to cyan).
   */
  private renderMidsBars(
    state: VisualizationState,
    dataArray: Uint8Array,
    bassEnd: number,
    midsEnd: number,
    barsPerBand: number,
    cosRot: number,
    sinRot: number,
    shadowBlur: number
  ): void {
    this.ctx.shadowBlur = shadowBlur;
    
    for (let i = barsPerBand; i < barsPerBand * 2; i++) {
      const relativeIndex = i - barsPerBand;
      const dataIndex = Math.min(Math.floor((relativeIndex / barsPerBand) * (midsEnd - bassEnd)) + bassEnd, midsEnd - 1);
      const value = dataArray[dataIndex];
      const normalizedValue = value / 255;
      const barHeight = normalizedValue * VISUALIZATION_CONFIG.MIDS_BAR_HEIGHT * state.rmsScale * (1 + this.smoothedMidsEnergy * VISUALIZATION_CONFIG.MIDS_ENERGY_MULTIPLIER);

      const cosAngle = this.barCos[i] * cosRot - this.barSin[i] * sinRot;
      const sinAngle = this.barSin[i] * cosRot + this.barCos[i] * sinRot;

      const x1 = state.centerX + cosAngle * state.baseRadius;
      const y1 = state.centerY + sinAngle * state.baseRadius;
      const x2 = state.centerX + cosAngle * (state.baseRadius + barHeight);
      const y2 = state.centerY + sinAngle * (state.baseRadius + barHeight);

      const hue = (60 + (relativeIndex / barsPerBand) * 180) | 0;
      const brightness = (45 + normalizedValue * 55) | 0;
      const saturation = (80 + normalizedValue * 20) | 0;
      const alpha = 0.65 + normalizedValue * 0.35;

      this.ctx.strokeStyle = this.getCachedColor(hue, saturation, brightness);
      this.ctx.globalAlpha = alpha;
      this.ctx.lineWidth = 5 + this.smoothedMidsEnergy * 3;
      this.ctx.shadowColor = this.getCachedShadowColor(hue);

      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    }
  }

  /**
   * Render high frequency bars (cyan to red).
   */
  private renderHighsBars(
    state: VisualizationState,
    dataArray: Uint8Array,
    midsEnd: number,
    bufferLength: number,
    barsPerBand: number,
    cosRot: number,
    sinRot: number,
    shadowBlur: number,
    brightnessShift: number
  ): void {
    this.ctx.shadowBlur = shadowBlur;
    
    for (let i = barsPerBand * 2; i < VISUALIZATION_CONFIG.BAR_COUNT; i++) {
      const relativeIndex = i - barsPerBand * 2;
      const dataIndex = Math.min(Math.floor((relativeIndex / barsPerBand) * 200) + midsEnd, Math.min(midsEnd + 200, bufferLength - 1));
      const value = dataArray[dataIndex];
      const normalizedValue = value / 255;
      const barHeight = normalizedValue * VISUALIZATION_CONFIG.HIGHS_BAR_HEIGHT * state.rmsScale * (1 + this.smoothedHighsEnergy * VISUALIZATION_CONFIG.HIGHS_ENERGY_MULTIPLIER);

      const cosAngle = this.barCos[i] * cosRot - this.barSin[i] * sinRot;
      const sinAngle = this.barSin[i] * cosRot + this.barCos[i] * sinRot;

      const x1 = state.centerX + cosAngle * state.baseRadius;
      const y1 = state.centerY + sinAngle * state.baseRadius;
      const x2 = state.centerX + cosAngle * (state.baseRadius + barHeight);
      const y2 = state.centerY + sinAngle * (state.baseRadius + barHeight);

      const hue = (240 + (relativeIndex / barsPerBand) * 120 + brightnessShift) | 0;
      const brightness = (40 + normalizedValue * 60) | 0;
      const saturation = (75 + normalizedValue * 25) | 0;
      const alpha = 0.6 + normalizedValue * 0.4;

      this.ctx.strokeStyle = this.getCachedColor(hue, saturation, brightness);
      this.ctx.globalAlpha = alpha;
      this.ctx.lineWidth = 4 + (dataArray[dataIndex] / 255) * 3;
      this.ctx.shadowColor = this.getCachedShadowColor(hue);

      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    }
  }

  /**
   * Render concentric rings around the center.
   */
  private renderRings(state: VisualizationState): void {
    for (let ring = 0; ring < VISUALIZATION_CONFIG.RING_COUNT; ring++) {
      const ringRadius = state.baseRadius - (ring * VISUALIZATION_CONFIG.RING_RADIUS_OFFSET);
      const ringAlpha = ((VISUALIZATION_CONFIG.RING_BASE_ALPHA - (ring * VISUALIZATION_CONFIG.RING_ALPHA_DECAY)) * (0.5 + state.features.centroid * 0.5)).toFixed(2);
      const ringWidth = VISUALIZATION_CONFIG.RING_WIDTH_BASE - ring * VISUALIZATION_CONFIG.RING_WIDTH_DECAY;
      
      this.ctx.beginPath();
      this.ctx.arc(state.centerX, state.centerY, ringRadius, 0, Math.PI * 2);
      const ringHue = (270 + state.brightnessShift) | 0;
      this.ctx.strokeStyle = `hsla(${ringHue}, 80%, 60%, ${ringAlpha})`;
      this.ctx.lineWidth = ringWidth;
      this.ctx.stroke();
    }
  }

  /**
   * Render outer glow effect.
   */
  private renderGlowEffect(state: VisualizationState): void {
    const quantizeStep = this.isRecording ? 50 : 20;
    const glowGradientKey = `glow_${Math.floor(state.centerX / quantizeStep)}_${Math.floor(state.centerY / quantizeStep)}_${Math.floor(state.baseRadius / 10)}_${Math.floor(state.brightnessShift / 5)}`;
    
    if (!this.glowGradient || this.lastGlowGradientKey !== glowGradientKey) {
      this.glowGradient = this.ctx.createRadialGradient(
        state.centerX,
        state.centerY,
        state.baseRadius - 100,
        state.centerX,
        state.centerY,
        state.baseRadius + 160
      );
      this.glowGradient.addColorStop(0, `hsla(${(270 + state.brightnessShift) | 0}, 80%, 50%, 0)`);
      this.glowGradient.addColorStop(0.5, `hsla(${(270 + state.brightnessShift) | 0}, 80%, 50%, ${(state.avgEnergy * 0.1 * state.features.rolloff).toFixed(2)})`);
      this.glowGradient.addColorStop(1, `hsla(${(240 + state.brightnessShift) | 0}, 70%, 30%, 0)`);
      this.lastGlowGradientKey = glowGradientKey;
    }

    this.ctx.fillStyle = this.glowGradient;
    this.ctx.beginPath();
    this.ctx.arc(state.centerX, state.centerY, state.baseRadius + 160, 0, Math.PI * 2);
    this.ctx.fill();
  }

  /**
   * Render watermark text.
   */
  private renderWatermark(): void {
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    this.ctx.font = '32px -apple-system, BlinkMacSystemFont, sans-serif';
    this.ctx.textAlign = 'right';
    this.ctx.textBaseline = 'bottom';
    this.ctx.fillText('Cassidy Bridges', this.canvas.width - 20, this.canvas.height - 20);
    this.ctx.restore();
  }
}

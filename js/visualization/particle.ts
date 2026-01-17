import { VISUALIZATION_CONFIG } from '../config.js';
import { BaseVisualizationRenderer, VisualizationState, FrequencyBands, SpectralFeatures } from './base.js';

/**
 * Frequency ribbon visualization renderer.
 * 
 * Creates flowing, organic ribbons representing different frequency bands.
 * Features:
 * - Multiple frequency bands rendered as smooth, flowing ribbons
 * - Each ribbon shows detailed frequency amplitude data
 * - Ribbons interweave and flow based on spectral features
 * - Color-coded by frequency (bass=warm, mids=cool, highs=purple)
 * - Highly informative while being visually elegant
 */

interface RibbonPoint {
  x: number;
  y: number;
  amplitude: number;
}

export class ParticleFlowVisualization extends BaseVisualizationRenderer {
  private readonly ribbonCount = 5;
  private readonly pointsPerRibbon = 80;
  private ribbonHistory: number[][] = [];
  private readonly historyLength = 60;

  constructor(canvas: HTMLCanvasElement, audioSystem: import('../audio.js').AudioSystem) {
    super(canvas, audioSystem);
    this.initRibbonHistory();
  }

  /**
   * Initialize ribbon history buffer.
   */
  private initRibbonHistory(): void {
    for (let i = 0; i < this.historyLength; i++) {
      this.ribbonHistory.push(new Array(this.pointsPerRibbon).fill(0));
    }
  }

  /**
   * Reset visualization state.
   */
  reset(): void {
    super.reset();
    this.initRibbonHistory();
  }

  /**
   * Render the frequency ribbon visualization.
   */
  protected renderVisualization(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void {
    // Atmospheric gradient background
    this.renderBackground(state);
    
    // Get current frequency data
    const dataArray = this.audioSystem.getFrequencyData();
    if (!dataArray) return;
    
    // Update ribbon history with new data
    this.updateRibbonHistory(dataArray, state);
    
    // Render frequency ribbons
    this.renderRibbons(state, frequencyData);
    
    // Render spectral feature indicators
    this.renderSpectralFeatures(state, frequencyData);
    
    // Render central energy sphere
    this.renderEnergySphere(state, frequencyData);
    
    // Render watermark
    this.renderWatermark();
  }

  /**
   * Render dynamic gradient background.
   */
  private renderBackground(state: VisualizationState): void {
    const gradient = this.ctx.createRadialGradient(
      state.centerX,
      state.centerY,
      0,
      state.centerX,
      state.centerY,
      Math.max(this.canvas.width, this.canvas.height) / 1.5
    );
    
    const baseHue = 240 + state.brightnessShift;
    gradient.addColorStop(0, `hsl(${baseHue}, 40%, 8%)`);
    gradient.addColorStop(0.5, `hsl(${baseHue - 20}, 35%, 5%)`);
    gradient.addColorStop(1, `hsl(${baseHue - 40}, 30%, 3%)`);
    
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Update ribbon history with new frequency data.
   */
  private updateRibbonHistory(dataArray: Uint8Array, state: VisualizationState): void {
    // Shift history back
    this.ribbonHistory.shift();
    
    // Add new frequency snapshot
    const newSnapshot: number[] = [];
    const bufferLength = this.audioSystem.bufferLength;
    
    for (let i = 0; i < this.pointsPerRibbon; i++) {
      const dataIndex = Math.floor((i / this.pointsPerRibbon) * Math.min(bufferLength, 400));
      const value = dataArray[dataIndex] / 255;
      newSnapshot.push(value);
    }
    
    this.ribbonHistory.push(newSnapshot);
  }

  /**
   * Render flowing frequency ribbons.
   */
  private renderRibbons(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void {
    const spacing = this.canvas.height / (this.ribbonCount + 1);
    
    for (let ribbonIndex = 0; ribbonIndex < this.ribbonCount; ribbonIndex++) {
      const baseY = spacing * (ribbonIndex + 1);
      
      // Determine frequency range and color for this ribbon
      const ribbonProgress = ribbonIndex / (this.ribbonCount - 1);
      let hue: number;
      let energyMultiplier: number;
      
      if (ribbonProgress < 0.33) {
        // Bass frequencies (red to orange)
        hue = ribbonProgress * 3 * 60;
        energyMultiplier = this.smoothedBassEnergy;
      } else if (ribbonProgress < 0.66) {
        // Mid frequencies (cyan to blue)
        hue = 180 + (ribbonProgress - 0.33) * 3 * 60;
        energyMultiplier = this.smoothedMidsEnergy;
      } else {
        // High frequencies (purple to magenta)
        hue = 270 + (ribbonProgress - 0.66) * 3 * 60 + state.brightnessShift;
        energyMultiplier = this.smoothedHighsEnergy;
      }
      
      // Calculate ribbon points with smooth flowing animation
      const points: RibbonPoint[] = [];
      const flowOffset = state.rotation * 2;
      
      for (let i = 0; i < this.pointsPerRibbon; i++) {
        const x = (i / this.pointsPerRibbon) * this.canvas.width;
        
        // Get amplitude from history (creates flowing effect)
        const historyIndex = Math.floor((i / this.pointsPerRibbon) * this.historyLength);
        const safeHistoryIndex = Math.min(historyIndex, this.historyLength - 1);
        const amplitude = this.ribbonHistory[safeHistoryIndex][i];
        
        // Apply wave motion for organic flow
        const wave1 = Math.sin(i * 0.1 + flowOffset) * 15;
        const wave2 = Math.sin(i * 0.05 - flowOffset * 0.5) * 10;
        const centroidWave = Math.sin(i * 0.08 + state.features.centroid * Math.PI) * 8;
        
        // Calculate Y position with amplitude
        const amplitudeHeight = amplitude * 120 * (1 + energyMultiplier) * state.rmsScale;
        const y = baseY + wave1 + wave2 + centroidWave + state.offsetY * 0.3;
        
        points.push({ x, y, amplitude });
      }
      
      // Render ribbon with gradient fill
      this.renderRibbonPath(points, hue, baseY, energyMultiplier, state);
    }
  }

  /**
   * Render a single ribbon path with gradient.
   */
  private renderRibbonPath(
    points: RibbonPoint[],
    hue: number,
    baseY: number,
    energyMultiplier: number,
    state: VisualizationState
  ): void {
    if (points.length < 2) return;
    
    // Create top and bottom paths
    this.ctx.beginPath();
    
    // Top edge
    this.ctx.moveTo(points[0].x, points[0].y - points[0].amplitude * 60);
    for (let i = 1; i < points.length; i++) {
      const cp1x = points[i - 1].x + (points[i].x - points[i - 1].x) / 2;
      const cp1y = points[i - 1].y - points[i - 1].amplitude * 60;
      const cp2x = points[i].x - (points[i].x - points[i - 1].x) / 2;
      const cp2y = points[i].y - points[i].amplitude * 60;
      this.ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, points[i].x, points[i].y - points[i].amplitude * 60);
    }
    
    // Bottom edge (reversed)
    for (let i = points.length - 1; i >= 0; i--) {
      const y = points[i].y + points[i].amplitude * 60;
      if (i === points.length - 1) {
        this.ctx.lineTo(points[i].x, y);
      } else {
        const cp1x = points[i + 1].x - (points[i + 1].x - points[i].x) / 2;
        const cp1y = points[i + 1].y + points[i + 1].amplitude * 60;
        const cp2x = points[i].x + (points[i + 1].x - points[i].x) / 2;
        const cp2y = points[i].y + points[i].amplitude * 60;
        this.ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, points[i].x, y);
      }
    }
    
    this.ctx.closePath();
    
    // Fill with gradient
    const gradient = this.ctx.createLinearGradient(0, baseY - 80, 0, baseY + 80);
    const brightness = 45 + energyMultiplier * 35 + state.avgEnergy * 20;
    const saturation = 70 + energyMultiplier * 25;
    const alpha = 0.6 + energyMultiplier * 0.3;
    
    gradient.addColorStop(0, `hsla(${hue}, ${saturation}%, ${brightness + 15}%, ${alpha})`);
    gradient.addColorStop(0.5, `hsla(${hue}, ${saturation}%, ${brightness}%, ${alpha})`);
    gradient.addColorStop(1, `hsla(${hue}, ${saturation}%, ${brightness - 10}%, ${alpha * 0.8})`);
    
    this.ctx.fillStyle = gradient;
    this.ctx.fill();
    
    // Add glow on beats
    if (state.shakeAmount > 2) {
      this.ctx.shadowBlur = 20 + state.shakeAmount * 2;
      this.ctx.shadowColor = `hsla(${hue}, 100%, 60%, ${energyMultiplier * 0.6})`;
      this.ctx.strokeStyle = `hsla(${hue}, 90%, ${brightness + 20}%, ${alpha})`;
      this.ctx.lineWidth = 2 + energyMultiplier * 2;
      this.ctx.stroke();
      this.ctx.shadowBlur = 0;
    }
    
    // Outline for definition
    this.ctx.strokeStyle = `hsla(${hue}, ${saturation + 10}%, ${brightness + 10}%, ${alpha * 0.5})`;
    this.ctx.lineWidth = 1.5;
    this.ctx.stroke();
  }

  /**
   * Render central energy sphere.
   */
  private renderEnergySphere(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void {
    const radius = (40 + state.pulse * 0.4) * state.rmsScale;
    
    // Outer glow
    const glowGradient = this.ctx.createRadialGradient(
      state.centerX,
      state.centerY,
      radius * 0.3,
      state.centerX,
      state.centerY,
      radius * 2
    );
    const hue = 270 + state.brightnessShift;
    glowGradient.addColorStop(0, `hsla(${hue}, 80%, 60%, ${state.avgEnergy * 0.4})`);
    glowGradient.addColorStop(0.5, `hsla(${hue}, 80%, 50%, ${state.avgEnergy * 0.2})`);
    glowGradient.addColorStop(1, 'hsla(270, 80%, 40%, 0)');
    
    this.ctx.fillStyle = glowGradient;
    this.ctx.beginPath();
    this.ctx.arc(state.centerX, state.centerY, radius * 2, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Core sphere
    const coreGradient = this.ctx.createRadialGradient(
      state.centerX,
      state.centerY,
      0,
      state.centerX,
      state.centerY,
      radius
    );
    coreGradient.addColorStop(0, `hsla(${hue}, 90%, 70%, 0.9)`);
    coreGradient.addColorStop(0.6, `hsla(${hue}, 85%, 55%, 0.7)`);
    coreGradient.addColorStop(1, `hsla(${hue - 20}, 80%, 40%, 0.5)`);
    
    this.ctx.fillStyle = coreGradient;
    this.ctx.beginPath();
    this.ctx.arc(state.centerX, state.centerY, radius, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Beat flash
    if (state.shakeAmount > 8) {
      this.ctx.shadowBlur = 30;
      this.ctx.shadowColor = `hsla(${hue}, 100%, 70%, 0.8)`;
      this.ctx.strokeStyle = `hsla(${hue}, 100%, 80%, 0.6)`;
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(state.centerX, state.centerY, radius * 1.2, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.shadowBlur = 0;
    }
  }

  /**
   * Render spectral feature indicators.
   */
  private renderSpectralFeatures(
    state: VisualizationState,
    frequencyData: FrequencyBands & { features: SpectralFeatures }
  ): void {
    const features = state.features;
    
    // Centroid indicator (top)
    const centroidX = (features.centroid * 0.8 + 0.1) * this.canvas.width;
    this.ctx.fillStyle = `hsla(200, 80%, 60%, ${0.3 + state.avgEnergy * 0.4})`;
    this.ctx.beginPath();
    this.ctx.arc(centroidX, 30, 8 + state.pulse * 0.1, 0, Math.PI * 2);
    this.ctx.fill();
    
    this.ctx.strokeStyle = `hsla(200, 90%, 70%, 0.6)`;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(centroidX, 40);
    this.ctx.lineTo(centroidX, 60);
    this.ctx.stroke();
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
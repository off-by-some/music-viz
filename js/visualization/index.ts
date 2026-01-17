/**
 * Visualization module exports.
 * 
 * Provides access to base visualization renderer and all visualization types.
 */

export { BaseVisualizationRenderer, type VisualizationState, type FrequencyBands, type SpectralFeatures, DEFAULT_FEATURES } from './base.js';
export { CircularVisualization } from './circular.js';
export { ParticleFlowVisualization } from './particle.js';

// Re-export the default visualization for backward compatibility
export { CircularVisualization as VisualizationRenderer } from './circular.js';

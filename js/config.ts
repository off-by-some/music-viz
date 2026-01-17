export interface VisualizationConfig {
  readonly BAR_COUNT: number;
  readonly FRAMES_PER_SECOND: number;
  readonly ENERGY_SMOOTHING_FACTOR: number;
  readonly FAST_DECAY_FACTOR: number;
  readonly BASS_CUTOFF_HZ: number;
  readonly MIDS_CUTOFF_HZ: number;
  readonly SAMPLE_RATE: number;
  readonly KICK_MIN_TIME_BETWEEN: number;
  readonly FRAME_SIZE: number;
  readonly HOP_SIZE: number;
  readonly BEAT_LOWPASS_FREQ: number;
  readonly BEAT_HIGHPASS_FREQ: number;
  readonly BEAT_Q_FACTOR: number;
  readonly CHUNK_DURATION_MS: number;
  readonly RECORDING_FPS: number;
  readonly RECORDING_FRAME_INTERVAL_MS: number;
  readonly CACHE_CLEANUP_INTERVAL: number;
  readonly PURPLE_HUE: number;
  readonly PURPLE_SATURATION: number;
  readonly PURPLE_LIGHTNESS: number;
  readonly GLOW_OPACITY: number;
  readonly SHADOW_BLUR: number;
  readonly RMS_BASE_SCALE: number;
  readonly RMS_SCALE_FACTOR: number;
  readonly BASS_ENERGY_MULTIPLIER: number;
  readonly MIDS_ENERGY_MULTIPLIER: number;
  readonly HIGHS_ENERGY_MULTIPLIER: number;
  readonly BASS_BAR_HEIGHT: number;
  readonly MIDS_BAR_HEIGHT: number;
  readonly HIGHS_BAR_HEIGHT: number;
  readonly CENTROID_SCALE: number;
  readonly ROLLOFF_SCALE: number;
  readonly SHAKE_DECAY: number;
  readonly PULSE_DECAY: number;
  readonly RING_COUNT: number;
  readonly RING_RADIUS_OFFSET: number;
  readonly RING_BASE_ALPHA: number;
  readonly RING_ALPHA_DECAY: number;
  readonly RING_WIDTH_BASE: number;
  readonly RING_WIDTH_DECAY: number;
}

/**
 * Visualization configuration constants.
 * 
 * All values are frozen to prevent accidental modification at runtime.
 * These constants control the behavior of audio analysis, beat detection,
 * visualization rendering, and video recording.
 */
export const VISUALIZATION_CONFIG: VisualizationConfig = Object.freeze({
  /** Number of frequency bars rendered in the circular visualization (360 = one per degree) */
  BAR_COUNT: 360,
  
  /** Target frames per second for real-time visualization rendering */
  FRAMES_PER_SECOND: 30,
  
  /** Smoothing factor (0-1) for energy calculations. Higher values = smoother transitions */
  ENERGY_SMOOTHING_FACTOR: 0.3,
  
  /** Decay factor (0-1) for energy falloff. Higher values = faster decay when energy decreases */
  FAST_DECAY_FACTOR: 0.6,
  
  /** Frequency cutoff in Hz separating bass from mid frequencies */
  BASS_CUTOFF_HZ: 250,
  
  /** Frequency cutoff in Hz separating mid from high frequencies */
  MIDS_CUTOFF_HZ: 2000,
  
  /** Standard audio sample rate in Hz (44.1kHz CD quality) */
  SAMPLE_RATE: 44100,
  
  /** Minimum time in seconds between detected kick drum beats (prevents false positives) */
  KICK_MIN_TIME_BETWEEN: 0.1,
  
  /** Window size in samples for beat detection analysis frames */
  FRAME_SIZE: 1024,
  
  /** Hop size in samples between overlapping analysis frames (50% overlap with FRAME_SIZE) */
  HOP_SIZE: 512,
  
  /** Low-pass filter frequency in Hz for beat detection preprocessing */
  BEAT_LOWPASS_FREQ: 120,
  
  /** High-pass filter frequency in Hz for beat detection preprocessing */
  BEAT_HIGHPASS_FREQ: 40,
  
  /** Q factor (quality/resonance) for beat detection bandpass filters */
  BEAT_Q_FACTOR: 1,
  
  /** Duration in milliseconds for video recording chunk size (memory management) */
  CHUNK_DURATION_MS: 2000,
  
  /** Frames per second for video recording output (60fps for smooth playback) */
  RECORDING_FPS: 60,
  
  /** Frame interval in milliseconds for recording (calculated from RECORDING_FPS) */
  RECORDING_FRAME_INTERVAL_MS: 1000 / 60,
  
  /** Number of frames between cache cleanup operations (prevents memory leaks) */
  CACHE_CLEANUP_INTERVAL: 1000,
  
  /** Base hue value for purple color scheme (0-360 degrees on color wheel) */
  PURPLE_HUE: 270,
  
  /** Saturation percentage for purple color scheme (0-100) */
  PURPLE_SATURATION: 80,
  
  /** Lightness percentage for purple color scheme (0-100) */
  PURPLE_LIGHTNESS: 50,
  
  /** Opacity value (0-1) for glow effects */
  GLOW_OPACITY: 0.5,
  
  /** Blur radius in pixels for shadow effects */
  SHADOW_BLUR: 20,
  
  /** Base scale factor for RMS (Root Mean Square) energy visualization */
  RMS_BASE_SCALE: 0.7,
  
  /** Scaling factor multiplier applied to RMS energy for dynamic sizing */
  RMS_SCALE_FACTOR: 0.6,
  
  /** Multiplier for bass frequency energy contribution to bar height */
  BASS_ENERGY_MULTIPLIER: 0.3,
  
  /** Multiplier for mid frequency energy contribution to bar height */
  MIDS_ENERGY_MULTIPLIER: 0.25,
  
  /** Multiplier for high frequency energy contribution to bar height */
  HIGHS_ENERGY_MULTIPLIER: 0.35,
  
  /** Maximum height in pixels for bass frequency bars */
  BASS_BAR_HEIGHT: 260,
  
  /** Maximum height in pixels for mid frequency bars */
  MIDS_BAR_HEIGHT: 272,
  
  /** Maximum height in pixels for high frequency bars */
  HIGHS_BAR_HEIGHT: 208,
  
  /** Scaling factor for spectral centroid brightness shift effect */
  CENTROID_SCALE: 120,
  
  /** Scaling factor for spectral rolloff visualization effects */
  ROLLOFF_SCALE: 80,
  
  /** Decay factor (0-1) for screen shake effect after beat detection. Higher = faster decay */
  SHAKE_DECAY: 0.9,
  
  /** Decay factor (0-1) for pulse effect after beat detection. Higher = faster decay */
  PULSE_DECAY: 0.88,
  
  /** Number of concentric rings rendered around the visualization center */
  RING_COUNT: 3,
  
  /** Pixel offset between consecutive rings */
  RING_RADIUS_OFFSET: 30,
  
  /** Base alpha (opacity) value for rings (0-1) */
  RING_BASE_ALPHA: 0.3,
  
  /** Alpha decay per ring (reduces opacity for outer rings) */
  RING_ALPHA_DECAY: 0.08,
  
  /** Base line width in pixels for ring rendering */
  RING_WIDTH_BASE: 4,
  
  /** Width decay per ring (reduces thickness for outer rings) */
  RING_WIDTH_DECAY: 0.6
});

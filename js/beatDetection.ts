import { VISUALIZATION_CONFIG } from './config.js';

export function analyzeBeatPattern(audioBuffer: AudioBuffer): Promise<number[]> {
  const sampleRate = audioBuffer.sampleRate;
  const numChannels = audioBuffer.numberOfChannels;
  
  const monoData = new Float32Array(audioBuffer.length);
  if (numChannels === 1) {
    monoData.set(audioBuffer.getChannelData(0));
  } else {
    const left = audioBuffer.getChannelData(0);
    const right = audioBuffer.getChannelData(1);
    for (let i = 0; i < audioBuffer.length; i++) {
      monoData[i] = (left[i] + right[i]) * 0.5;
    }
  }
  
  const offlineContext = new OfflineAudioContext(1, audioBuffer.length, sampleRate);
  const monoBuffer = offlineContext.createBuffer(1, audioBuffer.length, sampleRate);
  monoBuffer.copyToChannel(monoData, 0);
  
  const bufferSource = offlineContext.createBufferSource();
  bufferSource.buffer = monoBuffer;
  
  const lowpass = offlineContext.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = VISUALIZATION_CONFIG.BEAT_LOWPASS_FREQ;
  lowpass.Q.value = VISUALIZATION_CONFIG.BEAT_Q_FACTOR;

  const highpass = offlineContext.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = VISUALIZATION_CONFIG.BEAT_HIGHPASS_FREQ;
  highpass.Q.value = VISUALIZATION_CONFIG.BEAT_Q_FACTOR;
  
  bufferSource.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(offlineContext.destination);
  bufferSource.start(0);
  
  return offlineContext.startRendering().then((filteredBuffer: AudioBuffer) => {
    const filtered = filteredBuffer.getChannelData(0);
    const len = filtered.length;
    
    const frameSize = VISUALIZATION_CONFIG.FRAME_SIZE;
    const hopSize = VISUALIZATION_CONFIG.HOP_SIZE;
    const numFrames = Math.floor((len - frameSize) / hopSize);
    
    const energies = new Float32Array(numFrames);
    const hannWindow = new Float32Array(frameSize);
    
    for (let n = 0; n < frameSize; n++) {
      hannWindow[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (frameSize - 1));
    }
    
    let maxEnergy = 0;
    for (let m = 0; m < numFrames; m++) {
      const start = m * hopSize;
      let energy = 0;
      
      for (let n = 0; n < frameSize; n++) {
        const windowedSample = filtered[start + n] * hannWindow[n];
        energy += windowedSample * windowedSample;
      }
      
      energies[m] = energy;
      if (energy > maxEnergy) maxEnergy = energy;
    }
    
    const epsilon = 1e-8;
    const onsets = new Float32Array(numFrames);
    onsets[0] = 0;
    
    let prevNormEnergy = energies[0] / (maxEnergy + epsilon);
    for (let m = 1; m < numFrames; m++) {
      const normEnergy = energies[m] / (maxEnergy + epsilon);
      onsets[m] = Math.max(0, normEnergy - prevNormEnergy);
      prevNormEnergy = normEnergy;
    }
    
    const smoothingLength = 3;
    const smoothed = new Float32Array(numFrames);
    
    for (let m = 0; m < numFrames; m++) {
      let sum = 0;
      let count = 0;
      
      for (let k = 0; k < smoothingLength && m - k >= 0; k++) {
        sum += onsets[m - k];
        count++;
      }
      
      smoothed[m] = sum / count;
    }
    
    const windowSize = 43;
    const alpha = 0.05;
    const candidates: number[] = [];
    
    for (let m = windowSize; m < numFrames - 1; m++) {
      let sum = 0;
      for (let k = 0; k < windowSize; k++) {
        sum += smoothed[m - k];
      }
      const mean = sum / windowSize;
      const threshold = mean + alpha;
      
      if (smoothed[m] > threshold && 
          smoothed[m] > smoothed[m - 1] && 
          smoothed[m] >= smoothed[m + 1]) {
        candidates.push(m);
      }
    }
    
    const minTimeBetweenKicks = VISUALIZATION_CONFIG.KICK_MIN_TIME_BETWEEN;
    const refractoryFrames = Math.ceil((minTimeBetweenKicks * sampleRate) / hopSize);
    
    const kicks: number[] = [];
    let lastFrame = -Infinity;
    
    for (let i = 0; i < candidates.length; i++) {
      const m = candidates[i];
      if (m - lastFrame >= refractoryFrames) {
        kicks.push((m * hopSize) / sampleRate);
        lastFrame = m;
      }
    }
    
    return kicks;
  });
}

export function findKickIndex(kickTimes: readonly number[], time: number): number {
  let left = 0;
  let right = kickTimes.length - 1;
  let result = 0;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (kickTimes[mid] <= time) {
      result = mid;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  return result;
}

export function deterministicRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export interface BandpassFilter {
  readonly input: BiquadFilterNode;
  readonly output: BiquadFilterNode;
}

export function createBandpassFilter(
  context: AudioContext,
  lowFreq: number,
  highFreq: number
): BandpassFilter {
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = highFreq;
  
  const highpass = context.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = lowFreq;
  
  highpass.connect(lowpass);
  
  return { input: highpass, output: lowpass };
}

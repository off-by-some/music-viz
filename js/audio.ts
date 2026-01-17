export class AudioSystem {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dataArray: Uint8Array<ArrayBuffer> | null = null;
  public audioElement: HTMLAudioElement | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  public isPlaying: boolean = false;

  initialize(): void {
    if (!this.audioContext) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass();
    }
  }

  createAnalyser(): AnalyserNode {
    if (!this.analyser) {
      if (!this.audioContext) {
        throw new Error('AudioContext must be initialized before creating analyser');
      }
      
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.7;
      this.dataArray = new Uint8Array(this.bufferLength);
    }
    return this.analyser;
  }

  get bufferLength(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 0;
  }

  connectAudioSource(audioElement: HTMLAudioElement): void {
    if (!this.audioContext || !this.analyser) {
      throw new Error('AudioContext and Analyser must be initialized before connecting audio source');
    }

    this.audioElement = audioElement;
    
    if (this.source) {
      this.source.disconnect();
    }

    this.source = this.audioContext.createMediaElementSource(audioElement);
    this.source.connect(this.analyser);
    this.analyser.connect(this.audioContext.destination);
  }

  disconnect(): void {
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement = null;
    }
    
    this.isPlaying = false;
  }

  play(): void {
    if (this.audioElement) {
      this.audioElement.play();
      this.isPlaying = true;
    }
  }

  pause(): void {
    if (this.audioElement) {
      this.audioElement.pause();
      this.isPlaying = false;
    }
  }

  getFrequencyData(): Uint8Array | null {
    if (this.analyser && this.dataArray) {
      this.analyser.getByteFrequencyData(this.dataArray);
      return this.dataArray;
    }
    return null;
  }

  getCurrentTime(): number {
    return this.audioElement ? this.audioElement.currentTime : 0;
  }

  getDuration(): number {
    return this.audioElement ? this.audioElement.duration : 0;
  }

  getSampleRate(): number {
    return this.audioContext ? this.audioContext.sampleRate : 44100;
  }

  createMediaStreamDestination(): MediaStreamAudioDestinationNode {
    if (!this.audioContext) {
      throw new Error('AudioContext must be initialized before creating media stream destination');
    }
    return this.audioContext.createMediaStreamDestination();
  }

  get audioContextInstance(): AudioContext | null {
    return this.audioContext;
  }

  get sourceNode(): MediaElementAudioSourceNode | null {
    return this.source;
  }
}

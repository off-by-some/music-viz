import { VISUALIZATION_CONFIG } from './config.js';
import { AudioSystem } from './audio.js';

export class RecordingManager {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecording: boolean = false;
  private chunkCounter: number = 0;
  private frameIndex: number = 0;
  private lastFrameTimestamp: number = 0;
  private droppedFrameCount: number = 0;
  private lastAudioTime: number = 0;
  public pageVisibilityHidden: boolean = false;
  private trackName: string = '';
  private fileExtension: string = 'webm';
  private onStopCallback: (() => void) | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly audioSystem: AudioSystem,
    public audioElement: HTMLAudioElement | null
  ) {}

  start(
    formatSelect: HTMLSelectElement,
    trackName: string,
    onStop: () => void
  ): string | null {
    if (!this.audioElement || !this.audioSystem.audioContextInstance) {
      return null;
    }

    if (document.hidden) {
      const proceed = confirm(
        'Warning: Page is hidden/backgrounded. Recording may have frame gaps. Continue anyway?'
      );
      if (!proceed) return null;
    }

    this.recordedChunks = [];
    this.audioElement.currentTime = 0;
    this.chunkCounter = 0;
    this.lastFrameTimestamp = 0;
    this.frameIndex = 0;
    this.droppedFrameCount = 0;
    this.lastAudioTime = 0;
    this.pageVisibilityHidden = document.hidden;
    this.trackName = trackName;
    this.onStopCallback = onStop;
    
    this.isRecording = true;

    const canvasStream = this.canvas.captureStream(VISUALIZATION_CONFIG.RECORDING_FPS);
    const audioDestination = this.audioSystem.createMediaStreamDestination();
    
    const sourceNode = this.audioSystem.sourceNode;
    if (sourceNode) {
      sourceNode.connect(audioDestination);
    }
    
    const audioStream = audioDestination.stream;
    const audioTrack = audioStream.getAudioTracks()[0];
    
    if (audioTrack) {
      canvasStream.addTrack(audioTrack);
    }
    
    const selectedFormat = formatSelect.value;
    let recorderOptions: MediaRecorderOptions = {};
    this.fileExtension = 'webm';

    if (selectedFormat === 'webm-vp9') {
      recorderOptions = {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 40000000,
        audioBitsPerSecond: 320000
      };
    } else if (selectedFormat === 'webm-vp8') {
      recorderOptions = {
        mimeType: 'video/webm;codecs=vp8',
        videoBitsPerSecond: 35000000,
        audioBitsPerSecond: 320000
      };
    } else {
      recorderOptions = {
        videoBitsPerSecond: 35000000,
        audioBitsPerSecond: 320000
      };
    }

    this.mediaRecorder = new MediaRecorder(canvasStream, recorderOptions);
    
    this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
      if (event.data.size > 0) {
        this.recordedChunks.push(event.data);
        this.chunkCounter++;
      }
    };
    
    const audioPauseHandler = (): void => {
      if (this.isRecording && this.audioElement && !this.audioElement.ended) {
        console.warn('Audio paused unexpectedly during recording! This will cause frame gaps.');
      }
    };
    
    const audioPlayHandler = (): void => {
      if (this.isRecording) {
        console.log('Audio resumed during recording');
      }
    };
    
    this.audioElement.addEventListener('pause', audioPauseHandler);
    this.audioElement.addEventListener('play', audioPlayHandler);
    
    this.mediaRecorder.onstop = (): void => {
      if (this.audioElement) {
        this.audioElement.removeEventListener('pause', audioPauseHandler);
        this.audioElement.removeEventListener('play', audioPlayHandler);
      }
      
      if (this.recordedChunks.length > 0) {
        const finalBlob = new Blob(this.recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(finalBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.trackName}.${this.fileExtension}`;
        a.click();
        URL.revokeObjectURL(url);
      }
      
      if (this.frameIndex > 0) {
        console.log(
          `Recording complete: ${this.frameIndex} frames rendered, ` +
          `${this.droppedFrameCount} gaps > 80ms detected`
        );
      }
      
      this.isRecording = false;
      this.lastFrameTimestamp = 0;
      this.droppedFrameCount = 0;
      this.frameIndex = 0;
      
      if (this.audioElement) {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
      }
      
      if (this.onStopCallback) {
        this.onStopCallback();
      }
    };
    
    this.mediaRecorder.start(VISUALIZATION_CONFIG.CHUNK_DURATION_MS);
    if (this.audioElement) {
      this.audioElement.play();
    }
    
    const audioDuration = this.audioElement ? this.audioElement.duration : 0;
    const message = audioDuration > 300 
      ? 'Recording video... (Managing memory for long recording)'
      : 'Recording video...';
    
    const stopRecordingHandler = (): void => {
      if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
        this.mediaRecorder.stop();
      }
      if (this.audioElement) {
        this.audioElement.removeEventListener('ended', stopRecordingHandler);
      }
    };
    
    if (this.audioElement) {
      this.audioElement.addEventListener('ended', stopRecordingHandler, { once: true });
    }
    
    return message;
  }

  stop(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }
  }

  trackFrame(timestamp: number | undefined): void {
    if (!this.isRecording || !timestamp) {
      this.lastFrameTimestamp = 0;
      this.droppedFrameCount = 0;
      this.frameIndex = 0;
      this.lastAudioTime = 0;
      return;
    }

    if (this.lastFrameTimestamp > 0) {
      const delta = timestamp - this.lastFrameTimestamp;
      if (delta > 80) {
        const audioTime = this.audioElement ? this.audioElement.currentTime : 0;
        const audioPaused = this.audioElement ? this.audioElement.paused : true;
        const audioDelta = audioTime - this.lastAudioTime;
        
        const gapContext: string[] = [];
        if (this.pageVisibilityHidden) gapContext.push('tab-hidden');
        if (audioPaused) gapContext.push('audio-paused');
        if (delta > 1000) gapContext.push('MAJOR-GAP');
        if (Math.abs(audioDelta - delta / 1000) > 0.5) gapContext.push('audio-drift');
        
        console.log(
          `Frame gap: ${delta.toFixed(2)}ms | Audio: ${audioTime.toFixed(2)}s ` +
          `(${audioPaused ? 'PAUSED' : 'playing'}) | Context: ${gapContext.join(', ') || 'normal'}`
        );
        this.droppedFrameCount++;
      }
      this.lastAudioTime = this.audioElement ? this.audioElement.currentTime : 0;
    }
    this.lastFrameTimestamp = timestamp;
    this.frameIndex++;
  }

  get recording(): boolean {
    return this.isRecording;
  }

  get currentFrameIndex(): number {
    return this.frameIndex;
  }
}

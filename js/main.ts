import { AudioSystem } from './audio.js';
import { BackgroundManager } from './background.js';
import { BaseVisualizationRenderer, CircularVisualization, ParticleFlowVisualization } from './visualization/index.js';
import { RecordingManager } from './recording.js';
import { analyzeBeatPattern } from './beatDetection.js';

class MusicVisualizer {
  private readonly fileInput: HTMLInputElement;
  private readonly bgInput: HTMLInputElement;
  private readonly backgroundImage: HTMLImageElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly playPauseBtn: HTMLButtonElement;
  private readonly downloadBtn: HTMLButtonElement;
  private readonly formatSelect: HTMLSelectElement;
  private readonly vizSelect: HTMLSelectElement;
  private readonly fileNameDiv: HTMLDivElement;
  private readonly loadingMsg: HTMLDivElement;
  private readonly recordingMsg: HTMLDivElement;
  private readonly trackTitle: HTMLHeadingElement;
  private readonly bgBtnLabel: HTMLLabelElement;
  private readonly adjustBgBtn: HTMLButtonElement;

  private readonly audioSystem: AudioSystem;
  private readonly backgroundManager: BackgroundManager;
  private visualizationRenderer: BaseVisualizationRenderer;
  private readonly recordingManager: RecordingManager;
  
  private trackName: string = 'AUDIO VISUALIZER';

  constructor() {
    const elements = this.initializeElements();
    this.fileInput = elements.fileInput;
    this.bgInput = elements.bgInput;
    this.backgroundImage = elements.backgroundImage;
    this.canvas = elements.canvas;
    this.playPauseBtn = elements.playPauseBtn;
    this.downloadBtn = elements.downloadBtn;
    this.formatSelect = elements.formatSelect;
    this.vizSelect = elements.vizSelect;
    this.fileNameDiv = elements.fileNameDiv;
    this.loadingMsg = elements.loadingMsg;
    this.recordingMsg = elements.recordingMsg;
    this.trackTitle = elements.trackTitle;
    this.bgBtnLabel = elements.bgBtnLabel;
    this.adjustBgBtn = elements.adjustBgBtn;

    this.audioSystem = new AudioSystem();
    this.audioSystem.initialize();
    
    this.backgroundManager = new BackgroundManager(this.backgroundImage, this.canvas);
    this.visualizationRenderer = this.createVisualization(this.vizSelect.value);
    this.recordingManager = new RecordingManager(this.canvas, this.audioSystem, null);
    
    this.setupEventListeners();
    this.startVisualizationLoop();
  }

  private initializeElements(): {
    fileInput: HTMLInputElement;
    bgInput: HTMLInputElement;
    backgroundImage: HTMLImageElement;
    canvas: HTMLCanvasElement;
    playPauseBtn: HTMLButtonElement;
    downloadBtn: HTMLButtonElement;
    formatSelect: HTMLSelectElement;
    vizSelect: HTMLSelectElement;
    fileNameDiv: HTMLDivElement;
    loadingMsg: HTMLDivElement;
    recordingMsg: HTMLDivElement;
    trackTitle: HTMLHeadingElement;
    bgBtnLabel: HTMLLabelElement;
    adjustBgBtn: HTMLButtonElement;
  } {
    const fileInput = document.getElementById('fileInput');
    const bgInput = document.getElementById('bgInput');
    const backgroundImage = document.getElementById('backgroundImage');
    const canvas = document.getElementById('canvas');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const formatSelect = document.getElementById('formatSelect');
    const vizSelect = document.getElementById('vizSelect');
    const fileNameDiv = document.getElementById('fileName');
    const loadingMsg = document.getElementById('loadingMsg');
    const recordingMsg = document.getElementById('recordingMsg');
    const trackTitle = document.getElementById('trackTitle');
    const bgBtnLabel = document.getElementById('bgBtnLabel');
    const adjustBgBtn = document.getElementById('adjustBgBtn');

    if (!fileInput || !(fileInput instanceof HTMLInputElement)) {
      throw new Error('fileInput element not found');
    }
    if (!bgInput || !(bgInput instanceof HTMLInputElement)) {
      throw new Error('bgInput element not found');
    }
    if (!backgroundImage || !(backgroundImage instanceof HTMLImageElement)) {
      throw new Error('backgroundImage element not found');
    }
    if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
      throw new Error('canvas element not found');
    }
    if (!playPauseBtn || !(playPauseBtn instanceof HTMLButtonElement)) {
      throw new Error('playPauseBtn element not found');
    }
    if (!downloadBtn || !(downloadBtn instanceof HTMLButtonElement)) {
      throw new Error('downloadBtn element not found');
    }
    if (!formatSelect || !(formatSelect instanceof HTMLSelectElement)) {
      throw new Error('formatSelect element not found');
    }
    if (!vizSelect || !(vizSelect instanceof HTMLSelectElement)) {
      throw new Error('vizSelect element not found');
    }
    if (!fileNameDiv || !(fileNameDiv instanceof HTMLDivElement)) {
      throw new Error('fileNameDiv element not found');
    }
    if (!loadingMsg || !(loadingMsg instanceof HTMLDivElement)) {
      throw new Error('loadingMsg element not found');
    }
    if (!recordingMsg || !(recordingMsg instanceof HTMLDivElement)) {
      throw new Error('recordingMsg element not found');
    }
    if (!trackTitle || !(trackTitle instanceof HTMLHeadingElement)) {
      throw new Error('trackTitle element not found');
    }
    if (!bgBtnLabel || !(bgBtnLabel instanceof HTMLLabelElement)) {
      throw new Error('bgBtnLabel element not found');
    }
    if (!adjustBgBtn || !(adjustBgBtn instanceof HTMLButtonElement)) {
      throw new Error('adjustBgBtn element not found');
    }

    return {
      fileInput,
      bgInput,
      backgroundImage,
      canvas,
      playPauseBtn,
      downloadBtn,
      formatSelect,
      vizSelect,
      fileNameDiv,
      loadingMsg,
      recordingMsg,
      trackTitle,
      bgBtnLabel,
      adjustBgBtn
    };
  }

  /**
   * Create a visualization renderer based on the selected type.
   */
  private createVisualization(type: string): BaseVisualizationRenderer {
    switch (type) {
      case 'circular':
        return new CircularVisualization(this.canvas, this.audioSystem);
      case 'particle':
        return new ParticleFlowVisualization(this.canvas, this.audioSystem);
      default:
        return new CircularVisualization(this.canvas, this.audioSystem);
    }
  }

  /**
   * Switch to a different visualization type.
   */
  private switchVisualization(type: string): void {
    // Preserve current state
    const kickTimes = (this.visualizationRenderer as any).kickTimes || [];
    const spectralData = (this.visualizationRenderer as any).spectralData || [];
    const isRecording = this.visualizationRenderer.recording;
    const frameIndex = this.visualizationRenderer.currentFrameIndex;

    // Create new visualization
    this.visualizationRenderer = this.createVisualization(type);
    
    // Restore state
    this.visualizationRenderer.setKickTimes(kickTimes);
    this.visualizationRenderer.setSpectralData(spectralData);
    this.visualizationRenderer.recording = isRecording;
    this.visualizationRenderer.currentFrameIndex = frameIndex;
  }

  private setupEventListeners(): void {
    document.addEventListener('visibilitychange', () => {
      this.recordingManager.pageVisibilityHidden = document.hidden;
      if (this.recordingManager.recording) {
        console.log('Page visibility changed during recording:', document.hidden ? 'HIDDEN' : 'VISIBLE');
      }
    });

    this.vizSelect.addEventListener('change', (e: Event) => {
      const target = e.target as HTMLSelectElement;
      if ((this.recordingManager as any).isRecording) {
        console.warn('Cannot switch visualization during recording');
        target.value = this.vizSelect.value; // Reset to current
        return;
      }
      this.switchVisualization(target.value);
    });

    this.bgInput.addEventListener('change', (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement) || !target.files || target.files.length === 0) {
        return;
      }
      const file = target.files[0];
      this.backgroundManager.loadImage(file);
      this.bgBtnLabel.style.display = 'none';
      this.adjustBgBtn.style.display = 'inline-block';
    });

    this.adjustBgBtn.addEventListener('click', () => {
      if (!this.backgroundImage.classList.contains('active') || !this.backgroundImage.complete) {
        return;
      }
      
      if (this.backgroundManager.adjusting) {
        this.backgroundManager.adjusting = false;
        this.adjustBgBtn.textContent = 'Adjust Background';
        this.adjustBgBtn.style.background = '';
        document.body.classList.remove('adjusting-background');
        this.recordingMsg.textContent = '';
      } else {
        this.backgroundManager.adjusting = true;
        this.adjustBgBtn.textContent = 'Done Adjusting';
        this.adjustBgBtn.style.background = 'rgba(138, 43, 226, 0.6)';
        document.body.classList.add('adjusting-background');
        this.recordingMsg.textContent = 'Drag the background image to position it';
        
        const clamped = this.backgroundManager.clampOffset(
          this.backgroundManager.offsetX,
          this.backgroundManager.offsetY
        );
        this.backgroundManager.offsetX = clamped.x;
        this.backgroundManager.offsetY = clamped.y;
        
        if (this.audioSystem.isPlaying) {
          this.audioSystem.pause();
          this.playPauseBtn.textContent = 'Play';
        }
      }
    });

    this.canvas.addEventListener('mousedown', (e: MouseEvent) => {
      this.backgroundManager.handleMouseDown(e);
    });

    this.canvas.addEventListener('mousemove', (e: MouseEvent) => {
      this.backgroundManager.handleMouseMove(e);
    });

    this.canvas.addEventListener('mouseup', () => {
      this.backgroundManager.handleMouseUp();
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.backgroundManager.handleMouseUp();
    });

    this.canvas.addEventListener('touchstart', (e: TouchEvent) => {
      this.backgroundManager.handleTouchStart(e);
    });

    this.canvas.addEventListener('touchmove', (e: TouchEvent) => {
      this.backgroundManager.handleTouchMove(e);
    });

    this.canvas.addEventListener('touchend', (e: TouchEvent) => {
      this.backgroundManager.handleTouchEnd(e);
    });

    this.fileInput.addEventListener('change', (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement) || !target.files || target.files.length === 0) {
        return;
      }
      const file = target.files[0];

      this.trackName = file.name.replace(/\.[^/.]+$/, '');
      this.trackTitle.textContent = this.trackName;
      this.fileNameDiv.textContent = file.name;
      this.loadingMsg.textContent = 'Analyzing beats...';
      
      this.audioSystem.disconnect();

      const fileReader = new FileReader();
      
      fileReader.onload = (event: ProgressEvent<FileReader>) => {
        if (!event.target || !event.target.result || !(event.target.result instanceof ArrayBuffer)) {
          return;
        }
        const arrayBuffer = event.target.result;

        const blob = new Blob([arrayBuffer], { type: file.type });
        const url = URL.createObjectURL(blob);
        const audioElement = new Audio();
        audioElement.src = url;

        const arrayBufferCopy = arrayBuffer.slice(0);
        const audioContext = this.audioSystem.audioContextInstance;
        if (!audioContext) {
          throw new Error('AudioContext not initialized');
        }
        
        audioContext.decodeAudioData(arrayBufferCopy, (audioBuffer: AudioBuffer) => {
          analyzeBeatPattern(audioBuffer).then((kicks: number[]) => {
            this.visualizationRenderer.setKickTimes(kicks);
            this.visualizationRenderer.setSpectralData([]);
            this.visualizationRenderer.reset();
            this.loadingMsg.textContent = 'Found ' + kicks.length + ' kicks';

            this.audioSystem.createAnalyser();
            this.audioSystem.connectAudioSource(audioElement);
            this.recordingManager.audioElement = audioElement;

            this.audioSystem.play();
            this.playPauseBtn.textContent = 'Pause';
            this.playPauseBtn.classList.add('active');
            this.downloadBtn.classList.add('active');
            this.formatSelect.classList.add('active');

            audioElement.addEventListener('ended', () => {
              this.audioSystem.isPlaying = false;
              this.playPauseBtn.textContent = 'Play';
              this.visualizationRenderer.reset();
            });
          });
        });
      };
      
      fileReader.readAsArrayBuffer(file);
    });

    this.playPauseBtn.addEventListener('click', () => {
      if (!this.audioSystem.audioElement) return;
      
      if (this.recordingManager.recording) {
        console.warn('Play/pause disabled during recording to prevent frame gaps');
        return;
      }

      if (this.audioSystem.isPlaying) {
        this.audioSystem.pause();
        this.playPauseBtn.textContent = 'Play';
      } else {
        this.audioSystem.play();
        this.playPauseBtn.textContent = 'Pause';
      }
    });

    this.downloadBtn.addEventListener('click', () => {
      if (!this.audioSystem.audioElement || !this.audioSystem.audioContextInstance) return;

      this.visualizationRenderer.reset();
      this.visualizationRenderer.initializeCaches();
      
      document.body.classList.add('recording');
      this.recordingMsg.textContent = 'Recording video...';
      this.downloadBtn.disabled = true;
      this.playPauseBtn.disabled = true;
      this.formatSelect.disabled = true;

      const message = this.recordingManager.start(
        this.formatSelect,
        this.trackName,
        () => {
          document.body.classList.remove('recording');
          this.recordingMsg.textContent = '';
          this.downloadBtn.disabled = false;
          this.playPauseBtn.disabled = false;
          this.formatSelect.disabled = false;
          this.audioSystem.isPlaying = false;
          this.playPauseBtn.textContent = 'Play';
          this.visualizationRenderer.reset();
        }
      );

      if (message) {
        this.recordingMsg.textContent = message;
      }

      this.visualizationRenderer.recording = true;
    });
  }

  private startVisualizationLoop(): void {
    const visualize = (timestamp?: number): void => {
      requestAnimationFrame(visualize);

      this.recordingManager.trackFrame(timestamp);
      this.visualizationRenderer.recording = this.recordingManager.recording;
      this.visualizationRenderer.currentFrameIndex = this.recordingManager.currentFrameIndex;
      
      this.visualizationRenderer.render(this.backgroundManager, this.trackName);
    };

    visualize();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new MusicVisualizer();
});

export interface BackgroundBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface ClampedOffset {
  readonly x: number;
  readonly y: number;
}

export class BackgroundManager {
  public offsetX: number = 0;
  public offsetY: number = 0;
  private isAdjusting: boolean = false;
  private isDragging: boolean = false;
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private dragStartOffsetX: number = 0;
  private dragStartOffsetY: number = 0;

  constructor(
    private readonly backgroundImage: HTMLImageElement,
    private readonly canvas: HTMLCanvasElement
  ) {}

  getBounds(): BackgroundBounds {
    if (!this.backgroundImage.classList.contains('active') || 
        !this.backgroundImage.complete || 
        this.backgroundImage.naturalWidth === 0) {
      return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    }

    const imgAspect = this.backgroundImage.naturalWidth / this.backgroundImage.naturalHeight;
    const canvasAspect = this.canvas.width / this.canvas.height;
    
    let drawWidth: number;
    let drawHeight: number;
    let baseX: number;
    let baseY: number;
    
    if (imgAspect > canvasAspect) {
      drawHeight = this.canvas.height;
      drawWidth = drawHeight * imgAspect;
      baseX = (this.canvas.width - drawWidth) / 2;
      baseY = 0;
    } else {
      drawWidth = this.canvas.width;
      drawHeight = drawWidth / imgAspect;
      baseX = 0;
      baseY = (this.canvas.height - drawHeight) / 2;
    }
    
    const leftBound = -baseX;
    const rightBound = this.canvas.width - drawWidth - baseX;
    const topBound = -baseY;
    const bottomBound = this.canvas.height - drawHeight - baseY;
    
    return { 
      minX: Math.min(leftBound, rightBound),
      maxX: Math.max(leftBound, rightBound),
      minY: Math.min(topBound, bottomBound),
      maxY: Math.max(topBound, bottomBound)
    };
  }

  clampOffset(offsetX: number, offsetY: number): ClampedOffset {
    const bounds = this.getBounds();
    return {
      x: Math.max(bounds.minX, Math.min(bounds.maxX, offsetX)),
      y: Math.max(bounds.minY, Math.min(bounds.maxY, offsetY))
    };
  }

  loadImage(file: File): void {
    const url = URL.createObjectURL(file);
    this.backgroundImage.src = url;
    this.backgroundImage.onload = () => {
      this.backgroundImage.classList.add('active');
      this.offsetX = 0;
      this.offsetY = 0;
      const clamped = this.clampOffset(this.offsetX, this.offsetY);
      this.offsetX = clamped.x;
      this.offsetY = clamped.y;
    };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.backgroundImage.classList.contains('active') ||
        !this.backgroundImage.complete ||
        this.backgroundImage.naturalWidth === 0) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }

    const imgAspect = this.backgroundImage.naturalWidth / this.backgroundImage.naturalHeight;
    const canvasAspect = this.canvas.width / this.canvas.height;
    
    let drawWidth: number;
    let drawHeight: number;
    let baseX: number;
    let baseY: number;
    
    if (imgAspect > canvasAspect) {
      drawHeight = this.canvas.height;
      drawWidth = drawHeight * imgAspect;
      baseX = (this.canvas.width - drawWidth) / 2;
      baseY = 0;
    } else {
      drawWidth = this.canvas.width;
      drawHeight = drawWidth / imgAspect;
      baseX = 0;
      baseY = (this.canvas.height - drawHeight) / 2;
    }
    
    const drawX = baseX + this.offsetX;
    const drawY = baseY + this.offsetY;
    
    ctx.drawImage(this.backgroundImage, drawX, drawY, drawWidth, drawHeight);
  }

  handleMouseDown(e: MouseEvent): void {
    if (!this.isAdjusting) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    
    this.dragStartX = (e.clientX - rect.left) * scaleX;
    this.dragStartY = (e.clientY - rect.top) * scaleY;
    this.dragStartOffsetX = this.offsetX;
    this.dragStartOffsetY = this.offsetY;
    this.isDragging = true;
  }

  handleMouseMove(e: MouseEvent): void {
    if (!this.isAdjusting || !this.isDragging) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    
    const currentX = (e.clientX - rect.left) * scaleX;
    const currentY = (e.clientY - rect.top) * scaleY;
    
    const newOffsetX = this.dragStartOffsetX + (currentX - this.dragStartX);
    const newOffsetY = this.dragStartOffsetY + (currentY - this.dragStartY);
    
    const clamped = this.clampOffset(newOffsetX, newOffsetY);
    this.offsetX = clamped.x;
    this.offsetY = clamped.y;
  }

  handleMouseUp(): void {
    this.isDragging = false;
  }

  handleTouchStart(e: TouchEvent): void {
    if (!this.isAdjusting) return;
    e.preventDefault();
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const touch = e.touches[0];
    
    this.dragStartX = (touch.clientX - rect.left) * scaleX;
    this.dragStartY = (touch.clientY - rect.top) * scaleY;
    this.dragStartOffsetX = this.offsetX;
    this.dragStartOffsetY = this.offsetY;
    this.isDragging = true;
  }

  handleTouchMove(e: TouchEvent): void {
    if (!this.isAdjusting || !this.isDragging) return;
    e.preventDefault();
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const touch = e.touches[0];
    
    const currentX = (touch.clientX - rect.left) * scaleX;
    const currentY = (touch.clientY - rect.top) * scaleY;
    
    const newOffsetX = this.dragStartOffsetX + (currentX - this.dragStartX);
    const newOffsetY = this.dragStartOffsetY + (currentY - this.dragStartY);
    
    const clamped = this.clampOffset(newOffsetX, newOffsetY);
    this.offsetX = clamped.x;
    this.offsetY = clamped.y;
  }

  handleTouchEnd(e: TouchEvent): void {
    e.preventDefault();
    this.isDragging = false;
  }

  get adjusting(): boolean {
    return this.isAdjusting;
  }

  set adjusting(value: boolean) {
    this.isAdjusting = value;
  }

}

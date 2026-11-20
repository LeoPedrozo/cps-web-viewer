/**
 * viewer.js - Motor de Renderizado HTML5 Canvas Científico
 * Modo Claro (Light Theme) con Carga Directa de Filtros Precalculados:
 * - Superposición Falso Color Bimodal (Verde CT / Magenta RM)
 * - Tablero de Ajedrez 8x8 (Checkerboard)
 * - Mapa de Calor de Diferencia Residual (Inferno)
 * - Solo Tomografía CT Fija
 * - Solo Resonancia RM Móvil
 * - Mezcla Continua de Opacidad (Alpha Blend)
 * - Cortina Dividida (Split Curtain / Swipe)
 * - Zoom y Pan fluido centrado en el cursor con botón de reset
 */

class ScientificViewer {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext("2d", { alpha: false });

    // Dimensiones nativas de la imagen médica
    this.imgWidth = 512;
    this.imgHeight = 512;

    // Estado de la cámara / vista
    this.scale = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.isPanning = false;
    this.startPanX = 0;
    this.startPanY = 0;

    // Estado de filtros
    this.activeFilter = "overlay"; // 'overlay' | 'checkerboard' | 'diff' | 'ct' | 'mr' | 'alpha_blend' | 'split_curtain'
    this.alphaValue = 0.5;
    this.splitPos = 0.5;
    this.isDraggingCurtain = false;

    // Imágenes precalculadas en memoria
    this.currentImage = null;
    this.fixedImage = null;   // CT fija
    this.movingImage = null;  // RM móvil

    this.imageUrls = {};
    this.imageCache = {};

    this.setupEventListeners();
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());
  }

  screenToImage(screenX, screenY) {
    return {
      x: (screenX - this.panX) / this.scale,
      y: (screenY - this.panY) / this.scale
    };
  }

  imageToScreen(imgX, imgY) {
    return {
      x: this.panX + imgX * this.scale,
      y: this.panY + imgY * this.scale
    };
  }

  resizeCanvas() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.floor(rect.width) || 800;
    const h = Math.floor(rect.height) || 600;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.resetView();
    } else {
      this.render();
    }
  }

  resetView() {
    if (!this.canvas.width || !this.canvas.height) return;
    const padding = 32;
    const availW = this.canvas.width - padding * 2;
    const availH = this.canvas.height - padding * 2;
    const scaleFactor = Math.min(availW / this.imgWidth, availH / this.imgHeight, 1.4);
    this.scale = Math.max(scaleFactor, 0.4);
    this.panX = (this.canvas.width - this.imgWidth * this.scale) / 2;
    this.panY = (this.canvas.height - this.imgHeight * this.scale) / 2;
    this.render();
  }

  setupEventListeners() {
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
      const newScale = Math.min(Math.max(this.scale * zoomFactor, 0.3), 12.0);

      this.panX = mouseX - (mouseX - this.panX) * (newScale / this.scale);
      this.panY = mouseY - (mouseY - this.panY) * (newScale / this.scale);
      this.scale = newScale;

      this.render();
      if (this.onViewChange) this.onViewChange(this.scale, this.panX, this.panY);
    }, { passive: false });

    this.canvas.addEventListener("mousedown", (e) => {
      // Arrastrar con botón medio, Shift o botón izquierdo si no interactúa con cortina
      if (e.button === 1 || e.shiftKey || e.altKey) {
        this.isPanning = true;
        this.startPanX = e.clientX - this.panX;
        this.startPanY = e.clientY - this.panY;
        this.canvas.style.cursor = "grabbing";
        return;
      }

      if (this.activeFilter === "split_curtain") {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const curtainScreenX = this.panX + this.splitPos * this.imgWidth * this.scale;
        if (Math.abs(mouseX - curtainScreenX) < 18) {
          this.isDraggingCurtain = true;
          this.canvas.style.cursor = "ew-resize";
          return;
        }
      }

      // Si no es clic en cortina, permitir pan con botón izquierdo
      this.isPanning = true;
      this.startPanX = e.clientX - this.panX;
      this.startPanY = e.clientY - this.panY;
      this.canvas.style.cursor = "grabbing";
    });

    window.addEventListener("mousemove", (e) => {
      if (this.isPanning) {
        this.panX = e.clientX - this.startPanX;
        this.panY = e.clientY - this.startPanY;
        this.render();
        if (this.onViewChange) this.onViewChange(this.scale, this.panX, this.panY);
        return;
      }

      if (this.isDraggingCurtain) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const normX = (mouseX - this.panX) / (this.imgWidth * this.scale);
        this.splitPos = Math.min(Math.max(normX, 0.02), 0.98);
        this.render();
        if (this.onCurtainChange) this.onCurtainChange(this.splitPos);
      }
    });

    window.addEventListener("mouseup", () => {
      this.isPanning = false;
      this.isDraggingCurtain = false;
      this.canvas.style.cursor = "crosshair";
    });
  }

  // Carga asíncrona de imágenes médicas precalculadas con caché
  loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (this.imageCache[src]) return Promise.resolve(this.imageCache[src]);

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this.imageCache[src] = img;
        resolve(img);
      };
      img.onerror = () => {
        console.warn(`[Viewer] No se pudo cargar: ${src}`);
        resolve(null);
      };
      img.src = src;
    });
  }

  // Compatibilidad con carga tradicional de pares de imágenes
  async loadImages(fixedSrc, movingSrc) {
    return this.setFilters({
      ct: fixedSrc,
      mr: movingSrc,
      overlay: fixedSrc
    });
  }

  // Configura las URLs de los filtros precalculados para el caso actual
  async setFilters(filters) {
    this.imageUrls = filters || {};

    // Cargar en paralelo las imágenes principales
    const promises = [
      this.loadImage(this.imageUrls.ct).then(img => this.fixedImage = img),
      this.loadImage(this.imageUrls.mr).then(img => this.movingImage = img)
    ];

    // Cargar también el filtro activo actual
    let activeSrc = this.imageUrls[this.activeFilter] || this.imageUrls.overlay || this.imageUrls.ct;
    promises.push(this.loadImage(activeSrc).then(img => this.currentImage = img));

    await Promise.all(promises);
    this.render();
  }

  // Cambia el filtro activo y actualiza la imagen
  async setFilter(filterType) {
    this.activeFilter = filterType;

    let targetSrc = null;
    if (filterType === "overlay") targetSrc = this.imageUrls.overlay;
    else if (filterType === "checkerboard") targetSrc = this.imageUrls.checkerboard;
    else if (filterType === "diff") targetSrc = this.imageUrls.diff;
    else if (filterType === "ct") targetSrc = this.imageUrls.ct;
    else if (filterType === "mr") targetSrc = this.imageUrls.mr;

    if (targetSrc) {
      this.currentImage = await this.loadImage(targetSrc);
    }
    this.render();
  }

  render() {
    const { ctx, canvas } = this;
    if (!canvas.width || !canvas.height) return;

    // Fondo limpio en Tema Claro (#f8fafc)
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cuadrícula médica sutil
    this.drawBackgroundGrid();

    // Guardar contexto para aplicar transformación Zoom & Pan
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.scale, this.scale);

    // Dibujar la imagen médica
    if (this.activeFilter === "alpha_blend" && this.fixedImage && this.movingImage) {
      // Mezcla continua entre CT y RM
      ctx.drawImage(this.fixedImage, 0, 0, 512, 512);
      ctx.globalAlpha = this.alphaValue;
      ctx.drawImage(this.movingImage, 0, 0, 512, 512);
      ctx.globalAlpha = 1.0;
    } else if (this.activeFilter === "split_curtain" && this.fixedImage && this.movingImage) {
      // Cortina dividida: Izquierda CT, Derecha RM
      const cutPx = Math.round(this.splitPos * 512);
      // Parte izquierda (CT)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cutPx, 512);
      ctx.clip();
      ctx.drawImage(this.fixedImage, 0, 0, 512, 512);
      ctx.restore();

      // Parte derecha (RM)
      ctx.save();
      ctx.beginPath();
      ctx.rect(cutPx, 0, 512 - cutPx, 512);
      ctx.clip();
      ctx.drawImage(this.movingImage, 0, 0, 512, 512);
      ctx.restore();
    } else if (this.currentImage) {
      // Dibujar imagen precalculada directa (Falso Color, Checkerboard, Diff, CT o MR)
      ctx.drawImage(this.currentImage, 0, 0, 512, 512);
    } else if (this.fixedImage) {
      ctx.drawImage(this.fixedImage, 0, 0, 512, 512);
    } else {
      // Placeholder elegante si está cargando
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = "#64748b";
      ctx.font = "14px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Cargando imagen médica...", 256, 256);
    }

    // Marco clínico delimitador de la tomografía
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5 / this.scale;
    ctx.strokeRect(0, 0, this.imgWidth, this.imgHeight);

    // Dibujar capa vectorial CPS en el mismo espacio físico
    if (this.cpsRenderer) {
      this.cpsRenderer.draw(ctx, this.scale);
    }

    ctx.restore();

    // Dibujar línea divisoria si la cortina está activa
    if (this.activeFilter === "split_curtain") {
      this.drawCurtainOverlay();
    }
  }

  drawBackgroundGrid() {
    const { ctx, canvas } = this;
    ctx.strokeStyle = "#edf2f7";
    ctx.lineWidth = 1;
    const gridSize = 32;
    const startX = (this.panX % (gridSize * this.scale));
    const startY = (this.panY % (gridSize * this.scale));

    ctx.beginPath();
    for (let x = startX; x < canvas.width; x += gridSize * this.scale) {
      ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height);
    }
    for (let y = startY; y < canvas.height; y += gridSize * this.scale) {
      ctx.moveTo(0, y); ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();
  }

  drawCurtainOverlay() {
    const { ctx } = this;
    const curtainScreenX = this.panX + this.splitPos * this.imgWidth * this.scale;
    const topY = Math.max(this.panY, 0);
    const bottomY = Math.min(this.panY + this.imgHeight * this.scale, this.canvas.height);

    ctx.save();
    // Línea divisoria blanca con borde azul
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(curtainScreenX, topY);
    ctx.lineTo(curtainScreenX, bottomY);
    ctx.stroke();

    // Tirador circular central
    const midY = (topY + bottomY) / 2;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(curtainScreenX, midY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Icono doble flecha
    ctx.fillStyle = "#2563eb";
    ctx.font = "bold 11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("◀ ▶", curtainScreenX, midY);

    ctx.restore();
  }
}

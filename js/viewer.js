/**
 * viewer.js - Motor de Renderizado HTML5 Canvas de Alto Rendimiento
 * Soporta filtros biomédicos en tiempo real:
 * - Superposición Falso Color Bimodal (Verde=Fijo / Magenta=Móvil)
 * - Tablero de Ajedrez Dinámico (Checkerboard 4x4 a 32x32)
 * - Mezcla Continua de Opacidad (Alpha Blending 0-100%)
 * - Mapa de Calor de Diferencia Absoluta Residual (Paleta Inferno/Magma)
 * - Efecto Cortina Dividida (Split Curtain / Swipe interactivo)
 * - Zoom y Pan interactivo con matriz de transformación y reset de vista.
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
    this.activeFilter = "false_color"; // 'false_color' | 'checkerboard' | 'alpha_blend' | 'difference' | 'split_curtain'
    this.checkerSize = 8;             // 4 a 32
    this.alphaValue = 0.5;            // 0.0 a 1.0
    this.splitPos = 0.5;              // 0.0 a 1.0 (posición del corte cortina)
    this.isDraggingCurtain = false;

    // Imágenes y buffers en memoria
    this.fixedImage = null;
    this.movingImage = null;
    this.fixedImageData = null;
    this.movingImageData = null;

    // Offscreen canvas para precomputación de buffers de píxeles
    this.offscreenCanvas = document.createElement("canvas");
    this.offscreenCanvas.width = this.imgWidth;
    this.offscreenCanvas.height = this.imgHeight;
    this.offCtx = this.offscreenCanvas.getContext("2d", { willReadFrequently: true });

    this.blendCache = {
      falseColor: null,
      difference: null,
      dirty: true
    };

    // Paleta Magma precalculada (256 colores RGBA)
    this.magmaPalette = this.generateMagmaPalette();

    // Enlace de eventos del ratón
    this.setupEventListeners();
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());
  }

  generateMagmaPalette() {
    const palette = new Uint32Array(256);
    // Interpolación Magma/Inferno: Negro -> Púrpura -> Magenta -> Naranja -> Amarillo -> Blanco
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let r, g, b;
      if (t < 0.25) {
        const u = t / 0.25;
        r = Math.round(15 + 60 * u);
        g = Math.round(10 + 15 * u);
        b = Math.round(30 + 80 * u);
      } else if (t < 0.5) {
        const u = (t - 0.25) / 0.25;
        r = Math.round(75 + 115 * u);
        g = Math.round(25 + 30 * u);
        b = Math.round(110 - 20 * u);
      } else if (t < 0.75) {
        const u = (t - 0.5) / 0.25;
        r = Math.round(190 + 55 * u);
        g = Math.round(55 + 95 * u);
        b = Math.round(90 - 55 * u);
      } else {
        const u = (t - 0.75) / 0.25;
        r = Math.round(245 + 10 * u);
        g = Math.round(150 + 95 * u);
        b = Math.round(35 + 180 * u);
      }
      palette[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    return palette;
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
    const padding = 40;
    const availW = this.canvas.width - padding * 2;
    const availH = this.canvas.height - padding * 2;
    const scaleFactor = Math.min(availW / this.imgWidth, availH / this.imgHeight, 1.3);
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
      const newScale = Math.min(Math.max(this.scale * zoomFactor, 0.3), 10.0);

      this.panX = mouseX - (mouseX - this.panX) * (newScale / this.scale);
      this.panY = mouseY - (mouseY - this.panY) * (newScale / this.scale);
      this.scale = newScale;

      this.render();
      if (this.onViewChange) this.onViewChange(this.scale, this.panX, this.panY);
    }, { passive: false });

    this.canvas.addEventListener("mousedown", (e) => {
      if (e.button === 1 || e.shiftKey || e.altKey) { // Pan con botón medio o Shift
        this.isPanning = true;
        this.startPanX = e.clientX - this.panX;
        this.startPanY = e.clientY - this.panY;
        this.canvas.style.cursor = "grabbing";
        return;
      }

      // Comprobar si el clic está sobre el tirador de la cortina
      if (this.activeFilter === "split_curtain") {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const curtainScreenX = this.panX + this.splitPos * this.imgWidth * this.scale;
        if (Math.abs(mouseX - curtainScreenX) < 16) {
          this.isDraggingCurtain = true;
          this.canvas.style.cursor = "col-resize";
          return;
        }
      }

      // Pan general con botón izquierdo si no se interactúa con landmarks
      if (e.button === 0 && !this.pointSelectedByCPS) {
        this.isPanning = true;
        this.startPanX = e.clientX - this.panX;
        this.startPanY = e.clientY - this.panY;
        this.canvas.style.cursor = "grabbing";
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (this.isDraggingCurtain) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const imgX = (mouseX - this.panX) / (this.imgWidth * this.scale);
        this.splitPos = Math.max(0.01, Math.min(0.99, imgX));
        this.render();
        if (this.onCurtainChange) this.onCurtainChange(this.splitPos);
        return;
      }

      if (this.isPanning) {
        this.panX = e.clientX - this.startPanX;
        this.panY = e.clientY - this.startPanY;
        this.render();
        if (this.onViewChange) this.onViewChange(this.scale, this.panX, this.panY);
      }
    });

    window.addEventListener("mouseup", () => {
      if (this.isPanning) {
        this.isPanning = false;
        this.canvas.style.cursor = "default";
      }
      if (this.isDraggingCurtain) {
        this.isDraggingCurtain = false;
        this.canvas.style.cursor = "default";
      }
    });
  }

  // Carga asíncrona de imágenes médicas
  async loadImages(fixedSrc, movingSrc) {
    this.blendCache.dirty = true;
    const loadPromise = (src) => {
      return new Promise((resolve) => {
        if (!src) return resolve(null);
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => {
          console.warn(`[Viewer] Imagen no encontrada: ${src}. Usando generador procedural.`);
          resolve(null);
        };
        img.src = src;
      });
    };

    const [fImg, mImg] = await Promise.all([loadPromise(fixedSrc), loadPromise(movingSrc)]);
    this.fixedImage = fImg || this.createProceduralBrain("CT");
    this.movingImage = mImg || this.createProceduralBrain("MR");

    this.extractImageData();
    this.render();
  }

  // Generador de respaldo de cortes cerebrales procedurales
  createProceduralBrain(modality) {
    const c = document.createElement("canvas");
    c.width = this.imgWidth;
    c.height = this.imgHeight;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#0a0f1d";
    ctx.fillRect(0, 0, 512, 512);

    const isCT = modality === "CT";

    // Hueso / Calota craneal externa
    ctx.strokeStyle = isCT ? "#f8fafc" : "#64748b";
    ctx.lineWidth = isCT ? 14 : 7;
    ctx.beginPath();
    ctx.ellipse(256, 256, 175, 210, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tejido cerebral / Parénquima
    ctx.fillStyle = isCT ? "#475569" : "#94a3b8";
    ctx.beginPath();
    ctx.ellipse(256, 256, 160, 195, 0, 0, Math.PI * 2);
    ctx.fill();

    // Circunvoluciones y surcos
    ctx.strokeStyle = isCT ? "#1e293b" : "#475569";
    ctx.lineWidth = 3;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(angle) * 110, 256 + Math.sin(angle) * 130);
      ctx.lineTo(256 + Math.cos(angle) * 155, 256 + Math.sin(angle) * 185);
      ctx.stroke();
    }

    // Ventrículos cerebrales
    ctx.fillStyle = isCT ? "#0f172a" : "#0284c7"; // LCR oscuro en CT, hiperintenso en T2/PD
    ctx.beginPath();
    ctx.ellipse(230, 245, 18, 48, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(282, 245, 18, 48, -0.15, 0, Math.PI * 2);
    ctx.fill();

    const img = new Image();
    img.src = c.toDataURL();
    return img;
  }

  extractImageData() {
    this.offCtx.clearRect(0, 0, 512, 512);
    this.offCtx.drawImage(this.fixedImage, 0, 0, 512, 512);
    this.fixedImageData = this.offCtx.getImageData(0, 0, 512, 512);

    this.offCtx.clearRect(0, 0, 512, 512);
    this.offCtx.drawImage(this.movingImage, 0, 0, 512, 512);
    this.movingImageData = this.offCtx.getImageData(0, 0, 512, 512);

    this.blendCache.dirty = true;
  }

  buildFalseColorBuffer() {
    if (!this.fixedImageData || !this.movingImageData) return null;
    const fData = this.fixedImageData.data;
    const mData = this.movingImageData.data;
    const outImg = this.offCtx.createImageData(512, 512);
    const outData = outImg.data;
    const len = fData.length;

    // Falso color bimodal:
    // Verde = Fija (CT) -> Canal G
    // Magenta = Móvil (MR) -> Canales R y B
    for (let i = 0; i < len; i += 4) {
      const fixedLum = fData[i];       // Escala de grises fija
      const movingLum = mData[i];     // Escala de grises móvil

      outData[i] = movingLum;          // R: Magenta
      outData[i + 1] = fixedLum;       // G: Verde fijo
      outData[i + 2] = movingLum;      // B: Magenta
      outData[i + 3] = 255;            // Alfa opaco
    }

    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    c.getContext("2d").putImageData(outImg, 0, 0);
    return c;
  }

  buildDifferenceBuffer() {
    if (!this.fixedImageData || !this.movingImageData) return null;
    const fData = this.fixedImageData.data;
    const mData = this.movingImageData.data;
    const outImg = this.offCtx.createImageData(512, 512);
    const buf32 = new Uint32Array(outImg.data.buffer);
    const numPixels = 512 * 512;

    for (let i = 0; i < numPixels; i++) {
      const idx4 = i * 4;
      const diff = Math.abs(fData[idx4] - mData[idx4]);
      // Mapear con paleta Magma
      buf32[i] = this.magmaPalette[diff];
    }

    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    c.getContext("2d").putImageData(outImg, 0, 0);
    return c;
  }

  render() {
    const { ctx, canvas } = this;
    if (!canvas.width || !canvas.height) return;

    // Limpiar fondo con dark theme médico (#0b0f19)
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Dibujar cuadrícula sutil de fondo
    this.drawBackgroundGrid();

    if (!this.fixedImage || !this.movingImage) {
      this.drawLoadingState();
      return;
    }

    // Guardar contexto para aplicar transformación Zoom & Pan
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.scale, this.scale);

    // Renderizado según filtro activo
    switch (this.activeFilter) {
      case "false_color":
        this.renderFalseColor();
        break;
      case "checkerboard":
        this.renderCheckerboard();
        break;
      case "alpha_blend":
        this.renderAlphaBlend();
        break;
      case "difference":
        this.renderDifference();
        break;
      case "split_curtain":
        this.renderSplitCurtain();
        break;
      default:
        this.renderFalseColor();
    }

    // Borde de la imagen médica
    ctx.strokeStyle = "rgba(6, 182, 212, 0.4)";
    ctx.lineWidth = 1 / this.scale;
    ctx.strokeRect(0, 0, this.imgWidth, this.imgHeight);

    // Si existe capa vectorial CPS adjunta, dibujarla en este espacio de coordenadas
    if (this.cpsRenderer) {
      this.cpsRenderer.draw(ctx, this.scale);
    }

    ctx.restore();

    // Dibujar elementos de pantalla fijos (como la línea guía de la cortina)
    if (this.activeFilter === "split_curtain") {
      this.drawCurtainOverlay();
    }
  }

  drawBackgroundGrid() {
    const { ctx, canvas } = this;
    ctx.strokeStyle = "rgba(30, 41, 59, 0.4)";
    ctx.lineWidth = 1;
    const gridSize = 40;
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

  renderFalseColor() {
    if (this.blendCache.dirty || !this.blendCache.falseColor) {
      this.blendCache.falseColor = this.buildFalseColorBuffer();
      this.blendCache.dirty = false;
    }
    if (this.blendCache.falseColor) {
      this.ctx.drawImage(this.blendCache.falseColor, 0, 0);
    }
  }

  renderCheckerboard() {
    const { ctx } = this;
    const k = this.checkerSize;
    const step = this.imgWidth / k;

    // Primero dibujar la imagen fija completa
    ctx.drawImage(this.fixedImage, 0, 0, 512, 512);

    // Dibujar los cuadros alternos de la imagen móvil
    for (let row = 0; row < k; row++) {
      for (let col = 0; col < k; col++) {
        if ((row + col) % 2 === 1) {
          const sx = col * step;
          const sy = row * step;
          ctx.drawImage(this.movingImage, sx, sy, step, step, sx, sy, step, step);
        }
      }
    }

    // Líneas de cuadrícula sutiles del checkerboard
    ctx.strokeStyle = "rgba(6, 182, 212, 0.25)";
    ctx.lineWidth = 1 / this.scale;
    ctx.beginPath();
    for (let i = 0; i <= k; i++) {
      ctx.moveTo(i * step, 0); ctx.lineTo(i * step, 512);
      ctx.moveTo(0, i * step); ctx.lineTo(512, i * step);
    }
    ctx.stroke();
  }

  renderAlphaBlend() {
    const { ctx } = this;
    ctx.globalAlpha = 1.0;
    ctx.drawImage(this.fixedImage, 0, 0, 512, 512);

    ctx.globalAlpha = this.alphaValue;
    ctx.drawImage(this.movingImage, 0, 0, 512, 512);
    ctx.globalAlpha = 1.0;
  }

  renderDifference() {
    if (this.blendCache.dirty || !this.blendCache.difference) {
      this.blendCache.difference = this.buildDifferenceBuffer();
      this.blendCache.dirty = false;
    }
    if (this.blendCache.difference) {
      this.ctx.drawImage(this.blendCache.difference, 0, 0);
    }
  }

  renderSplitCurtain() {
    const { ctx } = this;
    const splitX = Math.round(this.splitPos * this.imgWidth);

    // Lado izquierdo: Imagen Fija
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, 512);
    ctx.clip();
    ctx.drawImage(this.fixedImage, 0, 0, 512, 512);
    ctx.restore();

    // Lado derecho: Imagen Móvil
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, 512 - splitX, 512);
    ctx.clip();
    ctx.drawImage(this.movingImage, 0, 0, 512, 512);
    ctx.restore();

    // Línea de división en espacio de coordenadas de la imagen
    ctx.strokeStyle = "#06b6d4";
    ctx.lineWidth = 2 / this.scale;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, 512);
    ctx.stroke();
  }

  drawCurtainOverlay() {
    const { ctx, canvas } = this;
    const screenX = this.panX + this.splitPos * this.imgWidth * this.scale;
    const topY = Math.max(0, this.panY);
    const bottomY = Math.min(canvas.height, this.panY + this.imgHeight * this.scale);
    const centerY = (topY + bottomY) / 2;

    if (screenX >= 0 && screenX <= canvas.width) {
      // Glow exterior
      ctx.strokeStyle = "rgba(6, 182, 212, 0.4)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(screenX, topY);
      ctx.lineTo(screenX, bottomY);
      ctx.stroke();

      // Línea central
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(screenX, topY);
      ctx.lineTo(screenX, bottomY);
      ctx.stroke();

      // Tirador central
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#06b6d4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screenX, centerY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flechitas < >
      ctx.fillStyle = "#22d3ee";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("◂▸", screenX, centerY);
    }
  }

  drawLoadingState() {
    const { ctx, canvas } = this;
    ctx.fillStyle = "#38bdf8";
    ctx.font = "14px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Cargando corte y alineación científica...", canvas.width / 2, canvas.height / 2);
  }

  // Conversión entre coordenadas de pantalla y de la imagen (512x512)
  screenToImage(sx, sy) {
    return {
      x: (sx - this.panX) / this.scale,
      y: (sy - this.panY) / this.scale
    };
  }

  imageToScreen(ix, iy) {
    return {
      x: this.panX + ix * this.scale,
      y: this.panY + iy * this.scale
    };
  }
}

window.ScientificViewer = ScientificViewer;

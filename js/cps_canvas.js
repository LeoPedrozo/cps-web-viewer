/**
 * cps_canvas.js - Capa Vectorial de Contornos, Landmarks y Correspondencias CPS
 * Especializado para el Experimento 3: Registro Directo sobre Ventrículos Cerebrales (SynthSeg N=64).
 * 
 * Responsable de la auditoría geométrica clínica:
 * - Renderizado de contornos ventriculares cerrados de SynthSeg (N=64 nodos):
 *   * Cian (#06b6d4) para Tomografía Fija (CT)
 *   * Fucsia (#ec4899) para Resonancia Móvil inicial (Sin Registro MR)
 *   * Verde Esmeralda (#10b981) para Resonancia Registrada por el método activo
 * - Vectores de desplazamiento bimodal con color degradado continuo según la magnitud del TRE_i:
 *   * Verde Esmeralda (<1.5 mm) -> Ámbar (1.5 - 3.0 mm) -> Rojo Clínico (>3.0 mm)
 * - Detección de Hover y Clic de alta precisión sobre los 64 puntos homólogos
 * - Tarjeta flotante de auditoría anatómica y telemetría de coordenadas
 */

class CPSCanvasRenderer {
  constructor(viewer) {
    this.viewer = viewer;
    this.viewer.cpsRenderer = this;

    // Estado vectorial de landmarks
    this.fixedPoints = [];
    this.movingPoints = [];
    this.treLandmarks = [];
    this.dxLandmarks = [];
    this.dyLandmarks = [];
    this.spacing = [0.654, 0.654];
    this.structure = "ventriculos_directo";
    this.methodId = "cps_aislado";

    // Toggles de visualización
    this.showPoints = true;
    this.showVectors = true;
    this.showMasks = true;
    this.showSkull = false;

    // Estado interactivo
    this.hoveredIndex = null;
    this.selectedIndex = null;

    // Callbacks
    this.onSelect = null;
    this.onHover = null;

    this.bindEvents();
  }

  // Asigna los datos del paciente y método activo
  setData(patientData, methodId, showSkull) {
    this.methodId = methodId || "cps_aislado";
    this.structure = patientData ? (patientData.structure || "ventriculos_directo") : "ventriculos_directo";

    if (showSkull !== undefined) {
      if (typeof showSkull === "boolean") {
        this.showSkull = showSkull;
      } else if (typeof showSkull === "string") {
        this.showSkull = (showSkull === "ventriculos" || showSkull === "calota");
      }
    } else {
      this.showSkull = (this.structure === "ventriculos" || this.structure === "ventriculos_synthseg");
    }

    if (patientData) {
      this.spacing = patientData.spacing_mm || [0.654, 0.654];
      this.fixedPoints = patientData.fixed_points || patientData.fixed_ventricles || [];
      this.fixedSkull = patientData.fixed_skull || [];

      const mData = patientData.methods ? patientData.methods[this.methodId] : null;
      if (mData) {
        this.movingPoints = mData.moving_points || mData.moving_ventricles || this.fixedPoints;
        this.movingSkull = mData.moving_skull || this.fixedSkull;
        this.treLandmarks = mData.tre_landmarks || [];
        this.dxLandmarks = mData.dx_landmarks || [];
        this.dyLandmarks = mData.dy_landmarks || [];
      } else {
        this.movingPoints = this.fixedPoints;
        this.movingSkull = this.fixedSkull;
        this.treLandmarks = new Array(this.fixedPoints.length).fill(0);
        this.dxLandmarks = new Array(this.fixedPoints.length).fill(0);
        this.dyLandmarks = new Array(this.fixedPoints.length).fill(0);
      }
    } else {
      this.fixedPoints = [];
      this.movingPoints = [];
      this.fixedSkull = [];
      this.movingSkull = [];
      this.treLandmarks = [];
      this.dxLandmarks = [];
      this.dyLandmarks = [];
    }

    // Si el índice seleccionado excede el nuevo conjunto de puntos, restablecer
    if (this.selectedIndex !== null && this.selectedIndex >= this.fixedPoints.length) {
      this.selectedIndex = null;
    }

    this.viewer.render();
  }

  // Vinculación de eventos de ratón para hover y clic de precisión
  bindEvents() {
    const canvas = this.viewer.canvas;

    canvas.addEventListener("mousemove", (e) => {
      if (this.viewer.isPanning || this.viewer.isDraggingCurtain) return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const imgPos = this.viewer.screenToImage(mouseX, mouseY);
      const hit = this.hitTest(imgPos.x, imgPos.y);

      if (hit !== this.hoveredIndex) {
        this.hoveredIndex = hit;
        this.viewer.render();
        if (this.onHover) {
          this.onHover(this.hoveredIndex !== null ? this.getLandmarkDetails(this.hoveredIndex) : null);
        }
      }

      if (hit !== null) {
        canvas.style.cursor = "pointer";
      } else if (!this.viewer.isPanning) {
        canvas.style.cursor = "default";
      }
    });

    canvas.addEventListener("click", (e) => {
      if (this.viewer.isDraggingCurtain) return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const imgPos = this.viewer.screenToImage(mouseX, mouseY);
      const hit = this.hitTest(imgPos.x, imgPos.y);

      if (hit !== null) {
        this.selectedIndex = hit;
        this.viewer.pointSelectedByCPS = true;
        this.viewer.render();
        if (this.onSelect) {
          this.onSelect(this.getLandmarkDetails(hit));
        }
      } else {
        // Clic en espacio vacío para deseleccionar
        if (this.selectedIndex !== null) {
          this.selectedIndex = null;
          this.viewer.pointSelectedByCPS = false;
          this.viewer.render();
          if (this.onSelect) this.onSelect(null);
        }
      }
    });
  }

  // Prueba de impacto geométrica de alta precisión (evalúa puntos fijos y móviles)
  hitTest(ix, iy) {
    if (!this.fixedPoints || !this.fixedPoints.length) return null;

    // Tolerancia adaptativa al zoom del visor (mínimo 6 px de imagen, 14 px en pantalla)
    const threshold = Math.max(14 / this.viewer.scale, 5.0);
    let closestIdx = null;
    let minD = Infinity;

    for (let i = 0; i < this.fixedPoints.length; i++) {
      const fp = this.fixedPoints[i];
      const dFixed = Math.hypot(fp[0] - ix, fp[1] - iy);
      if (dFixed < threshold && dFixed < minD) {
        minD = dFixed;
        closestIdx = i;
      }

      // También verificar cercanía al landmark móvil correspondiente
      if (this.movingPoints && this.movingPoints[i]) {
        const mp = this.movingPoints[i];
        const dMoving = Math.hypot(mp[0] - ix, mp[1] - iy);
        if (dMoving < threshold && dMoving < minD) {
          minD = dMoving;
          closestIdx = i;
        }
      }
    }
    return closestIdx;
  }

  // Retorna la anatomía y métricas locales del landmark seleccionado
  getLandmarkDetails(i) {
    if (i === null || !this.fixedPoints[i]) return null;
    const fp = this.fixedPoints[i];
    const mp = (this.movingPoints && this.movingPoints[i]) ? this.movingPoints[i] : fp;
    const tre = this.treLandmarks[i] !== undefined ? this.treLandmarks[i] : 0.0;

    const sx = this.spacing[0];
    const sy = this.spacing[1];

    const dx_mm = this.dxLandmarks[i] !== undefined ? this.dxLandmarks[i] : (mp[0] - fp[0]) * sx;
    const dy_mm = this.dyLandmarks[i] !== undefined ? this.dyLandmarks[i] : (mp[1] - fp[1]) * sy;

    // Segmentación subanatómica de la cavidad ventricular (N=64 nodos SynthSeg)
    let subRegion = "Cuerpo Ventricular";
    if (i < 16) {
      subRegion = "Cuerno Frontal Izquierdo (Anterior)";
    } else if (i < 32) {
      subRegion = "Trígono & Cuerno Occipital Izquierdo";
    } else if (i < 48) {
      subRegion = "Cuerno Frontal Derecho (Anterior)";
    } else {
      subRegion = "Trígono & Cuerno Occipital Derecho";
    }

    return {
      index: i,
      total: this.fixedPoints.length,
      region: `Ventrículo Lateral (SynthSeg N=64) - ${subRegion}`,
      subRegion: subRegion,
      fixedPx: [Math.round(fp[0] * 10) / 10, Math.round(fp[1] * 10) / 10],
      fixedMm: [Math.round(fp[0] * sx * 10) / 10, Math.round(fp[1] * sy * 10) / 10],
      movingPx: [Math.round(mp[0] * 10) / 10, Math.round(mp[1] * 10) / 10],
      movingMm: [Math.round(mp[0] * sx * 10) / 10, Math.round(mp[1] * sy * 10) / 10],
      displacementMm: [Math.round(dx_mm * 1000) / 1000, Math.round(dy_mm * 1000) / 1000],
      treMm: Math.round(tre * 1000) / 1000,
      isStrictSuccess: tre < 2.0,
      isAcceptable: tre < 3.0
    };
  }

  // Selección programática
  selectLandmark(index) {
    if (index >= 0 && index < this.fixedPoints.length) {
      this.selectedIndex = index;
      this.viewer.render();
      if (this.onSelect) this.onSelect(this.getLandmarkDetails(index));
    }
  }

  // Función matemática de gradiente continuo para magnitud del TRE
  getTreGradientColor(tre, alpha = 0.8) {
    // tre < 1.5: Verde esmeralda (#10b981)
    // 1.5 - 2.5: Transición a Lima (#84cc16) y Ámbar (#f59e0b)
    // 2.5 - 4.0: Naranja (#f97316)
    // > 4.0: Rojo clínico intenso (#ef4444 / #dc2626)
    if (tre <= 1.5) {
      return `rgba(16, 185, 129, ${alpha})`;
    } else if (tre <= 2.2) {
      const t = (tre - 1.5) / 0.7;
      const r = Math.round(16 + t * (245 - 16));
      const g = Math.round(185 + t * (158 - 185));
      const b = Math.round(129 + t * (11 - 129));
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    } else if (tre <= 3.5) {
      const t = (tre - 2.2) / 1.3;
      const r = Math.round(245 + t * (239 - 245));
      const g = Math.round(158 + t * (68 - 158));
      const b = Math.round(11 + t * (68 - 11));
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    } else {
      return `rgba(239, 68, 68, ${Math.min(alpha + 0.1, 0.95)})`;
    }
  }

  // Renderizado principal en el contexto Canvas
  draw(ctx, scale) {
    if (!this.fixedPoints || !this.fixedPoints.length) return;

    // 1. Contornos poligonales anatómicos (SynthSeg N=64)
    if (this.showMasks) {
      this.drawContourMasks(ctx, scale);
    }

    // 2. Líneas de correspondencia vectorial con color degradado según magnitud TRE
    if (this.showVectors && this.movingPoints && this.movingPoints.length) {
      this.drawMatchingVectors(ctx, scale);
    }

    // 3. Puntos de landmarks (Cian CT, Fucsia RM, Esmeralda Registrado)
    if (this.showPoints) {
      this.drawLandmarkPoints(ctx, scale);
    }

    // 4. Resaltado de Hover o Selección
    this.drawHighlightSelection(ctx, scale);
  }

  // Renderizado de Contornos Cerrados (Calota Externa y Ventrículos SynthSeg)
  drawContourMasks(ctx, scale) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // 0. Si se activa calota externa (Estrategia 1: Calota -> Ventrículos), renderizarlo en ámbar #f59e0b
    if (this.showSkull && this.fixedSkull && this.fixedSkull.length >= 3) {
      // Calota Fija CT - Dorado/Ámbar (#f59e0b)
      ctx.strokeStyle = "rgba(245, 158, 11, 0.95)";
      ctx.lineWidth = 2.2 / scale;
      ctx.beginPath();
      ctx.moveTo(this.fixedSkull[0][0], this.fixedSkull[0][1]);
      for (let i = 1; i < this.fixedSkull.length; i++) {
        ctx.lineTo(this.fixedSkull[i][0], this.fixedSkull[i][1]);
      }
      ctx.closePath();
      ctx.stroke();

      // Calota Móvil RM Registrada / Inicial
      if (this.movingSkull && this.movingSkull.length >= 3) {
        const isBaseline = this.methodId === "sin_registro";
        ctx.strokeStyle = isBaseline ? "rgba(251, 146, 60, 0.90)" : "rgba(245, 158, 11, 0.85)";
        ctx.lineWidth = 1.8 / scale;
        ctx.setLineDash([5 / scale, 3 / scale]);
        ctx.beginPath();
        ctx.moveTo(this.movingSkull[0][0], this.movingSkull[0][1]);
        for (let i = 1; i < this.movingSkull.length; i++) {
          ctx.lineTo(this.movingSkull[i][0], this.movingSkull[i][1]);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 1. Contorno Ventricular Fijo Tomografía (CT) - CIAN DE ALTA VISIBILIDAD (#06b6d4)
    const N = this.fixedPoints.length;
    if (N >= 3) {
      ctx.strokeStyle = "rgba(6, 182, 212, 0.95)";
      ctx.lineWidth = 2.4 / scale;
      ctx.beginPath();
      ctx.moveTo(this.fixedPoints[0][0], this.fixedPoints[0][1]);
      for (let i = 1; i < N; i++) {
        ctx.lineTo(this.fixedPoints[i][0], this.fixedPoints[i][1]);
      }
      ctx.closePath();
      ctx.stroke();

      // 2. Contorno Ventricular Móvil Resonancia (RM)
      if (this.movingPoints && this.movingPoints.length === N) {
        const isBaseline = this.methodId === "sin_registro";

        if (isBaseline) {
          // FUCSIA (#ec4899) para Moving MR Inicial (Sin Registro / Perturbado)
          ctx.strokeStyle = "rgba(236, 72, 153, 0.95)";
        } else {
          // VERDE ESMERALDA (#10b981) para Moving MR Registrado
          ctx.strokeStyle = "rgba(16, 185, 129, 0.95)";
        }

        ctx.lineWidth = 2.4 / scale;
        ctx.beginPath();
        ctx.moveTo(this.movingPoints[0][0], this.movingPoints[0][1]);
        for (let i = 1; i < N; i++) {
          ctx.lineTo(this.movingPoints[i][0], this.movingPoints[i][1]);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Renderizado de Vectores de Desplazamiento Bimodal con Color Degradado Continuo
  drawMatchingVectors(ctx, scale) {
    const N = Math.min(this.fixedPoints.length, this.movingPoints.length);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = 1.4 / scale;

    for (let i = 0; i < N; i++) {
      const fp = this.fixedPoints[i];
      const mp = this.movingPoints[i];
      const tre = this.treLandmarks[i] !== undefined ? this.treLandmarks[i] : Math.hypot((mp[0] - fp[0]) * this.spacing[0], (mp[1] - fp[1]) * this.spacing[1]);

      // Color degradado dinámico según magnitud clínica del TRE_i
      ctx.strokeStyle = this.getTreGradientColor(tre, 0.85);

      ctx.beginPath();
      ctx.moveTo(fp[0], fp[1]);
      ctx.lineTo(mp[0], mp[1]);
      ctx.stroke();

      // Cabecera puntual de flecha en el extremo registrado
      if (tre > 1.2) {
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.arc(mp[0], mp[1], 1.2 / scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Renderizado de Puntos Fiduciarios / Landmarks
  drawLandmarkPoints(ctx, scale) {
    const N = this.fixedPoints.length;
    const rFixed = 3.4 / scale;
    const rMoving = 2.8 / scale;
    const isBaseline = this.methodId === "sin_registro";

    ctx.save();

    // 1. Landmarks Fijos CT (CIAN #06b6d4 con halo azul marino)
    for (let i = 0; i < N; i++) {
      const p = this.fixedPoints[i];
      ctx.fillStyle = "#06b6d4";
      ctx.strokeStyle = "#083344";
      ctx.lineWidth = 1.0 / scale;
      ctx.beginPath();
      ctx.arc(p[0], p[1], rFixed, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Landmarks Móviles RM (FUCSIA #ec4899 si Línea Base, VERDE ESMERALDA #10b981 si Registrado)
    if (this.movingPoints && this.movingPoints.length === N) {
      for (let i = 0; i < N; i++) {
        const p = this.movingPoints[i];
        if (isBaseline) {
          ctx.fillStyle = "#ec4899"; // Fucsia
          ctx.strokeStyle = "#500724";
        } else {
          ctx.fillStyle = "#10b981"; // Verde Esmeralda
          ctx.strokeStyle = "#064e3b";
        }
        ctx.lineWidth = 1.0 / scale;
        ctx.beginPath();
        ctx.arc(p[0], p[1], rMoving, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Renderizado de Resaltado para Hover y Selección
  drawHighlightSelection(ctx, scale) {
    const indicesToHighlight = [];
    if (this.hoveredIndex !== null) indicesToHighlight.push({ idx: this.hoveredIndex, isSelected: false });
    if (this.selectedIndex !== null && this.selectedIndex !== this.hoveredIndex) {
      indicesToHighlight.push({ idx: this.selectedIndex, isSelected: true });
    }

    indicesToHighlight.forEach(({ idx, isSelected }) => {
      const fp = this.fixedPoints[idx];
      const mp = (this.movingPoints && this.movingPoints[idx]) ? this.movingPoints[idx] : fp;
      const tre = this.treLandmarks[idx] !== undefined ? this.treLandmarks[idx] : 0;

      ctx.save();

      // Línea de correspondencia engrosada y brillante
      ctx.lineWidth = (isSelected ? 3.5 : 2.5) / scale;
      ctx.strokeStyle = this.getTreGradientColor(tre, 0.95);
      ctx.beginPath();
      ctx.moveTo(fp[0], fp[1]);
      ctx.lineTo(mp[0], mp[1]);
      ctx.stroke();

      // Halo pulsante en el punto fijo CT (Cian Luminoso #22d3ee)
      ctx.fillStyle = "rgba(6, 182, 212, 0.35)";
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], (isSelected ? 10 : 7.5) / scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#22d3ee";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6 / scale;
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], 4.8 / scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Halo en el punto móvil RM (Verde Esmeralda #34d399 o Fucsia #f472b6)
      const isBaseline = this.methodId === "sin_registro";
      ctx.fillStyle = isBaseline ? "rgba(236, 72, 153, 0.35)" : "rgba(16, 185, 129, 0.35)";
      ctx.beginPath();
      ctx.arc(mp[0], mp[1], (isSelected ? 9 : 7.0) / scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBaseline ? "#f472b6" : "#34d399";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6 / scale;
      ctx.beginPath();
      ctx.arc(mp[0], mp[1], 4.2 / scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Badge flotante con el índice (#i) y TRE_i
      const midX = (fp[0] + mp[0]) / 2;
      const midY = (fp[1] + mp[1]) / 2 - 14 / scale;

      const label = `Landmark #${idx} (${tre.toFixed(2)} mm)`;
      ctx.font = `bold ${Math.max(10, Math.round(11 / scale))}px 'Inter', sans-serif`;
      const textW = ctx.measureText(label).width;

      ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
      ctx.strokeStyle = tre < 2.0 ? "#10b981" : (tre < 3.0 ? "#f59e0b" : "#ef4444");
      ctx.lineWidth = 1.2 / scale;
      ctx.beginPath();
      ctx.roundRect(midX - textW / 2 - 7 / scale, midY - 14 / scale, textW + 14 / scale, 19 / scale, 4 / scale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, midX, midY - 4 / scale);

      ctx.restore();
    });
  }
}

window.CPSCanvasRenderer = CPSCanvasRenderer;

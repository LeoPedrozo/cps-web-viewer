/**
 * cps_canvas.js - Capa Vectorial de Puntos y Correspondencias CPS
 * Responsable de la auditoría geométrica punto a punto:
 * - Renderizado de N=128 puntos fijos (Cyan) y móviles transformados (Magenta/Amarillo)
 * - Mallas y líneas de correspondencia vectorial con gradiente de error TRE_i
 * - Detección de Hover (resaltado del par homólogo en tiempo real)
 * - Detección de Clic (fijación de selección y disparo de tarjeta de auditoría biomédica)
 * - Soporte especializado para Rejilla Sintética (Estrategia 2: Verdad Terreno)
 */

class CPSCanvasRenderer {
  constructor(viewer) {
    this.viewer = viewer;
    this.viewer.cpsRenderer = this;

    // Estado vectorial
    this.fixedPoints = [];
    this.movingPoints = [];
    this.treLandmarks = [];
    this.dxLandmarks = [];
    this.dyLandmarks = [];
    this.spacing = [0.6536, 0.6536];

    // Toggles de visualización
    this.showPoints = true;
    this.showVectors = true;
    this.showMasks = true;
    this.showDeformedGrid = true;
    this.showQuiver = true;

    // Datos deformables B-Spline (Experimento 5)
    this.deformedGrid = null;
    this.quiverData = null;
    this.jacobianSummary = null;

    // Estado interactivo
    this.hoveredIndex = null;
    this.selectedIndex = null;

    // Modo Rejilla Sintética (Estrategia 2)
    this.isSyntheticGrid = false;
    this.gridBase = null; // { points, skull_indices, brain_indices }
    this.gtPoints = null;

    // Callbacks
    this.onSelect = null;
    this.onHover = null;

    this.bindEvents();
  }

  setData(patientData, methodId, isSynthetic = false, gridData = null) {
    this.isSyntheticGrid = isSynthetic;
    this.structure = patientData ? (patientData.structure || "calota") : "calota";
    this.fixedSkull = null;
    this.movingSkull = null;
    this.fixedVentricles = null;
    this.movingVentricles = null;
    this.deformedGrid = null;
    this.quiverData = null;
    this.jacobianSummary = null;

    if (isSynthetic && gridData) {
      this.gridBase = gridData.base_grid;
      this.fixedPoints = gridData.base_grid.points;
      this.gtPoints = gridData.gt_deformed_points;
      
      const mData = gridData.methods[methodId] || {};
      this.movingPoints = mData.recovered_points || this.fixedPoints;
      this.treLandmarks = mData.point_errors || [];
      this.dxLandmarks = [];
      this.dyLandmarks = [];
      this.spacing = [0.6536, 0.6536];
    } else if (patientData) {
      this.spacing = patientData.spacing_mm || [0.6536, 0.6536];
      this.fixedPoints = patientData.fixed_points || [];
      this.fixedSkull = patientData.fixed_skull || null;
      this.fixedVentricles = patientData.fixed_ventricles || null;

      const mData = patientData.methods ? patientData.methods[methodId] : null;
      if (mData) {
        this.movingPoints = mData.moving_points || [];
        this.movingSkull = mData.moving_skull || null;
        this.movingVentricles = mData.moving_ventricles || null;
        this.treLandmarks = mData.tre_landmarks || [];
        this.dxLandmarks = mData.dx_landmarks || [];
        this.dyLandmarks = mData.dy_landmarks || [];
        this.deformedGrid = mData.deformed_grid || null;
        this.quiverData = mData.quiver || null;
        this.jacobianSummary = mData.jacobian_summary || null;
      } else {
        this.movingPoints = this.fixedPoints;
        this.movingSkull = this.fixedSkull;
        this.movingVentricles = this.fixedVentricles;
        this.treLandmarks = new Array(this.fixedPoints.length).fill(0);
        this.dxLandmarks = new Array(this.fixedPoints.length).fill(0);
        this.dyLandmarks = new Array(this.fixedPoints.length).fill(0);
      }
    }

    // Si había un punto seleccionado que excede la nueva longitud, deseleccionar
    if (this.selectedIndex !== null && this.selectedIndex >= this.fixedPoints.length) {
      this.selectedIndex = null;
    }

    this.viewer.render();
  }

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
        // Clic fuera para deseleccionar
        if (this.selectedIndex !== null) {
          this.selectedIndex = null;
          this.viewer.pointSelectedByCPS = false;
          this.viewer.render();
          if (this.onSelect) this.onSelect(null);
        }
      }
    });
  }

  hitTest(ix, iy) {
    if (!this.fixedPoints || !this.fixedPoints.length) return null;
    // Tolerancia de selección en espacio de imagen (inversa a la escala)
    const threshold = 12 / this.viewer.scale;
    let closestIdx = null;
    let minD = Infinity;

    for (let i = 0; i < this.fixedPoints.length; i++) {
      const fp = this.fixedPoints[i];
      const dFixed = Math.hypot(fp[0] - ix, fp[1] - iy);
      if (dFixed < threshold && dFixed < minD) {
        minD = dFixed;
        closestIdx = i;
      }

      // También probar cercanía al punto móvil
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

  getLandmarkDetails(i) {
    if (i === null || !this.fixedPoints[i]) return null;
    const fp = this.fixedPoints[i];
    const mp = (this.movingPoints && this.movingPoints[i]) ? this.movingPoints[i] : fp;
    const tre = this.treLandmarks[i] !== undefined ? this.treLandmarks[i] : 0.0;

    const sx = this.spacing[0];
    const sy = this.spacing[1];

    const dx_mm = this.dxLandmarks[i] !== undefined ? this.dxLandmarks[i] : (mp[0] - fp[0]) * sx;
    const dy_mm = this.dyLandmarks[i] !== undefined ? this.dyLandmarks[i] : (mp[1] - fp[1]) * sy;

    let region = "Calota Ósea";
    if (this.isSyntheticGrid && this.gridBase) {
      region = this.gridBase.skull_indices.includes(i) ? "Calota Ósea" : "Parénquima";
    } else if (this.structure === "ventriculos_directo") {
      region = "Ventrículo Lateral (Registro Directo en Cavidades / Sin Calota)";
    } else if (this.structure === "bspline_deformable") {
      region = "Ventrículo Cerebral (Brain Shift & Registro Deformable B-Spline)";
    } else if (this.structure === "ventriculos_synthseg") {
      region = "Ventrículo Lateral (SynthSeg)";
    }

    return {
      index: i,
      total: this.fixedPoints.length,
      region: region,
      fixedPx: [fp[0], fp[1]],
      fixedMm: [Math.round(fp[0] * sx * 10) / 10, Math.round(fp[1] * sy * 10) / 10],
      movingPx: [mp[0], mp[1]],
      movingMm: [Math.round(mp[0] * sx * 10) / 10, Math.round(mp[1] * sy * 10) / 10],
      displacementMm: [Math.round(dx_mm * 1000) / 1000, Math.round(dy_mm * 1000) / 1000],
      treMm: Math.round(tre * 1000) / 1000,
      isSuccess: tre < 2.0
    };
  }

  selectLandmark(index) {
    if (index >= 0 && index < this.fixedPoints.length) {
      this.selectedIndex = index;
      this.viewer.render();
      if (this.onSelect) this.onSelect(this.getLandmarkDetails(index));
    }
  }

  draw(ctx, scale) {
    if (!this.fixedPoints || !this.fixedPoints.length) return;

    // 0. Si estamos en Registro Deformable B-Spline (Experimento 5), renderizar Malla Deformada y Quiver
    if (this.structure === "bspline_deformable") {
      if (this.showDeformedGrid && this.deformedGrid && this.deformedGrid.length) {
        this.drawDeformedGrid(ctx, scale);
      }
      if (this.showQuiver && this.quiverData && this.quiverData.x && this.quiverData.x.length) {
        this.drawQuiverField(ctx, scale);
      }
    }

    const isGrid = this.isSyntheticGrid;

    // 1. Dibujar polígonos/malla continua (si toggle activo)
    if (this.showMasks) {
      if (isGrid) {
        this.drawSyntheticGridMesh(ctx, scale);
      } else {
        this.drawContourMasks(ctx, scale);
      }
    }

    // 2. Dibujar líneas de correspondencia vectorial (Vectores de desplazamiento)
    if (this.showVectors && this.movingPoints && this.movingPoints.length) {
      this.drawMatchingVectors(ctx, scale);
    }

    // 3. Dibujar puntos de landmarks
    if (this.showPoints) {
      this.drawLandmarkPoints(ctx, scale);
    }

    // 4. Dibujar resaltado de Hover o Selección
    this.drawHighlightSelection(ctx, scale);
  }

  drawContourMasks(ctx, scale) {
    // Si estamos en Registro Directo sobre Ventrículos (Experimento 4: CPS en Cavidades / Sin Calota)
    if (this.structure === "ventriculos_directo") {
      const N = this.fixedPoints.length;
      if (N < 3) return;

      // 1. Contorno de VENTRÍCULOS CEREBRALES (Estructura diana del registro directo CPS)
      // Fijo: Verde Esmeralda (#10b981)
      ctx.strokeStyle = "rgba(16, 185, 129, 0.95)";
      ctx.lineWidth = 2.4 / scale;
      ctx.beginPath();
      ctx.moveTo(this.fixedPoints[0][0], this.fixedPoints[0][1]);
      for (let i = 1; i < N; i++) {
        ctx.lineTo(this.fixedPoints[i][0], this.fixedPoints[i][1]);
      }
      ctx.closePath();
      ctx.stroke();

      // Móvil Ventrículos: Ámbar (#f59e0b)
      if (this.movingPoints && this.movingPoints.length === N) {
        ctx.strokeStyle = "rgba(245, 158, 11, 0.95)";
        ctx.lineWidth = 2.4 / scale;
        ctx.beginPath();
        ctx.moveTo(this.movingPoints[0][0], this.movingPoints[0][1]);
        for (let i = 1; i < N; i++) {
          ctx.lineTo(this.movingPoints[i][0], this.movingPoints[i][1]);
        }
        ctx.closePath();
        ctx.stroke();
      }
      return;
    }

    // Si tenemos simultáneamente Calota y Ventrículos (Estrategia 1: Validación Anatómica Desacoplada)
    if (this.fixedSkull && this.fixedSkull.length > 2 && this.fixedVentricles && this.fixedVentricles.length > 2) {
      // 1. Contorno de CALOTA ÓSEA (Fase 1 Global CPS: Donde se calculó el registro)
      // Fijo: Cyan
      ctx.strokeStyle = "rgba(6, 182, 212, 0.85)";
      ctx.lineWidth = 1.6 / scale;
      ctx.beginPath();
      ctx.moveTo(this.fixedSkull[0][0], this.fixedSkull[0][1]);
      for (let i = 1; i < this.fixedSkull.length; i++) {
        ctx.lineTo(this.fixedSkull[i][0], this.fixedSkull[i][1]);
      }
      ctx.closePath();
      ctx.stroke();

      // Móvil Calota: Magenta
      if (this.movingSkull && this.movingSkull.length === this.fixedSkull.length) {
        ctx.strokeStyle = "rgba(236, 72, 153, 0.85)";
        ctx.lineWidth = 1.6 / scale;
        ctx.beginPath();
        ctx.moveTo(this.movingSkull[0][0], this.movingSkull[0][1]);
        for (let i = 1; i < this.movingSkull.length; i++) {
          ctx.lineTo(this.movingSkull[i][0], this.movingSkull[i][1]);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // 2. Contorno de VENTRÍCULOS CEREBRALES (Fase de Validación Anatómica de TRE)
      // Fijo: Verde Esmeralda (#10b981)
      ctx.strokeStyle = "rgba(16, 185, 129, 0.95)";
      ctx.lineWidth = 2.4 / scale;
      ctx.beginPath();
      ctx.moveTo(this.fixedVentricles[0][0], this.fixedVentricles[0][1]);
      for (let i = 1; i < this.fixedVentricles.length; i++) {
        ctx.lineTo(this.fixedVentricles[i][0], this.fixedVentricles[i][1]);
      }
      ctx.closePath();
      ctx.stroke();

      // Móvil Ventrículos: Ámbar (#f59e0b)
      if (this.movingVentricles && this.movingVentricles.length === this.fixedVentricles.length) {
        ctx.strokeStyle = "rgba(245, 158, 11, 0.95)";
        ctx.lineWidth = 2.4 / scale;
        ctx.beginPath();
        ctx.moveTo(this.movingVentricles[0][0], this.movingVentricles[0][1]);
        for (let i = 1; i < this.movingVentricles.length; i++) {
          ctx.lineTo(this.movingVentricles[i][0], this.movingVentricles[i][1]);
        }
        ctx.closePath();
        ctx.stroke();
      }
      return;
    }

    const N = this.fixedPoints.length;
    if (N < 3) return;

    // Contorno Fijo (Cyan semitransparente)
    ctx.strokeStyle = "rgba(6, 182, 212, 0.7)";
    ctx.lineWidth = 1.8 / scale;
    ctx.beginPath();
    ctx.moveTo(this.fixedPoints[0][0], this.fixedPoints[0][1]);
    for (let i = 1; i < N; i++) {
      ctx.lineTo(this.fixedPoints[i][0], this.fixedPoints[i][1]);
    }
    ctx.closePath();
    ctx.stroke();

    // Contorno Móvil (Magenta semitransparente)
    if (this.movingPoints && this.movingPoints.length === N) {
      ctx.strokeStyle = "rgba(236, 72, 153, 0.7)";
      ctx.lineWidth = 1.8 / scale;
      ctx.beginPath();
      ctx.moveTo(this.movingPoints[0][0], this.movingPoints[0][1]);
      for (let i = 1; i < N; i++) {
        ctx.lineTo(this.movingPoints[i][0], this.movingPoints[i][1]);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  drawDeformedGrid(ctx, scale) {
    if (!this.deformedGrid || !this.deformedGrid.length) return;
    ctx.save();
    // Renderizado de la cuadrícula deformada en Cyan / Sky Blue
    ctx.strokeStyle = "rgba(14, 165, 233, 0.75)";
    ctx.lineWidth = 1.0 / scale;
    ctx.beginPath();
    for (let s = 0; s < this.deformedGrid.length; s++) {
      const seg = this.deformedGrid[s];
      if (!seg || seg.length < 2) continue;
      ctx.moveTo(seg[0][0], seg[0][1]);
      for (let i = 1; i < seg.length; i++) {
        ctx.lineTo(seg[i][0], seg[i][1]);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawQuiverField(ctx, scale) {
    if (!this.quiverData || !this.quiverData.x || !this.quiverData.x.length) return;
    const { x, y, u, v } = this.quiverData;
    ctx.save();
    // Vectores de desplazamiento u(x), v(x) en color coral/violeta con cabezas de flecha
    ctx.strokeStyle = "rgba(244, 63, 94, 0.85)";
    ctx.fillStyle = "rgba(244, 63, 94, 0.85)";
    ctx.lineWidth = 1.2 / scale;
    const headLen = 4.0 / scale;

    for (let i = 0; i < x.length; i++) {
      const x0 = x[i];
      const y0 = y[i];
      const dx = u[i];
      const dy = v[i];
      const mag = Math.hypot(dx, dy);
      if (mag < 0.2) continue;

      const x1 = x0 + dx * 1.5;
      const y1 = y0 + dy * 1.5;

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      const angle = Math.atan2(y1 - y0, x1 - x0);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(
        x1 - headLen * Math.cos(angle - Math.PI / 6),
        y1 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        x1 - headLen * Math.cos(angle + Math.PI / 6),
        y1 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawSyntheticGridMesh(ctx, scale) {
    // 1. Círculos guía anatómicos de calota y parénquima
    ctx.strokeStyle = "rgba(6, 182, 212, 0.4)";
    ctx.lineWidth = 1.2 / scale;
    ctx.setLineDash([4 / scale, 4 / scale]);
    ctx.beginPath();
    ctx.arc(256, 256, 190, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(16, 185, 129, 0.3)";
    ctx.beginPath();
    ctx.arc(256, 256, 140, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Malla analítica Ground Truth (Cian punteada)
    if (this.gtPoints && this.gtPoints.length) {
      ctx.strokeStyle = "rgba(6, 182, 212, 0.35)";
      ctx.lineWidth = 1 / scale;
      ctx.setLineDash([3 / scale, 3 / scale]);
      const N = this.fixedPoints.length;
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const dBase = Math.hypot(this.fixedPoints[i][0] - this.fixedPoints[j][0], this.fixedPoints[i][1] - this.fixedPoints[j][1]);
          if (dBase <= 25.5) {
            ctx.beginPath();
            ctx.moveTo(this.gtPoints[i][0], this.gtPoints[i][1]);
            ctx.lineTo(this.gtPoints[j][0], this.gtPoints[j][1]);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }

    // 3. Malla recuperada por el método activo (Verde/Ámbar continua fina)
    if (this.movingPoints && this.movingPoints.length) {
      ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
      ctx.lineWidth = 1 / scale;
      const N = this.fixedPoints.length;
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const dBase = Math.hypot(this.fixedPoints[i][0] - this.fixedPoints[j][0], this.fixedPoints[i][1] - this.fixedPoints[j][1]);
          if (dBase <= 25.5) {
            ctx.beginPath();
            ctx.moveTo(this.movingPoints[i][0], this.movingPoints[i][1]);
            ctx.lineTo(this.movingPoints[j][0], this.movingPoints[j][1]);
            ctx.stroke();
          }
        }
      }
    }
  }

  drawMatchingVectors(ctx, scale) {
    const N = Math.min(this.fixedPoints.length, this.movingPoints.length);
    ctx.lineWidth = 1.2 / scale;

    for (let i = 0; i < N; i++) {
      const fp = this.fixedPoints[i];
      const mp = this.movingPoints[i];
      const tre = this.treLandmarks[i] !== undefined ? this.treLandmarks[i] : 0;

      // Color dinámico según TRE_i (Verde < 2mm, Amarillo < 3mm, Rojo >= 3mm)
      if (tre < 2.0) {
        ctx.strokeStyle = "rgba(16, 185, 129, 0.65)"; // Emerald
      } else if (tre < 3.0) {
        ctx.strokeStyle = "rgba(245, 158, 11, 0.75)"; // Amber
      } else {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";  // Red
      }

      ctx.beginPath();
      ctx.moveTo(fp[0], fp[1]);
      ctx.lineTo(mp[0], mp[1]);
      ctx.stroke();
    }
  }

  drawLandmarkPoints(ctx, scale) {
    const N = this.fixedPoints.length;
    const rFixed = 3.2 / scale;
    const rMoving = 2.6 / scale;
    const isGrid = this.isSyntheticGrid && this.gridBase;
    const isVent = this.structure === "ventriculos_synthseg" || this.structure === "ventriculos_directo" || this.structure === "bspline_deformable";

    // 1. Puntos Fijos (Cyan #06b6d4 / Verde Parénquima en Grid o Ventrículos)
    for (let i = 0; i < N; i++) {
      const p = this.fixedPoints[i];
      if (isGrid) {
        const isSkull = this.gridBase.skull_indices.includes(i);
        ctx.fillStyle = isSkull ? "#06b6d4" : "#10b981";
        ctx.strokeStyle = isSkull ? "#083344" : "#064e3b";
      } else if (isVent) {
        ctx.fillStyle = "#10b981"; // Verde esmeralda para ventrículos CT
        ctx.strokeStyle = "#064e3b";
      } else {
        ctx.fillStyle = "#06b6d4"; // Cyan para calota CT
        ctx.strokeStyle = "#083344";
      }
      ctx.lineWidth = 1 / scale;
      ctx.beginPath();
      ctx.arc(p[0], p[1], rFixed, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Puntos Móviles (Magenta #ec4899 / Ámbar #fbbf24 en Grid o Ventrículos)
    if (this.movingPoints && this.movingPoints.length === N) {
      for (let i = 0; i < N; i++) {
        const p = this.movingPoints[i];
        if (isGrid) {
          const isSkull = this.gridBase.skull_indices.includes(i);
          ctx.fillStyle = isSkull ? "#ec4899" : "#fbbf24";
          ctx.strokeStyle = isSkull ? "#500724" : "#78350f";
        } else if (isVent) {
          ctx.fillStyle = "#f59e0b"; // Ámbar/naranja para ventrículos RM registrados
          ctx.strokeStyle = "#78350f";
        } else {
          ctx.fillStyle = "#ec4899"; // Magenta para calota RM
          ctx.strokeStyle = "#500724";
        }
        ctx.lineWidth = 1 / scale;
        ctx.beginPath();
        ctx.arc(p[0], p[1], rMoving, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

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

      // Línea conectora gruesa y luminosa
      ctx.lineWidth = (isSelected ? 3.5 : 2.5) / scale;
      ctx.strokeStyle = tre < 2.0 ? "#10b981" : "#ef4444";
      ctx.beginPath();
      ctx.moveTo(fp[0], fp[1]);
      ctx.lineTo(mp[0], mp[1]);
      ctx.stroke();

      // Halo pulsante en el punto fijo
      ctx.fillStyle = "rgba(6, 182, 212, 0.35)";
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], (isSelected ? 9 : 7) / scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#22d3ee";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5 / scale;
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], 4.5 / scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Halo en el punto móvil
      ctx.fillStyle = "rgba(236, 72, 153, 0.4)";
      ctx.beginPath();
      ctx.arc(mp[0], mp[1], (isSelected ? 8 : 6.5) / scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f472b6";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5 / scale;
      ctx.beginPath();
      ctx.arc(mp[0], mp[1], 4.0 / scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Etiqueta flotante con el índice (#i) y TRE_i
      const midX = (fp[0] + mp[0]) / 2;
      const midY = (fp[1] + mp[1]) / 2 - 12 / scale;

      const label = `#${idx} (${tre.toFixed(2)} mm)`;
      ctx.font = `bold ${Math.max(10, Math.round(11 / scale))}px 'Inter', sans-serif`;
      const textW = ctx.measureText(label).width;

      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeStyle = tre < 2.0 ? "#10b981" : "#ef4444";
      ctx.lineWidth = 1 / scale;
      ctx.beginPath();
      ctx.roundRect(midX - textW / 2 - 6 / scale, midY - 14 / scale, textW + 12 / scale, 18 / scale, 4 / scale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, midX, midY - 5 / scale);
    });
  }
}

window.CPSCanvasRenderer = CPSCanvasRenderer;

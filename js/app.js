/**
 * app.js - Coordinador Principal de Estado e Interfaz de Usuario CPS
 * Conecta UI, DataService, ScientificViewer y CPSCanvasRenderer.
 */

document.addEventListener("DOMContentLoaded", async () => {
  // Inicialización de Lucide Icons si está disponible
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // 1. Instanciar Visor y Capa CPS
  const canvasElement = document.getElementById("main-canvas");
  const viewer = new ScientificViewer(canvasElement);
  const cpsRenderer = new CPSCanvasRenderer(viewer);

  // 2. Estado Global de la Aplicación
  const state = {
    experiment: "calota",        // 'calota' | 'ventriculos' | 'grid_sintetico'
    patientId: 1,
    slice: 12,
    method: "cps_gradient",      // 'sin_registro' | 'mi_directo' | 'cps_aislado' | 'cps_mattes' | 'cps_ants' | 'cps_gradient'
    filter: "false_color",       // 'false_color' | 'checkerboard' | 'alpha_blend' | 'difference' | 'split_curtain'
    angle: 30,                   // Para Experimento 3 (0, 15, 30, 45, 60, 75, 90)
    checkerSize: 8,
    alphaValue: 0.5,
    splitPos: 0.5,
    showPoints: true,
    showVectors: true,
    showMasks: true,
    activeTab: "comparativa",    // 'comparativa' | 'landmarks' | 'analisis_grid' | 'teoria'
    selectedLandmark: null
  };

  // 3. Almacén de Datos
  let dataCalotaSummary = null;
  let dataCalotaPatients = null;
  let dataVentSummary = null;
  let dataVentPatients = null;
  let dataGrid = null;

  // 4. Elementos de la UI
  const ui = {
    // Selectores principales
    expSelect: document.getElementById("exp-select"),
    patientContainer: document.getElementById("patient-control-container"),
    patientSelect: document.getElementById("patient-select"),
    sliceContainer: document.getElementById("slice-control-container"),
    sliceSlider: document.getElementById("slice-slider"),
    sliceBadge: document.getElementById("slice-badge"),
    angleContainer: document.getElementById("angle-control-container"),
    anglePills: document.querySelectorAll(".angle-pill"),
    methodSelect: document.getElementById("method-select"),
    filterSelect: document.getElementById("filter-select"),

    // Sliders de filtro
    checkerContainer: document.getElementById("checker-control-container"),
    checkerSlider: document.getElementById("checker-slider"),
    checkerBadge: document.getElementById("checker-badge"),
    alphaContainer: document.getElementById("alpha-control-container"),
    alphaSlider: document.getElementById("alpha-slider"),
    alphaBadge: document.getElementById("alpha-badge"),
    curtainContainer: document.getElementById("curtain-control-container"),
    curtainSlider: document.getElementById("curtain-slider"),
    curtainBadge: document.getElementById("curtain-badge"),

    // Toggles de capa
    togglePoints: document.getElementById("toggle-points"),
    toggleVectors: document.getElementById("toggle-vectors"),
    toggleMasks: document.getElementById("toggle-masks"),

    // Métricas en vivo
    treBadgeValue: document.getElementById("metric-tre-value"),
    treBadgeContainer: document.getElementById("metric-tre-badge"),
    dscBadgeValue: document.getElementById("metric-dsc-value"),
    cpuBadgeValue: document.getElementById("metric-cpu-value"),
    statusBadge: document.getElementById("metric-status-badge"),
    mouseCoordsTracker: document.getElementById("mouse-coords-tracker"),

    // Tarjeta Flotante de Auditoría
    auditCard: document.getElementById("audit-card"),
    auditCardClose: document.getElementById("audit-card-close"),
    auditLandmarkIdx: document.getElementById("audit-landmark-idx"),
    auditRegionBadge: document.getElementById("audit-region-badge"),
    auditFixedCoords: document.getElementById("audit-fixed-coords"),
    auditMovingCoords: document.getElementById("audit-moving-coords"),
    auditDisplacement: document.getElementById("audit-displacement"),
    auditTreValue: document.getElementById("audit-tre-value"),
    auditTrePill: document.getElementById("audit-tre-pill"),

    // Paneles inferiores
    tabs: document.querySelectorAll(".tab-btn"),
    tabContents: document.querySelectorAll(".tab-pane"),
    comparativeTableBody: document.getElementById("comparative-table-body"),
    landmarksTableBody: document.getElementById("landmarks-table-body"),
    gridAnalysisContainer: document.getElementById("grid-analysis-container"),

    // Botones de Zoom
    btnZoomIn: document.getElementById("btn-zoom-in"),
    btnZoomOut: document.getElementById("btn-zoom-out"),
    btnResetView: document.getElementById("btn-reset-view"),
    zoomLevelBadge: document.getElementById("zoom-level-badge")
  };

  // 5. Carga Inicial de Datos
  showAppLoading(true);
  try {
    const [cSummary, cPatients, vSummary, vPatients, gExp] = await Promise.all([
      DataService.getCalotaSummary(),
      DataService.getCalotaPatients(),
      DataService.getVentriculosSummary(),
      DataService.getVentriculosPatients(),
      DataService.getGridExperiments()
    ]);

    dataCalotaSummary = cSummary;
    dataCalotaPatients = cPatients;
    dataVentSummary = vSummary;
    dataVentPatients = vPatients;
    dataGrid = gExp;
  } catch (err) {
    console.error("Error crítico cargando datasets:", err);
  } finally {
    showAppLoading(false);
  }

  // 6. Configuración de Callbacks de Interacción
  cpsRenderer.onSelect = (details) => {
    state.selectedLandmark = details;
    renderAuditCard(details);
    highlightLandmarkRow(details ? details.index : null);
  };

  cpsRenderer.onHover = (details) => {
    if (!state.selectedLandmark) {
      if (details) {
        ui.mouseCoordsTracker.textContent = `Landmark #${details.index} | Fijo: (${details.fixedPx[0]}, ${details.fixedPx[1]}) | TRE: ${details.treMm} mm`;
      } else {
        ui.mouseCoordsTracker.textContent = `Zoom: ${(viewer.scale * 100).toFixed(0)}% | Panning: Activo`;
      }
    }
  };

  viewer.onViewChange = (scale) => {
    ui.zoomLevelBadge.textContent = `${Math.round(scale * 100)}%`;
  };

  viewer.onCurtainChange = (pos) => {
    state.splitPos = pos;
    ui.curtainSlider.value = Math.round(pos * 100);
    ui.curtainBadge.textContent = `${Math.round(pos * 100)}%`;
  };

  // 7. Funciones de Actualización de Interfaz
  async function updateActiveView() {
    updateFilterControlsVisibility();

    // Actualizar Visor
    viewer.activeFilter = state.filter;
    viewer.checkerSize = state.checkerSize;
    viewer.alphaValue = state.alphaValue;
    viewer.splitPos = state.splitPos;

    cpsRenderer.showPoints = state.showPoints;
    cpsRenderer.showVectors = state.showVectors;
    cpsRenderer.showMasks = state.showMasks;

    if (state.experiment === "calota") {
      ui.patientContainer.classList.remove("hidden");
      ui.sliceContainer.classList.remove("hidden");
      ui.angleContainer.classList.add("hidden");

      const pData = dataCalotaPatients ? dataCalotaPatients[String(state.patientId)] : null;
      if (pData) {
        state.slice = pData.slice;
        ui.sliceSlider.value = state.slice;
        ui.sliceBadge.textContent = `Corte ${state.slice}`;

        await viewer.loadImages(pData.fixed_image, pData.moving_image);
        cpsRenderer.setData(pData, state.method, false);

        const mData = pData.methods ? pData.methods[state.method] : null;
        updateMetrics(mData);
      }
    } else if (state.experiment === "ventriculos") {
      ui.patientContainer.classList.remove("hidden");
      ui.sliceContainer.classList.remove("hidden");
      ui.angleContainer.classList.add("hidden");

      const vData = dataVentPatients ? dataVentPatients[String(state.patientId)] : null;
      if (vData) {
        state.slice = vData.slice;
        ui.sliceSlider.value = state.slice;
        ui.sliceBadge.textContent = `Corte ${state.slice}`;

        await viewer.loadImages(vData.fixed_image, vData.moving_image);
        cpsRenderer.setData(vData, state.method, false);

        const mData = vData.methods ? vData.methods[state.method] : null;
        updateMetricsVentricles(mData);
      }
    } else if (state.experiment === "grid_sintetico") {
      ui.patientContainer.classList.add("hidden");
      ui.sliceContainer.classList.add("hidden");
      ui.angleContainer.classList.remove("hidden");

      // Cargar plantilla sintética
      await viewer.loadImages("images/grid_sintetico/synthetic_brain_template.png", "images/grid_sintetico/synthetic_brain_template.png");
      const angleKey = String(state.angle);
      const angleData = (dataGrid && dataGrid.by_angle) ? dataGrid.by_angle[angleKey] : null;

      if (angleData && dataGrid.base_grid) {
        const fullGridData = {
          base_grid: dataGrid.base_grid,
          gt_deformed_points: angleData.gt_deformed_points,
          methods: angleData.methods
        };
        cpsRenderer.setData(null, state.method, true, fullGridData);
        const mData = angleData.methods ? angleData.methods[state.method] : null;
        updateMetricsGrid(mData);
      }
    }

    // Actualizar tablas y tabs
    renderComparativeTable();
    renderLandmarksTable();
    if (state.experiment === "grid_sintetico") {
      renderGridAnalysis();
    }
  }

  function updateFilterControlsVisibility() {
    ui.checkerContainer.classList.toggle("hidden", state.filter !== "checkerboard");
    ui.alphaContainer.classList.toggle("hidden", state.filter !== "alpha_blend");
    ui.curtainContainer.classList.toggle("hidden", state.filter !== "split_curtain");
  }

  function updateMetrics(mData) {
    if (!mData) return;
    const tre = mData.mean_tre_mm !== undefined ? mData.mean_tre_mm : (mData.tre_mm || 0);
    const dsc = mData.dsc !== undefined ? mData.dsc : 0;
    const cpu = mData.cpu_time_s !== undefined ? mData.cpu_time_s : 0;
    const success = mData.success;

    // TRE Badge
    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));

    // DSC Badge
    ui.dscBadgeValue.textContent = `${(dsc * 100).toFixed(1)}%`;

    // CPU Badge
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    // Estado Clínico Badge
    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator bg-emerald-500"></span><span class="text-emerald-400 font-semibold">APROBADO CLINICAMENTE (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-950/60 border border-emerald-500/40 text-emerald-300";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-400 font-semibold">NO ALCANZADO (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-950/60 border border-red-500/40 text-red-300";
    }
  }

  function updateMetricsVentricles(mData) {
    if (!mData) return;
    const tre = mData.tre_vent_mm || 0;
    const dsc = mData.dsc_vent || 0;
    const cpu = mData.tiempo_s || 0;
    const success = mData.exito_vent;

    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    ui.dscBadgeValue.textContent = `${(dsc * 100).toFixed(1)}%`;
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator bg-emerald-500"></span><span class="text-emerald-400 font-semibold">ÉXITO VENTRICULAR (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-950/60 border border-emerald-500/40 text-emerald-300";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-400 font-semibold">ERROR ANATÓMICO (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-950/60 border border-red-500/40 text-red-300";
    }
  }

  function updateMetricsGrid(mData) {
    if (!mData) return;
    const tre = mData.tre_grid_mm || 0;
    const angErr = mData.error_angular_deg || 0;
    const cpu = mData.tiempo_s || 0;
    const success = mData.exito_clinico;

    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    ui.dscBadgeValue.textContent = `Δθ: ${angErr.toFixed(2)}°`;
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator bg-emerald-500"></span><span class="text-emerald-400 font-semibold">MALLA RECUPERADA (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-950/60 border border-emerald-500/40 text-emerald-300";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-400 font-semibold">COLAPSO DE MALLA (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-950/60 border border-red-500/40 text-red-300";
    }
  }

  function renderAuditCard(details) {
    if (!details) {
      ui.auditCard.classList.add("hidden");
      return;
    }

    ui.auditCard.classList.remove("hidden");
    ui.auditLandmarkIdx.textContent = `#${details.index}`;
    ui.auditRegionBadge.textContent = details.region;
    ui.auditFixedCoords.textContent = `(${details.fixedPx[0]}, ${details.fixedPx[1]}) px | [${details.fixedMm[0]}, ${details.fixedMm[1]}] mm`;
    ui.auditMovingCoords.textContent = `(${details.movingPx[0]}, ${details.movingPx[1]}) px | [${details.movingMm[0]}, ${details.movingMm[1]}] mm`;
    ui.auditDisplacement.textContent = `Δx: ${details.displacementMm[0]} mm, Δy: ${details.displacementMm[1]} mm`;
    ui.auditTreValue.textContent = `${details.treMm.toFixed(3)} mm`;

    if (details.isSuccess) {
      ui.auditTrePill.textContent = "CLÍNICAMENTE APROBADO (<2mm)";
      ui.auditTrePill.className = "text-xs font-semibold px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-500/40";
    } else {
      ui.auditTrePill.textContent = "DESVIACIÓN ELEVADA (≥2mm)";
      ui.auditTrePill.className = "text-xs font-semibold px-2 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-500/40";
    }
  }

  function renderComparativeTable() {
    const tbody = ui.comparativeTableBody;
    tbody.innerHTML = "";

    const methodLabels = {
      sin_registro: "Sin Registro (Perturbado 30°)",
      mi_directo: "MI Directo (Colapso sin CPS)",
      cps_aislado: "CPS Aislado (Fase 1)",
      cps_mattes: "CPS + Afín Mattes MI",
      cps_ants: "CPS + Afín ANTs CC",
      cps_gradient: "CPS + Afín Gradiente CC"
    };

    if (state.experiment === "calota" && dataCalotaPatients) {
      const pData = dataCalotaPatients[String(state.patientId)];
      if (!pData || !pData.methods) return;

      Object.entries(pData.methods).forEach(([mKey, mVal]) => {
        const isCurrent = mKey === state.method;
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-700/50 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mKey;
          ui.methodSelect.value = mKey;
          updateActiveView();
        };

        const tre = mVal.mean_tre_mm;
        const dsc = (mVal.dsc * 100).toFixed(1);
        const cpu = mVal.cpu_time_s.toFixed(3);
        const statusPill = mVal.success
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 font-medium">Aprobado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-950/80 text-red-400 border border-red-500/30 font-medium">Fallido</span>`;

        tr.innerHTML = `
          <td class="py-2 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-cyan-400"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-600"></span>'}
            <span class="${isCurrent ? "font-semibold text-cyan-300" : "text-slate-200"}">${methodLabels[mKey] || mKey}</span>
          </td>
          <td class="py-2 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-400 font-semibold" : (tre < 3.0 ? "text-amber-400" : "text-red-400")}">${tre.toFixed(2)} mm</td>
          <td class="py-2 px-3 font-mono text-right text-slate-300">${dsc}%</td>
          <td class="py-2 px-3 font-mono text-right text-slate-400">${cpu}s</td>
          <td class="py-2 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    } else if (state.experiment === "ventriculos" && dataVentPatients) {
      const vData = dataVentPatients[String(state.patientId)];
      if (!vData || !vData.methods) return;

      Object.entries(vData.methods).forEach(([mKey, mVal]) => {
        const isCurrent = mKey === state.method;
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-700/50 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mKey;
          ui.methodSelect.value = mKey;
          updateActiveView();
        };

        const tre = mVal.tre_vent_mm;
        const dsc = (mVal.dsc_vent * 100).toFixed(1);
        const cpu = mVal.tiempo_s.toFixed(3);
        const statusPill = mVal.exito_vent
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 font-medium">Aprobado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-950/80 text-red-400 border border-red-500/30 font-medium">Fallido</span>`;

        tr.innerHTML = `
          <td class="py-2 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-cyan-400"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-600"></span>'}
            <span class="${isCurrent ? "font-semibold text-cyan-300" : "text-slate-200"}">${methodLabels[mKey] || mKey}</span>
          </td>
          <td class="py-2 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-400 font-semibold" : (tre < 3.0 ? "text-amber-400" : "text-red-400")}">${tre.toFixed(2)} mm</td>
          <td class="py-2 px-3 font-mono text-right text-slate-300">${dsc}%</td>
          <td class="py-2 px-3 font-mono text-right text-slate-400">${cpu}s</td>
          <td class="py-2 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    } else if (state.experiment === "grid_sintetico" && dataGrid && dataGrid.by_angle) {
      const angleKey = String(state.angle);
      const angleData = dataGrid.by_angle[angleKey];
      if (!angleData || !angleData.methods) return;

      Object.entries(angleData.methods).forEach(([mKey, mVal]) => {
        const isCurrent = mKey === state.method;
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-700/50 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mKey;
          ui.methodSelect.value = mKey;
          updateActiveView();
        };

        const tre = mVal.tre_grid_mm;
        const ang = mVal.error_angular_deg.toFixed(2);
        const cpu = mVal.tiempo_s.toFixed(3);
        const statusPill = mVal.exito_clinico
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 font-medium">Recuperado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-950/80 text-red-400 border border-red-500/30 font-medium">Colapso</span>`;

        tr.innerHTML = `
          <td class="py-2 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-cyan-400"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-600"></span>'}
            <span class="${isCurrent ? "font-semibold text-cyan-300" : "text-slate-200"}">${methodLabels[mKey] || mKey}</span>
          </td>
          <td class="py-2 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-400 font-semibold" : (tre < 3.0 ? "text-amber-400" : "text-red-400")}">${tre.toFixed(2)} mm</td>
          <td class="py-2 px-3 font-mono text-right text-slate-300">Δθ: ${ang}°</td>
          <td class="py-2 px-3 font-mono text-right text-slate-400">${cpu}s</td>
          <td class="py-2 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  function renderLandmarksTable() {
    const tbody = ui.landmarksTableBody;
    tbody.innerHTML = "";

    const N = cpsRenderer.fixedPoints.length;
    if (!N) return;

    for (let i = 0; i < N; i++) {
      const details = cpsRenderer.getLandmarkDetails(i);
      if (!details) continue;

      const tr = document.createElement("tr");
      tr.id = `lm-row-${i}`;
      tr.className = `border-b border-slate-800 audit-table-row ${cpsRenderer.selectedIndex === i ? "selected" : ""}`;
      tr.onclick = () => {
        cpsRenderer.selectLandmark(i);
      };

      const treClass = details.isSuccess ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold";

      tr.innerHTML = `
        <td class="py-1.5 px-3 font-mono text-cyan-400">#${details.index}</td>
        <td class="py-1.5 px-3 text-slate-300 text-xs">${details.region}</td>
        <td class="py-1.5 px-3 font-mono text-slate-400 text-xs">(${details.fixedPx[0]}, ${details.fixedPx[1]})</td>
        <td class="py-1.5 px-3 font-mono text-slate-400 text-xs">(${details.movingPx[0]}, ${details.movingPx[1]})</td>
        <td class="py-1.5 px-3 font-mono text-slate-300 text-xs">${details.displacementMm[0]} / ${details.displacementMm[1]}</td>
        <td class="py-1.5 px-3 font-mono text-right ${treClass}">${details.treMm.toFixed(2)} mm</td>
      `;
      tbody.appendChild(tr);
    }
  }

  function highlightLandmarkRow(index) {
    document.querySelectorAll(".audit-table-row").forEach(r => r.classList.remove("selected"));
    if (index !== null) {
      const row = document.getElementById(`lm-row-${index}`);
      if (row) {
        row.classList.add("selected");
        row.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }

  function renderGridAnalysis() {
    if (!ui.gridAnalysisContainer || !dataGrid || !dataGrid.by_angle) return;
    const angleKey = String(state.angle);
    const angleData = dataGrid.by_angle[angleKey];
    if (!angleData || !angleData.methods) return;

    const m = angleData.methods[state.method];
    if (!m) return;

    ui.gridAnalysisContainer.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 p-2">
        <div class="glass-card p-4 rounded-xl">
          <div class="text-xs text-slate-400 uppercase font-semibold tracking-wider">TRE en Calota Ósea</div>
          <div class="text-2xl font-bold font-mono mt-1 ${m.tre_skull_mm < 2.0 ? "text-emerald-400" : "text-red-400"}">${m.tre_skull_mm.toFixed(3)} mm</div>
          <div class="text-xs text-slate-500 mt-1">Error perimetral sobre el anillo cortical óseo.</div>
        </div>
        <div class="glass-card p-4 rounded-xl">
          <div class="text-xs text-slate-400 uppercase font-semibold tracking-wider">TRE en Parénquima Cerebral</div>
          <div class="text-2xl font-bold font-mono mt-1 ${m.tre_brain_mm < 2.0 ? "text-emerald-400" : "text-red-400"}">${m.tre_brain_mm.toFixed(3)} mm</div>
          <div class="text-xs text-slate-500 mt-1">Error interno en núcleos profundos y sustancia blanca.</div>
        </div>
        <div class="glass-card p-4 rounded-xl">
          <div class="text-xs text-slate-400 uppercase font-semibold tracking-wider">Error Angular Residual (Δθ)</div>
          <div class="text-2xl font-bold font-mono mt-1 text-cyan-400">${m.error_angular_deg.toFixed(2)}°</div>
          <div class="text-xs text-slate-500 mt-1">Rotación recuperada vs ángulo analítico (${state.angle}°).</div>
        </div>
      </div>
    `;
  }

  function showAppLoading(show) {
    const loader = document.getElementById("app-loader");
    if (loader) {
      loader.classList.toggle("hidden", !show);
    }
  }

  // 8. Enlace de Eventos de la UI
  ui.expSelect.addEventListener("change", (e) => {
    state.experiment = e.target.value;
    updateActiveView();
  });

  ui.patientSelect.addEventListener("change", (e) => {
    state.patientId = parseInt(e.target.value, 10);
    updateActiveView();
  });

  ui.sliceSlider.addEventListener("input", (e) => {
    state.slice = parseInt(e.target.value, 10);
    ui.sliceBadge.textContent = `Corte ${state.slice}`;
    // Si se desea actualización en vivo al arrastrar
  });

  ui.sliceSlider.addEventListener("change", (e) => {
    state.slice = parseInt(e.target.value, 10);
    updateActiveView();
  });

  ui.anglePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      ui.anglePills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      state.angle = parseInt(pill.dataset.angle, 10);
      updateActiveView();
    });
  });

  ui.methodSelect.addEventListener("change", (e) => {
    state.method = e.target.value;
    updateActiveView();
  });

  ui.filterSelect.addEventListener("change", (e) => {
    state.filter = e.target.value;
    updateActiveView();
  });

  ui.checkerSlider.addEventListener("input", (e) => {
    state.checkerSize = parseInt(e.target.value, 10);
    ui.checkerBadge.textContent = `${state.checkerSize}x${state.checkerSize}`;
    viewer.checkerSize = state.checkerSize;
    viewer.render();
  });

  ui.alphaSlider.addEventListener("input", (e) => {
    state.alphaValue = parseInt(e.target.value, 10) / 100;
    ui.alphaBadge.textContent = `${e.target.value}%`;
    viewer.alphaValue = state.alphaValue;
    viewer.render();
  });

  ui.curtainSlider.addEventListener("input", (e) => {
    state.splitPos = parseInt(e.target.value, 10) / 100;
    ui.curtainBadge.textContent = `${e.target.value}%`;
    viewer.splitPos = state.splitPos;
    viewer.render();
  });

  ui.togglePoints.addEventListener("change", (e) => {
    state.showPoints = e.target.checked;
    cpsRenderer.showPoints = state.showPoints;
    viewer.render();
  });

  ui.toggleVectors.addEventListener("change", (e) => {
    state.showVectors = e.target.checked;
    cpsRenderer.showVectors = state.showVectors;
    viewer.render();
  });

  ui.toggleMasks.addEventListener("change", (e) => {
    state.showMasks = e.target.checked;
    cpsRenderer.showMasks = state.showMasks;
    viewer.render();
  });

  ui.auditCardClose.addEventListener("click", () => {
    cpsRenderer.selectedIndex = null;
    viewer.pointSelectedByCPS = false;
    viewer.render();
    renderAuditCard(null);
    highlightLandmarkRow(null);
  });

  // Botones de Zoom
  ui.btnZoomIn.addEventListener("click", () => {
    viewer.scale = Math.min(viewer.scale * 1.25, 10.0);
    viewer.render();
    ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
  });

  ui.btnZoomOut.addEventListener("click", () => {
    viewer.scale = Math.max(viewer.scale * 0.8, 0.3);
    viewer.render();
    ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
  });

  ui.btnResetView.addEventListener("click", () => {
    viewer.resetView();
    ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
  });

  // Tabs de análisis inferior
  ui.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      ui.tabs.forEach(t => t.classList.remove("active", "border-cyan-500", "text-cyan-400"));
      ui.tabContents.forEach(c => c.classList.add("hidden"));

      tab.classList.add("active", "border-cyan-500", "text-cyan-400");
      const targetId = tab.dataset.target;
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.remove("hidden");
    });
  });

  // Atajos de Teclado
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;

    if (e.key === "r" || e.key === "R") {
      viewer.resetView();
    } else if (e.key === "+" || e.key === "=") {
      viewer.scale = Math.min(viewer.scale * 1.2, 10.0);
      viewer.render();
    } else if (e.key === "-" || e.key === "_") {
      viewer.scale = Math.max(viewer.scale * 0.8, 0.3);
      viewer.render();
    } else if (e.key === "Escape") {
      ui.auditCardClose.click();
    }
  });

  // 9. Cargar vista inicial
  await updateActiveView();
});

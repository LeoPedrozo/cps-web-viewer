/**
 * app.js - Coordinador Principal de Estado e Interfaz de Usuario CPS
 * Conecta UI, DataService, ScientificViewer y CPSCanvasRenderer.
 * Tema Claro (Light Theme) con Imágenes Médicas Reales y Filtros Precalculados SimpleITK.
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
    experiment: "calota",        // 'calota' | 'ventriculos' | 'grid_sintetico' | 'ventriculos_directo'
    patientId: 1,
    slice: 12,
    method: "cps_gradient",      // 'sin_registro' | 'mi_directo' | 'cps_aislado' | 'cps_mattes' | 'cps_ants' | 'cps_gradient'
    filter: "overlay",           // 'overlay' | 'checkerboard' | 'diff' | 'ct' | 'mr' | 'alpha_blend' | 'split_curtain'
    angle: 30,                   // Para Rejilla Sintética: 0, 15, 30, 45, 60, 75, 90
    checkerSize: 8,
    alphaValue: 0.5,
    splitPos: 0.5,
    showPoints: true,
    showVectors: true,
    showMasks: true,
    showGrid: true,
    showQuiver: true,
    activeTab: "comparativa",
    selectedLandmark: null
  };

  // 3. Almacén de Datos
  let dataCalotaSummary = null;
  let dataCalotaPatients = null;
  let dataVentSummary = null;
  let dataVentPatients = null;
  let dataGrid = null;
  let dataVentDirSummary = null;
  let dataVentDirPatients = null;
  let dataBsplineSummary = null;
  let dataBsplinePatients = null;

  // 4. Elementos de la UI
  const ui = {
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

    // Controles de filtro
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
    togglePointsLabel: document.getElementById("toggle-points-label"),
    toggleVectors: document.getElementById("toggle-vectors"),
    toggleMasks: document.getElementById("toggle-masks"),
    toggleGridContainer: document.getElementById("toggle-grid-container"),
    toggleGrid: document.getElementById("toggle-grid"),
    toggleQuiverContainer: document.getElementById("toggle-quiver-container"),
    toggleQuiver: document.getElementById("toggle-quiver"),

    // Métricas en vivo
    treBadgeValue: document.getElementById("metric-tre-value"),
    treBadgeContainer: document.getElementById("metric-tre-badge"),
    dscBadgeValue: document.getElementById("metric-dsc-value"),
    cpuBadgeValue: document.getElementById("metric-cpu-value"),
    metricJacobianBadge: document.getElementById("metric-jacobian-badge"),
    metricJacobianValue: document.getElementById("metric-jacobian-value"),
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
    auditJacobianContainer: document.getElementById("audit-jacobian-container"),
    auditMinDetJ: document.getElementById("audit-min-det-j"),
    auditStdDetJ: document.getElementById("audit-std-det-j"),
    auditDiffeoBadge: document.getElementById("audit-diffeo-badge"),

    // Leyendas y Headers Dinámicos
    floatingLegend: document.getElementById("canvas-floating-legend"),
    tabLandmarksHeader: document.getElementById("tab-landmarks-header"),
    tabLandmarksCount: document.getElementById("tab-landmarks-count"),
    tabAnalysisHeader: document.getElementById("tab-analysis-header"),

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

  // 5. Carga Inicial de Datasets Científicos
  showAppLoading(true);
  try {
    const [cSummary, cPatients, vSummary, vPatients, gExp, vdSummary, vdPatients, bSummary, bPatients] = await Promise.all([
      DataService.getCalotaSummary(),
      DataService.getCalotaPatients(),
      DataService.getVentriculosSummary(),
      DataService.getVentriculosPatients(),
      DataService.getGridExperiments(),
      DataService.getVentriculosDirectoSummary(),
      DataService.getVentriculosDirectoPatients(),
      DataService.getBsplineDeformableSummary(),
      DataService.getBsplineDeformablePatients()
    ]);

    dataCalotaSummary = cSummary;
    dataCalotaPatients = cPatients;
    dataVentSummary = vSummary;
    dataVentPatients = vPatients;
    dataGrid = gExp;
    dataVentDirSummary = vdSummary;
    dataVentDirPatients = vdPatients;
    dataBsplineSummary = bSummary;
    dataBsplinePatients = bPatients;
  } catch (err) {
    console.error("Error cargando datasets:", err);
  } finally {
    showAppLoading(false);
  }

  // 6. Configuración de Callbacks del Renderizador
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
        ui.mouseCoordsTracker.textContent = `Zoom: ${(viewer.scale * 100).toFixed(0)}% | Panning: Activo | Imagen Real 512×512`;
      }
    }
  };

  viewer.onViewChange = (scale) => {
    if (ui.zoomLevelBadge) {
      ui.zoomLevelBadge.textContent = `${Math.round(scale * 100)}%`;
    }
  };

  viewer.onCurtainChange = (pos) => {
    state.splitPos = pos;
    if (ui.curtainSlider) ui.curtainSlider.value = Math.round(pos * 100);
    if (ui.curtainBadge) ui.curtainBadge.textContent = `${Math.round(pos * 100)}%`;
  };

  // Actualizar opciones de pacientes según experimento
  function updatePatientDropdown() {
    if (!ui.patientSelect) return;
    ui.patientSelect.innerHTML = "";

    if (state.experiment === "calota") {
      const calotaOptions = [
        { id: 1, label: "Paciente 001 (Slice 12 - RIRE Calota)" },
        { id: 2, label: "Paciente 002 (Slice 12 - RIRE Calota)" },
        { id: 104, label: "Paciente 104 (Slice 23 - RIRE Calota)" }
      ];
      calotaOptions.forEach(opt => {
        const el = document.createElement("option");
        el.value = opt.id;
        el.textContent = opt.label;
        if (opt.id === state.patientId) el.selected = true;
        ui.patientSelect.appendChild(el);
      });
      if (![1, 2, 104].includes(state.patientId)) {
        state.patientId = 1;
        ui.patientSelect.value = "1";
      }
    } else if (state.experiment === "ventriculos") {
      const ventOptions = [
        { id: 1, label: "Paciente 001 (Slice 10 - SynthSeg Ventrículos)" },
        { id: 2, label: "Paciente 002 (Slice 10 - SynthSeg Ventrículos)" },
        { id: 5, label: "Paciente 005 (Slice 14 - SynthSeg Ventrículos)" },
        { id: 6, label: "Paciente 006 (Slice 14 - SynthSeg Ventrículos)" },
        { id: 7, label: "Paciente 007 (Slice 12 - SynthSeg Ventrículos)" },
        { id: 101, label: "Paciente 101 (Slice 22 - SynthSeg Ventrículos)" },
        { id: 102, label: "Paciente 102 (Slice 24 - SynthSeg Ventrículos)" },
        { id: 103, label: "Paciente 103 (Slice 28 - SynthSeg Ventrículos)" },
        { id: 104, label: "Paciente 104 (Slice 23 - SynthSeg Ventrículos)" }
      ];
      ventOptions.forEach(opt => {
        const el = document.createElement("option");
        el.value = opt.id;
        el.textContent = opt.label;
        if (opt.id === state.patientId) el.selected = true;
        ui.patientSelect.appendChild(el);
      });
      const validVentIds = [1, 2, 5, 6, 7, 101, 102, 103, 104];
      if (!validVentIds.includes(state.patientId)) {
        state.patientId = 1;
        ui.patientSelect.value = "1";
      }
    } else if (state.experiment === "ventriculos_directo") {
      const ventDirOptions = [
        { id: 1, label: "Paciente 001 (Slice 10 - CPS Directo Cavidades)" },
        { id: 2, label: "Paciente 002 (Slice 10 - CPS Directo Cavidades)" },
        { id: 5, label: "Paciente 005 (Slice 14 - CPS Directo Cavidades)" },
        { id: 6, label: "Paciente 006 (Slice 14 - CPS Directo Cavidades)" },
        { id: 7, label: "Paciente 007 (Slice 12 - CPS Directo Cavidades)" },
        { id: 101, label: "Paciente 101 (Slice 22 - CPS Directo Cavidades)" },
        { id: 102, label: "Paciente 102 (Slice 24 - CPS Directo Cavidades)" },
        { id: 103, label: "Paciente 103 (Slice 28 - CPS Directo Cavidades)" },
        { id: 104, label: "Paciente 104 (Slice 23 - CPS Directo Cavidades)" }
      ];
      ventDirOptions.forEach(opt => {
        const el = document.createElement("option");
        el.value = opt.id;
        el.textContent = opt.label;
        if (opt.id === state.patientId) el.selected = true;
        ui.patientSelect.appendChild(el);
      });
      const validVentIds = [1, 2, 5, 6, 7, 101, 102, 103, 104];
      if (!validVentIds.includes(state.patientId)) {
        state.patientId = 1;
        ui.patientSelect.value = "1";
      }
    } else if (state.experiment === "bspline_deformable") {
      const bsplineOptions = [
        { id: 1, label: "Paciente 001 (Slice 10 - Brain Shift & B-Spline)" },
        { id: 2, label: "Paciente 002 (Slice 10 - Brain Shift & B-Spline)" },
        { id: 5, label: "Paciente 005 (Slice 14 - Brain Shift & B-Spline)" },
        { id: 6, label: "Paciente 006 (Slice 14 - Brain Shift & B-Spline)" },
        { id: 7, label: "Paciente 007 (Slice 12 - Brain Shift & B-Spline)" },
        { id: 101, label: "Paciente 101 (Slice 22 - Brain Shift & B-Spline)" },
        { id: 102, label: "Paciente 102 (Slice 24 - Brain Shift & B-Spline)" },
        { id: 103, label: "Paciente 103 (Slice 28 - Brain Shift & B-Spline)" },
        { id: 104, label: "Paciente 104 (Slice 23 - Brain Shift & B-Spline)" }
      ];
      bsplineOptions.forEach(opt => {
        const el = document.createElement("option");
        el.value = opt.id;
        el.textContent = opt.label;
        if (opt.id === state.patientId) el.selected = true;
        ui.patientSelect.appendChild(el);
      });
      const validIds = [1, 2, 5, 6, 7, 101, 102, 103, 104];
      if (!validIds.includes(state.patientId)) {
        state.patientId = 1;
        ui.patientSelect.value = "1";
      }
    }
  }

  // 7. Actualización Principal de la Vista y Filtros Precalculados
  async function updateActiveView() {
    updateFilterControlsVisibility();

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

      if (ui.togglePointsLabel) ui.togglePointsLabel.textContent = "Mostrar Puntos Fiduciarios Calota (N=128)";
      if (ui.tabLandmarksHeader) ui.tabLandmarksHeader.textContent = "Auditoría de Puntos Fiduciarios (N=128)";
      if (ui.tabLandmarksCount) ui.tabLandmarksCount.textContent = "128 puntos fiduciarios de referencia ósea";
      if (ui.auditRegionBadge) ui.auditRegionBadge.textContent = "Calota Ósea";
      if (ui.floatingLegend) {
        ui.floatingLegend.innerHTML = `
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block"></span> Calota Fija (CT)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-pink-500 inline-block"></span> Calota Registrada (RM)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-cyan-600 inline-block"></span> Puntos de Referencia (N=128)</span>
        `;
      }

      const pData = dataCalotaPatients ? dataCalotaPatients[String(state.patientId)] : null;
      if (pData) {
        state.slice = pData.slice;
        if (ui.sliceSlider) ui.sliceSlider.value = state.slice;
        if (ui.sliceBadge) ui.sliceBadge.textContent = `Corte ${state.slice}`;

        const mData = pData.methods ? pData.methods[state.method] : null;
        const filters = (mData && mData.filters) ? mData.filters : {
          ct: pData.fixed_image,
          mr: pData.moving_image,
          overlay: pData.fixed_image
        };

        await viewer.setFilters(filters);
        await viewer.setFilter(state.filter);
        cpsRenderer.setData(pData, state.method, false);

        updateMetrics(mData);
      }
    } else if (state.experiment === "ventriculos") {
      ui.patientContainer.classList.remove("hidden");
      ui.sliceContainer.classList.remove("hidden");
      ui.angleContainer.classList.add("hidden");

      if (ui.togglePointsLabel) ui.togglePointsLabel.textContent = "Mostrar Landmarks Ventriculares (SynthSeg, N=64)";
      if (ui.tabLandmarksHeader) ui.tabLandmarksHeader.textContent = "Validación Anatómica en Ventrículos (N=64)";
      if (ui.tabLandmarksCount) ui.tabLandmarksCount.textContent = "64 pares ventriculares independientes (SynthSeg)";
      if (ui.auditRegionBadge) ui.auditRegionBadge.textContent = "Ventrículo Lateral (SynthSeg)";
      if (ui.floatingLegend) {
        ui.floatingLegend.innerHTML = `
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block"></span> Calota (CPS Entrada N=128)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span> Ventrículos Fijos (CT)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span> Ventrículos Registrados (RM)</span>
          <span class="flex items-center gap-1.5 text-blue-700 font-medium">Landmarks de Validación (N=64)</span>
        `;
      }

      const vData = dataVentPatients ? dataVentPatients[String(state.patientId)] : null;
      if (vData) {
        state.slice = vData.slice;
        if (ui.sliceSlider) ui.sliceSlider.value = state.slice;
        if (ui.sliceBadge) ui.sliceBadge.textContent = `Corte ${state.slice}`;

        const mData = vData.methods ? vData.methods[state.method] : null;
        const filters = (mData && mData.filters) ? mData.filters : {
          ct: vData.fixed_image,
          mr: vData.moving_image,
          overlay: vData.fixed_image
        };

        await viewer.setFilters(filters);
        await viewer.setFilter(state.filter);
        cpsRenderer.setData(vData, state.method, false);

        updateMetricsVentricles(mData);
      }
    } else if (state.experiment === "grid_sintetico") {
      ui.patientContainer.classList.add("hidden");
      ui.sliceContainer.classList.add("hidden");
      ui.angleContainer.classList.remove("hidden");

      if (ui.togglePointsLabel) ui.togglePointsLabel.textContent = "Mostrar Nodos Ground Truth (N=96)";
      if (ui.tabLandmarksHeader) ui.tabLandmarksHeader.textContent = "Auditoría de Nodos Ground Truth (N=96)";
      if (ui.tabLandmarksCount) ui.tabLandmarksCount.textContent = "96 puntos analíticos uniformes (GT)";
      if (ui.auditRegionBadge) ui.auditRegionBadge.textContent = "Rejilla Sintética";
      if (ui.floatingLegend) {
        ui.floatingLegend.innerHTML = `
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-cyan-600 inline-block"></span> Malla GT Analítica</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span> Malla Registrada</span>
          <span class="flex items-center gap-1.5 text-blue-700 font-medium">Nodos de Control GT</span>
        `;
      }

      const angle = state.angle;
      const gridFilters = {
        ct: "images/grid_sintetico/grid_fixed_ct.png",
        mr: `images/grid_sintetico/grid_moving_rot${angle}.png`,
        overlay: `images/grid_sintetico/grid_rot_${angle}_overlay.png`,
        checkerboard: `images/grid_sintetico/grid_rot_${angle}_checkerboard.png`,
        diff: `images/grid_sintetico/grid_rot_${angle}_diff.png`
      };

      await viewer.setFilters(gridFilters);
      await viewer.setFilter(state.filter);

      const angleKey = String(state.angle);
      const angleData = (dataGrid && dataGrid.by_angle) ? dataGrid.by_angle[angleKey] : null;

      if (dataGrid && dataGrid.base_grid) {
        const fullGridData = {
          base_grid: dataGrid.base_grid,
          gt_deformed_points: (dataGrid.recovered_points_30deg && dataGrid.recovered_points_30deg.T_true) || dataGrid.base_grid.points,
          methods: {}
        };

        const methodKeyMap = {
          'cps_gradient': 'CPS + Afín Gradient CC',
          'cps_ants': 'CPS + Afín ANTs CC',
          'cps_mattes': 'CPS + Afín Mattes MI',
          'cps_aislado': 'CPS Aislado',
          'mi_directo': 'MI Directo (Sin CPS)',
          'sin_registro': 'Sin Registro'
        };

        if (angleData && angleData.methods) {
          Object.entries(methodKeyMap).forEach(([id, name]) => {
            if (angleData.methods[name]) {
              fullGridData.methods[id] = angleData.methods[name];
            }
          });
        }

        if (dataGrid.recovered_points_30deg) {
          Object.entries(dataGrid.recovered_points_30deg).forEach(([id, pts]) => {
            if (!fullGridData.methods[id]) fullGridData.methods[id] = {};
            fullGridData.methods[id].recovered_points = pts;
          });
        }

        if (dataGrid.tre_landmarks_30deg) {
          Object.entries(dataGrid.tre_landmarks_30deg).forEach(([id, errs]) => {
            if (!fullGridData.methods[id]) fullGridData.methods[id] = {};
            fullGridData.methods[id].point_errors = errs;
          });
        }

        cpsRenderer.setData(null, state.method, true, fullGridData);
        const mData = fullGridData.methods[state.method];
        updateMetricsGrid(mData);
      }
    } else if (state.experiment === "ventriculos_directo") {
      ui.patientContainer.classList.remove("hidden");
      ui.sliceContainer.classList.remove("hidden");
      ui.angleContainer.classList.add("hidden");

      if (ui.togglePointsLabel) ui.togglePointsLabel.textContent = "Mostrar Landmarks CPS Ventriculares (N=64)";
      if (ui.tabLandmarksHeader) ui.tabLandmarksHeader.textContent = "Registro Directo en Cavidades Ventriculares (N=64)";
      if (ui.tabLandmarksCount) ui.tabLandmarksCount.textContent = "64 correspondencias directas sobre cavidad cóncava (sin calota / craniectomía)";
      if (ui.auditRegionBadge) ui.auditRegionBadge.textContent = "Ventrículo Lateral (Registro Directo en Cavidades)";
      if (ui.floatingLegend) {
        ui.floatingLegend.innerHTML = `
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span> Ventrículos Fijos (CT)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span> Ventrículos Registrados (RM)</span>
          <span class="flex items-center gap-1.5 text-blue-700 font-medium">CPS Directo en Cavidad (N=64)</span>
        `;
      }

      const vdData = dataVentDirPatients ? dataVentDirPatients[String(state.patientId)] : null;
      if (vdData) {
        state.slice = vdData.slice;
        if (ui.sliceSlider) ui.sliceSlider.value = state.slice;
        if (ui.sliceBadge) ui.sliceBadge.textContent = `Corte ${state.slice}`;

        const mData = vdData.methods ? vdData.methods[state.method] : null;
        const filters = (mData && mData.filters) ? mData.filters : {
          ct: vdData.fixed_image,
          mr: vdData.moving_image,
          overlay: vdData.fixed_image
        };

        await viewer.setFilters(filters);
        await viewer.setFilter(state.filter);
        cpsRenderer.setData(vdData, state.method, false);

        updateMetricsVentriclesDirecto(mData);
      }
    } else if (state.experiment === "bspline_deformable") {
      ui.patientContainer.classList.remove("hidden");
      ui.sliceContainer.classList.remove("hidden");
      ui.angleContainer.classList.remove("hidden");

      ui.anglePills.forEach(pill => {
        const a = pill.dataset.angle;
        if (["20", "30", "45"].includes(a)) {
          pill.classList.remove("hidden");
        } else {
          pill.classList.add("hidden");
        }
        pill.classList.toggle("active", parseInt(a, 10) === state.angle);
      });
      if (![20, 30, 45].includes(state.angle)) {
        state.angle = 30;
        ui.anglePills.forEach(p => p.classList.toggle("active", p.dataset.angle === "30"));
      }

      if (ui.togglePointsLabel) ui.togglePointsLabel.textContent = "Mostrar Landmarks Ventriculares (N=64)";
      if (ui.tabLandmarksHeader) ui.tabLandmarksHeader.textContent = "Validación Anatómica Deformable (TRE N=64)";
      if (ui.tabLandmarksCount) ui.tabLandmarksCount.textContent = "64 correspondencias ventriculares homólogas bajo Brain Shift tisular";
      if (ui.auditRegionBadge) ui.auditRegionBadge.textContent = "Ventrículo Cerebral (Brain Shift & B-Spline)";
      if (ui.tabAnalysisHeader) ui.tabAnalysisHeader.textContent = "Auditoría Biomecánica y Jacobiano det(J)";
      if (ui.floatingLegend) {
        ui.floatingLegend.innerHTML = `
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block"></span> Calota (Fase 1 CPS N=128)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span> Ventrículos Fijos (CT)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span> Ventrículos Registrados (RM)</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span> Malla Deformable B-Spline</span>
        `;
      }

      const bData = dataBsplinePatients ? dataBsplinePatients[String(state.patientId)] : null;
      if (bData) {
        state.slice = bData.slice;
        if (ui.sliceSlider) ui.sliceSlider.value = state.slice;
        if (ui.sliceBadge) ui.sliceBadge.textContent = `Corte ${state.slice}`;

        const angleKey = String(state.angle || 30);
        const bAngleData = (bData.by_angle && bData.by_angle[angleKey]) ? bData.by_angle[angleKey] : bData;
        const mKey = (state.method === "mi_directo") ? "bspline_directo" : state.method;
        const mData = (bAngleData && bAngleData.methods) ? (bAngleData.methods[mKey] || bAngleData.methods[state.method]) : null;

        const filters = (mData && mData.filters) ? mData.filters : {
          ct: bData.fixed_image,
          mr: bData.moving_image,
          overlay: bData.fixed_image
        };

        await viewer.setFilters(filters);
        await viewer.setFilter(state.filter);

        cpsRenderer.showDeformedGrid = state.showGrid;
        cpsRenderer.showQuiver = state.showQuiver;
        const activePatientData = Object.assign({}, bData, {
          methods: bAngleData.methods,
          fixed_image: bAngleData.fixed_image,
          moving_image: bAngleData.moving_image
        });
        cpsRenderer.setData(activePatientData, mKey, false);

        updateMetricsBspline(mData);
      }
    }

    // Actualizar tablas y tabs
    renderComparativeTable();
    renderLandmarksTable();
    if (state.experiment === "grid_sintetico" || state.experiment === "bspline_deformable") {
      renderGridAnalysis();
    }
  }

  function updateFilterControlsVisibility() {
    if (ui.checkerContainer) ui.checkerContainer.classList.add("hidden");
    if (ui.alphaContainer) ui.alphaContainer.classList.toggle("hidden", state.filter !== "alpha_blend");
    if (ui.curtainContainer) ui.curtainContainer.classList.toggle("hidden", state.filter !== "split_curtain");

    const isBspline = state.experiment === "bspline_deformable";
    if (ui.toggleGridContainer) ui.toggleGridContainer.classList.toggle("hidden", !isBspline);
    if (ui.toggleQuiverContainer) ui.toggleQuiverContainer.classList.toggle("hidden", !isBspline);
    if (ui.metricJacobianBadge) ui.metricJacobianBadge.classList.toggle("hidden", !isBspline);

    if (state.experiment === "grid_sintetico") {
      ui.anglePills.forEach(pill => {
        const a = pill.dataset.angle;
        pill.classList.toggle("hidden", a === "20");
        pill.classList.toggle("active", parseInt(a, 10) === state.angle);
      });
    }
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

    // Estado Clínico Badge en Tema Claro
    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator"></span><span class="text-emerald-700 font-semibold">APROBADO CLÍNICAMENTE (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-700 font-semibold">NO ALCANZADO (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-50 border border-red-200 text-red-800 shadow-sm";
    }
  }

  function updateMetricsVentricles(mData) {
    if (!mData) return;
    const tre = mData.tre_vent_mm !== undefined ? mData.tre_vent_mm : (mData.mean_tre_mm || 0);
    const dsc = mData.dsc_vent !== undefined ? mData.dsc_vent : (mData.dsc || 0);
    const cpu = mData.tiempo_s !== undefined ? mData.tiempo_s : (mData.cpu_time_s || 0);
    const success = mData.exito_vent !== undefined ? mData.exito_vent : mData.success;

    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    ui.dscBadgeValue.textContent = `${(dsc * 100).toFixed(1)}%`;
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator"></span><span class="text-emerald-700 font-semibold">ÉXITO VENTRICULAR (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-700 font-semibold">ERROR ANATÓMICO (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-50 border border-red-200 text-red-800 shadow-sm";
    }
  }

  function updateMetricsGrid(mData) {
    if (!mData) return;
    const tre = mData.tre_grid_mm || 0;
    const angErr = mData.error_angular_deg || 0;
    const cpu = mData.tiempo_s || 0;
    const success = mData.success !== undefined ? mData.success : (tre < 2.0);

    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    ui.dscBadgeValue.textContent = `Δθ: ${angErr.toFixed(2)}°`;
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator"></span><span class="text-emerald-700 font-semibold">MALLA RECUPERADA (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-700 font-semibold">COLAPSO DE MALLA (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-50 border border-red-200 text-red-800 shadow-sm";
    }
  }

  function updateMetricsVentriclesDirecto(mData) {
    if (!mData) return;
    const tre = mData.tre_vent_mm !== undefined ? mData.tre_vent_mm : (mData.mean_tre_mm || 0);
    const dsc = mData.dsc_vent !== undefined ? mData.dsc_vent : (mData.dsc || 0);
    const cpu = mData.tiempo_s !== undefined ? mData.tiempo_s : (mData.cpu_time_s || 0);
    const success = mData.exito_vent !== undefined ? mData.exito_vent : mData.success;

    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    ui.dscBadgeValue.textContent = `${(dsc * 100).toFixed(1)}%`;
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator"></span><span class="text-emerald-700 font-semibold">ÉXITO CPS EN CAVIDADES (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-700 font-semibold">COLAPSO SIN CPS (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-50 border border-red-200 text-red-800 shadow-sm";
    }
  }

  function updateMetricsBspline(mData) {
    if (!mData) return;
    const tre = mData.tre_vent_mm !== undefined ? mData.tre_vent_mm : (mData.mean_tre_mm || 0);
    const dsc = mData.dsc_vent !== undefined ? mData.dsc_vent : (mData.dsc || 0);
    const cpu = mData.tiempo_s !== undefined ? mData.tiempo_s : (mData.cpu_time_s || 0);
    const success = mData.exito_vent !== undefined ? mData.exito_vent : mData.success;
    const minJ = mData.min_det_j !== undefined ? mData.min_det_j : 1.0;
    const stdJ = mData.std_det_j !== undefined ? mData.std_det_j : 0.0;
    const isDiff = mData.diffeomorphic !== undefined ? mData.diffeomorphic : (minJ > 0.0);

    ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    ui.dscBadgeValue.textContent = `${(dsc * 100).toFixed(1)}%`;
    ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;

    if (ui.metricJacobianValue && ui.metricJacobianBadge) {
      ui.metricJacobianValue.textContent = `${minJ.toFixed(3)} / ${stdJ.toFixed(2)}`;
      ui.metricJacobianBadge.className = "metric-badge " + (isDiff ? "badge-success" : "badge-danger");
    }

    if (success) {
      ui.statusBadge.innerHTML = `<span class="pulse-indicator"></span><span class="text-emerald-700 font-semibold">ÉXITO BRAIN SHIFT (&lt;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm";
    } else {
      ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-700 font-semibold">COLAPSO O DESVIACIÓN (&ge;2mm)</span>`;
      ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-50 border border-red-200 text-red-800 shadow-sm";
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

    const scenarioContainer = document.getElementById("audit-scenario-container");
    const scenarioDesc = document.getElementById("audit-scenario-desc");
    if (state.experiment === "ventriculos_directo") {
      if (scenarioContainer && scenarioDesc) {
        scenarioContainer.classList.remove("hidden");
        scenarioDesc.textContent = "Registro Directo sobre Ventrículos (Craniectomía / Cropped FOV / Cavidades Internas) — Invarianza geométrica de firma CPS en cavidades cóncavas sin calota ósea.";
      }
    } else if (state.experiment === "bspline_deformable") {
      if (scenarioContainer && scenarioDesc) {
        scenarioContainer.classList.remove("hidden");
        scenarioDesc.textContent = "Registro Deformable B-Spline (Brain Shift y CPS) — Modelo de deformación cúbica libre multirresolución acoplada a CPS ante brain shift tisular elástico (5-12 mm).";
      }
    } else if (scenarioContainer) {
      scenarioContainer.classList.add("hidden");
    }

    // Auditoría de Jacobiano para Experimento 5
    if (ui.auditJacobianContainer) {
      if (state.experiment === "bspline_deformable" && cpsRenderer.jacobianSummary) {
        ui.auditJacobianContainer.classList.remove("hidden");
        const minJ = cpsRenderer.jacobianSummary.min_det !== undefined ? cpsRenderer.jacobianSummary.min_det : 1.0;
        const stdJ = cpsRenderer.jacobianSummary.std_det !== undefined ? cpsRenderer.jacobianSummary.std_det : 0.0;
        const isDiff = cpsRenderer.jacobianSummary.is_diffeomorphic;

        if (ui.auditMinDetJ) ui.auditMinDetJ.textContent = minJ.toFixed(3);
        if (ui.auditStdDetJ) ui.auditStdDetJ.textContent = stdJ.toFixed(3);
        if (ui.auditDiffeoBadge) {
          if (isDiff) {
            ui.auditDiffeoBadge.textContent = "Difeomórfico (det(J) > 0)";
            ui.auditDiffeoBadge.className = "text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300";
          } else {
            ui.auditDiffeoBadge.textContent = "Plegamiento Tisular (det(J) ≤ 0)";
            ui.auditDiffeoBadge.className = "text-[10px] font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-300";
          }
        }
      } else {
        ui.auditJacobianContainer.classList.add("hidden");
      }
    }

    if (details.isSuccess) {
      ui.auditTrePill.textContent = "CLÍNICAMENTE APROBADO (<2mm)";
      ui.auditTrePill.className = "text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200";
    } else {
      ui.auditTrePill.textContent = "DESVIACIÓN ELEVADA (≥2mm)";
      ui.auditTrePill.className = "text-xs font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200";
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
        tr.className = `border-b border-slate-200 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mKey;
          ui.methodSelect.value = mKey;
          updateActiveView();
        };

        const tre = mVal.mean_tre_mm;
        const dsc = (mVal.dsc * 100).toFixed(1);
        const cpu = mVal.cpu_time_s.toFixed(3);
        const statusPill = mVal.success
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">Aprobado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200 font-medium">Fallido</span>`;

        tr.innerHTML = `
          <td class="py-2.5 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-blue-600"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-300"></span>'}
            <span class="${isCurrent ? "font-semibold text-blue-900" : "text-slate-800"}">${methodLabels[mKey] || mKey}</span>
          </td>
          <td class="py-2.5 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-700 font-semibold" : (tre < 3.0 ? "text-amber-700" : "text-red-700")}">${tre.toFixed(2)} mm</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-700">${dsc}%</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-500">${cpu}s</td>
          <td class="py-2.5 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    } else if (state.experiment === "ventriculos" && dataVentPatients) {
      const vData = dataVentPatients[String(state.patientId)];
      if (!vData || !vData.methods) return;

      Object.entries(vData.methods).forEach(([mKey, mVal]) => {
        const isCurrent = mKey === state.method;
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-200 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mKey;
          ui.methodSelect.value = mKey;
          updateActiveView();
        };

        const tre = mVal.tre_vent_mm !== undefined ? mVal.tre_vent_mm : (mVal.mean_tre_mm || 0);
        const dsc = ((mVal.dsc_vent !== undefined ? mVal.dsc_vent : mVal.dsc) * 100).toFixed(1);
        const cpu = (mVal.tiempo_s !== undefined ? mVal.tiempo_s : mVal.cpu_time_s).toFixed(3);
        const success = mVal.exito_vent !== undefined ? mVal.exito_vent : mVal.success;
        const statusPill = success
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">Aprobado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200 font-medium">Fallido</span>`;

        tr.innerHTML = `
          <td class="py-2.5 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-blue-600"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-300"></span>'}
            <span class="${isCurrent ? "font-semibold text-blue-900" : "text-slate-800"}">${methodLabels[mKey] || mKey}</span>
          </td>
          <td class="py-2.5 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-700 font-semibold" : (tre < 3.0 ? "text-amber-700" : "text-red-700")}">${tre.toFixed(2)} mm</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-700">${dsc}%</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-500">${cpu}s</td>
          <td class="py-2.5 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    } else if (state.experiment === "grid_sintetico" && dataGrid && dataGrid.by_angle) {
      const angleKey = String(state.angle);
      const angleData = dataGrid.by_angle[angleKey];
      if (!angleData || !angleData.methods) return;

      const methodKeyMap = {
        'cps_gradient': 'CPS + Afín Gradient CC',
        'cps_ants': 'CPS + Afín ANTs CC',
        'cps_mattes': 'CPS + Afín Mattes MI',
        'cps_aislado': 'CPS Aislado',
        'mi_directo': 'MI Directo (Sin CPS)',
        'sin_registro': 'Sin Registro'
      };

      Object.entries(methodKeyMap).forEach(([mId, mName]) => {
        const mVal = angleData.methods[mName];
        if (!mVal) return;
        const isCurrent = mId === state.method;
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-200 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mId;
          ui.methodSelect.value = mId;
          updateActiveView();
        };

        const tre = mVal.tre_grid_mm;
        const ang = mVal.error_angular_deg.toFixed(2);
        const cpu = mVal.tiempo_s.toFixed(3);
        const success = mVal.success !== undefined ? mVal.success : (tre < 2.0);
        const statusPill = success
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">Recuperado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200 font-medium">Colapso</span>`;

        tr.innerHTML = `
          <td class="py-2.5 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-blue-600"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-300"></span>'}
            <span class="${isCurrent ? "font-semibold text-blue-900" : "text-slate-800"}">${methodLabels[mId] || mName}</span>
          </td>
          <td class="py-2.5 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-700 font-semibold" : (tre < 3.0 ? "text-amber-700" : "text-red-700")}">${tre.toFixed(2)} mm</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-700">Δθ: ${ang}°</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-500">${cpu}s</td>
          <td class="py-2.5 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    } else if (state.experiment === "ventriculos_directo" && dataVentDirPatients) {
      const vdData = dataVentDirPatients[String(state.patientId)];
      if (!vdData || !vdData.methods) return;

      Object.entries(vdData.methods).forEach(([mKey, mVal]) => {
        const isCurrent = mKey === state.method;
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-200 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = mKey;
          ui.methodSelect.value = mKey;
          updateActiveView();
        };

        const tre = mVal.tre_vent_mm !== undefined ? mVal.tre_vent_mm : (mVal.mean_tre_mm || 0);
        const dsc = ((mVal.dsc_vent !== undefined ? mVal.dsc_vent : mVal.dsc) * 100).toFixed(1);
        const cpu = (mVal.tiempo_s !== undefined ? mVal.tiempo_s : mVal.cpu_time_s).toFixed(3);
        const success = mVal.exito_vent !== undefined ? mVal.exito_vent : mVal.success;
        const statusPill = success
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">Aprobado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200 font-medium">Fallido</span>`;

        tr.innerHTML = `
          <td class="py-2.5 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-blue-600"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-300"></span>'}
            <span class="${isCurrent ? "font-semibold text-blue-900" : "text-slate-800"}">${mVal.method_name || methodLabels[mKey] || mKey}</span>
          </td>
          <td class="py-2.5 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-700 font-semibold" : (tre < 3.0 ? "text-amber-700" : "text-red-700")}">${tre.toFixed(2)} mm</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-700">${dsc}%</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-500">${cpu}s</td>
          <td class="py-2.5 px-3 text-center">${statusPill}</td>
        `;
        tbody.appendChild(tr);
      });
    } else if (state.experiment === "bspline_deformable" && dataBsplinePatients) {
      const bData = dataBsplinePatients[String(state.patientId)];
      if (!bData) return;
      const angleKey = String(state.angle || 30);
      const bAngleData = (bData.by_angle && bData.by_angle[angleKey]) ? bData.by_angle[angleKey] : bData;
      if (!bAngleData || !bAngleData.methods) return;

      const bsplineMethodOrder = ["sin_registro", "bspline_directo", "cps_aislado", "cps_mattes", "cps_ants", "cps_gradient"];
      const bsplineDisplayLabels = {
        sin_registro: "Línea Base (Sin Registro + Brain Shift)",
        bspline_directo: "BSpline Directo (sin CPS / Colapso)",
        cps_aislado: "CPS Aislado (Fase 1 Calota)",
        cps_mattes: "CPS + BSpline Mattes MI (Híbrido)",
        cps_ants: "CPS + BSpline ANTs CC (Híbrido)",
        cps_gradient: "CPS + BSpline Gradiente CC (Híbrido)"
      };

      bsplineMethodOrder.forEach((mKey) => {
        const mVal = bAngleData.methods[mKey];
        if (!mVal) return;
        const isCurrent = (mKey === state.method) || (mKey === "bspline_directo" && state.method === "mi_directo");
        const tr = document.createElement("tr");
        tr.className = `border-b border-slate-200 audit-table-row ${isCurrent ? "selected" : ""}`;
        tr.onclick = () => {
          state.method = (mKey === "bspline_directo") ? "mi_directo" : mKey;
          ui.methodSelect.value = state.method;
          updateActiveView();
        };

        const tre = mVal.tre_vent_mm !== undefined ? mVal.tre_vent_mm : (mVal.mean_tre_mm || 0);
        const dsc = ((mVal.dsc_vent !== undefined ? mVal.dsc_vent : mVal.dsc) * 100).toFixed(1);
        const cpu = (mVal.tiempo_s !== undefined ? mVal.tiempo_s : mVal.cpu_time_s).toFixed(3);
        const success = mVal.exito_vent !== undefined ? mVal.exito_vent : mVal.success;
        const minJ = mVal.min_det_j !== undefined ? mVal.min_det_j : 1.0;
        const isDiff = mVal.diffeomorphic !== undefined ? mVal.diffeomorphic : (minJ > 0.0);

        const statusPill = success
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">Aprobado</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200 font-medium">${isDiff ? 'Fallido' : 'Plegamiento'}</span>`;

        tr.innerHTML = `
          <td class="py-2.5 px-3 flex items-center gap-2">
            ${isCurrent ? '<span class="w-2 h-2 rounded-full bg-blue-600"></span>' : '<span class="w-2 h-2 rounded-full bg-slate-300"></span>'}
            <span class="${isCurrent ? "font-semibold text-blue-900" : "text-slate-800"}">${bsplineDisplayLabels[mKey] || mVal.method_name || mKey}</span>
          </td>
          <td class="py-2.5 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-700 font-semibold" : (tre < 3.0 ? "text-amber-700" : "text-red-700")}">${tre.toFixed(2)} mm</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-700">${dsc}%</td>
          <td class="py-2.5 px-3 font-mono text-right text-slate-500">${cpu}s</td>
          <td class="py-2.5 px-3 text-center">${statusPill}</td>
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
      tr.className = `border-b border-slate-200 audit-table-row ${cpsRenderer.selectedIndex === i ? "selected" : ""}`;
      tr.onclick = () => {
        cpsRenderer.selectLandmark(i);
      };

      const treClass = details.isSuccess ? "text-emerald-700 font-semibold" : "text-red-700 font-semibold";

      tr.innerHTML = `
        <td class="py-2 px-3 font-mono text-blue-700 font-semibold">#${details.index}</td>
        <td class="py-2 px-3 text-slate-700 text-xs">${details.region}</td>
        <td class="py-2 px-3 font-mono text-slate-500 text-xs">(${details.fixedPx[0]}, ${details.fixedPx[1]})</td>
        <td class="py-2 px-3 font-mono text-slate-500 text-xs">(${details.movingPx[0]}, ${details.movingPx[1]})</td>
        <td class="py-2 px-3 font-mono text-slate-700 text-xs">${details.displacementMm[0]} / ${details.displacementMm[1]}</td>
        <td class="py-2 px-3 font-mono text-right ${treClass}">${details.treMm.toFixed(2)} mm</td>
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
    if (!ui.gridAnalysisContainer) return;

    if (state.experiment === "bspline_deformable") {
      const bData = dataBsplinePatients ? dataBsplinePatients[String(state.patientId)] : null;
      if (!bData) return;
      const angleKey = String(state.angle || 30);
      const bAngleData = (bData.by_angle && bData.by_angle[angleKey]) ? bData.by_angle[angleKey] : bData;
      if (!bAngleData || !bAngleData.methods) return;

      const mKey = (state.method === "mi_directo") ? "bspline_directo" : state.method;
      const m = bAngleData.methods[mKey] || bAngleData.methods[state.method];
      if (!m) return;

      const minJ = m.min_det_j !== undefined ? m.min_det_j : 1.0;
      const stdJ = m.std_det_j !== undefined ? m.std_det_j : 0.0;
      const isDiff = m.diffeomorphic !== undefined ? m.diffeomorphic : (minJ > 0.0);
      const tre = m.tre_vent_mm !== undefined ? m.tre_vent_mm : (m.mean_tre_mm || 0);

      ui.gridAnalysisContainer.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 p-2">
          <div class="bg-white border border-slate-200 p-3 rounded-xl shadow-sm">
            <div class="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">Mínimo det(J(x))</div>
            <div class="text-xl font-bold font-mono mt-1 ${isDiff ? "text-emerald-700" : "text-red-700"}">${minJ.toFixed(3)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">${isDiff ? "Compresión admisible (>0)" : "Plegamiento tisular (≤0)"}</div>
          </div>
          <div class="bg-white border border-slate-200 p-3 rounded-xl shadow-sm">
            <div class="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">Desv. Est. σ(det(J))</div>
            <div class="text-xl font-bold font-mono mt-1 text-indigo-700">${stdJ.toFixed(3)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Regularidad del campo deformable.</div>
          </div>
          <div class="bg-white border border-slate-200 p-3 rounded-xl shadow-sm">
            <div class="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">Estado Difeomórfico</div>
            <div class="text-base font-bold mt-1.5 ${isDiff ? "text-emerald-700" : "text-red-700"} flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full ${isDiff ? "bg-emerald-500" : "bg-red-500"} inline-block"></span>
              ${isDiff ? "100% Difeomórfico" : "Singularidad Topológica"}
            </div>
            <div class="text-[11px] text-slate-500 mt-0.5">Topología cerebral preservada.</div>
          </div>
          <div class="bg-white border border-slate-200 p-3 rounded-xl shadow-sm">
            <div class="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">TRE en Ventrículos</div>
            <div class="text-xl font-bold font-mono mt-1 ${tre < 2.0 ? "text-emerald-700" : (tre < 3.0 ? "text-amber-700" : "text-red-700")}">${tre.toFixed(2)} mm</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Error residual bajo rotación ${state.angle}°.</div>
          </div>
        </div>
      `;
      return;
    }

    if (!dataGrid || !dataGrid.by_angle) return;
    const angleKey = String(state.angle);
    const angleData = dataGrid.by_angle[angleKey];
    if (!angleData || !angleData.methods) return;

    const methodKeyMap = {
      'cps_gradient': 'CPS + Afín Gradient CC',
      'cps_ants': 'CPS + Afín ANTs CC',
      'cps_mattes': 'CPS + Afín Mattes MI',
      'cps_aislado': 'CPS Aislado',
      'mi_directo': 'MI Directo (Sin CPS)',
      'sin_registro': 'Sin Registro'
    };
    const mName = methodKeyMap[state.method] || state.method;
    const m = angleData.methods[mName];
    if (!m) return;

    ui.gridAnalysisContainer.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 p-2">
        <div class="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
          <div class="text-xs text-slate-500 uppercase font-semibold tracking-wider">TRE en Calota Ósea</div>
          <div class="text-2xl font-bold font-mono mt-1 ${m.tre_skull_mm < 2.0 ? "text-emerald-700" : "text-red-700"}">${m.tre_skull_mm.toFixed(3)} mm</div>
          <div class="text-xs text-slate-500 mt-1">Error perimetral sobre el anillo cortical óseo.</div>
        </div>
        <div class="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
          <div class="text-xs text-slate-500 uppercase font-semibold tracking-wider">TRE en Parénquima Cerebral</div>
          <div class="text-2xl font-bold font-mono mt-1 ${m.tre_brain_mm < 2.0 ? "text-emerald-700" : "text-red-700"}">${m.tre_brain_mm.toFixed(3)} mm</div>
          <div class="text-xs text-slate-500 mt-1">Error interno en núcleos profundos y sustancia blanca.</div>
        </div>
        <div class="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
          <div class="text-xs text-slate-500 uppercase font-semibold tracking-wider">Error Angular Residual (Δθ)</div>
          <div class="text-2xl font-bold font-mono mt-1 text-blue-700">${m.error_angular_deg.toFixed(2)}°</div>
          <div class="text-xs text-slate-500 mt-1">Rotación recuperada vs perturbación analítica (${state.angle}°).</div>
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

  // 8. Enlace de Eventos de la Interfaz
  ui.expSelect.addEventListener("change", (e) => {
    state.experiment = e.target.value;
    updatePatientDropdown();
    updateActiveView();
  });

  ui.patientSelect.addEventListener("change", (e) => {
    state.patientId = parseInt(e.target.value, 10);
    updateActiveView();
  });

  if (ui.sliceSlider) {
    ui.sliceSlider.addEventListener("input", (e) => {
      state.slice = parseInt(e.target.value, 10);
      if (ui.sliceBadge) ui.sliceBadge.textContent = `Corte ${state.slice}`;
    });

    ui.sliceSlider.addEventListener("change", (e) => {
      state.slice = parseInt(e.target.value, 10);
      updateActiveView();
    });
  }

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

  if (ui.checkerSlider) {
    ui.checkerSlider.addEventListener("input", (e) => {
      state.checkerSize = parseInt(e.target.value, 10);
      if (ui.checkerBadge) ui.checkerBadge.textContent = `${state.checkerSize}x${state.checkerSize}`;
      viewer.checkerSize = state.checkerSize;
      viewer.render();
    });
  }

  if (ui.alphaSlider) {
    ui.alphaSlider.addEventListener("input", (e) => {
      state.alphaValue = parseInt(e.target.value, 10) / 100;
      if (ui.alphaBadge) ui.alphaBadge.textContent = `${e.target.value}%`;
      viewer.alphaValue = state.alphaValue;
      viewer.render();
    });
  }

  if (ui.curtainSlider) {
    ui.curtainSlider.addEventListener("input", (e) => {
      state.splitPos = parseInt(e.target.value, 10) / 100;
      if (ui.curtainBadge) ui.curtainBadge.textContent = `${e.target.value}%`;
      viewer.splitPos = state.splitPos;
      viewer.render();
    });
  }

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

  if (ui.toggleGrid) {
    ui.toggleGrid.addEventListener("change", (e) => {
      state.showGrid = e.target.checked;
      cpsRenderer.showDeformedGrid = state.showGrid;
      viewer.render();
    });
  }

  if (ui.toggleQuiver) {
    ui.toggleQuiver.addEventListener("change", (e) => {
      state.showQuiver = e.target.checked;
      cpsRenderer.showQuiver = state.showQuiver;
      viewer.render();
    });
  }

  ui.auditCardClose.addEventListener("click", () => {
    cpsRenderer.selectedIndex = null;
    viewer.render();
    renderAuditCard(null);
    highlightLandmarkRow(null);
  });

  // Botones de Zoom
  ui.btnZoomIn.addEventListener("click", () => {
    viewer.scale = Math.min(viewer.scale * 1.25, 10.0);
    viewer.render();
    if (ui.zoomLevelBadge) ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
  });

  ui.btnZoomOut.addEventListener("click", () => {
    viewer.scale = Math.max(viewer.scale * 0.8, 0.3);
    viewer.render();
    if (ui.zoomLevelBadge) ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
  });

  ui.btnResetView.addEventListener("click", () => {
    viewer.resetView();
    if (ui.zoomLevelBadge) ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
  });

  // Pestañas de análisis inferior en Tema Claro
  ui.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      ui.tabs.forEach(t => t.classList.remove("active", "border-blue-600", "text-blue-700", "font-semibold"));
      ui.tabContents.forEach(c => c.classList.add("hidden"));

      tab.classList.add("active", "border-blue-600", "text-blue-700", "font-semibold");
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

  // 9. Inicialización inicial del dropdown y vista
  updatePatientDropdown();
  await updateActiveView();
});

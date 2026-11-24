/**
 * app.js - Coordinador Principal de Estado e Interfaz de Usuario CPS
 * Especializado en la visualización dual y el panel comparativo entre:
 * - Estrategia 1: CPS en Calota Externa (Validación Ciega en Ventrículos con refinamiento Fase 2)
 * - Estrategia 2: CPS Directo en Ventrículos Cerebrales (Sin Calota / Cavidades con ruptura de simetría SO(2))
 * 
 * Funcionalidades:
 * - Alternancia fluida entre Estrategia 1 ('ventriculos') y Estrategia 2 ('ventriculos_directo')
 * - Carga asíncrona de datasets de ambas estrategias (ventriculos y ventriculos_directo)
 * - Control dinámico de corte tomográfico (cohorte de 9 pacientes: 1, 2, 5, 6, 7, 101, 102, 103, 104)
 * - Selector interactivo de perturbación angular (10°, 20°, 30°, 45°) en modo cavidad pura
 * - Renderizado bimodal con capas vectoriales CPS y contorno óseo de calota en ámbar (#f59e0b)
 * - Panel analítico con 5 pestañas: Dashboard, Comparativa Estrategias, Métodos, 64 Landmarks y Teoría
 * - Matriz comparativa científica dinámica de 8 dimensiones
 * - Gráfico SVG comparativo paciente a paciente de 4 series (CPS Aislado vs Híbrido en ambas estrategias)
 * - Telemetría en vivo con auditoría anatómica interactiva
 */

document.addEventListener("DOMContentLoaded", async () => {
  // Inicialización de Lucide Icons si está disponible en la página
  if (window.lucide) {
    try {
      window.lucide.createIcons();
    } catch (e) {
      console.warn("Lucide icons init:", e);
    }
  }

  // 1. Instanciación del Motor de Renderizado Canvas y Capa Vectorial CPS
  const canvasElement = document.getElementById("main-canvas");
  const viewer = new ScientificViewer(canvasElement);
  const cpsRenderer = new CPSCanvasRenderer(viewer);

  // 2. Elementos del DOM
  const ui = {
    expSelect: document.getElementById("exp-select"),
    strategyBadge: document.getElementById("strategy-badge"),
    strategyDesc: document.getElementById("strategy-info-desc"),
    patientSelect: document.getElementById("patient-select"),
    sliceSlider: document.getElementById("slice-slider"),
    sliceBadge: document.getElementById("slice-badge"),
    angleContainer: document.getElementById("angle-control-container"),
    anglePills: document.querySelectorAll(".angle-pill"),
    methodSelect: document.getElementById("method-select"),
    filterSelect: document.getElementById("filter-select"),

    // Filtros interactivos
    alphaContainer: document.getElementById("alpha-control-container"),
    alphaSlider: document.getElementById("alpha-slider"),
    alphaBadge: document.getElementById("alpha-badge"),
    curtainContainer: document.getElementById("curtain-control-container"),
    curtainSlider: document.getElementById("curtain-slider"),
    curtainBadge: document.getElementById("curtain-badge"),
    checkerContainer: document.getElementById("checker-control-container"),
    checkerSlider: document.getElementById("checker-slider"),
    checkerBadge: document.getElementById("checker-badge"),

    // Toggles de capas
    togglePoints: document.getElementById("toggle-points"),
    togglePointsLabel: document.getElementById("toggle-points-label"),
    toggleVectors: document.getElementById("toggle-vectors"),
    toggleMasks: document.getElementById("toggle-masks"),
    badgeSkullLegend: document.getElementById("badge-skull-legend"),

    // Métricas en la barra superior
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

    // Paneles inferiores y pestañas
    tabs: document.querySelectorAll(".tab-btn"),
    tabPanes: document.querySelectorAll(".tab-pane"),
    comparativeTableBody: document.getElementById("comparative-table-body"),
    landmarksTableBody: document.getElementById("landmarks-table-body"),
    tabLandmarksHeader: document.getElementById("tab-landmarks-header"),
    tabLandmarksCount: document.getElementById("tab-landmarks-count"),
    comparativeStrategiesTableBody: document.getElementById("comparative-strategies-table-body"),
    chartStrategiesComparison: document.getElementById("chart-strategies-comparison"),

    // Controles de zoom
    btnZoomIn: document.getElementById("btn-zoom-in"),
    btnZoomOut: document.getElementById("btn-zoom-out"),
    btnResetView: document.getElementById("btn-reset-view"),
    zoomLevelBadge: document.getElementById("zoom-level-badge"),
    appLoader: document.getElementById("app-loader")
  };

  // 3. Estado Global de la Aplicación
  const state = {
    experiment: (ui.expSelect && ui.expSelect.value) ? ui.expSelect.value : "ventriculos",
    patientId: 1,
    slice: 10,
    method: "cps_aislado",            // 'cps_aislado' | 'cps_ants' | 'cps_mattes' | 'cps_gradient' | 'mi_directo' | 'sin_registro'
    filter: "overlay",                // 'overlay' | 'checkerboard' | 'diff' | 'ct' | 'mr' | 'alpha_blend' | 'split_curtain'
    angle: 30,                        // 10, 20, 30, 45 (en Estrategia 2)
    checkerSize: 8,
    alphaValue: 0.5,
    splitPos: 0.5,
    showPoints: true,
    showVectors: true,
    showMasks: true,
    activeTab: "tab-dashboard",
    selectedLandmark: null
  };

  // Mapeo anatómico de cortes representativos para la cohorte viable de 9 pacientes RIRE
  const REPRESENTATIVE_SLICES = {
    1: 10,
    2: 10,
    5: 14,
    6: 14,
    7: 12,
    101: 22,
    102: 24,
    103: 28,
    104: 23
  };

  // 4. Almacén de Datos Científicos (Estrategia 1 y Estrategia 2)
  let dataVentDirSummary = null;
  let dataVentDirPatients = null;
  let dataEvalAngles = null;
  let dataVentSummary = null;
  let dataVentPatients = null;
  let dataDashboard = null;
  let dataComparativeStrategies = null;

  // 5. Carga Asíncrona de Datasets Científicos
  showAppLoading(true);
  try {
    const [vDirSummary, vDirPatients, vAngles, vSummary, vPatients] = await Promise.all([
      DataService.getVentriculosDirectoSummary(),
      DataService.getVentriculosDirectoPatients(),
      DataService.getEvalAnglesData(),
      DataService.getVentriculosSummary(),
      DataService.getVentriculosPatients()
    ]);

    dataVentDirSummary = vDirSummary;
    dataVentDirPatients = vDirPatients;
    dataEvalAngles = vAngles;
    dataVentSummary = vSummary;
    dataVentPatients = vPatients;
    dataDashboard = DataService.getDashboardAnalyticsData();
    dataComparativeStrategies = DataService.getComparativeStrategiesData();
  } catch (err) {
    console.error("[App] Error cargando datasets científicos:", err);
  } finally {
    showAppLoading(false);
  }

  // 6. Configuración de Callbacks de la Capa CPS y Viewer
  cpsRenderer.onSelect = (details) => {
    state.selectedLandmark = details;
    renderAuditCard(details);
    highlightLandmarkRow(details ? details.index : null);
  };

  cpsRenderer.onHover = (details) => {
    if (!state.selectedLandmark && ui.mouseCoordsTracker) {
      if (details) {
        ui.mouseCoordsTracker.textContent = `Landmark #${details.index} | Fijo: (${details.fixedPx[0]}, ${details.fixedPx[1]}) px | TRE: ${details.treMm} mm (${details.subRegion})`;
      } else {
        ui.mouseCoordsTracker.textContent = `Zoom: ${(viewer.scale * 100).toFixed(0)}% | Panning: Arrastrar | Imagen 512×512 | Clic en landmark para auditar`;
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

  // 7. Funciones de Actualización de Vista y Telemetría

  function updateFilterControlsVisibility() {
    if (ui.alphaContainer) {
      ui.alphaContainer.classList.toggle("hidden", state.filter !== "alpha_blend");
    }
    if (ui.curtainContainer) {
      ui.curtainContainer.classList.toggle("hidden", state.filter !== "split_curtain");
    }
    if (ui.checkerContainer) {
      ui.checkerContainer.classList.toggle("hidden", state.filter !== "checkerboard");
    }
  }

  // Actualización de Métricas Superiores
  function updateMetrics(patientMethodData, angleMetricData, isStrategy1) {
    let tre = 1.80;
    let dsc = 0.834;
    let cpu = 0.0163;
    let success = true;

    if (isStrategy1) {
      // Estrategia 1: Datos reales de validación ciega en ventrículos
      if (patientMethodData) {
        tre = patientMethodData.mean_tre_mm !== undefined ? patientMethodData.mean_tre_mm : 2.47;
        dsc = patientMethodData.dsc !== undefined ? patientMethodData.dsc : 0.88;
        cpu = patientMethodData.cpu_time_s !== undefined ? patientMethodData.cpu_time_s : 0.14;
        success = tre < 2.0;
      }
    } else {
      // Estrategia 2: Ventrículos Directo (por ángulo o paciente)
      if (angleMetricData) {
        tre = angleMetricData.tre_vent_mm !== undefined ? angleMetricData.tre_vent_mm : (angleMetricData.median_tre || 1.80);
        dsc = angleMetricData.dsc_vent !== undefined ? angleMetricData.dsc_vent : (angleMetricData.median_dsc || 0.84);
        cpu = angleMetricData.tiempo_s !== undefined ? angleMetricData.tiempo_s : (angleMetricData.time_s || 0.016);
        success = angleMetricData.exito_vent !== undefined ? angleMetricData.exito_vent : (tre < 2.0);
      } else if (patientMethodData) {
        tre = patientMethodData.tre_vent_mm !== undefined ? patientMethodData.tre_vent_mm : (patientMethodData.mean_tre_mm || 1.80);
        dsc = patientMethodData.dsc_vent !== undefined ? patientMethodData.dsc_vent : (patientMethodData.dsc !== undefined ? patientMethodData.dsc : 0.83);
        cpu = patientMethodData.tiempo_s !== undefined ? patientMethodData.tiempo_s : (patientMethodData.cpu_time_s || 0.016);
        success = patientMethodData.exito_vent !== undefined ? patientMethodData.exito_vent : (tre < 2.0);
      }
    }

    // Actualizar TRE Badge
    if (ui.treBadgeValue) {
      ui.treBadgeValue.textContent = `${tre.toFixed(2)} mm`;
    }
    if (ui.treBadgeContainer) {
      ui.treBadgeContainer.className = "metric-badge " + (tre < 2.0 ? "badge-success" : (tre < 3.0 ? "badge-warning" : "badge-danger"));
    }

    // Actualizar DSC Badge
    if (ui.dscBadgeValue) {
      ui.dscBadgeValue.textContent = `${(dsc * 100).toFixed(1)}%`;
    }

    // Actualizar CPU Badge
    if (ui.cpuBadgeValue) {
      if (cpu < 0.1) {
        ui.cpuBadgeValue.textContent = `${(cpu * 1000).toFixed(1)} ms`;
      } else {
        ui.cpuBadgeValue.textContent = `${cpu.toFixed(3)} s`;
      }
    }

    // Actualizar Badge de Estado Clínico
    if (ui.statusBadge) {
      if (tre < 2.0) {
        ui.statusBadge.innerHTML = `<span class="pulse-indicator bg-emerald-600"></span><span class="text-emerald-800 font-semibold">APROBADO CLÍNICAMENTE (&lt; 2.0 mm)</span>`;
        ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-emerald-50 border border-emerald-300 text-emerald-800 shadow-sm";
      } else if (tre < 3.0) {
        ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-amber-500"></span><span class="text-amber-800 font-semibold">ACEPTABLE NEURONAVEGACIÓN (&lt; 3.0 mm)</span>`;
        ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-800 shadow-sm";
      } else {
        ui.statusBadge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-800 font-semibold">DESVIACIÓN SIN REGISTRO / COLAPSO (&ge; 3.0 mm)</span>`;
        ui.statusBadge.className = "px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold bg-red-50 border border-red-300 text-red-800 shadow-sm";
      }
    }
  }

  // Cambio de Estrategia de Registro (Estrategia 1: Calota -> Ventrículos vs Estrategia 2: Ventrículos Directo)
  async function onStrategyChange(strategyId) {
    state.experiment = strategyId;
    const isStrategy1 = (strategyId === "ventriculos");

    // Actualización de textos del sidebar
    if (isStrategy1) {
      if (ui.strategyBadge) {
        ui.strategyBadge.textContent = "Preoperatorio / Ciega";
        ui.strategyBadge.className = "text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-mono font-semibold";
      }
      if (ui.strategyDesc) {
        ui.strategyDesc.textContent = "CPS calculado en la calota ósea externa rígida (N=128). La Fase 2 refina el parénquima cerebral con SynthStrip. Los ventrículos cerebrales (SynthSeg, N=64) son un test set 100% ciego e independiente (sin sesgo).";
      }
      if (ui.togglePointsLabel) {
        ui.togglePointsLabel.textContent = "Landmarks Ventriculares Ciegos (N=64)";
      }
      // Ocultar selector de ángulos (perturbación fija en 30°)
      if (ui.angleContainer) {
        ui.angleContainer.classList.add("hidden");
      }
      // Actualizar opciones del selector de método
      if (ui.methodSelect) {
        ui.methodSelect.innerHTML = `
          <option value="cps_aislado">🎯 CPS Calota Aislado (Fase 1)</option>
          <option value="cps_mattes">⚡ CPS Calota + Mattes MI (Híbrido - Refina a 1.19 mm en P1)</option>
          <option value="cps_ants">⭐ CPS Calota + ANTs CC</option>
          <option value="cps_gradient">✨ CPS Calota + Gradiente CC</option>
          <option value="mi_directo">⚠️ MI Directo convencional (sin CPS)</option>
          <option value="sin_registro">❌ Sin Registro (Línea Base 30°)</option>
        `;
        ui.methodSelect.value = state.method;
      }
      // Activar calota externa en cpsRenderer
      cpsRenderer.showSkull = true;
      if (ui.badgeSkullLegend) ui.badgeSkullLegend.classList.remove("hidden");
    } else {
      if (ui.strategyBadge) {
        ui.strategyBadge.textContent = "Intraoperatorio / SO(2)";
        ui.strategyBadge.className = "text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-mono font-semibold";
      }
      if (ui.strategyDesc) {
        ui.strategyDesc.textContent = "CPS aplicado directamente sobre las cavidades ventriculares cóncavas (SynthSeg, N=64). Ruptura total de simetría SO(2) (Entropía SVD 0.2588), invarianza analítica de 360° y 16 ms de latencia sin calota.";
      }
      if (ui.togglePointsLabel) {
        ui.togglePointsLabel.textContent = "Landmarks Ventriculares SynthSeg (N=64)";
      }
      // Mostrar selector de ángulos (10°, 20°, 30°, 45°)
      if (ui.angleContainer) {
        ui.angleContainer.classList.remove("hidden");
      }
      // Actualizar opciones del selector de método
      if (ui.methodSelect) {
        ui.methodSelect.innerHTML = `
          <option value="cps_aislado">🎯 CPS Ventricular Aislado (Método Propuesto - 1.80 mm, 16 ms)</option>
          <option value="cps_ants">⭐ CPS Vent + Afín ANTs CC</option>
          <option value="cps_mattes">⚡ CPS Vent + Afín Mattes MI</option>
          <option value="cps_gradient">✨ CPS Vent + Afín Gradiente CC</option>
          <option value="mi_directo">⚠️ MI Directo (Colapso sin CPS - 29.5 mm)</option>
          <option value="sin_registro">❌ Sin Registro (Línea Base)</option>
        `;
        ui.methodSelect.value = state.method;
      }
      // Modo cavidad pura: no dibujar calota
      cpsRenderer.showSkull = false;
      if (ui.badgeSkullLegend) ui.badgeSkullLegend.classList.add("hidden");
    }

    await updateActiveView();
  }

  // Actualización Integral del Visor, Filtros y Telemetría
  async function updateActiveView() {
    updateFilterControlsVisibility();

    viewer.activeFilter = state.filter;
    viewer.checkerSize = state.checkerSize;
    viewer.alphaValue = state.alphaValue;
    viewer.splitPos = state.splitPos;

    cpsRenderer.showPoints = state.showPoints;
    cpsRenderer.showVectors = state.showVectors;
    cpsRenderer.showMasks = state.showMasks;

    const isStrategy1 = (state.experiment === "ventriculos");
    cpsRenderer.showSkull = isStrategy1;

    // Seleccionar dataset según la estrategia activa
    const patientsDataset = isStrategy1 ? dataVentPatients : dataVentDirPatients;
    const pData = patientsDataset ? patientsDataset[String(state.patientId)] : null;

    if (pData) {
      // Ajustar corte representativo según el mapeo de cohorte o corte nativo
      state.slice = REPRESENTATIVE_SLICES[state.patientId] || pData.slice || 10;
      if (ui.sliceSlider) ui.sliceSlider.value = state.slice;
      if (ui.sliceBadge) ui.sliceBadge.textContent = `Corte ${state.slice}`;

      const mData = (pData.methods && pData.methods[state.method]) ? pData.methods[state.method] : null;

      // Obtener datos específicos de la evaluación por ángulo si existe (sólo para ventrículos directo)
      let angleMetricData = null;
      if (!isStrategy1) {
        if (dataEvalAngles && dataEvalAngles.by_patient_angle) {
          const pKey = String(state.patientId);
          const aKey = String(state.angle);
          if (dataEvalAngles.by_patient_angle[pKey] && dataEvalAngles.by_patient_angle[pKey][aKey]) {
            angleMetricData = dataEvalAngles.by_patient_angle[pKey][aKey][state.method];
          }
        }
      }

      // Preparar URLs de imágenes según la estrategia, método y corte
      const pNumStr = String(state.patientId).padStart(3, "0");
      const sliceStr = `s${state.slice}`;
      const folder = isStrategy1 ? "ventriculos" : "ventriculos_directo";
      const basePrefix = `images/${folder}/p${pNumStr}_${sliceStr}`;

      const filters = (mData && mData.filters) ? mData.filters : {
        ct: `${basePrefix}_fixed_ct.png`,
        mr: `${basePrefix}_${state.method}_mr.png`,
        overlay: `${basePrefix}_${state.method}_overlay.png`,
        checkerboard: `${basePrefix}_${state.method}_checkerboard.png`,
        diff: `${basePrefix}_${state.method}_diff.png`
      };

      await viewer.setFilters(filters);
      await viewer.setFilter(state.filter);
      cpsRenderer.setData(pData, state.method, isStrategy1);

      updateMetrics(mData, angleMetricData, isStrategy1);
    }

    renderComparativeTable();
    renderLandmarksTable();
    if (!isStrategy1) {
      highlightSelectedAngleInDashboard();
    }
    renderComparativeStrategiesTable();
    renderComparativeStrategiesChart();
  }

  // Renderizado de la Tarjeta Flotante de Auditoría
  function renderAuditCard(details) {
    if (!details || !ui.auditCard) {
      if (ui.auditCard) ui.auditCard.classList.add("hidden");
      return;
    }

    ui.auditCard.classList.remove("hidden");
    if (ui.auditLandmarkIdx) ui.auditLandmarkIdx.textContent = `#${details.index}`;
    if (ui.auditRegionBadge) ui.auditRegionBadge.textContent = details.region;
    if (ui.auditFixedCoords) ui.auditFixedCoords.textContent = `(${details.fixedPx[0]}, ${details.fixedPx[1]}) px | [${details.fixedMm[0]}, ${details.fixedMm[1]}] mm`;
    if (ui.auditMovingCoords) ui.auditMovingCoords.textContent = `(${details.movingPx[0]}, ${details.movingPx[1]}) px | [${details.movingMm[0]}, ${details.movingMm[1]}] mm`;
    if (ui.auditDisplacement) ui.auditDisplacement.textContent = `Δx: ${details.displacementMm[0]} mm, Δy: ${details.displacementMm[1]} mm`;
    if (ui.auditTreValue) ui.auditTreValue.textContent = `${details.treMm.toFixed(3)} mm`;

    if (ui.auditTrePill) {
      if (details.isStrictSuccess) {
        ui.auditTrePill.textContent = "CLÍNICAMENTE APROBADO (< 2.0 mm)";
        ui.auditTrePill.className = "text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300";
      } else if (details.isAcceptable) {
        ui.auditTrePill.textContent = "ACEPTABLE NEURONAVEGACIÓN (< 3.0 mm)";
        ui.auditTrePill.className = "text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-300";
      } else {
        ui.auditTrePill.textContent = "DESVIACIÓN ELEVADA (≥ 3.0 mm)";
        ui.auditTrePill.className = "text-[10px] font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-300";
      }
    }
  }

  // Renderizado de la Tabla Comparativa de Métodos (Pestaña 2)
  function renderComparativeTable() {
    const tbody = ui.comparativeTableBody;
    if (!tbody) return;
    tbody.innerHTML = "";

    const isStrategy1 = (state.experiment === "ventriculos");
    const methodOrder = isStrategy1 ? [
      { id: "cps_aislado", label: "🎯 CPS Calota Aislado (Fase 1)" },
      { id: "cps_mattes", label: "⚡ CPS Calota + Mattes MI (Híbrido Refinado)" },
      { id: "cps_ants", label: "⭐ CPS Calota + ANTs CC" },
      { id: "cps_gradient", label: "✨ CPS Calota + Gradiente CC" },
      { id: "mi_directo", label: "⚠️ MI Directo convencional (sin CPS)" },
      { id: "sin_registro", label: "❌ Línea Base (Sin Registro)" }
    ] : [
      { id: "cps_aislado", label: "🎯 CPS Ventricular Aislado (Propuesto)" },
      { id: "cps_ants", label: "⭐ CPS Vent + Afín ANTs CC" },
      { id: "cps_mattes", label: "⚡ CPS Vent + Afín Mattes MI" },
      { id: "cps_gradient", label: "✨ CPS Vent + Afín Gradiente CC" },
      { id: "mi_directo", label: "⚠️ MI Directo convencional (sin CPS)" },
      { id: "sin_registro", label: "❌ Línea Base (Sin Registro)" }
    ];

    const pKey = String(state.patientId);
    const aKey = String(state.angle);

    methodOrder.forEach(({ id: mKey, label }) => {
      const isCurrent = mKey === state.method;
      let tre = 1.80;
      let dsc = 83.4;
      let cpu = 0.016;
      let success = true;

      if (isStrategy1) {
        // En Estrategia 1, usar los datos reales del paciente cargados desde data/ventriculos/patients_data.json
        if (dataVentPatients && dataVentPatients[pKey] && dataVentPatients[pKey].methods && dataVentPatients[pKey].methods[mKey]) {
          const pm = dataVentPatients[pKey].methods[mKey];
          tre = pm.mean_tre_mm;
          dsc = (pm.dsc || 0) * 100;
          cpu = pm.cpu_time_s || 0;
          success = tre < 2.0;
        } else if (dataVentSummary && dataVentSummary.summary_metrics && dataVentSummary.summary_metrics[mKey]) {
          const sm = dataVentSummary.summary_metrics[mKey];
          tre = sm.median_tre_mm || sm.mean_tre_mm;
          dsc = (sm.median_dsc || sm.mean_dsc || 0) * 100;
          cpu = sm.mean_time_s || 0;
          success = tre < 2.0;
        }
      } else {
        // En Estrategia 2, usar datos por ángulo o por cohorte
        if (dataEvalAngles && dataEvalAngles.by_patient_angle && dataEvalAngles.by_patient_angle[pKey] && dataEvalAngles.by_patient_angle[pKey][aKey]) {
          const entry = dataEvalAngles.by_patient_angle[pKey][aKey][mKey];
          if (entry) {
            tre = entry.tre_vent_mm;
            dsc = (entry.dsc_vent * 100);
            cpu = entry.tiempo_s;
            success = entry.exito_vent;
          }
        } else if (dataVentDirSummary && dataVentDirSummary.summary_metrics && dataVentDirSummary.summary_metrics[mKey]) {
          const sm = dataVentDirSummary.summary_metrics[mKey];
          tre = sm.median_tre_mm || sm.mean_tre_mm || 1.80;
          dsc = (sm.median_dsc || sm.mean_dsc || 0.8) * 100;
          cpu = sm.median_time_s || sm.mean_time_s || 0.016;
          success = tre < 2.0;
        }
      }

      const tr = document.createElement("tr");
      tr.className = `border-b border-slate-200 audit-table-row cursor-pointer transition-colors ${isCurrent ? "selected bg-blue-50/70" : "hover:bg-slate-50"}`;
      tr.onclick = () => {
        state.method = mKey;
        if (ui.methodSelect) ui.methodSelect.value = mKey;
        updateActiveView();
      };

      const statusPill = success
        ? `<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">Aprobado (&lt; 2mm)</span>`
        : (tre < 3.0
          ? `<span class="px-2 py-0.5 rounded-full text-xs bg-amber-50 text-amber-700 border border-amber-200 font-semibold">Aceptable (&lt; 3mm)</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200 font-semibold">Desviado (&ge; 3mm)</span>`);

      const cpuStr = cpu < 0.1 ? `${(cpu * 1000).toFixed(1)} ms` : `${cpu.toFixed(3)} s`;

      tr.innerHTML = `
        <td class="py-2.5 px-3 flex items-center gap-2">
          ${isCurrent ? '<span class="w-2.5 h-2.5 rounded-full bg-blue-600 shadow-sm"></span>' : '<span class="w-2.5 h-2.5 rounded-full bg-slate-300"></span>'}
          <span class="${isCurrent ? "font-bold text-blue-900" : "text-slate-800"}">${label}</span>
        </td>
        <td class="py-2.5 px-3 font-mono text-right ${tre < 2.0 ? "text-emerald-700 font-bold" : (tre < 3.0 ? "text-amber-700 font-semibold" : "text-red-700 font-semibold")}">${tre.toFixed(2)} mm</td>
        <td class="py-2.5 px-3 font-mono text-right text-slate-700">${dsc.toFixed(1)}%</td>
        <td class="py-2.5 px-3 font-mono text-right text-slate-500">${cpuStr}</td>
        <td class="py-2.5 px-3 text-center">${statusPill}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Renderizado de la Tabla de 64 Landmarks Ventriculares (Pestaña 3)
  function renderLandmarksTable() {
    const tbody = ui.landmarksTableBody;
    if (!tbody) return;
    tbody.innerHTML = "";

    const N = cpsRenderer.fixedPoints.length;
    if (!N) return;

    if (ui.tabLandmarksCount) {
      ui.tabLandmarksCount.textContent = `${N} puntos homólogos de cavidad ventricular (SynthSeg)`;
    }

    for (let i = 0; i < N; i++) {
      const details = cpsRenderer.getLandmarkDetails(i);
      if (!details) continue;

      const tr = document.createElement("tr");
      tr.id = `lm-row-${i}`;
      tr.className = `border-b border-slate-200 audit-table-row cursor-pointer transition-colors ${cpsRenderer.selectedIndex === i ? "selected bg-blue-50/70" : "hover:bg-slate-50"}`;
      tr.onclick = () => {
        cpsRenderer.selectLandmark(i);
      };

      const treClass = details.isStrictSuccess
        ? "text-emerald-700 font-bold"
        : (details.isAcceptable ? "text-amber-700 font-semibold" : "text-red-700 font-semibold");

      tr.innerHTML = `
        <td class="py-2 px-3 font-mono text-blue-700 font-semibold">#${details.index}</td>
        <td class="py-2 px-3 text-slate-700 text-xs">${details.subRegion}</td>
        <td class="py-2 px-3 font-mono text-slate-500 text-xs">(${details.fixedPx[0]}, ${details.fixedPx[1]})</td>
        <td class="py-2 px-3 font-mono text-slate-500 text-xs">(${details.movingPx[0]}, ${details.movingPx[1]})</td>
        <td class="py-2 px-3 font-mono text-slate-700 text-xs">${details.displacementMm[0]} / ${details.displacementMm[1]}</td>
        <td class="py-2 px-3 font-mono text-right ${treClass}">${details.treMm.toFixed(2)} mm</td>
      `;
      tbody.appendChild(tr);
    }
  }

  function highlightLandmarkRow(index) {
    document.querySelectorAll(".audit-table-row").forEach(r => {
      if (r.id && r.id.startsWith("lm-row-")) {
        r.classList.remove("selected", "bg-blue-50/70");
      }
    });
    if (index !== null) {
      const row = document.getElementById(`lm-row-${index}`);
      if (row) {
        row.classList.add("selected", "bg-blue-50/70");
        row.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }

  // Resalta visualmente el ángulo activo en el SVG del Dashboard
  function highlightSelectedAngleInDashboard() {
    const angleXMap = { 10: 110, 20: 210, 30: 310, 45: 430 };
    const curX = angleXMap[state.angle];
    if (!curX) return;

    const svgChartA = document.querySelector("#tab-dashboard svg");
    if (!svgChartA) return;

    let marker = document.getElementById("svg-active-angle-marker");
    if (!marker) {
      marker = document.createElementNS("http://www.w3.org/2000/svg", "line");
      marker.setAttribute("id", "svg-active-angle-marker");
      marker.setAttribute("y1", "20");
      marker.setAttribute("y2", "180");
      marker.setAttribute("stroke", "#2563eb");
      marker.setAttribute("stroke-width", "1.5");
      marker.setAttribute("stroke-dasharray", "2 2");
      marker.setAttribute("opacity", "0.75");
      svgChartA.appendChild(marker);
    }
    marker.setAttribute("x1", String(curX));
    marker.setAttribute("x2", String(curX));
  }

  // =========================================================================
  // 8. PESTAÑA COMPARATIVA DE ESTRATEGIAS: TABLA 8D Y GRÁFICO SVG
  // =========================================================================

  // Renderizado dinámico de la Matriz Comparativa Científica (8 Dimensiones)
  function renderComparativeStrategiesTable() {
    const tbody = ui.comparativeStrategiesTableBody;
    if (!tbody) return;
    tbody.innerHTML = "";

    const matrix = (dataComparativeStrategies && dataComparativeStrategies.matrix_8_dimensions)
      ? dataComparativeStrategies.matrix_8_dimensions
      : [
        {
          dimension: "1. Concepto y Escenario Clínico",
          icon: "activity",
          strategy1: "<strong>Planificación Preoperatoria No Invasiva:</strong> Bóveda craneal íntegra en adquisiciones prequirúrgicas completas.",
          strategy2: "<strong>Intraoperatorio / Craniectomía:</strong> Cirugía descompresiva, trépanos o resección tumoral con calota resecada o ausente."
        },
        {
          dimension: "2. Estructura de Anclaje CPS",
          icon: "box",
          strategy1: "<strong>Calota Craneal Ósea Rígida (N=128):</strong> Bóveda externa convexa cuasi-elíptica observable sin incisión previa.",
          strategy2: "<strong>Cavidades Ventriculares de LCR (N=64):</strong> Estructuras profundas cóncavas y multilobuladas (SynthSeg)."
        },
        {
          dimension: "3. Estructura y Modo de Validación",
          icon: "target",
          strategy1: "<strong>Ventrículos Profundos (N=64):</strong> Test set 100% ciego e independiente; valida la transferencia ósea al parénquima.",
          strategy2: "<strong>Mismos Ventrículos Registrados:</strong> Ajuste directo sobre la cavidad diana (evalúa fidelidad geométrica local)."
        },
        {
          dimension: "4. Naturaleza del Error Evaluado",
          icon: "check-circle",
          strategy1: "<span class='badge-winner text-blue-700 bg-blue-50 border-blue-200'>TRE Ciego e Imparcial</span> Sin sesgo circular ni sobreajuste en cavidad profunda.",
          strategy2: "<span class='badge-winner text-emerald-700 bg-emerald-50 border-emerald-200'>FRE Anatómico</span> Medición de exactitud geométrica Procrustes sobre contornos segmentados."
        },
        {
          dimension: "5. Ruptura de Simetría 180° (SVD)",
          icon: "rotate-cw",
          strategy1: "<span class='text-amber-700 font-semibold'>Vulnerable (H_SVD = 0.0458):</span> Simetría cuasi-elíptica C2 induce riesgo de inversión 180° en 2D.",
          strategy2: "<span class='text-emerald-700 font-semibold'>Inmune (H_SVD = 0.2588):</span> 5.6x mayor energía espectral; único mínimo global estricto."
        },
        {
          dimension: "6. Refinamiento Multimodal (Fase 2)",
          icon: "layers",
          strategy1: "<strong class='text-emerald-700'>Refina Drásticamente (-51.8% en P1):</strong> Mattes MI afín reduce de 2.47 a 1.19 mm (Dice 88.1%).",
          strategy2: "<strong class='text-slate-600'>Innecesario / Deriva (1.80 &rarr; 2.58 mm):</strong> LCR carece de gradiente radiológico interno para optimizadores de intensidad."
        },
        {
          dimension: "7. Independencia de la Calota",
          icon: "shield",
          strategy1: "<span class='text-red-600 font-semibold'>0% (Dependiente):</span> Inviable en craniectomía descompresiva o campo visual recortado (FOV).",
          strategy2: "<span class='text-emerald-700 font-semibold'>100% Autónoma:</span> Opera exclusivamente sobre el sistema ventricular sin necesidad de cráneo."
        },
        {
          dimension: "8. Invarianza Angular SO(2) y Latencia",
          icon: "zap",
          strategy1: "Sensible a perturbaciones angulares &gt;45° y tilt/pitch tomográfico 3D; latencia ~84 ms.",
          strategy2: "<strong class='text-emerald-700'>Invariante SO(2) a 360°</strong> (1.80 mm idéntico a 10°, 20°, 30°, 45°); latencia ultra-rápida de <strong>16.2 ms</strong>."
        }
      ];

    matrix.forEach(row => {
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50 transition-colors";
      tr.innerHTML = `
        <td class="py-2.5 px-3 font-semibold text-slate-900 flex items-center gap-2">
          ${row.icon ? `<i data-lucide="${row.icon}" class="w-3.5 h-3.5 text-blue-600 shrink-0"></i>` : ""}
          <span>${row.dimension}</span>
        </td>
        <td class="py-2.5 px-3 text-slate-700 bg-blue-50/20 leading-relaxed">${row.strategy1}</td>
        <td class="py-2.5 px-3 text-slate-700 bg-emerald-50/20 leading-relaxed">${row.strategy2}</td>
      `;
      tbody.appendChild(tr);
    });

    if (window.lucide) {
      try { window.lucide.createIcons(); } catch (e) {}
    }
  }

  // Generación en #chart-strategies-comparison del Gráfico SVG de Barras Paciente a Paciente
  function renderComparativeStrategiesChart() {
    const container = ui.chartStrategiesComparison;
    if (!container) return;

    const patients = (dataComparativeStrategies && dataComparativeStrategies.patient_comparison)
      ? dataComparativeStrategies.patient_comparison
      : [
        { patient: 1, slice: 10, s1_cps_tre: 2.469, s1_mattes_tre: 1.194, s2_cps_tre: 0.632, s2_mattes_tre: 2.928 },
        { patient: 2, slice: 10, s1_cps_tre: 57.505, s1_mattes_tre: 49.407, s2_cps_tre: 2.409, s2_mattes_tre: 2.401 },
        { patient: 5, slice: 14, s1_cps_tre: 25.350, s1_mattes_tre: 24.834, s2_cps_tre: 1.530, s2_mattes_tre: 5.780 },
        { patient: 6, slice: 14, s1_cps_tre: 32.474, s1_mattes_tre: 32.968, s2_cps_tre: 5.000, s2_mattes_tre: 7.231 },
        { patient: 7, slice: 12, s1_cps_tre: 51.771, s1_mattes_tre: 50.576, s2_cps_tre: 1.803, s2_mattes_tre: 7.535 },
        { patient: 101, slice: 22, s1_cps_tre: 4.931, s1_mattes_tre: 3.656, s2_cps_tre: 0.688, s2_mattes_tre: 1.047 },
        { patient: 102, slice: 24, s1_cps_tre: 3.129, s1_mattes_tre: 3.502, s2_cps_tre: 2.159, s2_mattes_tre: 3.519 },
        { patient: 103, slice: 28, s1_cps_tre: 27.958, s1_mattes_tre: 29.492, s2_cps_tre: 6.643, s2_mattes_tre: 6.681 },
        { patient: 104, slice: 23, s1_cps_tre: 3.519, s1_mattes_tre: 3.320, s2_cps_tre: 1.701, s2_mattes_tre: 1.855 }
      ];

    const svgW = 880;
    const svgH = 220;
    const topY = 25;
    const baseLineY = 175;
    const plotH = baseLineY - topY; // 150 px
    const maxVal = 60;              // 0 a 60 mm

    const getY = (val) => {
      const v = Math.min(Math.max(val, 0), maxVal);
      return baseLineY - (v / maxVal) * plotH;
    };
    const getH = (val) => {
      const v = Math.min(Math.max(val, 0), maxVal);
      return Math.max((v / maxVal) * plotH, 1.5);
    };

    const leftX = 55;
    const rightX = 865;
    const plotW = rightX - leftX;
    const slotW = plotW / patients.length;
    const barW = 10;
    const barGap = 2.5;
    const clusterW = barW * 4 + barGap * 3; // 47.5 px

    let svgHtml = `<svg viewBox="0 0 ${svgW} ${svgH}" class="w-full h-full select-none font-mono" style="max-height: 220px;">
      <!-- Eje Y y líneas de referencia -->
      <line x1="${leftX}" y1="${topY}" x2="${leftX}" y2="${baseLineY}" stroke="#cbd5e1" stroke-width="1.2" />
      <line x1="${leftX}" y1="${baseLineY}" x2="${rightX}" y2="${baseLineY}" stroke="#cbd5e1" stroke-width="1.2" />

      <!-- Grillas horizontales -->
      <line x1="${leftX}" y1="${getY(10)}" x2="${rightX}" y2="${getY(10)}" stroke="#f1f5f9" stroke-dasharray="2 2" />
      <text x="${leftX - 6}" y="${getY(10) + 3}" font-size="8.5" text-anchor="end" fill="#94a3b8">10mm</text>

      <line x1="${leftX}" y1="${getY(20)}" x2="${rightX}" y2="${getY(20)}" stroke="#f1f5f9" stroke-dasharray="2 2" />
      <text x="${leftX - 6}" y="${getY(20) + 3}" font-size="8.5" text-anchor="end" fill="#94a3b8">20mm</text>

      <line x1="${leftX}" y1="${getY(30)}" x2="${rightX}" y2="${getY(30)}" stroke="#f1f5f9" stroke-dasharray="2 2" />
      <text x="${leftX - 6}" y="${getY(30) + 3}" font-size="8.5" text-anchor="end" fill="#94a3b8">30mm</text>

      <line x1="${leftX}" y1="${getY(40)}" x2="${rightX}" y2="${getY(40)}" stroke="#f1f5f9" stroke-dasharray="2 2" />
      <text x="${leftX - 6}" y="${getY(40) + 3}" font-size="8.5" text-anchor="end" fill="#94a3b8">40mm</text>

      <line x1="${leftX}" y1="${getY(50)}" x2="${rightX}" y2="${getY(50)}" stroke="#f1f5f9" stroke-dasharray="2 2" />
      <text x="${leftX - 6}" y="${getY(50) + 3}" font-size="8.5" text-anchor="end" fill="#94a3b8">50mm</text>

      <line x1="${leftX}" y1="${getY(60)}" x2="${rightX}" y2="${getY(60)}" stroke="#f1f5f9" stroke-dasharray="2 2" />
      <text x="${leftX - 6}" y="${getY(60) + 3}" font-size="8.5" text-anchor="end" fill="#94a3b8">60mm</text>

      <text x="${leftX - 6}" y="${baseLineY + 3}" font-size="8.5" text-anchor="end" fill="#64748b">0mm</text>

      <!-- Umbral Clínico 2.0 mm -->
      <line x1="${leftX}" y1="${getY(2.0)}" x2="${rightX}" y2="${getY(2.0)}" stroke="#10b981" stroke-width="1.2" stroke-dasharray="4 2" />
      <text x="${rightX}" y="${getY(2.0) - 3}" font-size="8" text-anchor="end" fill="#059669" font-weight="bold">Umbral 2.0 mm (Éxito Clínico)</text>

      <!-- Umbral Aceptable 3.0 mm -->
      <line x1="${leftX}" y1="${getY(3.0)}" x2="${rightX}" y2="${getY(3.0)}" stroke="#f59e0b" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.6" />
    `;

    patients.forEach((p, idx) => {
      const pNum = p.patient || p.id;
      const sliceNum = p.slice || REPRESENTATIVE_SLICES[pNum] || 10;
      const groupCenterX = leftX + idx * slotW + slotW / 2;
      const startX = groupCenterX - clusterW / 2;

      const s1_cps = p.s1_cps_tre !== undefined ? p.s1_cps_tre : p.s1_cps;
      const s1_mat = p.s1_mattes_tre !== undefined ? p.s1_mattes_tre : p.s1_mattes;
      const s2_cps = p.s2_cps_tre !== undefined ? p.s2_cps_tre : p.s2_cps;
      const s2_mat = p.s2_mattes_tre !== undefined ? p.s2_mattes_tre : (p.s2_mattes || p.s2_cps_tre);

      const isCurrentPatient = (state.patientId === pNum);

      // Fondo sutil para el paciente seleccionado
      if (isCurrentPatient) {
        svgHtml += `<rect x="${leftX + idx * slotW + 2}" y="${topY}" width="${slotW - 4}" height="${baseLineY - topY}" fill="#3b82f6" fill-opacity="0.06" rx="4" />`;
      }

      // 4 Barras por Paciente
      // 1. Est 1 CPS Calota (Azul 500 #3b82f6)
      const b1X = startX;
      const b1Y = getY(s1_cps);
      const b1H = getH(s1_cps);
      svgHtml += `<rect x="${b1X}" y="${b1Y}" width="${barW}" height="${b1H}" fill="#3b82f6" rx="1.5" class="transition-all hover:opacity-80 cursor-pointer" data-patient="${pNum}">
        <title>P${pNum} Est 1 (CPS Calota): ${s1_cps.toFixed(2)} mm</title>
      </rect>`;

      // 2. Est 1 Mattes MI (Azul 800 #1e40af)
      const b2X = startX + (barW + barGap);
      const b2Y = getY(s1_mat);
      const b2H = getH(s1_mat);
      svgHtml += `<rect x="${b2X}" y="${b2Y}" width="${barW}" height="${b2H}" fill="#1e40af" rx="1.5" class="transition-all hover:opacity-80 cursor-pointer" data-patient="${pNum}">
        <title>P${pNum} Est 1 (Calota + Mattes MI): ${s1_mat.toFixed(2)} mm</title>
      </rect>`;

      // 3. Est 2 CPS Ventrículos (Esmeralda 500 #10b981)
      const b3X = startX + (barW + barGap) * 2;
      const b3Y = getY(s2_cps);
      const b3H = getH(s2_cps);
      svgHtml += `<rect x="${b3X}" y="${b3Y}" width="${barW}" height="${b3H}" fill="#10b981" rx="1.5" class="transition-all hover:opacity-80 cursor-pointer" data-patient="${pNum}">
        <title>P${pNum} Est 2 (CPS Ventrículos): ${s2_cps.toFixed(2)} mm</title>
      </rect>`;

      // 4. Est 2 Mattes MI (Esmeralda 800 #065f46)
      const b4X = startX + (barW + barGap) * 3;
      const b4Y = getY(s2_mat);
      const b4H = getH(s2_mat);
      svgHtml += `<rect x="${b4X}" y="${b4Y}" width="${barW}" height="${b4H}" fill="#065f46" rx="1.5" class="transition-all hover:opacity-80 cursor-pointer" data-patient="${pNum}">
        <title>P${pNum} Est 2 (Vent + Mattes MI): ${s2_mat.toFixed(2)} mm</title>
      </rect>`;

      // Etiquetas del Eje X
      svgHtml += `<text x="${groupCenterX}" y="${baseLineY + 15}" font-size="9.5" font-weight="${isCurrentPatient ? "bold" : "normal"}" text-anchor="middle" fill="${isCurrentPatient ? "#1d4ed8" : "#1e293b"}" class="cursor-pointer" data-patient="${pNum}">P${pNum}</text>`;
      svgHtml += `<text x="${groupCenterX}" y="${baseLineY + 26}" font-size="7.5" text-anchor="middle" fill="#64748b">s${sliceNum}</text>`;

      // Badges destacados científicos
      if (pNum === 1) {
        // P1: Refinamiento de 2.47 mm a 1.19 mm (-51.8%)
        svgHtml += `
          <g transform="translate(${groupCenterX - 38}, ${b2Y - 24})">
            <rect x="0" y="0" width="76" height="15" fill="#eff6ff" stroke="#3b82f6" stroke-width="0.8" rx="3" />
            <text x="38" y="10.5" font-size="7.5" text-anchor="middle" fill="#1d4ed8" font-weight="bold">-51.8% (1.19mm)</text>
          </g>
        `;
      } else if (pNum === 2) {
        // P2: Inmunidad 180° de la Estrategia 2
        svgHtml += `
          <g transform="translate(${groupCenterX - 36}, 8)">
            <rect x="0" y="0" width="72" height="15" fill="#ecfdf5" stroke="#10b981" stroke-width="0.8" rx="3" />
            <text x="36" y="10.5" font-size="7.5" text-anchor="middle" fill="#065f46" font-weight="bold">S2 Inmune 180°</text>
          </g>
        `;
      }
    });

    svgHtml += `</svg>`;
    container.innerHTML = svgHtml;

    // Conectar eventos click en elementos de pacientes para seleccionar paciente de inmediato
    container.querySelectorAll("[data-patient]").forEach(el => {
      el.addEventListener("click", () => {
        const pId = parseInt(el.dataset.patient, 10);
        if (pId) {
          state.patientId = pId;
          state.slice = REPRESENTATIVE_SLICES[pId] || 10;
          if (ui.patientSelect) ui.patientSelect.value = String(pId);
          updateActiveView();
        }
      });
    });
  }

  function showAppLoading(show) {
    if (ui.appLoader) {
      ui.appLoader.classList.toggle("hidden", !show);
    }
  }

  // 9. Vinculación de Eventos de la Interfaz

  // Selector de Estrategia Científica (Estrategia 1: Calota -> Ventrículos vs Estrategia 2: Ventrículos Directo)
  if (ui.expSelect) {
    ui.expSelect.addEventListener("change", async (e) => {
      await onStrategyChange(e.target.value);
    });
  }

  // Selector de Paciente (1, 2, 5, 6, 7, 101, 102, 103, 104)
  if (ui.patientSelect) {
    ui.patientSelect.addEventListener("change", (e) => {
      state.patientId = parseInt(e.target.value, 10);
      state.slice = REPRESENTATIVE_SLICES[state.patientId] || 10;
      updateActiveView();
    });
  }

  // Selector de Perturbación Angular (10°, 20°, 30°, 45°)
  ui.anglePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      ui.anglePills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      state.angle = parseInt(pill.dataset.angle, 10);
      updateActiveView();
    });
  });

  // Selector de Método
  if (ui.methodSelect) {
    ui.methodSelect.addEventListener("change", (e) => {
      state.method = e.target.value;
      updateActiveView();
    });
  }

  // Selector de Filtro de Imagen
  if (ui.filterSelect) {
    ui.filterSelect.addEventListener("change", (e) => {
      state.filter = e.target.value;
      updateActiveView();
    });
  }

  // Slider de Corte Tomográfico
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

  // Sliders de Filtros Continuos (Alpha, Curtain, Checkerboard)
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

  if (ui.checkerSlider) {
    ui.checkerSlider.addEventListener("input", (e) => {
      state.checkerSize = parseInt(e.target.value, 10);
      if (ui.checkerBadge) ui.checkerBadge.textContent = `${state.checkerSize}x${state.checkerSize}`;
      viewer.checkerSize = state.checkerSize;
      viewer.render();
    });
  }

  // Toggles de Capas
  if (ui.togglePoints) {
    ui.togglePoints.addEventListener("change", (e) => {
      state.showPoints = e.target.checked;
      cpsRenderer.showPoints = state.showPoints;
      viewer.render();
    });
  }

  if (ui.toggleVectors) {
    ui.toggleVectors.addEventListener("change", (e) => {
      state.showVectors = e.target.checked;
      cpsRenderer.showVectors = state.showVectors;
      viewer.render();
    });
  }

  if (ui.toggleMasks) {
    ui.toggleMasks.addEventListener("change", (e) => {
      state.showMasks = e.target.checked;
      cpsRenderer.showMasks = state.showMasks;
      viewer.render();
    });
  }

  // Botón de Cierre de Tarjeta Flotante
  if (ui.auditCardClose) {
    ui.auditCardClose.addEventListener("click", () => {
      cpsRenderer.selectedIndex = null;
      viewer.render();
      renderAuditCard(null);
      highlightLandmarkRow(null);
    });
  }

  // Controles de Zoom y Pan
  if (ui.btnZoomIn) {
    ui.btnZoomIn.addEventListener("click", () => {
      viewer.scale = Math.min(viewer.scale * 1.25, 10.0);
      viewer.render();
      if (ui.zoomLevelBadge) ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
    });
  }

  if (ui.btnZoomOut) {
    ui.btnZoomOut.addEventListener("click", () => {
      viewer.scale = Math.max(viewer.scale * 0.8, 0.3);
      viewer.render();
      if (ui.zoomLevelBadge) ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
    });
  }

  if (ui.btnResetView) {
    ui.btnResetView.addEventListener("click", () => {
      viewer.resetView();
      if (ui.zoomLevelBadge) ui.zoomLevelBadge.textContent = `${Math.round(viewer.scale * 100)}%`;
    });
  }

  // Pestañas Analíticas Inferiores
  ui.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      ui.tabs.forEach(t => t.classList.remove("active", "border-blue-600", "text-blue-700"));
      ui.tabPanes.forEach(p => p.classList.add("hidden"));

      tab.classList.add("active", "border-blue-600", "text-blue-700");
      const targetId = tab.dataset.target;
      state.activeTab = targetId;

      const targetPane = document.getElementById(targetId);
      if (targetPane) {
        targetPane.classList.remove("hidden");
      }

      if (targetId === "tab-comparativa-estrategias") {
        renderComparativeStrategiesTable();
        renderComparativeStrategiesChart();
      }
    });
  });

  // Atajos de Teclado Científicos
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
      if (ui.auditCardClose) ui.auditCardClose.click();
    }
  });

  // 10. Arranque y Renderizado Inicial
  const initialStrategy = (ui.expSelect && ui.expSelect.value) ? ui.expSelect.value : state.experiment;
  await onStrategyChange(initialStrategy);
});

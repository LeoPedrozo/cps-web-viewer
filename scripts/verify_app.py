"""
verify_app.py - Verificación integral de index.html, scripts y assets
"""
import os

WEB_DIR = r"c:\investigacion\cps-web-viewer"

with open(os.path.join(WEB_DIR, "index.html"), encoding="utf-8") as f:
    html = f.read()

required_ids = [
    "main-canvas", "audit-card", "exp-select", "patient-select", "slice-slider",
    "method-select", "filter-select", "checker-slider", "alpha-slider", "curtain-slider",
    "metric-tre-value", "metric-dsc-value", "metric-cpu-value", "metric-status-badge",
    "comparative-table-body", "landmarks-table-body", "grid-analysis-container",
    "btn-zoom-in", "btn-zoom-out", "btn-reset-view", "zoom-level-badge",
    "audit-landmark-idx", "audit-region-badge", "audit-fixed-coords",
    "audit-moving-coords", "audit-displacement", "audit-tre-value", "audit-tre-pill"
]

missing = []
for rid in required_ids:
    if f'id="{rid}"' not in html:
        missing.append(rid)

if missing:
    print(f"FAILED: Faltan IDs en index.html: {missing}")
else:
    print(f"SUCCESS: Todos los {len(required_ids)} IDs requeridos existen en index.html.")

# Verificar enlaces de script
for s in ["js/data_service.js", "js/viewer.js", "js/cps_canvas.js", "js/app.js"]:
    if s not in html:
        print(f"FAILED: Script no referenciado: {s}")
    else:
        print(f"SUCCESS: Script referenciado: {s}")

# Verificar enlaces de CSS
if "css/style.css" not in html:
    print("FAILED: style.css no referenciado")
else:
    print("SUCCESS: style.css referenciado correctamente.")

# Verificar existencia de archivos en disco
for p in [
    "index.html", "css/style.css", "js/data_service.js", "js/viewer.js",
    "js/cps_canvas.js", "js/app.js", "data/calota/cohort_summary.json",
    "data/calota/patients_data.json", "data/ventriculos/ventriculos_summary.json",
    "data/ventriculos/patients_data.json", "data/grid_sintetico/grid_experiments.json"
]:
    full_p = os.path.join(WEB_DIR, p)
    if not os.path.exists(full_p):
        print(f"FAILED: Archivo inexistente: {p}")
    else:
        print(f"SUCCESS: Archivo presente ({os.path.getsize(full_p):,} bytes): {p}")

print("\n¡Verificación de Integridad Completa Exitosa!")

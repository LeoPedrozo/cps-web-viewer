# CPS Scientific Web Viewer (Interactive Medical Image Registration Auditor)

Visor web interactivo y estático diseñado para auditoría y visualización de experimentos de registro de imágenes biomédicas multimodales utilizando el descriptor **Contour-Point Signature (CPS)** y algoritmos afines híbridos (SimpleITK).

Compatible y desplegable al 100% en **GitHub Pages**.

## Características
- **Multiexperimento**:
  1. *Suite Afín en Calota Craneal (Cohorte RIRE - CT / RM)*.
  2. *Estrategia 1: Validación en Ventrículos Cerebrales (Segmentaciones SynthSeg)*.
  3. *Estrategia 2: Verdad Terreno Analítica (Rejilla Sintética y Control de Deformación)*.
- **Filtros en Tiempo Real**:
  - Superposición Falso Color Bimodal (Verde/Magenta).
  - Tablero de Ajedrez Dinámico (*Dynamic Checkerboard*) con tamaño de cuadrícula ajustable en vivo.
  - Mezcla continua de opacidad (*Alpha Blending*).
  - Mapas de diferencia absoluta residual.
- **Interacción Vectorial CPS**:
  - Inspección punto a punto de contornos ($N=128$).
  - Clic interactivo sobre puntos homólogos para medición de distancias euclidianas y error local ($\text{TRE}_i$ en mm).
- **Métricas Científicas**:
  - Target Registration Error (TRE).
  - Dice Similarity Coefficient (DSC).
  - Tiempos de cómputo y comparativas directas contra baselines.

## Privacidad y Desacoplamiento
Este repositorio contiene **únicamente el frontend estático y los artefactos de datos procesados** (imágenes optimizadas y archivos JSON numéricos). El código fuente del algoritmo CPS, fórmulas matemáticas y pipelines de optimización residen de forma privada en el repositorio de investigación principal hasta su publicación formal.

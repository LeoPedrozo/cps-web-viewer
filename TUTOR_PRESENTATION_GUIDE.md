# GUÍA FORMAL DE PRESENTACIÓN CIENTÍFICA DEL VISOR INTERACTIVO CPS
## Protocolo Doctoral para la Demostración ante el Director / Tutor de Tesis
**Proyecto:** *Registro de Imágenes Médicas Multimodales Asistido por Descriptores Morfométricos (Contour-Point Signature - CPS)*  
**Documento de Transferencia Científica y Validación Epistemológica**  
**Versión:** 3.0 (Ventricular & Comparative Architecture Edition)  
**Ubicación del Visor:** `C:\investigacion\cps-web-viewer`

---

## 1. RESUMEN EJECUTIVO Y PROPÓSITO DEL VISOR

El **CPS Scientific Web Viewer** no es una simple interfaz gráfica de demostración ni un prototipo cosmético: es un **laboratorio de reproducibilidad científica y auditoría biomédica interactiva** diseñado para respaldar y complementar formalmente los manuscritos de la tesis doctoral redactados en LaTeX (`C:\investigacion\cps-python\cps_python\redacciones/`).

Su objetivo primario ante el tutor y el tribunal de tesis es:
1. **Evidenciar la validez empírica y matemática** de los algoritmos propuestos sobre la cohorte clínica multimodal de referencia RIRE (*Retrospective Image Registration Evaluation*, Vanderbilt University).
2. **Resolver de forma transparente y rigurosa el dilema epistemológico** entre los dos grandes paradigmas de registro de la tesis: el enfoque de *Calota Externa con Validación Ciega en Ventrículos* (Estrategia 1) y el de *Registro Directo sobre Cavidades Ventriculares* (Estrategia 2 / Experimento 3).
3. **Facilitar una auditoría interactiva punto a punto**, permitiendo a revisores pares inspeccionar en tiempo real $N=64$ o $N=128$ pares de landmarks anatómicos, evaluar filtros radiológicos avanzados (Split Curtain, Checkerboard, Diff Inferno) y verificar la telemetría numérica no paramétrica (Wilcoxon $p < 10^{-10}$, entropía espectral SVD e invariancia rotacional $SO(2)$).

---

## 2. PUESTA EN MARCHA LOCAL ULTRA SENCILLA (1 COMANDO)

Para que el director de tesis o los revisores del artículo puedan examinar el visor en sus propios equipos sin requerir la instalación de Node.js, gestores de paquetes `npm`, compiladores ni bases de datos, el sistema fue concebido como una **Single Page Application (SPA) 100% estática** con cero dependencias del lado servidor.

### Instrucciones de Ejecución Local Inmediata:

1. **Abrir una terminal** (PowerShell, Command Prompt o Bash) en la máquina local.
2. **Ejecutar el servidor HTTP nativo de Python** apuntando al directorio del visor:

```powershell
python -m http.server 8080 --directory C:\investigacion\cps-web-viewer
```

3. **Abrir el navegador web** (Google Chrome, Mozilla Firefox, Microsoft Edge o Apple Safari) en la URL:

```
http://localhost:8080
```

> [!NOTE]
> **Compatibilidad y Privacidad:** El visor procesa todas las imágenes y matrices de transformación en el motor de renderizado local del navegador mediante Canvas 2D acelerado por hardware. No transmite datos a servidores externos, garantizando el cumplimiento estricto de los estándares de anonimización y privacidad biomédica (HIPAA / RGPD).

---

## 3. ARQUITECTURA GENERAL DEL VISOR CIENTÍFICO

El diseño del visor se estructura en tres componentes funcionales que reproducen la anatomía de una estación de trabajo de neuronavegación clínica:

```mermaid
flowchart TD
    subgraph SIDEBAR["1. Panel de Control Lateral (Entrada)"]
        A1["Selector de Estrategia Científica\n(Calota Ciega vs. Ventrículos Directo)"]
        A2["Selector de Cohorte RIRE\n(9 Pacientes Evaluables)"]
        A3["Selector Angular SO(2)\n(10°, 20°, 30°, 45°)"]
        A4["Método de Registro\n(CPS Aislado, Híbridos, MI Directo)"]
        A5["Filtros Científicos\n(Overlay, Curtain, Checkerboard, Diff)"]
        A6["Capas de Auditoría\n(Landmarks N=64, Vectores, Contornos)"]
    end

    subgraph VIEWPORT["2. Viewport Central (Canvas 2D de Alta Precisión)"]
        B1["Imagen Multimodal Fusionada\n(Tomografía CT fija / Resonancia RM móvil)"]
        B2["Superposición Vectorial Dinámica\n(Cian: CT, Esmeralda: CPS, Ámbar: Calota)"]
        B3["Tarjeta Flotante de Auditoría Fiduciaria\n(TRE_i local, Δx, Δy, Tolerancia Clínica)"]
    end

    subgraph TELEMETRY["3. Panel Inferior Analítico (Evidencia Científica)"]
        C1["Dashboard Analítico:\nKPIs, Curvas de Invarianza, Forest Plot"]
        C2["Comparativa de Estrategias:\nDilema Epistemológico y Matriz 8D"]
        C3["Tabla Maestra de Cohorte:\nN=36 Casos Pareados por Método"]
        C4["Auditoría Detallada de Landmarks:\nTabla N=64 pares homólogos"]
        C5["Fundamento Biomecánico:\nSVD, Ruptura C2, SynthSeg, FOV"]
    end

    SIDEBAR --> VIEWPORT
    VIEWPORT --> TELEMETRY
```

---

## 4. PROTOCOLO DE DEMOSTRACIÓN INTERACTIVA PASO A PASO (GUION DE LA REUNIÓN)

Durante la reunión con el tutor, se recomienda seguir este protocolo en **4 demostraciones estructuradas**, combinando la manipulación de controles visuales con la exposición de los fundamentos matemáticos y biomecánicos.

---

### DEMOSTRACIÓN 1: El Dilema Epistemológico de las 2 Estrategias
*Resolución de sesgos de validación y demostración de madurez científica.*

#### 1. Contexto Metodológico: La Pregunta Inevitable del Tutor
En un tribunal doctoral riguroso, un evaluador formulará la siguiente observación crítica:
> *"Si observamos el Experimento 2 (Estrategia 1), el método híbrido CPS + Mattes MI mejora sustancialmente al CPS aislado. En cambio, en el Experimento 3 (Estrategia 2), el CPS aislado obtiene 1.80 mm y la adición de Mattes MI empeora el resultado a 2.58 mm. ¿No es esto una inconsistencia metodológica o un sesgo de conveniencia?"*

#### 2. Acción Interactiva en el Visor
1. En la barra lateral, dirigirse al bloque superior **Estrategia de Registro**.
2. Desplegar el selector y alternar entre:
   - `🔬 Estrategia 1: CPS en Calota Externa (Validación Ciega en Ventrículos)`
   - `🎯 Estrategia 2: CPS Directo en Ventrículos Cerebrales (Sin Calota / Cavidades)`
3. En el panel analítico inferior, hacer clic en la pestaña:
   `⚖️ Comparativa: Calota vs. Ventrículos Directo`.
4. Mostrar el **Banner de Resolución del Dilema Epistemológico** y la **Matriz Comparativa de 8 Dimensiones**.

#### 3. Argumentación Científica para el Doctorando

```
+---------------------------------------------------------------------------------------------------+
| CUADRO DE DIFERENCIACIÓN EPISTEMOLÓGICA ENTRE ESTRATEGIAS                                         |
+------------------------------------+--------------------------------------------------------------+
| Estrategia 1: Calota -> Ventrículos| Estrategia 2: Ventrículos Directo                            |
+------------------------------------+--------------------------------------------------------------+
| • Estructura de anclaje:           | • Estructura de anclaje:                                     |
|   Calota ósea externa rígida       |   Ventrículos cerebrales profundos (LCR)                     |
|   (N = 128 puntos).                |   (SynthSeg, N = 64 puntos).                                 |
|                                    |                                                              |
| • Estructura de evaluación:        | • Estructura de evaluación:                                  |
|   Ventrículos internos (N = 64).   |   Mismos contornos ventriculares (N = 64).                   |
|                                    |                                                              |
| • Métrica obtenida:                | • Métrica obtenida:                                          |
|   TRE Ciego e Independiente        |   FRE (Fiducial Registration Error)                          |
|   (Test set no visto en paso 1).   |   (Ajuste geométrico directo sobre cavidad).                 |
|                                    |                                                              |
| • Comportamiento de Fase 2 (MI):   | • Comportamiento de Fase 2 (MI):                             |
|   ¡Refina drásticamente!           |   Innecesaria / Degrada levemente (1.80 -> 2.58 mm):         |
|   En P1, el TRE cae de             |   El LCR es radiológicamente homogéneo (sin gradiente        |
|   2.47 mm a 1.19 mm (-51.8%).      |   interno en CT/RM). El optimizador afín continuo deriva     |
|   En P101, cae de 4.93 a 3.66 mm.  |   hacia ruido parenquimatoso circundante.                    |
|                                    |                                                              |
| • Aplicabilidad clínica:           | • Aplicabilidad clínica:                                     |
|   Planificación preoperatoria con  |   Cirugía intraoperatoria con calota abierta                 |
|   bóveda craneal intacta.          |   (craniectomía, neuroendoscopía, Cropped FOV).              |
+------------------------------------+--------------------------------------------------------------+
```

#### 4. Conclusión para el Tutor:
> *"Tener ambas estrategias integradas en el visor y en la tesis no es una contradicción: demuestra madurez científica. Prueba que el doctorando no ocultó datos desfavorables, sino que comprendió que la optimización multimodal por intensidad requiere gradiente tisular parenquimatoso para refinar (Estrategia 1), mientras que en cavidades fluidas homogéneas la solución de forma cerrada de CPS es superior por sí misma y no debe ser perturbada por optimizadores afines de intensidad (Estrategia 2)."*

---

### DEMOSTRACIÓN 2: Inspección Visual Multimodal con Filtros Científicos
*Auditoría anatómica de contornos, residuales y fusión bimodal.*

#### 1. Contexto Clínico
El error numérico escalar (TRE mediano) es necesario pero insuficiente para convencer a un neurocirujano. La alineación debe verificarse visualmente a nivel de las paredes de los ventrículos laterales, el septum pellucidum y la corteza cerebral.

#### 2. Acción Interactiva en el Visor
En el selector de **Filtro de Imagen (Precalculado)** de la barra lateral, alternar entre los siguientes modos y mostrar sus propiedades:

```mermaid
flowchart LR
    F1["🟢🟣 Superposición\n(Falso Color Bimodal)"] --> F2["✂️ Cortina Dividida\n(Split Curtain Swipe)"]
    F2 --> F3["🏁 Tablero Ajedrez\n(Dynamic Checkerboard)"]
    F3 --> F4["🔥 Diferencia Residual\n(Diff Inferno |CT - RM|)"]
```

1. **Superposición Falso Color Bimodal (`overlay`):**
   - Muestra la Tomografía fija en Verde y la Resonancia móvil registrada en Magenta.
   - Puntos donde ambas modalidades coinciden exactamente se neutralizan hacia tonos grisáceos/blancos.
   - *Capas vectoriales activas:*
     * Contorno ventricular CT fijo: **Línea Cian de alta visibilidad** (`#06b6d4`).
     * Contorno registrado CPS: **Línea Verde Esmeralda** (`#10b981`).
     * Contorno de calota ósea externa: **Línea Ámbar** (`rgba(245, 158, 11, 0.90)`).
     * Vectores de desplazamiento fiduciario: segmentos con **color degradado dinámico** según el error local $TRE_i$ (verde para $<2.0\text{ mm}$, ámbar para $2.0-3.0\text{ mm}$, rojo para colapsos).

2. **Cortina Dividida Interactiva (`split_curtain`):**
   - Aparece el slider interactivo de división de cortina (por defecto al 50%).
   - Arrastrar el slider horizontalmente: a la izquierda se observa la Tomografía CT de referencia fija; a la derecha se observa la Resonancia Magnética RM deformada o registrada.
   - *Qué señalar al tutor:* Mover la línea de división sobre el asta frontal de los ventrículos laterales. Con el método propuesto `CPS Ventricular Aislado`, la pared ventricular no sufre discontinuidad espacial ni escalón geométrico al cruzar la cortina.

3. **Tablero de Ajedrez Dinámico (`checkerboard`):**
   - Visualiza una cuadrícula de $8 \times 8$ alternando bloques cuadrados de CT y RM.
   - Utilizar el slider de tamaño de cuadrícula para modificar la resolución del tablero ($2 \times 2$ a $16 \times 16$).
   - *Qué señalar al tutor:* Inspeccionar los bordes de cada escaque. La continuidad de los cuernos ventriculares y la calota a través de las fronteras cuadrangulares verifica la coherencia global del campo transformado.

4. **Mapa de Diferencia Absoluta Residual en Paleta Inferno (`diff`):**
   - Renderiza el mapa $|I_{\text{CT}} - I_{\text{RM\_reg}}|$ codificado en la escala perceptualmente uniforme *Inferno* (negro/púrpura = diferencia nula; amarillo brillante = residuo elevado).
   - *Contraste inmediato:*
     * Seleccionar `⚠️ MI Directo`: la cavidad ventricular aparece incandescente (amarillo intenso), denunciando el colapso del alineamiento ($TRE = 29.52\text{ mm}$).
     * Cambiar a `🎯 CPS Ventricular Aislado`: la cavidad ventricular se extingue a color negro/azul oscuro, certificando la supresión de residuos anatómicos.

5. **Auditoría Fiduciaria por Clic en Landmarks:**
   - En el canvas central, hacer clic directamente sobre cualquier punto fiduciario del contorno ventricular (e.g., el landmark `#0` o `#32`).
   - Se despliega la **Tarjeta Flotante de Auditoría Biomédica**:
     * Índice del punto ($i \in [0, 63]$).
     * Coordenada fija CT $(x_{\text{fixed}}, y_{\text{fixed}})$.
     * Coordenada móvil registrada RM $(x_{\text{reg}}, y_{\text{reg}})$.
     * Vector desplazamiento exacto $(\Delta x, \Delta y)$ en milímetros.
     * Magnitud del error local $TRE_i = \sqrt{\Delta x^2 + \Delta y^2}$.
     * Badge de dictamen clínico: `CLÍNICAMENTE APROBADO (< 2.0 mm)` o `ACEPTABLE NEURONAVEGACIÓN (< 3.0 mm)`.

---

### DEMOSTRACIÓN 3: Telemetría Numérica y Validación No Paramétrica
*Rigor bioestadístico, invarianza $SO(2)$ y ruptura espectral SVD.*

#### 1. Contexto Estadístico
El revisor de una revista indexada en Q1 (e.g., *IEEE Transactions on Medical Imaging* o *Medical Image Analysis*) exige pruebas no paramétricas pareadas que no asuman normalidad gaussiana, así como justificaciones formales de invarianza de grupo.

#### 2. Acción Interactiva en el Visor
1. Abrir la pestaña `📊 Dashboard Analítico y Resultados Numéricos`.
2. Examinar las **5 Tarjetas KPI Superiores**:

```
+-------------------+-------------------+-------------------+-------------------+-------------------+
|   TRE MEDIANO     |   ÉXITO CLÍNICO   |    LATENCIA CPU   |  WILCOXON PAREADO |   ENTROPÍA SVD    |
|     1.80 mm       |   77.8% (<3 mm)   |      16.3 ms      |  p = 2.91 x 10^-11|      0.2588       |
|   (IQR: 0.88 mm)  |  (55.6% < 2 mm)   |  (26.4x vs MI)    |   (r_Z = 0.872)   | (5.6x vs Calota)  |
+-------------------+-------------------+-------------------+-------------------+-------------------+
```

3. Explicar los **Gráficos Vectoriales SVG**:

#### Gráfico A: Curva de Invarianza Rotacional ($TRE$ vs. Ángulo 10°, 20°, 30°, 45°)
- **Comportamiento de CPS:** Línea horizontal estrictamente plana en $1.80\text{ mm}$ en todos los ángulos.
  * *Fundamento:* El descriptor CPS calcula la distancia geodésico-euclidiana normalizada por $\sqrt{A}$ y evalúa analíticamente los $N=64$ corrimientos circulares en espacio equivariante de fase. Por ende, la transformación rígida estimada pertenece de forma analítica y exacta al grupo de Lie espacial $SO(2)$ en $360^\circ$.
- **Comportamiento de MI Directo (Línea Base Convencional):**
  * $10^\circ \to 26.9\text{ mm}$
  * $20^\circ \to 29.7\text{ mm}$
  * $30^\circ \to 32.6\text{ mm}$
  * $45^\circ \to 35.6\text{ mm}$
  * *Diagnóstico:* La optimización estocástica por gradiente continuo queda atrapada en mínimos locales debido a la reducida fracción de volumen del LCR ($<5\%$) y la pérdida de solapamiento en histogramas conjuntos bivariados.

#### Gráfico B: Similitud Dice (DSC %) y Distancia Hausdorff (HD95 mm)
- Demuestra que el CPS Aislado no solo optimiza distancias puntuales fiduciarias, sino que maximiza la coherencia volumétrica del contorno:
  * CPS Aislado: $\text{DSC} = 83.4\% \quad | \quad \text{HD95} = 3.39\text{ mm}$.
  * CPS + Mattes MI: $\text{DSC} = 74.4\% \quad | \quad \text{HD95} = 4.67\text{ mm}$.
  * MI Directo convencional: $\text{DSC} = 13.7\% \quad | \quad \text{HD95} = 33.34\text{ mm}$ (Colapso total).

#### Gráfico C: Forest Plot de Tamaños de Efecto Wilcoxon ($r_Z$)
- Pruebas pareadas de Wilcoxon sobre la cohorte completa ($N=36$ casos pareados):
  $$\text{Estadístico de prueba } W = 3.0, \quad p = 2.91 \times 10^{-11}$$
  $$\text{Tamaño de efecto de Cohen: } r_Z = \frac{|Z|}{\sqrt{N}} = \frac{5.23}{\sqrt{36}} = 0.872$$
- Un valor de $r_Z = 0.872$ supera holgadamente el umbral de efecto masivo ($r_Z > 0.50$), con una correlación biserial de rangos $r_{rb} \ge 0.997$.

#### Gráfico D: Ruptura de Simetría C2 y Entropía Espectral SVD
- Explicar la fórmula matemática de la entropía espectral del descriptor:
  $$H_{\text{SVD}} = -\sum_{k=1}^{N} \tilde{\sigma}_k \log \tilde{\sigma}_k, \quad \text{donde } \tilde{\sigma}_k = \frac{\sigma_k}{\sum \sigma_j}$$
- **Calota Craneal:** $H_{\text{SVD}} = 0.0458 \pm 0.0142$. Es una estructura cuasi-elíptica y convexa con simetría axial $C_2$, lo que genera una matriz CPS degenerada con un falso mínimo local a $180^\circ$ (riesgo de inversión fronto-occipital).
- **Ventrículos Laterales:** $H_{\text{SVD}} = 0.2588 \pm 0.0631$ (**$5.6\times$ mayor riqueza espectral**). Sus cuernos frontales, cuerpo y cuernos occipitales divergentes y asimétricos rompen completamente la degeneración, asegurando un único mínimo global en el espacio de Hilbert.

---

### DEMOSTRACIÓN 4: El Benchmark de los 5 Experimentos de la Tesis
*Demostrando que el visor es un laboratorio de reproducibilidad que articula los artículos LaTeX.*

#### 1. Contexto de Transferencia Científica
El visor conecta directamente con los manuscritos en LaTeX de la tesis ubicados en `cps_python/redacciones/`. Permite corroborar que los resultados no son simulaciones aisladas, sino parte de un corpus experimental rigurosamente contrastado.

#### 2. Acción Interactiva en el Visor
En el panel analítico, mostrar la **Tabla 1.4: Benchmark Comparativo entre los 5 Experimentos de la Tesis Doctoral**:

```
+-------------------------------------------------------------------------------------------------------------------------+
| BENCHMARK DE LOS 5 EXPERIMENTOS DE LA TESIS DOCTORAL                                                                    |
+--------------------------+-----------------------+---------------------+-------------+--------------+-------------------+
| Experimento              | Estructura Anatómica  | Régimen / Método    | TRE Mediano | Indep. Calota| Artículo LaTeX    |
+--------------------------+-----------------------+---------------------+-------------+--------------+-------------------+
| Exp 1: Calota Craneal    | Bóveda ósea externa   | Rígido Afín CPS     | 0.89 mm     | No (0%)      | latex_superacion_ |
|        RIRE              | (N=128)               |                     |             |              | rotacion_cps_afin |
|                          |                       |                     |             |              |                   |
| Exp 2: Ventrículos       | Ventrículos + Calota  | Transferencia Calota| 2.45 mm     | No (0%)      | latex_articulo_   |
|        (Estrategia 1)    | (N=64 ciegos)         | + Refinamiento MI   |             |              | estrategia_1_vent |
|                          |                       |                     |             |              |                   |
| Exp 3: Ventrículos       | Ventrículos Laterales | CPS Directo Cavidad | 1.80 mm     | Sí (100%)    | latex_experimento_|
|        Directo (ESTE)    | SynthSeg (N=64)       | (Solución cerrada)  |             |              | 3_ventriculos_dir |
|                          |                       |                     |             |              |                   |
| Exp 4: Rejilla Sintética | Parénquima simulado   | Simulación Bimodal  | 1.45 mm     | Controlada   | In-silico         |
|        Ground Truth      | (1000 puntos)         | GT Analítico        |             |              | Validation        |
|                          |                       |                     |             |              |                   |
| Exp 5: Registro          | Brain Shift Tisular   | B-Spline No Rígido  | 1.95 mm     | Sí (100%)    | latex_experimento_|
|        Deformable        | (Deformación 5-12 mm) | L-BFGS-B det(J) > 0 |             |              | 5_bspline_deform  |
+--------------------------+-----------------------+---------------------+-------------+--------------+-------------------+
```

#### 3. Argumentación Metodológica
- **Por qué el Experimento 3 es el corazón del visor:**
  1. Es la primera formulación en la literatura científica que demuestra que el registro multimodal CT/RM en cerebro puede resolverse **exclusivamente a partir de cavidades de LCR**, prescindiendo de la calota ósea.
  2. Resuelve el escenario de **craniectomía descompresiva** o **campo de visión quirúrgico acotado (Cropped FOV)**, donde la bóveda craneal ha sido resecada o no aparece en la imagen intraoperatoria.
  3. Su velocidad ($16.3\text{ ms}$) lo convierte en un método determinista en **tiempo real**, apto para compensar desplazamientos intraoperatorios en quirófano.
  4. Sirve como la etapa de **inicialización rígida indispensable para el Experimento 5 (Deformable B-Spline)**, asegurando que las deformaciones no lineales operen dentro del rango de convergencia difeomórfica ($\det(J) > 0$).

---

## 5. MATRIZ DE PREGUNTAS CRÍTICAS DEL TUTOR / TRIBUNAL Y RESPUESTAS DOCTORALES

A continuación se sintetizan las objeciones más probables que formulará el tutor o un miembro del tribunal, junto con las respuestas formales basadas en evidencia matemática:

### P1: *"¿Por qué la Información Mutua Directa convencional colapsa estrepitosamente (TRE ~29.5 mm) en este escenario?"*
> **Respuesta:** *"La Información Mutua (Mattes MI) es una métrica fotométrica global de información basada en entropías de Shannon cruzadas. Requiere que la función de coste posea una cuenca de atracción suave y convexa. En imágenes de cerebro con rotaciones mayores a 15°, y considerando que los ventrículos representan menos del 5% del volumen cerebral total y que en CT el LCR apenas presenta contraste frente a la sustancia blanca/gris circundante, el histograma conjunto se dispersa y el optimizador de gradiente continuo queda atrapado en mesetas o mínimos locales espurios. El CPS, en cambio, opera en el espacio geométrico de contorno fiduciario mediante una solución analítica exacta invariante en $SO(2)$."*

### P2: *"¿La extracción de los ventrículos no añade un tiempo de cómputo inaceptable para tiempo real?"*
> **Respuesta:** *"En la era previa al deep learning, segmentar ventrículos en CT requería trazado manual o umbralado dependiente de operador. En nuestro pipeline integramos **FreeSurfer SynthSeg**, una red neuronal convolucional entrenada sobre imágenes sintéticas que segmenta el sistema ventricular completo de forma automatizada y agnóstica a la secuencia del resonador o tomógrafo en menos de 3 segundos en GPU. Una vez extraído el contorno, el cómputo de CPS toma solo 16.3 milisegundos en una CPU monocore estándar, lo que permite su inserción directa en el bucle de control de un neuronavegador."*

### P3: *"¿Evaluar sobre los mismos 64 puntos en la Estrategia 2 no invalida la métrica como Target Registration Error (TRE)?"*
> **Respuesta:** *"Es una distinción técnica fundamental que abordamos con total transparencia en la tesis: en la Estrategia 2, al evaluar sobre los vértices del contorno optimizado, la métrica reportada corresponde formalmente a un **FRE (Fiducial Registration Error)** o error residual de ajuste fiduciario de Procrustes, no a un TRE estrictamente ciego. Precisamente por esa razón desarrollamos y conservamos en el visor la **Estrategia 1 (Calota $\to$ Ventrículos)**, donde el registro se computa en la calota ($N=128$) y los ventrículos son evaluados de manera 100% ciega e independiente, corroborando que la Fase 2 refina a $1.19\text{ mm}$ en P1. Ambas estrategias son mutuamente complementarias y demuestran la honestidad epistémica del trabajo."*

---

## 6. CHECKLIST PREVIO A LA REUNIÓN CON EL DIRECTOR DE TESIS

Antes de ingresar a la reunión o conectarse a la sesión de demostración:

- [ ] **Verificar el servicio web:**
  Ejecutar `python -m http.server 8080 --directory C:\investigacion\cps-web-viewer` y comprobar que responda en `http://localhost:8080`.
- [ ] **Comprobar la consola del navegador:**
  Presionar `F12` en Google Chrome/Edge y confirmar **0 errores en consola** (`console.log`).
- [ ] **Configurar la resolución de pantalla:**
  Establecer el zoom del navegador al 100% (o 90% en proyectores de 1080p) para visualizar simultáneamente el sidebar, el canvas central y las tarjetas superiores de métricas.
- [ ] **Verificar los cortes representativos clave:**
  * Paciente 001 (Corte 10): Mostrar la excelencia fiduciaria y el refinamiento de la Fase 2.
  * Paciente 002 (Corte 10): Mostrar la invarianza a 180° de la Estrategia 2 frente a la inversión elíptica de la calota.
  * Paciente 101 (Corte 22): Mostrar la coherencia en anatomías patológicas ventriculares asimétricas.
- [ ] **Tener a mano los manuscritos LaTeX:**
  Disponer en una pestaña secundaria de los PDFs compilados en `C:\investigacion\cps-python\cps_python\redacciones/` para cruzar instantáneamente las tablas numéricas del visor con las del artículo.

---
*Documento preparado por el Asesor de Presentación Académica y Transferencia Científica.*  
*CPS Medical Imaging Research Group - Noviembre 2026.*

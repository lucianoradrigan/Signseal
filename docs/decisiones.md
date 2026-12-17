# Decisiones — SignSeal I1

Decisiones tomadas antes de la sesión (no se reabren) y las nuevas, con fecha.

## Tomadas (2026-12-17, prompt de la sesión I1)

- **D1 Cara.** Sin escalón "manos+pose" para palabras ni turnos. Compuerta: cara en < 70 % de los frames del segmento →
  `sin_evidencia` "Keep your face in view". La tasa de cara se registra en local. La silueta de encuadre exige cara,
  torso y manos.
- **D2 Presupuesto de descarga.** Letras ≤ 12 MB y palabras ≤ 25 MB comprimidos en la primera carga; palabras se
  descarga diferido (aviso de tamaño con saveData/datos móviles, barra de progreso, caché del service worker por hash).
  Se mide el total real con el wasm de ORT, Brotli y gzip. Extractor sin cambios; fp16/cuantización al backlog.
- **D3.** Sin modo palabras en teléfono; cámara vertical → "Available on laptop for now" y se ofrecen letras.
- **D4.** Protocolo T3 v1.1 (niveles básico/completo/teléfono, reposo libre, sesiones reanudables, solo adultos,
  consentimiento de cara obligatorio para D–G); esquema `asl-t3-session/2` con migración desde `/1`.

## Nuevas

- **D-I1-01 (2026-12-17) Insumos de diseño ausentes.** `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` y
  `definiciones_frontend_pendientes.md` no existen en la máquina. Se usa `reports/v3/signseal_diferencias.md` y lo que
  citan SPEC.md y BACKEND.md; los textos de la UI son propios y quedan para revisión.
- **D-I1-02 (2026-12-17) Ubicación del monorepo.** `signseal/` vive dentro de `/home/seven/asl` con git propio y está
  en el `.gitignore` del repo de scripts (repos independientes, como pide el prompt).
- **D-I1-03 (2026-12-17) Paridad de CTC en wasm.** onnxruntime-web 1.31.1 (wasm) da en `ctc_deletreo_v5` un
  máx |Δ| de 1.84e-4 en `log_probs` (2 de 77 597 valores > 1e-4, en log-prob ≈ −1.1); ninguna opción de sesión
  (nivel de optimización, hilos) lo baja de 1.4e-4. onnxruntime-node es exacto. Los otros tres modelos cumplen
  ≤ 1e-4 con holgura (≤ 6.7e-6). Criterio para CTC en wasm: |Δ| ≤ 1e-4 en probabilidad, ≤ 2e-4 en log-prob, argmax
  100 % y el mismo texto de la búsqueda por haz en los 20 casos (todo verificado en `models.parity.test.ts`). CTC solo
  lo usa la beta de turnos (Labs), que ya pide confirmación del deletreo.
- **D-I1-04 (2026-12-17) Muñecas causales.** E7 define el tamaño de mano como mediana sobre todo el ítem. La app no
  conoce el ítem completo al decidir, así que usa la mediana de los frames del intento vistos hasta ese momento
  (`CausalWrists`). Los casos dorados se verifican con la versión de ítem (`wristsItem`); la diferencia solo afecta al
  umbral `w_max` (desplazamiento de muñeca) en los primeros frames del intento.
- **D-I1-05 (2026-12-17) Aritmética.** asl-core calcula en float64 y redondea con `Math.fround` donde numpy opera en
  float32 (normalización, One Euro, remuestreo, medianas); la tolerancia de los casos de preprocesado es 1e-4, la del
  arnés Python (asl_preproc_SPEC §0).

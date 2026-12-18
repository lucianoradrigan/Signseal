# Reporte I2 — SignSeal v0.1 utilizable (para Claude)

Sesión I2, 2026-12-17, 22:27–23:58 (America/Santiago). Repo `signseal/`, tags `v0.1` e `integracion-i2`.
Ningún modelo se entrenó ni se cambió: los pesos de `modelos-v1.0.1` se usan byte a byte.

## Acciones para la persona (en orden)

1. **`pnpm start`** en `/home/seven/asl/signseal` (abre https://localhost) y hacer el **test drive completo**
   (`/test-drive`, ~15 min). Opcional: `pnpm start --lan`, escanear el QR de la portada con el teléfono, instalar la CA
   (`/phone`) y practicar letras en el teléfono. Al terminar: `pnpm stop`.
2. **Exportar el `.signseal-log.zip`** al final del test drive (o en Settings) y dárselo a Claude junto con
   `informe_uso.md`:
   `cd /home/seven/asl/signseal && pnpm analyze-log ~/Descargas/<fecha>.signseal-log.zip -o informe_uso.md --rerun`.
   Si al exportar marcaste "landmarks", el zip contiene puntos de la cara (sin vídeo ni imágenes).
3. **Revocar el token de Kaggle** (pendiente desde antes de I1).
4. **Decidir el respaldo remoto privado** de `scripts/` y `signseal/` (no se hizo ningún push).
5. **Copiar a `signseal/docs/`** el PDF `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` y `definiciones_frontend_pendientes.md`.
   No están en el disco (D-I2-01); si el PDF difiere de los mensajes actuales, manda el PDF.
6. Opcional, con la máquina libre (sin los procesos `llama` ajenos), repetir el rendimiento: ver D-I2-06.

## Qué hay en v0.1

| Fase | Resultado |
|---|---|
| I2.0 | `pnpm start [--lan] [--no-open]` / `pnpm stop` (`tools/start.mjs`): compila si hace falta, Docker+Caddy o, sin Docker, vite preview + API. `--lan`: Caddy en la IP de la red local con su CA interna, QR en la portada, `/phone` con instrucciones Android/iOS, CA por http (`/signseal-ca.crt`). `/status`: versiones, modos, NC, soporte del navegador (WASM SIMD/hilos, cámara, WebGL2, aislamiento) y caché de modelos |
| I2.1 | Portada con dos direcciones (Look up = Texto → Seña; Practice = Seña → Texto) + Labs + aviso "learning tool, not an interpreter". Primera vez `/welcome` (mano, prueba de cámara con calidad manos/cara/torso y fps, privacidad), repetible desde Settings. Teléfono: letras y Texto → Seña; palabras "Available on laptop for now". Errores de carga concretos con enlace a `/status` |
| I2.2 | `resolveText` (asl-core, tests): minúsculas, tokenización, frases de hasta 3 palabras ("thank you", "look at"), variantes de glosa sin número, deletreo con las poses ASL-HG, J/Z marcadas, números → palabras inglesas. Reproductor three.js: maniquí (cápsulas/esferas, torso, brazos, manos con dedos, cabeza con cejas y boca) o esqueleto; transiciones interpoladas de 8 frames (0,27 s); paso a paso con pausa por seña, 0,25×–1×, ← → por keyframe (5/50/95 % del recorrido de las manos), Shift+← → por seña; espejo (automático para zurdos); cámara orbitable con botones y reinicio. Diccionario integrado y "Practice this sign/letter" |
| I2.3 | Mensajes de la tabla del prompt (motivo concreto en sin_evidencia; "This looked more like X." con enlace a X). Nunca confianza numérica. Referencia junto a la cámara (maniquí en palabras, mano 3D en letras); "Watch the reference in slow motion" en casi / se pareció. Avisos previos de watch_pairs (I/Y, M/N, D vs C/O). Animación de siguiente letra en velocidad y deletreo |
| I2.4 | Labs "Free recognition (beta)": turno con botón/Espacio, palabra o deletreo (lectura cruda + sugerencia con confirmación), límites explicados, historial de la sesión |
| I2.5 | `/progress`: por letra y por seña, intentos, aciertos y última fecha (IndexedDB, siempre local); borrar todo |
| I2.6 | Registro de intentos (desactivado por defecto; `?debug=1` lo ofrece): modo, objetivo, resultado, top-5, rango del objetivo, temperatura/umbrales, motivo, tasa de cara, fps, tiempos, dispositivo y versiones; landmarks [T,132,4] con casilla aparte (avisa de la cara). "Report a problem" en cada resultado. Exportación `.signseal-log.zip` con esquema `signseal-attempt-log/1` (`packages/contracts/schemas/`, tipos generados). `/replay` reproduce el zip en el navegador. `tools/analyze-log/analyze.py` → `informe_uso.md` |
| I2.7 | `/test-drive`: consentimiento en pantalla → cámara → 8 letras (A I Y M N B L W; W errónea a propósito) → velocidad 30 s → deletreo de 2 palabras (una escrita) → Texto → Seña con valoración 1–5 → 5 palabras (la 4.ª tapando la cara) → otra mano (opcional) → 3 turnos de Labs (opcional) → 5 preguntas → exportación con explicación del contenido |
| I2.8 | Ver "Mediciones" |
| I2.9 | Tests y docs; ver "Verificación" |

## Mediciones (I2.8)

- **fps ↔ tracking (regla preregistrada D-I2-02 → D-I2-03):** 20 vídeos con hash (PopSign val); a ≈ 15 fps el
  acuerdo de top-1 de M2 con 30 fps es **0,90** (< 0,95) y el top-1 frente a la etiqueta 0,85 → 0,85. **No se cumple:
  palabras sigue en ≥ 20 fps.** Los dos desacuerdos son vídeos que M2 ya fallaba a 30 fps. Landmarks a 15 fps: manos
  0,03–0,05 tamaños de mano, pose 0,05, cara 0,004; detección igual. `tools/parity/out/fps_sweep.json`.
  La lista con hash no incluye WLASL val; no se añadieron vídeos ad hoc.
- **Lateralidad (D-I1-12 → D-I2-05):** sobre la imagen sin espejo, HandLandmarker JS etiqueta el lado anatómico
  correcto en el 96 % de los frames (espejada: invertida 99 %). **La inversión de I1 era errónea y se quitó** (la
  alerta "¿mano equivocada?" saltaba con la mano correcta). `tools/parity/out/handedness.json`.
- **Objetivos (D-I2-04):** letras ≤ 13 MB (medido 12,44 MB en I1); turnos ≤ 300 ms por turno.
- **Rendimiento con cabeza: no repetido (D-I2-06).** Dos procesos `llama` ajenos usaban ~900 % de CPU. Bajo esa carga,
  sin interfaz: letras 8,6 fps, escalera hasta el escalón 3. Se guardó aparte (`docs/rendimiento_i2_bajo_carga.json`);
  `docs/rendimiento.json` de I1 no se tocó. Turnos p95 110 ms por turno, incluso con carga.

## Verificación

- `pnpm test`: asl-core 105 (11 nuevos: texto, secuencias, keyframes), vision 10, web 8 (zip), API 20, analizador 5
  (registro simulado, esquema, CLI y `--rerun` de letras y de palabras con datos CC BY del paquete; aún no con un
  intento real con mano: lo dará el zip del test drive).
- `pnpm test:e2e`: 57/57 (ui + people; nuevos: Texto → Seña ×3, test drive con exportación validada por el
  analizador y su esquema, rutas y axe WCAG 2.2 AA de `/look-up`, `/status`, `/phone`, `/welcome`, `/progress`,
  `/test-drive`, `/replay`). Sin capturas, vídeo ni trazas. Contra producción (`SIGNSEAL_E2E_BASE=https://localhost`):
  30/30 en las suites de UI.
- `pnpm start` verificado sin y con `--lan` (COOP/COEP en la IP; la CA se sirve por http). El fallo sin `--lan` (SNI
  vacío) apareció en esta verificación y está arreglado.
- No se verificó a mano con personas (no hay cámara con personas en la sesión). El test drive es esa verificación.

## Para la próxima sesión (Claude)

- Con el zip del test drive: leer `informe_uso.md`. Mirar:
  - matriz I/Y, M/N y D/C/O;
  - motivos de sin_evidencia;
  - "app was wrong";
  - tasa de cara en la palabra con la cara tapada (debe salir sin_evidencia "Keep your face in view");
  - alerta de la otra mano (D-I2-05);
  - fps reales en la máquina de la persona;
  - con `--rerun`, la paridad navegador ↔ Python de M1/M2.
- El maniquí se construye desde landmarks de una sola persona de asl-signs; las letras usan un cuerpo neutro (mediana
  de las 205 plantillas) con la mano ASL-HG en la muñeca derecha. No hay validación de una persona sorda.
- Texto → Seña es palabra por palabra: sin gramática, sin señas de números, J/Z estáticas.
- Pendiente de backlog: más vídeos de validación con hash para repetir el barrido de fps con un intervalo útil;
  rendimiento con la máquina libre.

## Archivos nuevos principales

- `packages/asl-core/src/{text,sequence,neutral}.ts` (+ `test/text.test.ts`).
- `apps/web/src/components/{SignPlayer,ReportProblem,LogSettings,CameraCheck,LanQr}.tsx`.
- `apps/web/src/routes/{LookUp,TestDrive,Progress,Replay,Status,Phone,Welcome}.tsx`.
- `apps/web/src/lib/{attemptLog,logBuilders,progress,zip,embed,support,health}.ts`.
- `packages/contracts/schemas/signseal-attempt-log-1.schema.json`.
- `tools/start.mjs`, `tools/analyze-log/`, `tools/parity/{fps_sweep.py,handedness.py,handedness.mjs}`.
- Infra: `infra/Caddyfile`, `infra/docker-compose.yml`.
- Docs: `docs/decisiones.md` (D-I2-01…07), `docs/bitacora_i2.md`.

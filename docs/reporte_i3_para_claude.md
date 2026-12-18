# Reporte I3 para Claude: avatares 3D (Woman y Man) y reproductor educativo

Sesión: 2026-12-18, de 08:21 a 09:46 (reloj de la máquina; presupuesto de 2 h 30 min, se usaron ~1 h 30 min). Va de `integracion-i2` a la etiqueta `integracion-i3`.
Repo `signseal/`, solo commits locales; no se hizo push.

## 1. Lo que tiene que hacer la persona (en este orden)

1. **Subir `docs/paquete_para_claude_i3.zip` a Claude.**
2. **Recorrer `docs/checklist_visual_i3.md` con los dos avatares.** Abrir con `pnpm start` (https://localhost) o
   `pnpm dev` (http://localhost:5173); el selector de vista está en el reproductor de *Look up*. Lo más importante:
   - B1–B9, las manos: usar **Hands** y luego *Rotate* ×2.
   - D6: que Woman, Man, Simple y Classic digan lo mismo que Skeleton.
3. **Hacer (o rehacer) el test drive** en `/test-drive` y **exportar el registro**, para el análisis siguiente.
4. **Confirmar las licencias de los assets** (`docs/assets_3d.md`):
   - todo es CC0 de MakeHuman/MPFB;
   - los targets de expresión no traen cabecera de licencia en sus archivos (CC0 por la política de 2020).

   No acepté licencias en tu nombre.
5. **Revocar el token de Kaggle** (pendiente desde sesiones anteriores).
6. **Decidir la copia de seguridad remota.** No hay push: todo sigue solo en esta máquina.
7. Si quieres, cerrar los procesos que dejé abiertos. Siguen corriendo:
   - Docker (Caddy + API, de `pnpm start`, pedido para el link): se cierra con `pnpm stop`;
   - mi `vite dev` en 5173.

## 2. Qué se hizo

| Fase | Resultado |
|---|---|
| 1 Auditoría | `auditoria_i3.md`. La mano "flotante" de I2 venía de la z de pose ×0,25 más la perspectiva, del aspecto 1 en vez de 9/16, y de una mano de plantilla de 0,44 anchos de hombro (la real es 0,26) |
| 2C Interfaz | Tokens blanco, morado y amarillo con alias (21/21 AA). Reproductor nuevo: vistas **Woman / Man / Simple / Skeleton / Classic**, que se recuerdan, botón grande de reproducir, ±fotograma clave, ±seña, repetir (R), bucle, 0,25–1×, paso a paso, espejo, panel amarillo **"What to watch"** (mano activa, forma, palma, movimiento), aviso en las señas marcadas y cámara **Hands / Face** |
| 2B Solver | `packages/asl-core/src/rig/`: de landmarks a rotaciones VRM. IK de dos huesos, mano con bisagras y límites, quiralidad ASL-HG para letras, 18 pesos de cara ARKit, espejo y slerp. 8 tests |
| 2A Avatares | `pnpm avatars:build`: Blender 4.5.18 LTS sin interfaz + MPFB 2.0.18 + assets CC0 → `woman.glb` (3,76 MB, 26 558 triángulos) y `man.glb` (3,24 MB, 27 572 triángulos); 53 huesos y 18 shape keys ARKit cada uno; meshopt; texturas ≤ 1024 px |
| Integración | `glbAvatar.ts` con corrección de reposo por hueso. Woman es la vista por defecto; si el GLB no carga, cae a Simple |

## 3. Cifras

- **Ida y vuelta** (`ida_y_vuelta*.md`): las plantillas pasan por solver → FK del avatar → M1/M2.
  - **Letras:** original 21/24, avatar 20/24. Empeoran B, N, S y T.
  - **Palabras:** original 189/205 válidas para M2. El avatar da **92/189** con sus proporciones y **143/189** con la
    mano a escala de plantilla.
  - El criterio pedido (≥ 90 %) **no se cumple** (D-I3-06, D-I3-09). Lo que más pesa es la proporción mano/cuerpo del
    firmante frente a la del avatar.
  - 46 señas y 4 letras muestran el aviso amarillo.
- **Rendimiento** (`rendimiento.json` del paquete, headless con SwiftShader y carga ajena de 15–18 por llama-server):
  - reproductor a 60 fps de rAF en Woman, Man, Simple y Classic;
  - carga del GLB de 7 a 13 ms (local), con la vista lista en 0,7–1,2 s;
  - práctica de palabras: **14,8 fps p50 con la referencia en Woman, igual que con Skeleton**. El límite es MediaPipe
    (73–77 ms p50), no el avatar.
- **Pruebas** (`pruebas.md`): `typecheck` ✓; `test` ✓ (asl-core 113 + 1 omitido, vision 10, web 8, API 20,
  analyzer 5); **E2E 65/65** ✓ (incluye la caída a Simple si el GLB no carga); `build` ✓; `contrast` ✓. `pnpm lint` no existe.

## 4. Problemas conocidos (para analizar)

1. **Letras de puño (A, S, T, M, N):**
   - los nudillos (MCP) se doblan unos 40° porque la plantilla de A no es un puño cerrado;
   - el pulgar de S y T no queda bien.

   Ideas:
   - una "postura objetivo" por letra, mezclada con lo que mide el solver;
   - un pulgar con 2 grados de libertad en la MCP (el intento de I3 empeoró las cifras y se revirtió).
2. **Escala de la mano:** el avatar usa una proporción anatómica, y el firmante de asl-signs tiene la mano relativamente
   más grande en los datos. Opciones:
   - escalar la mano del avatar (cuesta naturalidad);
   - llevar la proporción del firmante al solver (cuesta generalidad).
3. **Cara:**
   - los pesos derivados de landmarks son ruidosos;
   - se aplican al 60 % y suavizados, así que las cejas y la boca se ven sutiles;
   - no hay mirada ni lengua.
4. **Renders de Blender:** los ojos se ven rojizos y el pelo de Woman más claro que en el navegador. Es el material de
   MakeHuman en Cycles; en el navegador se ve bien.
5. **KTX2:** no se usa (falta `toktx`). El presupuesto se cumple con JPEG.
6. **Licencias:** ver la acción 4.

## 5. Mapa de archivos nuevos

- `packages/asl-core/src/rig/{math,skeleton,fk,solve,describe}.ts` y `test/rig.test.ts`.
- `apps/web/src/components/SignPlayer.tsx`, reescrito.
- `apps/web/src/components/player/{rigFigure,classicFigure,glbAvatar}.ts`.
- `apps/web/public/avatars/{woman,man}.glb` e `index.json`.
- `tools/avatars/`:
  - `build.py`, `build.sh`, `avatars.json`: pipeline;
  - `validate.py`: validación;
  - `render_poses.py`: poses de prueba;
  - `roundtrip.py`, `roundtrip.sh`: ida y vuelta.
- `apps/web/scripts/{shot1,shots_i3}.mjs`: capturas, sin cámara.
- `apps/web/e2e/perf_avatar.people.spec.ts`.
- `tools/contrast-check/check.mjs`.
- Documentos: `auditoria_i3`, `contrato_animacion`, `assets_3d`, `avatares_validacion`, `ida_y_vuelta*`,
  `checklist_visual_i3`, `tokens_y_contraste`, `pruebas`, `estado_i3`, `bitacora_i3` y D-I3-01…10 en `decisiones.md`.

## 6. Reglas respetadas

- **Modelos y datos:** los modelos (modelos-v1.0.1) y las reservas de prueba no se tocaron. No se cargaron pickles de
  terceros. No se descargaron datos ni se usó Kaggle. Tampoco se tocó nada de `asl-datset/` (solo lectura de
  plantillas).
- **Privacidad:** no hay cara ni cuerpo de personas reales en los avatares, ni frames o `.y4m` nuevos en el repo. Las
  capturas son solo de avatares e interfaz, sin cámara.
- **Procesos y otros repos:** no toqué Codex, FirmLab, el puerto 8000, llama ni ollama, ni el repo `xodec/`.
- **Instalaciones:** Blender, MPFB y el paquete CC0 están en `~/.local/blender`, fuera del repo, con su SHA-256 en
  `versiones.md`.
- **Disco:** 22 GB libres en `/`, por encima del mínimo de 10 GiB. La bajada se debe a otros procesos.

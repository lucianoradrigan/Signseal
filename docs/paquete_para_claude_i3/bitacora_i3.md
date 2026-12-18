# Bitácora I3 — Avatares 3D y rediseño educativo

Hora de inicio: **2026-12-18 08:21** (reloj de la máquina). Presupuesto ≈ 2 h 30 min; corte de tareas nuevas a las **10:36**.

| Hora | Paso | Nota |
|---|---|---|
| 08:21 | Inicio | Disco / 38 GB libres; carga media ~4 (procesos ajenos); Blender no instalado. |
| 08:26 | Fase 1 hecha | auditoria_i3.md; D-I3-01…05. Hallazgo: z de pose y aspecto 9:16 sin aplicar causan la mano flotante |
| 08:32 | 2C tokens + 2B solver base | tokens morado/amarillo + tools/contrast-check (21/21 AA); asl-core/src/rig (VRM, FK, IK 2 huesos, mano con límites, cara ARKit, espejo, slerp); 7 tests verdes |
| 08:38 | 2B ida y vuelta | letras 20/24 (original 21); palabras 111/189 propias, 150/189 con mano a escala de plantilla; D-I3-06/07 |
| 08:48 | 2C reproductor + vista Simple | SignPlayer rediseñado (vistas, bucle, repetir, velocidades, qué mirar, flags), maniquí movido por el rig, ancla de cara; pnpm test verde; E2E ui 52/52 |
| 08:49 | 2A inicio | Blender 4.5.18 LTS descargado (sha256 verificado contra blender-4.5.18.sha256); disco / 28 GB libres (el consumo extra no es de esta sesión: syslog de ollama, procesos ajenos) |
| 09:00 | 2A GLB | woman.glb 3,76 MB / 26 558 tris, man.glb 3,24 MB / 27 572 tris, 53 huesos, 18 shape keys; reproductor con corrección de reposo; renders de poses (Cycles CPU 4 hilos); D-I3-08 |
| 09:08 | ida y vuelta final | ancla de cara + reconstrucción coherente: letras 20/24; palabras 92/189 (propias) y 143/189 (mano a escala de plantilla); rendimiento I3 medido (carga ajena 15–17); D-I3-09 |
| 09:25 | capturas + cámara Manos/Cara | botones Hands/Face en el reproductor (siguen la mano activa o la cara); poses de prueba y caras en Blender (Cycles CPU); 24 hojas de capturas; la A frontal queda en escorzo → primeros planos en 3/4 |
| 09:31 | docs | contrato_animacion, assets_3d, versiones, checklist_visual_i3, tokens_y_contraste, pruebas, estado; pruebas completas ✓ (E2E 64/64) |
| 09:33 | prior de puño | probado: A mejora, E y M se rompen (letras 20→17) → desactivado (D-I3-11); reporte y paquete armados |
| 09:40 | ajustes visuales | barra de segmentos que se salía de la tarjeta (última seña), logo, theme-color y visores de I2 al morado; capturas de rutas a página completa; E2E ui 52/52 |
| 09:41 | avatars:build completo | reconstrucción de punta a punta: GLB idénticos byte a byte; E2E nuevo: caída a Simple con GLB 404 |
| 09:46 | cierre | pruebas finales ✓ (E2E 65/65, test, typecheck, build, contraste); paquete y zip; etiqueta integracion-i3 |

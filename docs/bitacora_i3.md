# Bitácora I3 — Avatares 3D y rediseño educativo

Hora de inicio: **2026-12-18 08:21** (reloj de la máquina). Presupuesto ≈ 2 h 30 min; corte de tareas nuevas a las **10:36**.

| Hora | Paso | Nota |
|---|---|---|
| 08:21 | Inicio | Disco / 38 GB libres; carga media ~4 (procesos ajenos); Blender no instalado. |
| 08:26 | Fase 1 hecha | auditoria_i3.md; D-I3-01…05. Hallazgo: z de pose y aspecto 9:16 sin aplicar causan la mano flotante |
| 08:32 | 2C tokens + 2B solver base | tokens morado/amarillo + tools/contrast-check (21/21 AA); asl-core/src/rig (VRM, FK, IK 2 huesos, mano con límites, cara ARKit, espejo, slerp); 7 tests verdes |
| 08:47 | 2B ida y vuelta | letras 20/24 (original 21); palabras 111/189 propias, 150/189 con mano a escala de plantilla; D-I3-06/07 |
| 09:02 | 2C reproductor + vista Simple | SignPlayer rediseñado (vistas, bucle, repetir, velocidades, qué mirar, flags), maniquí movido por el rig, ancla de cara; pnpm test verde; E2E ui 52/52 |

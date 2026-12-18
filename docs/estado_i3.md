# Estado I3 (se actualiza en cada punto de control)

Última actualización: 2026-12-18 09:46.

| Fase | Estado | Notas |
|---|---|---|
| 1 Auditoría | hecha (08:26) | `docs/auditoria_i3.md`; D-I3-01…05 |
| 2C Tokens + reproductor | hecha (08:48) | Paleta blanco, morado y amarillo con alias; 21/21 AA. Barra nueva (repetir, bucle, velocidades, paso a paso, espejo, "What to watch"). Vistas Woman/Man/Simple/Skeleton/Classic. Cámara Hands/Face (09:25) |
| 2B Solver + ida y vuelta | hecha; **criterio no cumplido** | Solver por rotaciones (`asl-core/rig`). Letras 20/24 (original 21/24). Palabras 92/189 con proporciones propias y 143/189 con la mano a escala de plantilla (D-I3-06, D-I3-09) |
| 2A Blender + GLB | hecha (09:00) | Blender 4.5.18 + MPFB 2.0.18 + assets CC0. woman.glb 3,76 MB / 26,6 k triángulos; man.glb 3,24 MB / 27,6 k triángulos; 53 huesos; 18 shape keys (D-I3-08) |
| Integración GLB + checklist | hecha (09:31) | Woman por defecto y caída a Simple. `docs/checklist_visual_i3.md`; 24 hojas de capturas |
| Pruebas | hechas (09:46) | typecheck, test, build, contraste ✓; E2E 65/65 ✓; `avatars:build` determinista |
| Cierre / paquete | hecho (09:46) | `docs/paquete_para_claude_i3.zip`; etiqueta `integracion-i3` |

## Bloqueos y desviaciones

- **KTX2:** no se usa; falta `toktx` y el presupuesto se cumple sin él (D-I3-08).
- **Criterio de ida y vuelta:** inalcanzable con las proporciones del avatar. Queda documentado y las señas afectadas
  llevan aviso (D-I3-06, D-I3-09).
- **`pnpm lint`:** no existe (desde I1).
- **Targets de expresión de MakeHuman:** CC0 por la política de 2020, pero sin cabecera en los archivos. Confirmar.

# Registro de ejecución I8

## T01 / Fase 0 — Línea base e inventario (2026-12-23, `664ae1b` → commit de T01)

- **Resultado:** puerta cumplida.
- **Cambios:** solo documentación y una herramienta de lectura. No se tocó la app ni ningún activo.
  - `docs/audit/00_LINEA_BASE.md`, `DECISION_LOG.md`, `FIDELIDAD.md`, `inventario_visible.json`.
  - `tools/audit/inventario.mjs`: lista lo que la persona ve, con fuente, fps, duración y resolución.
  - `CLAUDE.md` e `i8/PENDIENTES.md`.
- **Evidencia:**
  - `sha256sum -c` sobre los originales, el respaldo (2 599 archivos) y la release (297): todo coincide.
  - `node tools/audit/inventario.mjs` → 26 letras y 1 950 palabras; la app muestra "1950 of 1950 words".
  - Avatares activos regenerados en `/tmp` y comparados: idénticos (`660a4cf7…` mujer, `53e16950…` hombre).
- **Pruebas:** typecheck y build pasan · unitarias 191 pasan, 3 omitidas (generadores que piden una variable) · E2E 66
  pasan, 10 fallan · smoke falla. Causas en `00_LINEA_BASE.md` §3.
- **No cubierto y riesgos:** fidelidad sin medir; E2E contra Docker, paridad e ida y vuelta sin ejecutar; 900 clips
  recortados a 3 s sin revisar; los landmarks intermedios (16 GB) siguen en un solo disco.
- **Siguiente paso exacto:** T02. Antes de aplicar `i8/correccion_letras_v2.patch`, tener en cuenta que las 26 letras
  visibles salen de `private/letras/clips.json`: el parche solo cambia las públicas.

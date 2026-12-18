# Paquete I5 — Piloto de personajes 3D parecidos a las referencias

**PRIVADO:** las láminas contienen las hojas de referencia de dos personas que dieron su consentimiento. No va al repo
público.

| Archivo | Qué es |
|---|---|
| `reporte_i5_para_claude.md` | **Empezar aquí.** Acciones de la persona, GPU y herramientas, licencias, resultados, recomendación, problemas, preguntas |
| `tabla_variantes.md` / `.json` | Las 20 variantes: herramienta, silueta (IoU y % de diferencia frente/perfil), triángulos, tiempo, nota 1–5 con motivo |
| `eleccion_personajes.md` | Casillas para elegir una variante por personaje |
| `laminas/` | Por variante: `_1_principal` (hoja frente+perfil, render a la misma escala), `_2_cabeza` (frente, ¾, perfil, espalda), `_3_espalda` (¾, espalda, ¾ espalda), `_4_manos` (solo cuerpos) |
| `licencias_herramientas.md` | Licencias verificadas: código, pesos, URL y SHA-256 |
| `bitacora_i5.md`, `decisiones_i5.md`, `versiones_i5.md` | Bitácora con horas reales, decisiones D-I5-01…13, versiones instaladas |
| `git_log.txt` | Últimos commits |

**Nombres de variante:** `<personaje>_<sg|sr>_<body|head|combinada>_<semilla o encuadre>_<proj|own>`.

| Parte | Significado |
|---|---|
| `sg` | TripoSG |
| `sr` | TripoSR |
| `proj` | Color proyectado desde la hoja |
| `own` | Color propio de la herramienta |

**Recomendadas:** `woman_sg_body_s0_proj` y `man_sg_body_s0_proj`.

**Ubicación local:** las GLB y `.blend` están en `tools/avatars/gen/clean/<personaje>/` (no van en el paquete por
tamaño ni en el repo).

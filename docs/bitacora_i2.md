# Bitácora — sesión I2 (SignSeal v0.1 utilizable)

Horas reales (reloj de la máquina, America/Santiago), tomadas de `date`, de la hora de los commits o de la hora de
modificación de los archivos. Fecha: 2026-12-17.

| Hora | Fase | Qué |
|---|---|---|
| 22:27 | — | Inicio. Leídos: reporte I1 (anexo A–G), decisiones, README, arquitectura, CONTEXTO §18, manifest/SPEC de modelos-v1.0.1, backlog v6. `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` y `definiciones_frontend_pendientes.md` siguen sin existir (búsqueda en todo el disco): se usan las reglas de §I2.3 del prompt (D-I2-01). Disco: 37 GB libres |
| 22:34 | I2.0/I2.1 | `pnpm start [--lan]`/`pnpm stop`; Caddy en la IP de la red local con CA interna (`default_sni`, `/signseal-ca.crt` por http), QR y `/phone`; `/status`; portada con dos direcciones + Labs + aviso; primera vez (`/welcome`). Verificado: `https://192.168.100.8/status` aislado (COOP/COEP) y CA descargable (commit a014a8d) |
| 22:41 | I2.2 | Texto → Seña: `resolveText` y keyframes en asl-core (11 tests nuevos), cuerpo neutro de las plantillas, reproductor three.js (maniquí y esqueleto), `/look-up` con diccionario (commit d872527) |
| 22:42 | I2.3 | Mensajes de la tabla, referencia junto a la cámara, cámara lenta, avisos de watch_pairs, animación de siguiente letra (ceb4c1a) |
| 22:49 | I2.6/I2.4 | Registro de intentos (IndexedDB), JSON Schema `signseal-attempt-log/1`, exportación zip, `/replay`, analizador (3 tests); Labs con historial (b71a86e). Prueba con cámara falsa → zip válido para `unzip` y el esquema |
| 22:53 | I2.7/I2.5 | `/test-drive`, progreso local; E2E Texto → Seña y test drive verdes (bb05a66) |
| 22:55 | I2.8 | Regla fps ↔ tracking preregistrada (D-I2-02) antes del barrido completo. Hay otro proceso ajeno a la sesión (`llama-s…`, ~440 % CPU): los tiempos por frame de esta tarde no son comparables con los de I1 |
| 22:59 | I2.8 | Barrido 20 vídeos: acuerdo top-1 a 15 fps 0,90 → la regla no se cumple; palabras sigue en ≥ 20 fps (D-I2-03). Objetivos nuevos: letras ≤ 13 MB, turnos ≤ 300 ms por turno (D-I2-04) |

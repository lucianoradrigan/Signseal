# Bitácora I3.1 — El avatar tiene que verse y signar

Inicio: **2026-12-18 10:47** (reloj de la máquina). Presupuesto ≈ 1 h 30 min; corte de tareas nuevas ≈ 12:05.

| Hora | Paso | Nota |
|---|---|---|
| 10:47 | Inicio | Corre solo Docker/Caddy en :443 (mi vite dev se detuvo al cierre de I3); DISPLAY=:0 disponible para Chromium con interfaz |
| 10:51 | diagnóstico + corrección | causa: dt negativo en el primer rAF → poses[-1] → excepción → bucle muerto (solo GPU real y sin reduced motion); corregido; solo Woman/Man; error visible + Retry; /status; ejemplo en Look up; caché versionada |

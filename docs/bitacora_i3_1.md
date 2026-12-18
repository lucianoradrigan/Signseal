# Bitácora I3.1 — El avatar tiene que verse y signar

Inicio: **2026-12-18 10:47** (reloj de la máquina). Presupuesto ≈ 1 h 30 min; corte de tareas nuevas ≈ 12:05.

| Hora | Paso | Nota |
|---|---|---|
| 10:47 | Inicio | Corre solo Docker/Caddy en :443 (mi vite dev se detuvo al cierre de I3); DISPLAY=:0 disponible para Chromium con interfaz |
| 10:51 | diagnóstico + corrección | causa: dt negativo en el primer rAF → poses[-1] → excepción → bucle muerto (solo GPU real y sin reduced motion); corregido; solo Woman/Man; error visible + Retry; /status; ejemplo en Look up; caché versionada |
| 11:04 | producción | Docker reconstruido (SW BUILD=DBuee8oB, no-cache en / y /avatars); smoke ✓ 5,6 s; avatar_visible ✓ contra https://localhost |
| 11:07 | Fase 4 | mano ×1,0/1,1/1,2/1,3 → palabras 92/100/110/124 de 189, letras 20/24 siempre; ?hand=k y RIG_CFG.handScale; por defecto 1,0; capturas |
| 11:14 | cierre | typecheck/test/build ✓; E2E 68/68; avatar_visible prod ✓; smoke ✓; Docker reconstruido (BUILD=BosVrJlq); vite propio detenido; reporte y paquete |

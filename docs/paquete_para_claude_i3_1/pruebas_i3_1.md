# Pruebas I3.1 (2026-12-18)

## Salidas resumidas
```
pnpm typecheck  → exit 0
pnpm test       → exit 0
packages/asl-core test:  Test Files  9 passed | 1 skipped (10)
packages/asl-core test:       Tests  113 passed | 1 skipped (114)
packages/vision test:  Test Files  1 passed (1)
packages/vision test:       Tests  10 passed (10)
apps/web test:  Test Files  2 passed (2)
apps/web test:       Tests  8 passed (8)
20 passed, 1 warning in 0.93s
5 passed in 0.41s
pnpm build      → exit 0
pnpm test:e2e   → 68 passed (4.0m)
```

## avatar_visible.spec.ts contra el build VIEJO de I3 (modo legacy, solo diagnóstico) — falla como debe
```
  ✘  1 [ui] › e2e/avatar_visible.spec.ts:33:3 › avatar woman: se descarga, se ve y se mueve (7.4s)
  ✘  2 [ui] › e2e/avatar_visible.spec.ts:33:3 › avatar man: se descarga, se ve y se mueve (7.3s)
    Error: el avatar ocupa la zona central
    Expected: > 0.05
    Received:   0
    > 57 |     expect(play.fg, "el avatar ocupa la zona central").toBeGreaterThan(0.05);
      58 |     expect(play.changed, "el avatar cambia mientras reproduce").toBeGreaterThan(0.002);
    Error: el avatar ocupa la zona central
    Expected: > 0.05
    Received:   0
    > 57 |     expect(play.fg, "el avatar ocupa la zona central").toBeGreaterThan(0.05);
      58 |     expect(play.changed, "el avatar cambia mientras reproduce").toBeGreaterThan(0.002);
  2 failed
```

## avatar_visible.spec.ts contra dev (http://localhost:5173)
```
[avatar_visible] woman {"play":{"fg":0.3824120770849337,"changed":0.19213787114658828},"paused":{"fg":0.38303997862462846,"changed":0.00009351725059283257}}
  ✓  1 [ui] › e2e/avatar_visible.spec.ts:33:3 › avatar woman: se descarga, se ve y se mueve (4.2s)
[avatar_visible] man {"play":{"fg":0.5086737249924852,"changed":0.22757422931765806},"paused":{"fg":0.519247854113089,"changed":0.00011355666143415384}}
  ✓  2 [ui] › e2e/avatar_visible.spec.ts:33:3 › avatar man: se descarga, se ve y se mueve (3.9s)
  ✓  3 [ui] › e2e/avatar_visible.spec.ts:73:1 › si el GLB no carga: mensaje claro, Retry y sin cambiar de figura (1.6s)
  3 passed (14.8s)
```

## avatar_visible.spec.ts contra producción (SIGNSEAL_E2E_BASE=https://localhost)
```
[avatar_visible] woman {"play":{"fg":0.38224508199458934,"changed":0.1923115460405464},"paused":{"fg":0.3829197421595805,"changed":0.0005677833071707692}}
  ✓  1 [ui] › e2e/avatar_visible.spec.ts:33:3 › avatar woman: se descarga, se ve y se mueve (4.1s)
[avatar_visible] man {"play":{"fg":0.5082462175612037,"changed":0.2309007715173174},"paused":{"fg":0.5185798737517117,"changed":0}}
  ✓  2 [ui] › e2e/avatar_visible.spec.ts:33:3 › avatar man: se descarga, se ve y se mueve (3.8s)
  ✓  3 [ui] › e2e/avatar_visible.spec.ts:74:1 › si el GLB no carga: mensaje claro, Retry y sin cambiar de figura (717ms)
  3 passed (11.5s)
```

## pnpm smoke contra producción
```
$ node apps/web/scripts/smoke.mjs
SignSeal smoke → https://localhost
OK   woman: GLB HTTP 200 (3761432 bytes)
OK   woman: avatar ready
OK   woman: visible (38.3 % of the centre is the signer; need > 5 %)
OK   woman: moving (14.71 % changed in 0.5 s; need > 0.2 %)
OK   woman: console clean
WARN woman: An SSL certificate error occurred when fetching the script. (test browser does not trust the local CA; harmless)
OK   man: GLB HTTP 200 (3240992 bytes)
OK   man: avatar ready
OK   man: visible (50.8 % of the centre is the signer; need > 5 %)
OK   man: moving (23.04 % changed in 0.5 s; need > 0.2 %)
OK   man: console clean
WARN man: An SSL certificate error occurred when fetching the script. (test browser does not trust the local CA; harmless)
PASSED in 4.9 s
```

Pruebas adaptadas (no se borró ninguna):

- `lookup.spec.ts` › "reproductor I3": ahora comprueba 2 opciones (Woman/Man), que Man se recuerda y que las
  5 vistas están con `?debug=1`.
- `lookup.spec.ts` › "si el GLB no carga": ahora en `?debug=1`, con el mensaje nuevo.

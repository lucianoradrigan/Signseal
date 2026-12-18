# Pruebas I4

| Prueba | Resultado |
|---|---|
| `pnpm typecheck` | ✅ |
| `pnpm test` | ✅ asl-core 117 (+ 3 que solo corren con variables de entorno), vision 10, web 8, API 20, analyzer 5 |
| Nueva unitaria `handshapes.test.ts` | ✅ 24 letras y las configuraciones pedidas dentro de límites; A S T M N E sin interpenetración; espejo izquierda/derecha; M1 ≥ 23/24 (da 24/24) |
| `pnpm test:e2e` (Playwright) | ✅ 74/74 en la corrida completa (73 + `lookup` corregido y vuelto a correr) |
| Nueva E2E `avatar_clips.spec.ts` | ✅ 6/6: Woman y Man reproducen el clip limpio de "A" y de "hello" (`data-clip=clean`, la pose se separa del reposo) y "tree" sin clip muestra "Draft animation" |
| `avatar_visible.spec.ts` | ✅ 3/3 (falló una vez: en pausa el reposo vivo seguía moviendo la imagen → ahora avanza solo al reproducir, D-I4-13; no se tocó la prueba) |
| Cambio en una prueba existente | `lookup.spec.ts`: con `?debug=1` el selector tiene 7 opciones (antes 5): se agregaron Woman (I3) y Man (I3), y además se comprueba que el de I3 carga. Es el requisito "I3 accesible con ?debug=1" |
| `pnpm build` | ✅ |
| `pnpm smoke` (contra el Docker reconstruido) | ver `docs/bitacora_i4.md` (fila de cierre) |
| Ida y vuelta I4 (`tools/avatars/eval_i4.py`) | Letras M1 24/24; palabras M2 10/10 top-1 (el origen también 10/10) |
| Silueta frente a las hojas (`tools/avatars/silhouette.py`) | IoU Woman 0,75 / 0,62; Man 0,67 / 0,64 (frente / perfil) |

Las E2E completas reescriben `docs/rendimiento.json` y `docs/rendimiento_i3.json`. Se restauraron con `git checkout` y no
son de esta sesión.

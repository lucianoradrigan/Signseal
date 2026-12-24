# Pruebas I3 (2026-12-18; última pasada completa 09:46)

| Comando | Resultado | Notas |
|---|---|---|
| `pnpm lint` | **no existe** | El monorepo no tiene linter configurado desde I1. El control equivalente es `pnpm typecheck` (TS estricto) |
| `pnpm typecheck` | ✓ | contracts, asl-core, vision, web |
| `pnpm test` | ✓ | asl-core 113 (+1 omitido: generador de ida y vuelta, solo con `SIGNSEAL_RT_OUT`) · vision 10 · web 8 · API 20 · analyzer 5 |
| `pnpm test:e2e` | ✓ **65/65** (4,1 min, 09:46) |  ui + people; incluye axe en todas las rutas, el test "reproductor I3" (vistas Woman/Man/Skeleton/Classic/Simple, qué mirar, bucle, repetir, carga del GLB sin error) y `perf_avatar.people.spec.ts` |
| `pnpm build` | ✓ | Los GLB se copian a `dist/avatars`. GLTFLoader, meshopt y KTX2Loader son chunks diferidos: solo se piden con Woman o Man |
| `pnpm contrast` | ✓ 21/21 AA | `docs/tokens_y_contraste.md` |
| `pnpm avatars:build` | ✓ (09:41, 15 s en total) | ≈ 6 s por avatar en Blender sin interfaz, más meshopt y `validate.py`. **Determinista**: la reconstrucción da GLB idénticos byte a byte (mismo SHA-256) |
| Validación GLB (`tools/avatars/validate.py`) | ✓ presupuesto | `docs/avatares_validacion.{md,json}` |
| `pnpm avatars:roundtrip` | ✓ se ejecuta; **criterios no cumplidos** | Letras: avatar 20/24, original 21/24. Palabras: 92/189 con proporciones propias y 143/189 con la mano a escala de plantilla (D-I3-06 y D-I3-09). **Repetido el 23-12 (T06):** letras 19/24; palabras 126/189 y 138/189 |

Nuevas pruebas I3:

- `packages/asl-core/test/rig.test.ts` (8):
  - nombres VRM y mano en reposo;
  - IK de dos huesos con longitudes conservadas;
  - FK → solver → FK de la mano;
  - límites contra la hiperextensión;
  - espejo involutivo;
  - slerp que conserva las longitudes;
  - frame neutro con la cara en cero;
  - mano quieta con la palma hacia la cámara.
- `apps/web/e2e/lookup.spec.ts` › "reproductor I3".
- `apps/web/e2e/perf_avatar.people.spec.ts`, que escribe `docs/rendimiento_i3.json`.

No se desactivó ni borró ninguna prueba. Se ajustaron dos expectativas:

- la velocidad se elige ahora con el radiogroup `speed-0.25`, que reemplaza el `select` anterior;
- la vista por defecto pasa a Woman.

La medición `perf.people.spec.ts` de la suite completa pisa `docs/rendimiento.json`. Su resultado bajo carga ajena se
guardó en `docs/rendimiento_i3_e2e_bajo_carga.json` y se restauró la medición de referencia de I2.

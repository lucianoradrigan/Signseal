# Ida y vuelta con la mano del avatar escalada (I3.1, Fase 4)

Se generó con `SIGNSEAL_RT_HANDSCALE=<k>` en `packages/asl-core/test/roundtrip.gen.test.ts` y se evaluó con
`tools/avatars/roundtrip.py`, igual que `pnpm avatars:roundtrip`. El factor `k` multiplica dedos y palma respecto del
tamaño anatómico (`RIG_CFG.handScale`); la muñeca no cambia.

| Factor de mano | Letras (M1), avatar / original | Palabras (M2), avatar / original (válidas para M2) | % del original | Palabras que empeoran |
|---|---|---|---|---|
| 1,0 (actual) | 20 / 21 de 24 | 92 / 189 | 49 % | 97 |
| 1,1 | 20 / 21 | 100 / 189 | 53 % | 89 |
| 1,2 | 20 / 21 | 110 / 189 | 58 % | 79 |
| 1,3 | 20 / 21 | **124** / 189 | 66 % | 65 |
| Referencia: mano a escala de plantilla, por frame (D-I3-09) | — | 143 / 189 | 76 % | — |

**Lectura:**

- **Letras:** no cambian. M1 normaliza la mano (coordenadas isotrópicas): solo ve la forma, no el tamaño. Siguen
  empeorando B, N, S y T.
- **Palabras:** mejoran de forma monótona con el tamaño. M2 mira la mano en relación con el cuerpo, y el firmante de
  asl-signs aparece con la mano relativamente más grande (cámara cercana o perspectiva).
- **Lo que no se puede medir aquí:** cuánto tamaño se puede ganar antes de que la mano se vea poco natural, por
  ejemplo ×1,3 frente a ×1,0. Eso lo dice la persona con las capturas `f4_escala_mano_{woman,man}.png`: A de frente,
  A de lado y "thank you" en el mentón.

**El valor por defecto no cambia (1,0).** Para probar otro en vivo: `https://localhost/look-up?q=thank%20you&hand=1.2`
(se acepta de 0,8 a 1,5).

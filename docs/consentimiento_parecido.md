# Consentimiento de parecido (I4)

- **Personajes:** Woman y Man se basan en **dos personas reales que dieron su consentimiento** para que su parecido,
  en estilo cómic, se use en SignSeal. Lo confirmó la persona responsable del proyecto el **2026-12-18**.
- **Fuente de los rasgos:** solo las ilustraciones de referencia `docs/referencia/refrencia_mujer.png` y
  `refrencia_hombre.png` (hojas de personaje en estilo cómic, de frente y de perfil). No se usaron fotos de esas
  personas ni reconocimiento facial, y no se usaron caras ni cuerpos de personas de los datasets.
- **Dónde van las referencias:** quedan fuera del repositorio (`docs/referencia/` está en `.gitignore`) y fuera de
  cualquier export público. Solo van en el paquete privado para Claude.
- **Si una de las dos personas retira el consentimiento:**
  1. reemplazar `tools/avatars/comic.json` por otros rasgos;
  2. regenerar los GLB con `pnpm avatars:build:comic`;
  3. borrar los GLB anteriores de `apps/web/public/avatars/`.

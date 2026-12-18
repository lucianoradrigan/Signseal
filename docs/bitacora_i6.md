# Bitácora I6 — Visor 3D y API de animación ASL

| Hora | Paso | Detalle |
|---|---|---|
| 18:12 | Paquete v5 | Descomprimido en `/home/seven/asl/avatar_pack_v5/`. Referencias copiadas a `docs/referencia/avatar_asl/` (ignorado por git). `ASSETS.md` creado con la sección "Avatar ASL". |
| 18:14 | Respuestas del usuario | Nada del avatar en git hasta el Control 2 (`.gitignore`: `apps/web/public/models/avatar_asl.glb`, `bone_map.json`, `assets_src/avatar_asl/`). Web pública sin cambios. API probada sin modelo externo. |
| 18:18 | Retarget compartido | La corrección de reposo de `glbAvatar.ts` pasa a `src/avatar/retarget.ts`; los avatares I3–I5 la siguen usando (avatar_visible y avatar_clips pasan). |
| 18:21 | avatarController + tests | 24 pruebas unitarias sobre un esqueleto sintético VRM en A-pose (sin malla). |
| 18:24 | Componente, /dev/avatar, ?avatar=asl | avatar_visible adaptada (+ caso ASL) y dev_avatar: 11/11 pasan. |
| 18:26 | Prueba de humo con el GLB de I4 | `/dev/avatar?model=/avatars/woman_comic.glb`: 60 fps con idle. El reposo de I4 trae los dedos separados, así que `B_flat` salía abierta: la abducción pasa a ser absoluta (0° = paralelo al medio). 33/33 unitarias. |
| 18:31 | Regresión | build OK (`/dev/avatar` fuera del build de producción); avatar_visible, avatar_clips, dev_avatar, lookup y routes: 39/39. `lookup.spec`: el conteo de vistas excluye las privadas "likeness" de I5 (dependía de los archivos de esta máquina). |

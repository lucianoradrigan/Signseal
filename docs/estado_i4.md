# Estado I4 — Personajes estilo cómic y animación limpia (iteración 1)

Última actualización: 2026-12-18 12:53. Inicio 11:58.

| Fase | Estado | Resultado |
|---|---|---|
| F0 Auditoría | ✅ | `docs/auditoria_i4.md` |
| F2 Configuraciones + alfabeto | ✅ | 37 configuraciones en `tools/avatars/handshapes.json`. **M1 24/24** en top-1 (I3: 20/24). Sin interpenetración en A S T M N E. P y Q inclinadas hacia abajo. J y Z con trayectoria |
| F1 Woman | ✅ (iteración 1) | Toon de 3 tonos + contorno; chaleco a franjas, suéter mostaza, cinturón, aros, pecas, rubor. 32 k triángulos, 0,67 MB. Silueta IoU frente 0,75, perfil 0,62 |
| F4 Reproductor de clips | ✅ | `clips.json` (idle, 26 letras, 10 palabras); toon igual a Blender; transiciones de 0,27 s; respiración y parpadeo; "Draft animation"; IK de proporciones. 60 fps con GPU |
| F1 Man | ✅ (iteración 1) | Barba, bigote, gafas, pelo rizado, camisa a cuadros con bolsillo, puños. 30 k triángulos, 0,80 MB. Silueta IoU 0,67 / 0,64 |
| F3 10 palabras | ✅ | Medoide DTW de asl-signs (train) reconocido por M2; dedos de la biblioteca por segmentos; filtro sin desfase; contactos con la cara. **M2 10/10** en top-1 |
| F5 Validación | ✅ | typecheck, test, E2E 74 + 6 nuevos, build y smoke en verde; rendimiento en `docs/rendimiento_i4.json` |
| Cierre | ver bitácora | paquete `docs/paquete_para_claude_i4.zip`, tag `integracion-i4` |

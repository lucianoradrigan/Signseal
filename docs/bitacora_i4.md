# Bitácora I4 — Personajes estilo cómic y animación limpia (iteración 1)

Inicio: **2026-12-18 11:58** (reloj de la máquina). Presupuesto ≈ 3 h; corte de tareas nuevas **14:38**.
Carga ajena al inicio ≈ 12 (GPU al 91 % por otros procesos: no se usa GPU).

| Hora | Paso | Nota |
|---|---|---|
| 11:58 | Inicio | Referencias presentes: `docs/referencia/refrencia_mujer.png`, `refrencia_hombre.png` (sin `estilo_personajes.png`). `docs/referencia/` agregado a `.gitignore`. 31 GB libres |
| 12:00 | F0 | auditoría escrita |
| 12:04 | F2 | handshape.ts (ángulos → rotaciones, espejo, colisiones); ajuste contra M1 → 24/24 top-1; handshapes.json + docs/handshapes.md; prueba permanente |
| 12:13 | F1 | Woman cómic v1 (32k tris, 2,0 MB crudo, 26 shape keys); renders toon front/side/face |
| 12:12 | F4 | reproductor con clips limpios; toon + contorno en three.js; idle; Draft animation; Woman cómic publicada (0,66 MB) |
| 12:18 | F1 | Man cómic (29k tris; barba, gafas, cuadros, bolsillo); cuadros por cara |
| 12:20 | F3 | selección: 10/10 medoide DTW reconocido por M2 top-1 (todos asl-signs) |
| 12:22 | F3 | 1er intento: M2 2/10 top-1. Ablación: el reemplazo de dedos lo causaba (formas con nombre salidas de letras ajustadas desde datos; B con dedos doblados). Formas con nombre reescritas como priors anatómicos + prior de B |
| 12:24 | F3 | final: M2 6/10 top-1, 7/10 top-5 (sin limpiar: 5/10 y 9/10); suavizado sin desfase 0,6; letras 24/24 |
| 12:28 | F3 | IK de contactos con la cara (contrato) + IK de proporciones en el GLB (ancla hombros/cara): M2 10/10 top-1 |

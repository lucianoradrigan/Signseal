# Bitácora I7 — avatar_asl.glb (hombre)

| Hora | Paso | Detalle |
|---|---|---|
| 18:32 | Registro y descarga | BiRefNet (MIT, safetensors, 444 MB) y timm/kornia (Apache 2.0, carpeta aislada), registrados en `APROBACIONES.md` antes de bajarlos. Código del modelo leído: `bb_pretrained=false`, sin `torch.load`. |
| 18:34 | E1.1 Fondo | `e1_cutout.py` en CPU (51 s, frente + espalda). Recorte limpio, también en los rizos. |
| 18:35 | GPU | `nvidia-smi`: 14,3 GB libres (ollama sin cargar; solo apps de escritorio) → TripoSG en GPU. |
| 18:37 | E1.2 TripoSG | 4 semillas (0–3), 50 pasos, octree 9. Unos 40 s por semilla; VRAM máxima 5,2 GB; ~630 k triángulos cada una. |
| 18:38 | E1.4 Hoja y ⛔ Control 1 | `assets_src/avatar_asl/renders/e1_candidatos.png` (+ `e1_cabezas.png`), en gris, con el encuadre de la referencia. Detenido a la espera de la elección. Textura (Step1X-3D / MV-Adapter) sin descargar. |
| 18:5x | Control 1 | El usuario aprueba s2 ("si"). |
| 19:00 | E2 Limpieza | `e2_clean.py`: escala 1,75 m, voxel 3 mm, decimado por regiones (cara 36 %, pelo 22 %, articulaciones 14 %, resto 26 %) → 42 106 triángulos. Asimetría de la cara 0,8 mm: no se simetriza. Correcciones en el camino: el modificador Decimate con grupo de vértices colapsaba por completo las zonas de peso bajo (se pasó a regiones en modo edición) y la simetrización incluía el pelo y rompía la cabeza (desactivada). |
| 19:00 | E2 Textura | `e2_project.py`: proyección de `apose_front`/`apose_back` recortadas (IoU de silueta 0,94 / 0,90), relleno gaussiano 3D en costados. `apose_side` no sirve para proyectar (la cabeza tiene otra profundidad: es otra generación). Hoja `renders/e2_limpieza.png`. |
| 19:0x | Control E2 | El usuario aprueba seguir a E3 ("si"). |
| 19:30 | E3 Partes | Cara HD: `closeup_face_and_hands_asl.png` alineado con ECC (0,95) y recortado con BiRefNet; lentes y cejas pintados borrados por inpainting; relleno de costados de la cabeza por clase (rizos de `apose_back`, barba del closeup). `e3_parts.py`: alisado del marco fundido (membrana), ojos (globo con textura, iris café, párpados por filas con línea de pestañas), cejas de mechones sobre el marco, lentes (marco 1,15 cm con bisel, puente, patillas, cristal transparente), boca (hendidura, cavidad, dientes, lengua). `e3_hands.py`: manos por script (palma con volumen, 3 falanges, pulgar con metacarpiano, uñas, nudillos), corte en el puño. `e3_beard.py`: 108 mechones en el filo de la mandíbula. Presupuesto: cuerpo decimado a 29,8 k; total 50 133 triángulos (máx. 60 000). Hojas `renders/e3_partes.png`, `renders/e3_cuerpo.png`. |
| 19:45 | E3 Revisión | El usuario pide más suavizado y quitar los lentes (D-I7-02). Malla sin aro fundido y remallada (`stages/e2b`), suavizado general Laplaciano y Taubin en la franja de los ojos, textura re-proyectada sin marco, párpado superior más bajo, cejas con subdivisión 2, sin mechones de barba. 56 672 triángulos (máx. 60 000). |

# Bitácora I7 — avatar_asl.glb (hombre)

| Hora | Paso | Detalle |
|---|---|---|
| 18:32 | Registro y descarga | BiRefNet (MIT, safetensors, 444 MB) y timm/kornia (Apache 2.0, carpeta aislada), registrados en `APROBACIONES.md` antes de bajarlos. Código del modelo leído: `bb_pretrained=false`, sin `torch.load`. |
| 18:34 | E1.1 Fondo | `e1_cutout.py` en CPU (51 s, frente + espalda). Recorte limpio, también en los rizos. |
| 18:35 | GPU | `nvidia-smi`: 14,3 GB libres (ollama sin cargar; solo apps de escritorio) → TripoSG en GPU. |
| 18:37 | E1.2 TripoSG | 4 semillas (0–3), 50 pasos, octree 9. Unos 40 s por semilla; VRAM máxima 5,2 GB; ~630 k triángulos cada una. |
| 18:38 | E1.4 Hoja y ⛔ Control 1 | `assets_src/avatar_asl/renders/e1_candidatos.png` (+ `e1_cabezas.png`), en gris, con el encuadre de la referencia. Detenido a la espera de la elección. Textura (Step1X-3D / MV-Adapter) sin descargar. |

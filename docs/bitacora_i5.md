# Bitácora I5 — Piloto comparativo de personajes 3D (imagen → 3D)

Inicio **2026-12-18 13:15** (`date`). Corte de tareas nuevas a las **16:45** (3 h 30 min).

| Hora | Paso | Nota |
|---|---|---|
| 13:15 | Inicio | Hojas `refrencia_mujer.png` y `refrencia_hombre.png` presentes. **Falta `estilo_personajes.png`**: no está en `docs/referencia/`; se sigue sin ella (las hojas bastan para la forma y el color). |
| 13:16 | F0 GPU | RTX 5060 Ti 16 GB (Blackwell, sm_120), driver 595.112.07, CUDA 13.2 (driver). **Proceso ajeno**: `llama-server` (ollama, pid 1551918) usa 6,9 GB y ~93 % de la GPU desde hace 3 h; no se toca. Libres ≈ 7,8 GB. Sin `nvcc` en el sistema. RAM 121 GB. |
| 13:18 | Licencias | HF: TripoSG MIT, TripoSR MIT, Step1X-3D Apache-2.0; GitHub: los 3 repos con la misma licencia. RMBG-1.4/2.0 (Bria) = licencia "other" no comercial → **no se usan**. |
| 13:19 | Step1X-3D | **No viable**: el README pide 27 GB (geometría + textura) y 29 GB (con etiquetas); la textura usa SDXL (OpenRAIL++, fuera de la lista permitida). No se descarga (19,6 GB). |
| 13:20 | Disco | `/` 30 GB libres, `/mnt/datos` 300 GB. Instalación en `/mnt/datos/gen3d` (enlace `~/.local/gen3d`), fuera de `asl-datset`, para no bajar de 10 GiB en `/`. |
| 13:16 | Entorno TripoSG | `uv venv` Python 3.11 en `~/.local/gen3d/triposg/venv`; torch 2.7.1+cu128 (soporta sm_120) ✅; diffusers 0.33.1, transformers 4.51.3, numpy<2 (el `numpy==1.22.3` del requirements no tiene wheel para 3.11). `diso` no se instala (sin `nvcc`): se usa el decodificador jerárquico (skimage) con un stub. |
| 13:19 | F1 | Recortes en `tools/avatars/gen/input/<woman,man>/`: frente/perfil por la columna vacía central; cabeza (0–22 % / 0–23 % de la altura) y torso a 1024 px (Lanczos). La detección automática del cuello falló con el pelo largo → cortes fijos medidos sobre una regla. |
| 13:21 | Red | Descarga de pesos TripoSG (7,95 GB) a ~1–1,5 MB/s (límite de la red, también por HTTPS directo) → ~1 h 30 min. TripoSR se descarga después para no repartir el ancho de banda. |
| 13:29 | GPU ocupada | Pesos TripoSG verificados (SHA-256 = HF). `llama-server` ajeno a 89–94 % de uso sostenido (muestreo 20 s) → según la regla, **TripoSG en CPU** (float32, 8 hilos); se vigila si la GPU se libera. |
| 13:31 | TripoSG CPU | 37 s/paso (50 pasos ≈ 31 min + decodificación) → 12 resultados ≈ 6 h: inviable en el presupuesto. Se sigue la 1.ª prueba en CPU y se vigila la GPU; se descarga TripoSR (1,7 GB) en paralelo. |
| 13:32 | TripoSR | Pesos 1,68 GB (SHA-256 = HF). Generación en CPU (4 hilos), 3 encuadres × 4 entradas, marching cubes 384. |
| 13:53 | F3 pipeline | `clean.py` (24 orientaciones por IoU; vóxel + decimado; UV + horneado), `project.py` (proyección con visibilidad, mezcla cos¹⁰, relleno 3D), `finish.py` (toon + contorno, GLB, renders), `laminas.py`. Probado con TripoSR Woman: IoU frente 0,94 / perfil 0,67. Correcciones: TripoSR exporta con otro eje arriba (búsqueda de 24 rotaciones); color de vértice en dominio de esquina (transferencia por kd-tree); "doble cara" en ¾ por mezcla cos² → cos¹⁰. |
| 14:43 | Orientación | Cabeza Woman (TripoSR) y cuerpo Man salieron con un giro equivocado (la silueta no desambigua). La convención de ejes es fija por herramienta → se guarda la del primer cuerpo bueno (`rot_<herramienta>.json`) y se aplica a todas sus mallas. Cabeza Woman: IoU 0,66 → 0,87. |
| 15:18 | Incidente propio | Al reiniciar la cola, `kill` le dio al envoltorio de `nohup` y no al bash: quedaron 2 colas y 2 TripoSG de Man (cuerpo) en paralelo durante ~5 min. Se detuvieron la cola vieja y su corrida (pids propios 1724556, 1763694) y el bash de la nueva; sigue solo la corrida de Man a 256³ (pid 1763826). |
| 15:48 | Relleno | Man TripoSG listo (30 pasos, 256³, 32 min; IoU 0,93/0,75). La nuca salía con piel y gafas (relleno por vecinos). Nuevo relleno: perfil de la hoja "a través" del volumen; vecinos solo fuera de la hoja. Se rehacen las 20 variantes. |
| 15:58 | Error de perfil | **El perfil de la hoja de Man mira a la izquierda** (el de Woman, a la derecha). El pipeline suponía cara a la derecha: en Man la proyección del perfil quedó invertida adelante/atrás (cara pintada en la nuca). Se detecta por los zapatos (`perfil_mira` en `inputs.json`), se espeja internamente y el render de perfil se hace desde +X. Se rehacen todas las variantes de Man. |
| 16:04 | Cierre | 20 variantes y 64 láminas rehechas. Notas 1–5, tabla, reporte, LEEME, paquete. |
| 16:32 | Animación (pedido) | woman_3d / man_3d con rig de I4, manos de I4 y pesos transferidos; manga separada del costado; publicados en avatars/private (fuera de git) y visibles como "Woman/Man 3D (preview)" en https://localhost. Captura con Playwright: firman THANK YOU. avatar_visible.spec 3/3. (D-I5-14) |

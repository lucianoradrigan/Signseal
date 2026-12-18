# Reporte I5 — Piloto comparativo: personajes 3D parecidos a las referencias (sin rig ni animación)

Sesión del 2026-12-18, de 13:15 a ~16:20, en local, sin push y sin tocar la web. Repo `/home/seven/asl/signseal`.
Este reporte se lee solo; los detalles están en los archivos del paquete.

## 0. Acciones para ti

1. **Mira las láminas y elige** la mejor variante de cada personaje, o pide ajustes. Las láminas están en `laminas/` y
   se marcan en `eleccion_personajes.md`.
   - Empieza por `woman_sg_body_s0_proj_*` y `man_sg_body_s0_proj_*` (TripoSG): son las que tienen volumen real.
   - Compáralas con `*_sr_body_*_proj_*` (TripoSR).
   - Las `*_own_*` son la línea base con el color propio de la herramienta.
2. **Sube el paquete** `docs/paquete_para_claude_i5.zip` a Claude. Es privado: contiene las hojas dentro de las
   láminas.
3. **Opcional, para una segunda pasada mejor:** si puedes, libera la GPU durante la próxima sesión. `llama-server`
   (ollama) la ocupó al 90 % durante toda esta, así que todo se generó en CPU: unas 20× más lento, con menos semillas y
   sin cabezas TripoSG (§1).

Falta `docs/referencia/estilo_personajes.png`: no estaba. Se trabajó solo con las dos hojas de personaje.

## 1. GPU y herramientas

**GPU:** RTX 5060 Ti de 16 GB (Blackwell, sm_120), driver 595.112.07, CUDA 13.2. PyTorch 2.7.1+cu128 la reconoce y la
usa sin problemas.

**Proceso ajeno:** `llama-server` (ollama, pid 1551918) tuvo 6,9 GB y 86–94 % de uso durante toda la sesión, medido
varias veces. Según la regla ("un solo proceso de GPU a la vez; si hay procesos ajenos, esperar o CPU"), **todo corrió
en CPU**, también los renders de Blender (Cycles CPU). No se tocó ese proceso.

| Herramienta | Licencia (código / pesos) | ¿Viable? | Qué se hizo |
|---|---|---|---|
| **TripoSG** (VAST-AI, forma) | MIT / MIT ✅ | Sí, pero en CPU: ~40–90 s por paso y la decodificación de la malla es lentísima | Woman cuerpo (semilla 0, 50 pasos, malla 512³): **1 h 44 min**. Man cuerpo (semilla 0, 30 pasos, malla 256³): ~35 min. **No alcanzó** para las cabezas ni para más semillas |
| **TripoSR** (VAST-AI/Stability, forma + color) | MIT / MIT ✅ | Sí, ~3 min por resultado en CPU | 12 resultados: 3 encuadres (`foreground_ratio` 0,75/0,85/0,95; no usa semilla) × cuerpo/cabeza × 2 personajes |
| **Step1X-3D** (Apache 2.0) | Apache / Apache ✅ | **No** | El README pide 27–29 GB de VRAM y la textura usa SDXL (OpenRAIL++, fuera de lista). No se descargó |
| RMBG (recorte de fondo de TripoSG) | Bria, **no comercial** ❌ | — | No se usó: las hojas traen alfa |
| Hunyuan3D, SMPL/SMPL-X/MANO | Prohibidos | — | No se tocaron |

**Instalación:** fuera del repo, en `~/.local/gen3d` (enlace a `/mnt/datos/gen3d`), un venv por herramienta. Se
descargaron solo código y pesos: TripoSG 7,95 GB y TripoSR 1,68 GB, más un `config.json` de DINO. Los SHA-256 coinciden
con los de Hugging Face (`licencias_herramientas.md`). Sin `nvcc`, `diso` y `torchmcubes` se reemplazaron por el
marching cubes de scikit-image.

## 2. Qué se hizo

| Fase | Estado |
|---|---|
| F0 inventario | ✅ |
| F1 entradas | ✅ Frente y perfil por la columna vacía, alfa de la hoja, cabeza y torso a 1024 px (`tools/avatars/gen/input/`) |
| F2 TripoSG | ⚠️ Parcial: 2 de 12 (cuerpo de cada personaje, 1 semilla) por la GPU ocupada |
| F2 TripoSR | ✅ 12 de 12 |
| F2 Step1X-3D | ❌ No viable |
| F3 limpieza + proyección | ✅ Las 2 mejores por silueta de cada personaje × herramienta × cuerpo/cabeza, más la combinada (TripoSR), más el color propio (TripoSR) → **20 variantes** |
| F4 láminas y tabla | ✅ `laminas/` (principal, cabeza, espalda, manos), `tabla_variantes.md/.json` |
| Cierre | ✅ Paquete, `eleccion_personajes.md`, decisiones D-I5-01…13 |

**Pipeline de F3** (`tools/avatars/gen3d/`, todo por script y reproducible):

1. **`clean.py` (Blender).**
   - Orientación: fija por herramienta, hallada con una búsqueda en 24 giros por IoU.
   - Escala real: Woman 1,65 m y Man 1,76 m (supuestas).
   - Limpieza: quita piezas sueltas; remallado por vóxeles (3 mm en el cuerpo, 1,2 mm en la cabeza), que cierra los
     agujeros; decimado a ≤ 40 k / ≤ 20 k triángulos.
   - Cámaras ortográficas **alineadas píxel a píxel con la hoja**; silueta medida en frente y perfil.
   - UV y horneado 2K de posición y normal.
2. **`project.py`.** Cada téxel toma color del frente o del perfil de la hoja:
   - mezcla cos¹⁰ por la orientación, con el frente ×8;
   - visibilidad por profundidad;
   - el lado izquierdo por simetría;
   - sin el contorno negro del borde.
   Lo que ninguna vista ve (espalda, bajo los brazos) toma el color de los 8 téxeles visibles más cercanos en 3D.
3. **`finish.py`.**
   - **Estilo:** toon de 3 tonos, misma fórmula que I4 pero con la luz fija a la cámara, más un contorno de casco
     invertido.
   - **GLB:** PBR con la textura 2K en PNG.
   - **Renders:** frente y perfil alineados con la hoja; cabeza de frente, ¾, perfil y espalda; cuerpo en ¾ y de
     espalda; manos.
   - **Combinada:** cabeza aislada sobre el cuerpo, que se corta en la huella de la cabeza sobre el cuello.

## 3. Resultados (tabla completa en `tabla_variantes.md`)

| Variante | IoU frente / perfil | Triángulos | Tiempo gen. | Cara / pelo / ropa (1–5) |
|---|---|---|---|---|
| **woman_sg_body_s0_proj** (TripoSG) | 0,93 / 0,70 | 39,8 k | 104 min CPU | **4 / 4 / 4** |
| woman_sr_body_fr75_proj (TripoSR) | 0,95 / 0,71 | 39,8 k | 3,6 min | 3 / 2 / 4 |
| woman_sr_combinada_proj (TripoSR) | 0,94 / 0,73 | 49,7 k | — | 3 / 2 / 4 |
| woman_sr_head_fr85_proj (solo cabeza) | 0,90 / 0,83 | 19,9 k | 5 min | 4 / 3 / — |
| **man_sg_body_s0_proj** (TripoSG) | 0,93 / 0,78 | 39,8 k | 32 min CPU | **4 / 4 / 4** |
| man_sr_body_fr85_proj (TripoSR) | 0,93 / 0,83 | 39,8 k | 4,3 min | 3 / 2 / 4 |
| man_sr_combinada_proj (TripoSR) | 0,93 / 0,78 | 49,6 k | — | 2 / 2 / 4 |
| man_sr_head_fr95_proj (solo cabeza) | 0,94 / 0,60 | 19,9 k | 17 min | 4 / 3 / — |
| `*_own` (color propio de TripoSR) | igual que su forma | — | — | 1–2 / 2 / 2 |

Notas sobre las columnas:

- **IoU de silueta:** render ortográfico contra la hoja, píxel a píxel. En las cabezas se mide solo la zona de la
  cabeza. El IoU de perfil alto de TripoSR (0,83) no significa volumen: su perfil es plano, pero la silueta cae dentro
  de la del dibujo.
- **VRAM:** no aplica; todo corrió en CPU.
- **Tamaño:** todas las variantes son GLB de 1,4–3 MB con textura 2K.

**Lectura:**

- **TripoSR** clava la silueta frontal (IoU 0,93–0,95), pero su forma es casi un **relieve**. De frente se ve como la
  hoja; en ¾ o de perfil, la cara se ve estirada, el pelo es un casco y las cabezas aisladas son planas. Su color propio
  es borroso: no sirve más que como línea base.
- **TripoSG** da volumen real: pelo ondulado con masa, nariz y mentón de perfil, espalda creíble. Con la textura
  proyectada es la única variante que se sostiene al girarla.
- **Las manos** salen en "mitón" en todas las variantes, como se esperaba: se reemplazan en la fase de rig.

## 4. Recomendación

- **Woman:** `woman_sg_body_s0_proj`.
- **Man:** `man_sg_body_s0_proj`.

Las dos son de TripoSG, por la misma razón: es la única forma que aguanta ¾ y perfil. La proyección resuelve el
parecido de frente.

**Arreglos a mano antes de la fase de rig:**

1. **Manos:** reemplazarlas por las de la malla base MPFB/I4, que tienen huesos y sirven para ASL.
2. **Cara en ¾:** donde se mezclan frente y perfil queda una franja; conviene repintarla o proyectar desde una tercera
   vista ¾ dibujada.
3. **Espalda:** el relleno por vecinos corre las franjas del chaleco y los cuadros. Hace falta una vista de espalda
   dibujada, o pintarla a mano.
4. **Topología:** retopología limpia (quads) en cara y hombros para deformar bien con el rig. El remallado por vóxeles
   no es apto para animar.
5. **TripoSG en GPU:** con la GPU libre, generar 3 semillas a 50 pasos y 512³ y las cabezas aisladas, para elegir la
   mejor. En CPU cada una lleva 1–2 h.

## 5. Problemas y riesgos

- **GPU ocupada por un proceso ajeno toda la sesión:** generación en CPU, con menos semillas, menos pasos para Man
  (30) y malla a 256³ para Man (D-I5-10). La comparación TripoSG/TripoSR es honesta, pero TripoSG está en desventaja.
- **Proyección:** depende de que la profundidad de la malla coincida con el perfil de la hoja. Donde no coincide quedan
  restos (bordes de pelo, franjas en ¾).
- **Silueta de perfil:** IoU 0,70–0,76 en todas las variantes. Las herramientas solo ven el frente, así que la
  profundidad del cuerpo y el pelo es inventada.
- **Perfil de Man hacia la izquierda** (D-I5-13): la primera pasada pintó la cara de Man en la nuca. Se detectó en las
  láminas a las 16:00; ahora el sentido se detecta por los zapatos y se rehicieron todas las variantes de Man.
- **Entrepierna de Man con piel:** el hueco entre las manos y el pantalón de la hoja se proyecta como piel sobre la
  malla, que no tiene hueco. Hay que retocarlo a mano.
- **Incidentes propios** (bitácora):
  - un `kill` dejó dos colas de TripoSG en paralelo ~5 min; corregido;
  - un `pgrep -f` se mató a sí mismo;
  - tres errores de orientación detectados en las láminas y corregidos (D-I5-11, D-I5-13).
- **Privacidad:** las mallas, texturas y láminas llevan el parecido de dos personas. Están en `tools/avatars/gen/`
  (`.gitignore`) y solo viajan en el paquete privado.

## 6. Preguntas para Claude

1. ¿Conviene un paso intermedio de **retopología + transferencia** (proyectar la variante TripoSG sobre la malla base
   MPFB, que ya tiene rig y manos) en lugar de riggear la malla generada?
2. Para la espalda y el ¾: ¿pedimos a la persona **vistas adicionales dibujadas** (espalda, ¾), o se acepta un relleno
   pintado a mano?
3. ¿Repetimos F2 con la GPU libre (3 semillas TripoSG por entrada, más cabezas) antes de decidir?

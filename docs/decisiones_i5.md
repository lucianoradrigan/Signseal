## I5 — Piloto comparativo de personajes 3D (2026-12-18)

### D-I5-01 — Herramientas fuera del repo, en el disco de datos (13:20)
`~/.local/gen3d` es un enlace a `/mnt/datos/gen3d`, fuera de `asl-datset`. Pesos y entornos ocupan unos 23 GB, y en `/`
quedaban 30 GB, así que en `/` se bajaría del mínimo de 10 GiB. Cada herramienta tiene su venv (uv, Python 3.11) y la
caché de uv también va en `/mnt/datos`.

### D-I5-02 — Sin RMBG: alfa de la hoja; Step1X-3D descartado (13:19)
- **RMBG (Bria):** tiene licencia no comercial. Las hojas ya traen canal alfa, que TripoSG acepta tal cual: el recorte
  se hace por alfa (umbral 128) y no hay modelo de fondo.
- **Step1X-3D:** el README pide 27–29 GB de VRAM y la GPU tiene 16 GB. Además, su textura depende de SDXL
  (OpenRAIL++), que no está en la lista permitida.

### D-I5-03 — Sin `nvcc`: marching cubes de skimage (13:25)
`diso` (decodificador "flash" de TripoSG) y `torchmcubes` (TripoSR) solo se compilan con CUDA. Se usan:

- el decodificador jerárquico propio de TripoSG, que usa skimage;
- un shim de `torchmcubes` sobre `skimage.measure.marching_cubes`, con el mismo orden de ejes.

Calidad equivalente; es más lento.

### D-I5-04 — GPU ocupada por un proceso ajeno → CPU (13:31)
`llama-server` (ollama, pid 1551918) lleva más de 3 h usando 6,9 GB y el 89–94 % de la GPU (muestreo de 20 s). Según
la regla ("un solo proceso de GPU a la vez; si hay procesos ajenos, esperar o CPU"), TripoSG y TripoSR corren en CPU.
Los renders de Blender también van en CPU (Cycles). TripoSG en CPU tarda ~40 s por paso (~35 min por resultado), así
que el número de semillas se ajusta al tiempo (ver bitácora). Si la GPU se libera, se pasa a GPU.

### D-I5-05 — Recortes de entrada con cortes fijos (13:30)
La detección automática del cuello falló con el pelo largo de Woman. Los cortes de cabeza y torso se miden a ojo sobre
una regla en % de la altura de cada hoja (`prep_inputs.py`, `CUTS`).

La cabeza se amplía a 1024 px con Lanczos, sin superresolución por IA. TripoSG no admite varias vistas: solo se usa la
vista frontal.

### D-I5-06 — Escala y alineación con la hoja (13:45)
**Escala.** Altura supuesta: Woman 1,65 m y Man 1,76 m. La hoja no da medidas absolutas: fija los píxeles por metro.

**Cámaras.** Son ortográficas y se construyen para que cada píxel del render sea el mismo píxel de la mitad
correspondiente de la hoja (frente en −Y; perfil en −X, con la cara a la derecha, como en la hoja). La métrica es el IoU
y el % de diferencia de área de las siluetas, sin ajustes manuales.

**Orientación.** Se elige automáticamente entre 4 giros sobre Z, por IoU de frente más perfil.

### D-I5-07 — Proyección de colores (13:50)
Cada téxel 2K toma color de la vista frontal y de la de perfil, con dos condiciones:

- **Peso** (orientación): cos² entre la normal y la dirección de la vista.
- **Visibilidad:** su profundidad se compara con el render de posición de esa vista, con tolerancia de 1 cm.

**Lado izquierdo.** El perfil de la hoja muestra el lado derecho de la persona. El izquierdo usa la misma hoja por
simetría (espejo).

**Contorno negro.** El borde de la silueta de la hoja no se proyecta (máscara erosionada 6 px). Los trazos interiores,
como ojos, gafas y costuras, sí: son "el dibujo de las hojas".

**Zonas sin vista** (espalda, bajo los brazos): media ponderada de los 8 téxeles visibles más cercanos en 3D. Después,
sangrado de islas para que no haya costuras al filtrar.

### D-I5-08 — Remallado y variante combinada (13:50)
**Remallado.**

- **Por vóxeles**, que cierra agujeros y deja la malla estanca: 3 mm en el cuerpo y 1,2 mm en la cabeza.
- **Decimado** a ≤ 40 k triángulos (cuerpo) y ≤ 20 k (cabeza).
- **Piezas sueltas:** se quitan las de menos del 0,5 % de los vértices.

**Variante combinada.** El cuerpo se corta en el cuello (Woman 18,5 % y Man 21,5 % de la altura desde la coronilla, con
la regla). La cabeza de alta resolución entra 2 cm por dentro.

**Sin soldar.** La costura queda para la fase de rig, que de todos modos retopologiza.

### D-I5-09 — Estilo y renders (13:55)
**Toon.** Misma fórmula que I4 (`comic.json`: rampa de 3 tonos sobre half-Lambert, rim), pero con la luz fija **en el
espacio de la cámara**, para que todas las vistas tengan la misma iluminación.

**Contorno.** Casco invertido: solidify con normales volteadas, de 2,2 mm en el cuerpo y 1,2 mm en la cabeza. Es negro
solo en las caras traseras (`Backfacing`, porque en Cycles no hay culling).

**Renders.** Cycles en CPU con fondo blanco.

**GLB.** Lleva PBR con la textura (PNG 2K, sin compresión), para cualquier visor. El toon vive en el `.blend`.

### D-I5-10 — TripoSG en CPU: 1 semilla y 30 pasos para las entradas restantes (14:27)
La primera corrida en CPU (Woman, cuerpo, semilla 0, 50 pasos) tardó 54 min de difusión, más la decodificación. Con la
GPU todavía ocupada por el proceso ajeno, las otras 3 entradas (Man cuerpo, Woman cabeza, Man cabeza) se corren con:

- 1 semilla cada una;
- **30 pasos** en vez de 50 (≈ 0,6× el tiempo; el muestreador de flujo de TripoSG suele converger antes).

Si la GPU se libera antes, la cola pasa sola a GPU con 50 pasos y 3 semillas. Todo queda registrado en
`tabla_variantes`.
Agregado (14:40): la decodificación de la primera corrida en CPU superó los 15 min, por la pasada densa a 256³
(16,7 M consultas al decodificador). En las siguientes, la pasada densa es a 128³ (`--dense 7`) y se refina hasta la
profundidad 9 (512³) solo cerca de la superficie, como hace TripoSG. La resolución final es la misma; el riesgo es
perder partes muy finas (dedos) en la pasada gruesa.
Agregado (15:08): la primera corrida en CPU llevaba ~45 min **solo decodificando** la malla a 512³: el remuestreo
cúbico de la rejilla a 512³ y las consultas cerca de la superficie, en CPU. Para las 3 restantes, en CPU, la malla
final es de 256³ (`--depth 8`, con la pasada densa a 128³): ≈ 6,5 mm por celda en el cuerpo y ≈ 1 mm en la cabeza. El
remallado posterior es de 3 mm y 1,2 mm, así que la pérdida se nota en dedos y en mechones finos, no en la silueta.

### D-I5-11 — Orientación por herramienta y prioridad del frente en la proyección (15:00)
**Orientación.** La búsqueda de orientación por silueta falló dos veces: una cabeza casi esférica y un cuerpo de Man
con el eje "arriba" mal podado. La convención de ejes es fija por herramienta, así que la da el primer cuerpo bien
alineado y se aplica a todas sus mallas (`rot_<herramienta>.json`):

- TripoSR: (x, y, z) → (z, −x, −y);
- TripoSG: identidad.

**Ubicación de las cabezas.** Las cabezas aisladas se ubican en el sistema del cuerpo:

- en x, por el centro de la cabeza en la hoja;
- en el perfil, por el punto más adelantado de la cara, porque las cabezas de TripoSR son relieves y el centro de su
  caja no es el centro de la cabeza.

**Proyección.**

- **Prioridad del frente:** peso ×8, porque es la vista de la que salió la geometría. Gana hasta unos 51° de
  inclinación y evita que el perfil de la hoja pinte rasgos (gafas, boca) desplazados sobre la cara.
- **Tolerancia de visibilidad:** 5 mm en las cabezas, para que la cara no se pinte también en la nuca de los relieves
  finos.
- **Normales:** se fuerzan hacia afuera.

### D-I5-12 — Alcance real de la generación (15:20)
Con la GPU ocupada todo el tiempo por el proceso ajeno, TripoSG solo pudo correr en CPU. Dio para 2 resultados:

- Woman cuerpo: 50 pasos, malla a 512³, 1 h 44 min;
- Man cuerpo: 30 pasos, malla a 256³.

No hubo cabezas TripoSG ni más semillas, así que tampoco hay variante combinada TripoSG.

TripoSR (CPU, ~3 min cada uno) cubrió las 12 entradas: 3 encuadres × cuerpo/cabeza × 2 personajes.

### D-I5-13 — Perfil de la hoja hacia la izquierda (Man) (16:02)
La hoja de Man tiene el perfil mirando a la izquierda. El sentido se detecta por los zapatos (las punteras sobresalen
hacia adelante) y queda en `inputs.json` (`perfil_mira`).

- **Limpieza y proyección:** la mitad de perfil se espeja internamente, para trabajar siempre con la cara a la derecha.
- **Renders de perfil:** salen del mismo lado que la hoja (+X), para compararlos sin espejar el dibujo.

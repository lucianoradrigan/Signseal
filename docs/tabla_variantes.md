# Tabla de variantes I5

Silueta: IoU de la variante frente a la hoja, con la misma escala y en ortográfica, y diferencia de área en % del área de la hoja. En las variantes de cabeza solo cuenta la zona de la cabeza.
Notas 1–5 propias, mirando las láminas: cara, pelo y ropa.
Tiempos en CPU: la GPU estaba ocupada por un proceso ajeno (D-I5-04); por eso la VRAM no aplica.

## Woman

| Variante | Herramienta | Tipo | Color | Origen | IoU frente | IoU perfil | Dif. frente % | Dif. perfil % | Triángulos | Tiempo gen. (s) | VRAM | GLB MB | Cara | Pelo | Ropa | Motivo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `woman_sg_body_s0_proj` | TripoSG | body | proyectado | woman_body_s0 | 0.93 | 0.70 | 7.0 | 38.7 | 39.796 | 6215.9 | CPU | 3.45 | 4 | 4 | 4 | La mejor: volumen real de pelo ondulado y perfil con nariz y mentón; de frente reproduce el dibujo. Defectos: ¾ con algo de mezcla en la mejilla, espalda rellenada (franjas corridas), manos en mitón |
| `woman_sr_body_fr75_own` | TripoSR | body | propio | woman_body_fr75 | 0.95 | 0.71 | 5.6 | 33.0 | 39.799 | 213.2 | CPU | 1.45 | 1 | 2 | 2 | Color propio de TripoSR: borroso y lavado, sin rasgos; solo sirve como línea base |
| `woman_sr_body_fr75_proj` | TripoSR | body | proyectado | woman_body_fr75 | 0.95 | 0.71 | 5.6 | 33.0 | 39.799 | 213.2 | CPU | 4.1 | 3 | 2 | 4 | De frente muy fiel (IoU 0,95), pero la forma es casi un relieve: la cabeza es plana de perfil y el pelo es un casco; en ¾ se ve la cara estirada |
| `woman_sr_body_fr85_own` | TripoSR | body | propio | woman_body_fr85 | 0.94 | 0.67 | 6.3 | 39.8 | 39.798 | 172.7 | CPU | 1.6 | 1 | 2 | 2 | Igual que fr75_own |
| `woman_sr_body_fr85_proj` | TripoSR | body | proyectado | woman_body_fr85 | 0.94 | 0.67 | 6.3 | 39.8 | 39.798 | 172.7 | CPU | 4.23 | 3 | 2 | 4 | Igual que fr75, con la silueta algo peor |
| `woman_sr_combinada_proj` | TripoSR | combinada | proyectado | woman_body_fr75, woman_head_fr85 | 0.94 | 0.73 | 6.1 | 31.0 | 49.666 | 515.4 | CPU | 6.38 | 3 | 2 | 4 | Cuerpo fr75 + cabeza fr85: mejora la cara de frente (IoU 0,95), pero se ve la unión y el perfil sigue plano |
| `woman_sr_head_fr85_own` | TripoSR | head | propio | woman_head_fr85 | 0.90 | 0.83 | 9.9 | 17.9 | 19.900 | 302.2 | CPU | 0.86 | 2 | 2 | — | Color propio: rasgos borrosos |
| `woman_sr_head_fr85_proj` | TripoSR | head | proyectado | woman_head_fr85 | 0.90 | 0.83 | 9.9 | 17.9 | 19.900 | 302.2 | CPU | 2.63 | 4 | 3 | — | Cabeza aislada: de frente casi idéntica a la hoja; de perfil y de espalda se nota que es un relieve |
| `woman_sr_head_fr95_own` | TripoSR | head | propio | woman_head_fr95 | 0.94 | 0.72 | 6.4 | 30.9 | 19.899 | 256.2 | CPU | 0.86 | 2 | 2 | — | Color propio: rasgos borrosos |
| `woman_sr_head_fr95_proj` | TripoSR | head | proyectado | woman_head_fr95 | 0.94 | 0.72 | 6.4 | 30.9 | 19.899 | 256.2 | CPU | 2.61 | 3 | 3 | — | Como fr85, con más relleno incorrecto en ¾ |

## Man

| Variante | Herramienta | Tipo | Color | Origen | IoU frente | IoU perfil | Dif. frente % | Dif. perfil % | Triángulos | Tiempo gen. (s) | VRAM | GLB MB | Cara | Pelo | Ropa | Motivo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `man_sg_body_s0_proj` | TripoSG | body | proyectado | man_body_s0 | 0.93 | 0.78 | 6.9 | 25.7 | 39.800 | 1930.1 | CPU | 3.61 | 4 | 4 | 4 | La mejor de Man: volumen de rizos, gafas y barba en frente, ¾ y perfil (tras corregir el perfil hacia la izquierda, D-I5-13); espalda creíble. Defectos: piel proyectada en la entrepierna (hueco de manos en la hoja), ¾ con la montura de las gafas duplicada, manos en mitón |
| `man_sr_body_fr75_own` | TripoSR | body | propio | man_body_fr75 | 0.96 | 0.71 | 4.5 | 32.8 | 39.800 | 236.6 | CPU | 1.34 | 1 | 2 | 2 | Color propio: borroso |
| `man_sr_body_fr75_proj` | TripoSR | body | proyectado | man_body_fr75 | 0.96 | 0.71 | 4.5 | 32.8 | 39.800 | 236.6 | CPU | 3.61 | 3 | 2 | 4 | Igual que fr85, silueta algo peor |
| `man_sr_body_fr85_own` | TripoSR | body | propio | man_body_fr85 | 0.93 | 0.83 | 7.3 | 18.1 | 39.799 | 260.2 | CPU | 1.41 | 1 | 2 | 2 | Color propio: borroso |
| `man_sr_body_fr85_proj` | TripoSR | body | proyectado | man_body_fr85 | 0.93 | 0.83 | 7.3 | 18.1 | 39.799 | 260.2 | CPU | 3.82 | 3 | 2 | 4 | Camisa, bolsillo y pantalón bien; cara reconocible de frente pero blanda y algo estirada; pelo sin volumen real; perfil plano detrás de la cara |
| `man_sr_combinada_proj` | TripoSR | combinada | proyectado | man_body_fr85, man_head_fr95 | 0.93 | 0.78 | 7.3 | 24.2 | 49.553 | 1265.3 | CPU | 5.84 | 2 | 2 | 4 | La cabeza-relieve no tapa la cabeza del cuerpo: en ¾ y perfil se ven dos piezas |
| `man_sr_head_fr85_own` | TripoSR | head | propio | man_head_fr85 | 0.97 | 0.55 | 3.0 | 48.0 | 19.898 | 462.6 | CPU | 0.86 | 2 | 2 | — | Color propio: borroso |
| `man_sr_head_fr85_proj` | TripoSR | head | proyectado | man_head_fr85 | 0.97 | 0.55 | 3.0 | 48.0 | 19.898 | 462.6 | CPU | 2.55 | 3 | 3 | — | Como fr95, silueta algo peor |
| `man_sr_head_fr95_own` | TripoSR | head | propio | man_head_fr95 | 0.94 | 0.60 | 6.7 | 45.8 | 19.900 | 1005.1 | CPU | 0.81 | 2 | 2 | — | Color propio: gafas y barba apenas visibles |
| `man_sr_head_fr95_proj` | TripoSR | head | proyectado | man_head_fr95 | 0.94 | 0.60 | 6.7 | 45.8 | 19.900 | 1005.1 | CPU | 2.42 | 4 | 3 | — | Cabeza aislada: gafas, barba y rizos nítidos de frente; relieve de perfil; la nuca se rellena con colores de la barba |

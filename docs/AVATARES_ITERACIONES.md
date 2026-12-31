# Avatares de realismo: iteraciones (2026-12-31)

Rama `avatares-realismo`. Criterios en D-I8-72. Una línea por cambio: hora, defecto, causa, qué se hizo y si se quedó.

| N.º | Hora | Defecto | Causa | Cambio | Resultado |
|---|---|---|---|---|---|
| 1 | 14:23 | Costados de la ropa borrosos o con franjas lisas, en los dos | La textura solo se pintó de frente y de espalda; lo demás era un promedio | El tejido se dobla hacia el costado y se cierra en una costura (`costados`) | Se queda: cuadros y bandas seguidos a 45° |
| 2 | 14:26 | Man: raya de gafas en la mejilla y cejas dobles | Las gafas y las cejas de la foto estaban pintadas también en la piel | Esos trazos pasan a piel; la montura, toda del mismo negro (`cara`) | Se queda |
| 3 | 14:27 | Man: tira oscura flotando en la nuca | Resto del cuello de la camisa vieja, unido a la cabeza | La tira se mete bajo el cuello y toma color de piel (`nuca`). Quitarla dejaba huecos (D-I8-67) | Se queda; por detrás aún se nota un borde |
| 4 | 14:28 | Woman: mechones en serrucho y picos en el escote | La malla acababa ahí en un borde abierto | El borde entra en el pelo y en el cuello (`pelo`); 19 agujeros cerrados (`huecos`) | Se queda |
| 5 | 14:29 | Woman: escalón y corte en el hombro | Un pliegue de la manga metido bajo el hombro, y pesos que saltaban del tronco al brazo | Superficie redonda, pesos graduales y pliegue del derecho (`hombros`) | Se queda. Banco completo con los pasos 1 a 5: nada empieza a fallar y dejan de fallar 3 medidas |
| 6 | 14:36–14:41 | Man recorre menos que el video sobre el pecho (0,89) | Su mentón queda a 0,20 anchos de hombro sobre los hombros y el de quien seña, a 0,27: el tramo pecho–mentón se encoge | Bajar la referencia del vientre | **Se revierte**: el recorrido sube, pero la mano cambia de zona y se separan manos que se tocan (más de 100 fallas nuevas) |
| 7 | 14:42–15:01 | El mismo | El mismo | Devolver solo lo perdido alrededor de la altura media, igual para las dos manos si van juntas (`trunkTravel`) | Se queda. Dejan de fallar 7 palabras de Man en recorrido |
| 8 | 14:53–15:01 | Mano hundida en la ropa | El controlador la ponía delante de la ropa solo en algunas palabras | En todas, salvo si las manos van juntas | Se queda. 12 palabras menos con la mano metida en el cuerpo |
| 9 | 15:06 | La mano parece pegada al fondo | Ninguna luz daba sombra; y la principal viene tan de frente que la escondía detrás de la mano | Casi toda la luz principal pasa a una más alta con sombra suave (VSM) y baja el relleno. Las manos no reciben sombra | Se queda. PCF, descartado: deja un punteado |
| 10 | 15:06 | Ropa borrosa vista de lado | Texturas sin filtro anisótropo | 8 niveles | Se queda |
| 11 | 15:10 | Man: montura con manchas de piel y parte de la frente pintada de negro (esto último, por la iteración 2) | Un lado de la montura comparte textura con la piel de detrás | La montura se separa por profundidad y toma su color de un punto; la piel, de una superficie suave ajustada | Se queda |
| 12 | 15:12 | Woman: línea clara a lo largo de la manga (por la iteración 1) | Triángulos del puño, muy estirados en la textura, pintaban una banda encima | No pintan; las tiras de costura toman el color del tejido de al lado | Se queda |

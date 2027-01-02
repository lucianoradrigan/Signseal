# `_r3`, `_r4` y `_r4b` en todo el diccionario (D-I8-87)

Medido el 2027-01-02. Las tres columnas son `_r3`, `_r4` y `_r4b`: 2 021 palabras con cada avatar. Las unidades son milímetros de una parte dentro de otra, cuadros de la seña o grados, según la línea.

Debajo de la tabla están **todas** las palabras que empeoran, por poco que sea: más de 0,1 mm, un cuadro o medio grado. En las listas, `w` es Woman y `m` es Man, y los dos últimos números son antes y después.

```text
combinaciones [4042, 4042, 4042] [4042, 4042, 4042]
woman 2021
  una parte entra más de 5 mm                             160        84        89
  … más de 20 mm                                          101        28        31
  … más de 40 mm                                           16         4         5
  suma de lo que entra (mm)                              4335      1553      1750
  el orden cambia dentro del cruce                         96        90        91
  falta una mano                                           80        78        78
  falta un antebrazo                                       13        13        13
  se ve el revés de la manga                              172        10        10
  visibles: brazo                                           6         4         4
  visibles: otra_mano                                      37        37        37
  visibles: tronco                                          9         9         9
  visibles: cabeza                                          0         0         0
  visibles: dedo_propio                                   237       237       237
  visibles: dedo_tapado                                    35        33        34
  visibles: fuera                                           0         0         0
  visibles: hueco_tronco                                 2019      2019      2018
  visibles: hueco_cabeza                                 1250      1246      1246
  visibles: hueco_brazo                                   190        13        13
  visibles: hueco_manga                                     0         0         0
man 2021
  una parte entra más de 5 mm                             186       119       128
  … más de 20 mm                                          133        48        52
  … más de 40 mm                                           60        12        16
  suma de lo que entra (mm)                              5662      2410      2596
  el orden cambia dentro del cruce                        142       141       139
  falta una mano                                           91        83        83
  falta un antebrazo                                       17        17        16
  se ve el revés de la manga                                7         7         7
  visibles: brazo                                           7         4         4
  visibles: otra_mano                                      48        46        46
  visibles: tronco                                          1         1         1
  visibles: cabeza                                          0         0         0
  visibles: dedo_propio                                   223       223       223
  visibles: dedo_tapado                                    41        35        35
  visibles: fuera                                          32        32        32
  visibles: hueco_tronco                                   21        21        21
  visibles: hueco_cabeza                                 1380      1380      1380
  visibles: hueco_brazo                                    13        13        13
  visibles: hueco_manga                                     0         0         0
woman tirón del codo de más de 25°                        153       153       153
woman tirón, suma de grados                             25500     25503     25498
man tirón del codo de más de 25°                          135       137       136
man tirón, suma de grados                               24088     24096     24091
fidelidad: palabra-avatar con alguna falla                924       924       924
fidelidad: letra-avatar con alguna falla                    0         0         0
fidelidad: empiezan a fallar en algo frente a _r3: []
   y pasan de 0 fallas a alguna: []
fidelidad: empiezan a fallar en algo frente a _r4: []
   y pasan de 0 fallas a alguna: []

entra más que en _r3 (> 0,1 mm): 1; más de 3 mm: 0; más de 10: 0
   penalty w 116.9→119.9
más cambios de orden que en _r3: 9 [('university', 'm', 0, 1), ('liberty', 'w', 1, 2), ('rock', 'm', 1, 2), ('scarf', 'w', 4, 6), ('mainstream', 'w', 1, 3), ('penalty', 'm', 5, 7), ('butterfly', 'm', 2, 4), ('honest', 'w', 2, 3), ('sleigh', 'm', 5, 7)]
orden invertido frente a _r3: 1 [('eat breakfast', 'm', [-1, -1], [1, -1])]
falta una parte y en _r3 no: []
más revés que en _r3: 22 [('lion', 'w', 2, 5), ('alarm', 'w', 0, 1), ('sheep', 'w', 0, 1), ('sheep', 'm', 0, 1), ('sloth', 'w', 0, 1), ('beach', 'w', 0, 1), ('rock', 'm', 0, 1), ('squirrel', 'm', 0, 1), ('algebra', 'm', 0, 1), ('alligator', 'w', 0, 2), ('bones', 'w', 0, 1), ('cap', 'w', 40, 41), ('ornament', 'w', 0, 4), ('ornament', 'm', 0, 1), ('sanitize', 'm', 0, 1), ('seal', 'w', 0, 1), ('bangs', 'w', 4, 10), ('hedgehog', 'm', 0, 1), ('jungle', 'w', 0, 1), ('sailing', 'w', 0, 1), ('sailing', 'm', 0, 1), ('shepherd', 'w', 0, 1)]
visibles peor que en _r3 (1 cuadro o más): 54 [('lion', 'w', 'hueco_brazo', 4, 6), ('shave', 'w', 'hueco_tronco', 18, 19), ('alarm', 'w', 'hueco_manga', 0, 1), ('bow tie', 'w', 'hueco_tronco', 36, 37), ('bow tie', 'w', 'brazo', 1, 2), ('bow tie', 'm', 'brazo', 2, 3), ('columbus day', 'w', 'dedo_tapado', 10, 14), ('fathers day', 'm', 'dedo_tapado', 2, 4), ('gloves', 'w', 'otra_mano', 0, 1), ('horseback riding', 'w', 'hueco_tronco', 51, 52), ('money', 'w', 'otra_mano', 1, 2), ('sheep', 'w', 'hueco_manga', 0, 1), ('sheep', 'm', 'hueco_manga', 0, 2), ('weekend', 'm', 'hueco_manga', 0, 1), ('dragonfly', 'w', 'hueco_tronco', 15, 16), ('dragonfly', 'm', 'otra_mano', 7, 8), ('english', 'w', 'otra_mano', 0, 3), ('english', 'm', 'hueco_cabeza', 6, 7), ('english', 'm', 'otra_mano', 0, 1), ('flag day', 'w', 'hueco_tronco', 67, 68), ('graduate', 'w', 'otra_mano', 1, 2), ('jesus', 'w', 'hueco_tronco', 37, 38), ('music', 'm', 'otra_mano', 9, 10), ('scarf', 'w', 'hueco_tronco', 38, 39), ('rock', 'm', 'hueco_manga', 0, 1), ('squirrel', 'm', 'hueco_manga', 0, 1), ('alligator', 'w', 'hueco_manga', 0, 2), ('algebra', 'm', 'hueco_manga', 0, 1), ('bones', 'w', 'hueco_manga', 0, 1), ('fall', 'w', 'hueco_tronco', 28, 30), ('homework', 'w', 'hueco_tronco', 48, 49), ('labor day', 'w', 'otra_mano', 6, 7), ('ornament', 'm', 'hueco_manga', 0, 1), ('sanitize', 'm', 'hueco_manga', 0, 1), ('shoot', 'm', 'hueco_brazo', 0, 1), ('seal', 'w', 'hueco_manga', 0, 1), ('temperature', 'w', 'hueco_tronco', 31, 32), ('trash', 'w', 'dedo_tapado', 5, 6), ('veterans day', 'm', 'dedo_tapado', 1, 2), ('whale', 'w', 'dedo_propio', 21, 23), ('whale', 'w', 'dedo_tapado', 5, 7), ('whale', 'm', 'dedo_propio', 21, 22), ('butterfly', 'w', 'dedo_tapado', 1, 2), ('pipe', 'w', 'hueco_tronco', 14, 15), ('danger', 'w', 'hueco_tronco', 81, 82), ('equality', 'w', 'hueco_tronco', 35, 36), ('every night', 'w', 'otra_mano', 1, 2), ('hedgehog', 'm', 'hueco_manga', 0, 1), ('jungle', 'w', 'hueco_brazo', 0, 6), ('sailing', 'w', 'hueco_manga', 0, 1), ('sailing', 'm', 'hueco_manga', 0, 1), ('shepherd', 'w', 'hueco_manga', 0, 1), ('sleigh', 'w', 'hueco_tronco', 54, 55), ('stage', 'm', 'dedo_tapado', 5, 6)]
más tirón que en _r3 (> 0,5°): 3 [(0.9, 'rescue', 'm', 16, 17), (0.8, 'sleigh', 'm', 17, 18), (0.8, 'hedgehog', 'w', 9, 10)]

entra más que en _r4 (> 0,1 mm): 120; más de 3 mm: 45; más de 10: 8
   sunset w 0→32.9 · breakfast w 0→27.3 · artichoke m 21.9→44.3 · penalty m 11.7→32.1 · pencil box w 0→14.1 · poison m 31.6→42.8 · therapy m 0.5→11.4 · mop w 0→10.8 · hedgehog w 33.6→42.3 · sunscreen m 14.6→22.7 · scarf m 10→17.9 · character m 0.5→8 · holy spirit m 0→7.3 · daughter m 5.6→12.3 · sunscreen w 14.7→21.3 · bow tie w 1.7→8.1 · crib m 0.7→6.7 · pancake w 23.2→29 · coast guard w 0→5.7 · every night w 11.9→17.4 · congratulations m 1.1→6.2 · passover w 26.3→31.2 · babysitter m 18.8→23.7 · liberty w 22.6→27.4 · love m 30.5→35.2 · fall m 7.2→11.6 · stickers m 12.5→16.7 · ornament m 9.1→13.3 · days w 0→4.2 · geometry w 8.2→12.3 · beach volleyball m 12.6→16.7 · sheep m 22.1→26.1 · sailing m 7.5→11.5 · free m 5→9 · shepherd m 10.2→14.1 · sky m 6.5→10.3 · calculus w 4.2→7.9 · clipboard m 5.1→8.7 · physical therapist w 0→3.5 · bandit w 20.3→23.8 · liberty m 21.9→25.3 · bones w 9.9→13.3 · earn m 0.9→4.2 · helpful w 13.1→16.3 · free w 7.4→10.6 · safe w 10.4→13.4 · peace m 2.1→5.1 · eat breakfast w 26.7→29.5 · bruise m 37.6→40.4 · holy m 2.4→5.1 · fall w 3.8→6.5 · defense m 11→13.7 · seal m 28.5→31.1 · long hair m 16.3→18.9 · bobsledding w 17.3→19.9 · sheep w 8→10.5 · algebra w 2→4.5 · sunset m 38.2→40.6 · hedgehog m 38.5→40.9 · greasy m 23.1→25.5 · therapy w 1.4→3.7 · veterans day m 19.9→22.1 · minute w 2.7→4.9 · every morning w 23.6→25.7 · crocodile w 6.7→8.8 · worse m 35.5→37.5 · son w 8.4→10.4 · graduate m 9.7→11.7 · daughter w 8.5→10.5 · skeleton w 15.7→17.6 · believe m 6.4→8.3 · presidents day m 7.4→9.2 · affection m 20.6→22.4 · sailing w 16.6→18.3 · bracelet w 9.6→11.3 · machine cl m 27.9→29.5 · hug m 13.9→15.5 · bat m 33.9→35.5 · trigonometry w 30→31.5 · national guard w 15.6→17 · bones m 31.3→32.7 · austria m 3.7→5.1 · scarf w 21.7→23 · love w 7.6→8.9 · pancake m 33.6→34.8 · business w 41→42.2 · bandit m 32.5→33.7 · danger m 0→1 · bracelet m 15.7→16.7 · ornament w 24→24.9 · jewelry w 31.1→32 · dragonfly w 29.3→30.2 · stickers w 10→10.8 · ornaments m 5.6→6.4 · honest m 10→10.8 · gloves w 27.4→28.2 · bow tie m 9.3→10.1 · worse w 4.1→4.8 · helpful m 1.5→2.2 · debit card w 29.1→29.8 · baby w 16.5→17.2 · sea turtle m 5.2→5.8 · labor day w 27→27.6 · honest w 8.8→9.4 · believe w 5.4→6 · oversleep w 41.6→42.1 · holy w 3→3.5 · every night m 43→43.5 · coast guard m 0→0.5 · butterfly w 5.3→5.8 · baby m 18.2→18.7 · win w 27.8→28.2 · season w 0.7→1.1 · every morning m 23→23.4 · whale w 37→37.3 · whale m 40.4→40.7 · hospital m 6.7→7 · crocodile m 5.8→6 · crib w 29.6→29.8 · rest w 10.2→10.3
más cambios de orden que en _r4: 8 [('breakfast', 'w', 0, 2), ('sunset', 'w', 0, 2), ('eat breakfast', 'm', 2, 4), ('flag day', 'm', 0, 2), ('scarf', 'm', 4, 5), ('penalty', 'm', 3, 7), ('machine cl', 'w', 0, 1), ('hedgehog', 'w', 0, 1)]
orden invertido frente a _r4: 4 [('daughter', 'w', [1, 1], [1, -1]), ('daughter', 'm', [1, 1], [1, -1]), ('flag day', 'm', [-1, 1, -1], [-1, -1, -1]), ('penalty', 'w', [1, -1, -1, -1, -1], [1, -1, -1, -1, 1])]
falta una parte y en _r4 no: []
más revés que en _r4: 10 [('alarm', 'w', 0, 1), ('sheep', 'w', 0, 1), ('sheep', 'm', 0, 1), ('beach', 'w', 0, 1), ('alligator', 'w', 0, 2), ('bones', 'w', 0, 1), ('hedgehog', 'm', 0, 1), ('sailing', 'w', 0, 1), ('sailing', 'm', 0, 1), ('shepherd', 'w', 0, 1)]
visibles peor que en _r4 (1 cuadro o más): 25 [('sunset', 'w', 'hueco_tronco', 20, 22), ('sunset', 'w', 'brazo', 3, 5), ('bow tie', 'w', 'tronco', 1, 2), ('math', 'm', 'otra_mano', 10, 11), ('money', 'w', 'otra_mano', 1, 2), ('sheep', 'w', 'hueco_manga', 0, 1), ('sheep', 'm', 'hueco_manga', 0, 2), ('weekend', 'm', 'hueco_manga', 0, 1), ('babysitter', 'm', 'dedo_tapado', 3, 4), ('graduate', 'w', 'otra_mano', 1, 2), ('national guard', 'w', 'brazo', 0, 3), ('alligator', 'w', 'hueco_manga', 0, 2), ('bones', 'w', 'hueco_manga', 0, 1), ('earn', 'w', 'otra_mano', 1, 2), ('labor day', 'w', 'brazo', 1, 2), ('ornament', 'm', 'hueco_manga', 0, 1), ('penalty', 'w', 'dedo_tapado', 0, 1), ('shoot', 'm', 'hueco_brazo', 0, 1), ('whale', 'm', 'dedo_propio', 21, 22), ('days', 'w', 'hueco_tronco', 25, 26), ('hedgehog', 'w', 'dedo_tapado', 9, 10), ('hedgehog', 'm', 'hueco_manga', 0, 1), ('sailing', 'w', 'hueco_manga', 0, 1), ('sailing', 'm', 'hueco_manga', 0, 1), ('shepherd', 'w', 'hueco_manga', 0, 1)]
más tirón que en _r4 (> 0,5°): 2 [(2.2, 'right', 'w', 12, 14), (0.9, 'hug', 'w', 5, 5)]
```

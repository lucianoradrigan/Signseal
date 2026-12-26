# Pendientes para la persona

Decisiones tomadas para no detener el trabajo. Si no dices nada, quedan así.

| # | Qué se eligió | Por qué | Cómo cambiarlo |
|---|---|---|---|
| P-ML-01 | El límite de 7 s vale hasta que la letra sale bien. Si ya la estás sosteniendo, puedes terminar | Si no, una letra correcta a los 6,9 s contaría como fallo | `machines/session.ts`: en `attempting`, dejar `after: { limit: "miss" }` |
| P-ML-02 | Para repetir una letra sin bajar la mano, basta moverla 0,25 palmas (unos 2,5 cm) | Es lo que se mueve el avatar en las letras dobles. Falta probarlo con manos reales | `lib/hold.ts`: `SHIFT` |
| P-ML-03 | Tu tiempo es el de la primera vez que la letra salió bien, aunque la perdieras y la repitieras | Es lo que pide el documento, y lo que ya hace Letter speed | `machines/session.ts`: en la acción `time`, guardar el de cada `HOLD` en vez del primero |
| P-ML-04 | Posición inicial del recuadro en Laptop, Webcam y Mobile | Calculada, sin probar con una cámara real. Revisa el punto 2 de §9 | `lib/roi.ts`: `PRESETS` |
| P-ML-05 | "Low accuracy" se ve en coral, no en rojo | El documento deja el rojo solo para errores y borrar datos | `components/SignPlayer.tsx`: `tone="coral"` → `tone="rose"` en `fidelity-low` |
| P-ML-06 | La pestaña, la vista y la velocidad elegidas ya no van llenas de violeta: fondo claro y borde | Así lo lleno es solo la acción principal | `components/ui/button.tsx`: `CHOSEN` |
| P-ML-07 | El botón "Start camera" dice "Start practice" | La cámara ya está encendida cuando aparece (H15) | `i18n/en.ts`: `practice.start` |
| P-ML-08 | Con la mano izquierda, la letra tapa parte del recuadro y de tu mano | El documento fija la letra abajo a la izquierda para todos. Mírala en el punto 14 de §9. Recomiendo cambiarlo: desde M05 la otra esquina está libre | `components/CameraStage.tsx`: en `StageItem`, `left-2` y `@md:left-3` → `right-2` y `@md:right-3`, solo si `dominantHand` es `left` |
| P-ML-09 | Si tu mano se ve fuera del recuadro, dice "Your hand is outside the box" | El texto del documento era el mismo que cuando no se ve ninguna mano | `components/CameraStage.tsx`: en `StatePill`, quitar `s.outside ? "outside" :` |
| P-ML-10 | La prueba guiada también usa el recuadro, salvo en "Other hand" | Así prueba lo mismo que se practica | `components/LetterPracticeView.tsx`, `routes/PracticeSpeed.tsx` y `routes/PracticeSpell.tsx`: el primer valor de `useHandBox` en `false` cuando no hay `avatar` |
| P-ML-11 | En Practice words, ajustar el recuadro empieza la palabra de nuevo | Provisional: M08 cambia esa pantalla | `routes/PracticeSpell.tsx`: `useHandBox` |
| P-ML-12 | "You're well framed" ya no es verde en ninguna pantalla | El verde queda solo para el acierto (H2) | `components/CameraStage.tsx`: en `FramingStage`, `bg-neutral-100 text-ink` → `bg-success-bg text-success-ink` |
| P-ML-13 | "Adjust box" está debajo de la cámara, no encima; en el celular es solo un ícono | Encima pisaba la esquina del recuadro | `components/CameraStage.tsx`: devolver el botón `adjust-box` al escenario, con `absolute bottom-3 right-3` |
| P-ML-14 | Letter speed, Practice words y Word practice muestran también la mano de cerca | Las vistas Front, Side, Palm, Back y Top son de ese recuadro. En un equipo sin tarjeta gráfica le quita cuadros a la cámara | Quitar `zoom` de `LetterAvatar` en `routes/PracticeSpeed.tsx` y `PracticeSpell.tsx`, y `handZoom` de `SignPlayer` en `PracticeWords.tsx` |
| P-ML-15 | Woman / Man está dentro de "More controls" en la práctica | El documento dice qué queda a la vista, y no lo incluye | `components/SignPlayer.tsx`: en `header`, `{!practice && signer}` → `{signer}`, y quitarlo de `player-more` |
| P-ML-16 | Hay un botón "Pause"; al seguir, la misma letra empieza de nuevo | El documento pide pausa en la barra. En Practice letters también pausan la mano abierta y la barra espaciadora | Quitar el botón `pause` en `components/LetterSession.tsx` y `routes/PracticeWords.tsx` |
| P-ML-17 | La letra no se ve durante la cuenta 3-2-1, salvo la que elegiste con "Practice this letter" | Si se viera antes, tu tiempo no mediría cuánto tardas en recordarla | `components/LetterSession.tsx`: en `shown`, cambiar `ctx.known` por `true` |
| P-ML-18 | Si llegas con una letra elegida, "Practice again" empieza otra vez por ella | Es la que querías practicar | `components/LetterSession.tsx`: en `items`, usar `sessionLetters(length)` cuando `again` |
| P-ML-19 | Por qué falló una letra se lee 1,5 s, al pausar y en el resumen; ya no se queda hasta tocar "Next" | La sesión avanza sola | `machines/session.ts`: `missMs`, para que dure más |
| P-ML-20 | "End session" aparece solo en la pausa y lleva al resumen | Mientras practicas, un solo botón: "Pause" | `components/LetterSession.tsx`: quitar el botón `end` |
| P-ML-21 | Al terminar, el marcador ("7/10") también se ve sobre la cámara | De lejos no se lee la tarjeta | `components/LetterSession.tsx`: en `item`, quitar `score ? …` |
| P-ML-22 | Si la cámara se desconecta, la sesión se pausa y aparece un aviso, en todas las pantallas con cámara | Antes se quedaba buscando tu mano | `lib/useRuntime.ts`: quitar `camera-lost` y `muted` |
| P-ML-23 | En el celular, el letrero de la cámara dice "Show an open hand to continue", sin "Paused.", y "Not this time.", sin "Next one coming up" | En dos líneas pisaba el recuadro. El ícono y el borde ya dicen que está en pausa | `components/CameraStage.tsx`: en `StatePill`, quitar `@max-md:sr-only` |
| P-ML-24 | En Letter speed, el límite por letra baja de 15 a 7 s, y tu letra ya no se ve antes de que empiece su tiempo | Es el límite de §4 y la misma máquina que Practice letters | `components/LetterSession.tsx`: en `MODES.speed`, `options: { retryMissed: false, limitMs: 15000 }` |
| P-ML-25 | Letter speed sigue siendo de 5 letras, y las falladas no vuelven al final | Es una carrera corta, como hasta ahora | El mismo lugar: `length`, y quitar `retryMissed: false` |
| P-ML-26 | Si ya conocías la letra (la elegiste con "Practice this letter" o la cortó una pausa), cuenta como acierto, pero dice "Not compared" y no puede ser mejor marca | Ese tiempo no incluye reconocerla | `components/LetterSession.tsx`: en `time`, `r.known ? null : …` → solo el tiempo |
| P-ML-27 | "Delete all progress" borra también los tiempos y las mejores marcas de Letter speed; "Reset local data", los tiempos | El documento lo pide para los tiempos. Las marcas se ven en esa misma página, y quedarían ahí después de borrar todo | `routes/Progress.tsx`: en `deleteAll`, quitar `speedBest: {}` |
| P-ML-28 | "0.4 s faster than usual" va en la barra, no sobre la cámara: a 2 m no se lee, pero queda ahí hasta el resultado siguiente | Lo verde dura 0,7 s, y otra línea en el letrero pisaba el recuadro en el celular. En el celular dice solo "0.4 s faster" | `components/LetterSession.tsx`: `Versus` |

Las rutas son relativas a `apps/web/src/`.

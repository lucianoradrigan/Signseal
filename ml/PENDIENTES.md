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
| P-ML-10 | La prueba guiada también usa el recuadro, salvo en "Other hand" | Así prueba lo mismo que se practica | `routes/PracticeLetters.tsx`, `PracticeSpeed.tsx` y `PracticeSpell.tsx`: el primer valor de `useHandBox` en `false` cuando no hay `avatar` |
| P-ML-11 | En Practice words, ajustar el recuadro empieza la palabra de nuevo | Provisional: M08 cambia esa pantalla | `routes/PracticeSpell.tsx`: `useHandBox` |
| P-ML-12 | "You're well framed" ya no es verde en ninguna pantalla | El verde queda solo para el acierto (H2) | `components/CameraStage.tsx`: en `FramingStage`, `bg-neutral-100 text-ink` → `bg-success-bg text-success-ink` |
| P-ML-13 | "Adjust box" está debajo de la cámara, no encima; en el celular es solo un ícono | Encima pisaba la esquina del recuadro | `components/CameraStage.tsx`: devolver el botón `adjust-box` al escenario, con `absolute bottom-3 right-3` |
| P-ML-14 | Letter speed, Practice words y Word practice muestran también la mano de cerca | Las vistas Front, Side, Palm, Back y Top son de ese recuadro. En un equipo sin tarjeta gráfica le quita cuadros a la cámara | Quitar `zoom` de `LetterAvatar` en `routes/PracticeSpeed.tsx` y `PracticeSpell.tsx`, y `handZoom` de `SignPlayer` en `PracticeWords.tsx` |
| P-ML-15 | Woman / Man está dentro de "More controls" en la práctica | El documento dice qué queda a la vista, y no lo incluye | `components/SignPlayer.tsx`: en `header`, `{!practice && signer}` → `{signer}`, y quitarlo de `player-more` |
| P-ML-16 | Hay un botón "Pause"; al seguir, la misma letra empieza de nuevo | El documento pide pausa en la barra. M06 la amplía con la mano y la barra espaciadora | Quitar el botón `pause` en `routes/Practice*.tsx` |

Las rutas son relativas a `apps/web/src/`.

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
| P-ML-08 | Con la mano izquierda, la letra tapa parte del recuadro y de tu mano | El documento fija la letra abajo a la izquierda para todos. Mírala en el punto 14 de §9 | `components/CameraStage.tsx`: en la caja de `target-letter`, `left-3` → `right-3`; en el botón `adjust-box`, `right-3` → `left-3`, solo si `dominantHand` es `left` |
| P-ML-09 | Si tu mano se ve fuera del recuadro, dice "Your hand is outside the box" | El texto del documento era el mismo que cuando no se ve ninguna mano | `components/CameraStage.tsx`: en `StatePill`, quitar `s.outside ? "outside" :` |
| P-ML-10 | La prueba guiada también usa el recuadro, salvo en "Other hand" | Así prueba lo mismo que se practica | `routes/PracticeLetters.tsx`, `PracticeSpeed.tsx` y `PracticeSpell.tsx`: el primer valor de `useHandBox` en `false` cuando no hay `avatar` |
| P-ML-11 | En Practice words, ajustar el recuadro empieza la palabra de nuevo | Provisional: M08 cambia esa pantalla | `routes/PracticeSpell.tsx`: `useHandBox` |
| P-ML-12 | "You're well framed" ya no es verde en ninguna pantalla | El verde queda solo para el acierto (H2) | `components/CameraStage.tsx`: en `FramingStage`, `bg-neutral-100 text-ink` → `bg-success-bg text-success-ink` |

Las rutas son relativas a `apps/web/src/`.

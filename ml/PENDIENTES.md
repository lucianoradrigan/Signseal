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

Las rutas son relativas a `apps/web/src/`.

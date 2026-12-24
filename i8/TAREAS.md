# Serie de tareas

Una tarea por sesión, en este orden. El detalle técnico está en la fase indicada de `CLAUDE_SIGNSEAL_ROUTINE.md`; aquí se fija el alcance y cuándo está lista.

## T01. Línea base e inventario (Fase 0)
- El ejecutor ya creó la rama, el respaldo y los hashes en `i8/registro/`. Verifícalos; no los repitas.
- Haz los puntos 1, 2, 4, 5 y 6 de la Fase 0.
- Crea `i8/PENDIENTES.md`.
- **Listo cuando:** existe `docs/audit/00_LINEA_BASE.md` con el resultado de cada comando, incluidas las pruebas omitidas y su motivo; la lista de letras y palabras visibles con fuente y `fps`; y un `CLAUDE.md` de menos de 80 líneas.

## T02. Letras corregidas, contacto pulgar–dedo y textos (Fase 1)
- Aplica `i8/correccion_letras_v2.patch` con `git apply --check` y luego `git apply`. Si no aplica, porta los cambios a mano y explícalo.
- Corrige H2 (conservar `touch`) y H9 con P2 (textos de J y Z).
- **Listo cuando:** pasan `letterT.test.ts` y `letterJ.test.ts`; un clip conserva `touch` al guardarse y leerse; los clips antiguos siguen cargando; y la interfaz ya no dice que J y Z son estáticas.

## T03. Velocidad real de los videos (Fase 1)
- Corrige H1 en Words y Look up, también para una seña dentro de una frase.
- **Listo cuando:** hay pruebas con 24, 25, 29,97 y 60 fps, la duración coincide con ±1 frame, y se informa cuántos clips reales cambiaron de velocidad.

## T04. Pruebas sobre los avatares activos, privacidad y avisos (Fase 1)
- P1, H11 y la parte visible de H5.
- **Listo cuando:** E2E y smoke pasan con los avatares activos y con `?avatar=legacy`; la prueba de privacidad falla al inyectar un request externo; la app funciona con la Content-Security-Policy; y ninguna seña ROJA aparece sin aviso.

## T05. Banco de medición (Fase 2)
- Puntos 1 a 4 de la Fase 2. Las herramientas iniciales están en `i8/herramientas/`.
- **Listo cuando:** `pnpm audit:fidelity` mide una letra, una palabra o todo; las láminas se guardan en una carpeta ignorada por git; y el banco detecta los cuatro errores introducidos a propósito.

## T06. Umbrales y estado inicial (Fase 2)
- Puntos 5 y 6 de la Fase 2.
- **Listo cuando:** los umbrales están congelados en `DECISION_LOG.md`; `FIDELIDAD.md` lista todas las letras y palabras; y la ida y vuelta tiene cifras actuales con fecha y commit.

## T07. Letras con defectos conocidos (Fase 3)
- Correcciones recibidas de la persona, que mandan sobre cualquier métrica:
  - **T:** el pulgar pasa por debajo del índice y después sobresale entre el índice y el medio.
  - **U:** índice y medio sin separación.
  - **R:** índice y medio cruzados.
  - **J:** el pulgar se ve sobre el puño y el meñique traza la J.
- Defectos detectados después, sin confirmar por la persona: **B** (índice y medio cruzados, mano inclinada), **D** y **F** (no cierran con el pulgar), **S** (el pulgar no se ve por delante).
- Revisa primero las letras privadas y los GLB activos: son los que se ven. Las imágenes de `i8/referencia/` usan los avatares públicos.
- Añade una prueba geométrica por letra, como `letterT.test.ts`, que falle con la versión defectuosa.
- **Listo cuando:** las nueve letras cumplen §6 en Woman y Man, de frente y a ±40°, revisadas en imagen; y hay una lámina antes/después.

## T08. Resto del alfabeto y trazos (Fase 3)
- Puntos 1 a 4 de la Fase 3 para las demás letras. Compara los trazos de J y Z con el video de referencia: recorrido, giro de la palma y duración.
- **Listo cuando:** ninguna letra queda ROJA, o la que quede tiene causa y aviso visible; y existe una lámina A–Z de Woman y Man para la revisión.

## T09. Deletreo real y modo zurdo (Fase 3)
- Puntos 5 y 6 de la Fase 3.
- **Listo cuando:** cada letra de las 20 palabras alcanza su forma a 1, 2, 3 y 4 letras por segundo; las letras dobles se distinguen; y el modo zurdo cumple los mismos rasgos.

## T10. Palabras: clasificación y camino único (Fase 4)
- Puntos 1 y 2 de la Fase 4. Fija el conjunto de 20 palabras de control antes de medir.
- Decisiones de la persona (2026-12-23), detalle en `i8/PENDIENTES.md`:
  - **Primero, clips de 3 segundos (P-03):** detecta los que terminan con la mano aún en movimiento o antes de completar la seña. Si el video original está en la máquina, vuelve a extraerlos completos en `private/i8/`, sin tocar los actuales. Si no está, márcalos ROJA con su causa.
  - **THANK YOU (P-04):** debe volver como seña. Busca un movimiento ya disponible en la máquina, mídelo y revísalo en imagen. Si ninguno sirve, sigue deletreándola y propón una fuente, sin descargar nada.
  - **Look up con una sola letra (P-05):** muestra la letra de Spelling, no el video del diccionario. Añade una prueba.
- **Listo cuando:** cada palabra visible tiene causa asignada o cumple; la comparación antes/después del conjunto fijo está registrada; el camino nuevo se adoptó o se descartó con números; se informa cuántos clips de 3 segundos estaban cortados, cuántos se rehicieron y cuántos quedan ROJA; THANK YOU se muestra como seña o consta por qué no y qué fuente se propone; y pasa la prueba de Look up con una sola letra.

## T11, T12 y T13. Palabras: lotes (Fase 4)
- Puntos 3 a 5 de la Fase 4. Haz tantos lotes completos de 15 a 20 palabras como alcance la sesión, empezando por la causa que afecte a más palabras.
- Después de cada lote: conjunto fijo, láminas, `FIDELIDAD.md` y commit.
- **Listo cuando:** al menos un lote quedó cerrado sin regresiones. Si ya no quedan palabras corregibles, escribe `HECHA` y "sin trabajo restante".
- **Alcance de T13, decidido por la persona (2026-12-24):** no ajusta más AMARILLA, porque la prueba de 40 no lo justificó (D-I8-49). Se dedica a las ROJA. Las palabras de `docs/audit/p25.json` conservan su clip anterior.
- En los informes y en la interfaz, AMARILLA nunca se presenta como "correcta".

## T14. Palabras: cierre (Fase 4)
- **Alcance decidido por la persona (2026-12-24)**, detalle en `i8/PENDIENTES.md`:
  - **P-21:** las palabras que sigan con el video equivocado se deletrean, con un aviso de que no hay seña disponible. Ninguna muestra la seña británica ni la de otra palabra. Añade una prueba.
  - **P-22:** prepara la lista de revisión en este orden: las palabras que cambiaron de tramo de video, 60 AMARILLA al azar con semilla fija, y las palabras más comunes. Quien revise ve primero el avatar sin la etiqueta.
  - **Comprobación independiente de esas 60 AMARILLA:** con las señales de D-I8-48 (`tools/audit/independiente.mjs`; `ciego.py` para láminas a ciegas). Aquí no hay un "antes": escribe en `DECISION_LOG.md` la semilla y el umbral de cada señal antes de medir. Informa qué porcentaje la pasa. Las que fallen vuelven a ROJA, con esa causa.
  - En los informes y en la interfaz, AMARILLA nunca se presenta como "correcta".
- **Más decisiones de la persona (2026-12-24).** Los umbrales nuevos se escriben en `DECISION_LOG.md` antes de medir. Hazlas en este orden, porque las primeras cambian los estados, y saca las 60 AMARILLA del estado que quede al final:
  1. **P-26 y P-27:** corrige `dedos` y añade los saltos y los brazos que el video no muestra. Informa aparte cuántas palabras cambian de estado por la medida y no por el avatar.
  2. **P-28:** se acepta la mano algo más baja en Man, salvo en señas con contacto o ubicación en cara, cuello o pecho. Si en Man la mano cambia de zona o pierde el contacto, la palabra queda ROJA en Man. Con un solo aviso por palabra, manda el peor avatar.
  3. **P-29:** da más margen al encuadre de Man, sin tocar la prueba. La HELLO ajustada solo se activa si cumple sola el criterio por palabra de D-I8-48.
  4. **P-21:** además de lo de arriba, los títulos de capítulo, como TIPS, salen de Words.
  5. **P-23:** la regla no se afloja. Las palabras que la incumplen por poco quedan ROJA y van a la lista de P-22, como "por poco". Escribe antes qué es "por poco".
  6. **P-24:** la regla aparte se mantiene. Informa esas palabras por separado.
  - **P-20** no se activa y **P-30** sigue sin decidir: no cambies `contacto_cara`.
- **No se hacen más lotes de ajuste** en T14.
- **Las palabras deletreadas se cuentan aparte** de ROJA y AMARILLA. La suma debe cuadrar con el total de Words.
- **Listo cuando:** se cumple la puerta de la Fase 4 y el informe dice cuántas palabras quedan en cada estado y por qué. Las que no se puedan reconstruir muestran aviso o deletreo. Además, pasa la prueba de P-21, existe la lista de P-22 y el informe da el porcentaje de las 60, las cifras de P-24, P-26, P-27 y P-28, y cuántas palabras quedan ROJA, AMARILLA y deletreadas.

## T15. Avatares: auditoría (Fase 5)
- Puntos 1 y 2 de la Fase 5, sin modificar los GLB.
- **Listo cuando:** `docs/audit/05_AVATARES.md` lista cada defecto con imagen, causa y prioridad, y registra el presupuesto de peso y triángulos.

## T16. Avatares: correcciones (Fase 5)
- Puntos 3 a 5 de la Fase 5, en `avatar_asl_*_i8.glb`. Si faltan los scripts de construcción o Blender, corrige solo lo que se pueda hacer con un script reproducible y deja el resto pendiente.
- **Listo cuando:** el candidato no empeora ninguna medida, supera el validador de glTF, se ve con `?activos=i8`, y el avatar actual sigue siendo el activo.

## T17. Zoom de manos (Fase 6)
- Puntos 1 a 3 y 5 de la Fase 6, más H8.
- **Listo cuando:** pasan las E2E de encuadre, vistas, avance de un frame y cambio de avatar, con ratón, táctil y teclado.

## T18. Comparador y rendimiento (Fase 6)
- Puntos 4 y 6 de la Fase 6. La cámara del zoom de T17 debe seguir funcionando.
- **Listo cuando:** video, cuerpo y zoom van sincronizados a ≤ 1 frame; ningún video ni clip privado queda en el build ni accesible con `--lan`; y la memoria no crece tras 30 señas.

## T19. Modo supervisión: datos y API (Fase 7)
- Esquema, almacenamiento local, clave, exportación e importación, caducidad por hash y `pnpm review:pending`.
- Carga las correcciones de T, U, R y J como primeras fichas, en *ready for re-review*.
- **Listo cuando:** las pruebas de API cubren permisos, validación, historial y caducidad; y sin clave no hay acceso.

## T20. Modo supervisión: pantalla y ciclo (Fase 7)
- Pantalla `/review` completa y una guía breve en español para la persona revisora: `docs/GUIA_SUPERVISION.md`.
- **Listo cuando:** pasa la E2E del ciclo completo y la revisión de accesibilidad. La prueba piloto con la persona queda en `PENDIENTES.md`; no impide marcar `HECHA`.

## T21. Modelos: diagnóstico y decisión (Fase 8)
- Puntos 1 a 3 de la Fase 8. **No reentrenes en esta ejecución.** Si el diagnóstico lo justifica, deja escrito el plan: datos con su licencia, particiones por persona, criterio de éxito y comando.
- **Listo cuando:** `docs/audit/08_MODELOS.md` separa los errores por causa, con intervalos de confianza, y da una recomendación.

## T22. Validación final e informe (Fase 9)
- Puntos 1 a 6 de la Fase 9. Verifica por tu cuenta lo que declaran los archivos de `i8/estado/`; no los copies.
- **Listo cuando:** `docs/audit/INFORME_FINAL.md` empieza con una página para la persona: qué mejoró, qué sigue mal, qué debe decidir y cómo ver el resultado. Incluye los pasos para volver atrás.

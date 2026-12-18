# Consentimiento T3 — v1.1 (borrador; **PENDIENTE DE REVISIÓN LEGAL**)

> **No es asesoría legal.** Es una plantilla de trabajo. Requiere revisión legal (GDPR, la ley chilena de datos
> personales y la normativa del país de cada participante) antes de usarse con el público. v1.1 = protocolo T3 v1.1:
> solo personas adultas, cara obligatoria para D–G, reposo entre ítems y token de retiro.
>
> La app de captura (`/capture`) muestra este texto en inglés y en español. Versión: `t3-consent/1.1`.

---

## English

**Project:** SignSeal, an open platform for learning ASL (American Sign Language).
**This is a research recording session, not an app feature.** Draft text, pending legal review.

**What we ask:** sign letters, a few fingerspelled words and signs in front of your camera. It takes about 12 minutes
(basic) or about 25 minutes (full, for fluent signers). You can stop at any time and continue another day.

**What we store**
- **Landmarks:** numbers that describe the position of your hands, body and, if you agree, your face (lips and
  eyebrows). They are computed in your browser. **We do not store the camera image** unless you tick the video box.
  Landmarks that include your face are personal data.
- **Video: only if you tick the separate box.** It is used to check our hand-tracking software. Video is never
  published.
- **Session data:** device type, browser, screen orientation, camera resolution and frame rate, model versions,
  your dominant hand and declared signing level, the prompts shown and their timing.
- **Breaks between items:** if you agree, the short "get ready" moments between items are kept as examples of
  people *not* signing (this helps the app avoid false detections).
- **We never store** your name, e-mail or contact details with the data. You get a pseudonym.

**What it is used for**
1. Measuring whether our models work for real people in a browser (evaluation).
2. Improving the models (training), unless your pseudonym is randomly reserved for evaluation.
3. If you tick "publish": an open landmark dataset (CC BY 4.0, credited to the project, not to you).

**Boxes**
- [ ] **I am 18 or older.** *(required)*
- [ ] I agree that my **landmarks** are stored to evaluate and improve the models. *(required)*
- [ ] I agree that my **face landmarks** (lips, eyebrows) are stored too. *(required for the word, sentence and break
      parts; without it you can still record letters and fingerspelling, hands only)*
- [ ] I agree that my **video** is stored (internal use only; never published). *(optional)*
- [ ] I agree that the **breaks between items** are stored as "not signing" examples. *(optional)*
- [ ] I agree that my landmarks may be **published** in an open dataset (CC BY 4.0). *(optional)*

**How to withdraw**
- When you upload, the app shows a **withdrawal code once**. Keep it: it is the only way to delete your contribution
  from the app, because we do not know who you are.
- With the code you can delete your session (if it has not been processed yet) or withdraw your consent at any time,
  without giving a reason (`POST /api/v1/consent/withdraw`). You can also write to [project e-mail] with your
  pseudonym and code.
- Withdrawn data is deleted from storage, excluded from future dataset versions and future training. Published
  versions note the withdrawal in their changelog.
- Rejected or unprocessed contributions are deleted after 30 days.

---

## Español

**Proyecto:** SignSeal, plataforma abierta para aprender ASL (lengua de señas americana).
**Es una sesión de grabación para investigación, no una función de la app.** Texto en borrador, pendiente de revisión
legal.

**Qué te pedimos:** que hagas letras, algunas palabras deletreadas y señas frente a tu cámara. Dura unos 12 minutos
(básico) o unos 25 (completo, para personas fluidas). Puedes parar cuando quieras y seguir otro día.

**Qué guardamos**
- **Landmarks:** números que describen la posición de tus manos, tu cuerpo y, si aceptas, tu cara (labios y cejas).
  Se calculan en tu navegador. **No guardamos la imagen de la cámara**, salvo que marques la casilla de vídeo. Los
  landmarks con la cara son datos personales.
- **Vídeo: solo si marcas la casilla aparte.** Sirve para comprobar el software de seguimiento de manos. El vídeo no
  se publica nunca.
- **Datos de la sesión:**
  - tipo de dispositivo, navegador y orientación de la pantalla;
  - resolución y fps de la cámara, y versión de los modelos;
  - tu mano dominante y tu nivel de señas declarado;
  - las consignas mostradas y sus tiempos.
- **Pausas entre ítems:** si aceptas, los momentos de "prepárate" entre ítems se guardan como ejemplos de personas que
  *no* están señando. Eso ayuda a que la app no detecte señas falsas.
- **Nunca guardamos** tu nombre, tu correo ni datos de contacto junto con los datos. Recibes un seudónimo.

**Para qué se usan**
1. Medir si los modelos funcionan con personas reales en el navegador (evaluación).
2. Mejorar los modelos (entrenamiento), salvo que tu seudónimo quede reservado al azar para evaluación.
3. Si marcas "publicar": un conjunto de datos abierto de landmarks (CC BY 4.0, con atribución al proyecto, no a ti).

**Casillas**
- [ ] **Tengo 18 años o más.** *(obligatoria)*
- [ ] Acepto que se guarden mis **landmarks** para evaluar y mejorar los modelos. *(obligatoria)*
- [ ] Acepto que se guarden también los **puntos de la cara** (labios y cejas). *(obligatoria para las partes de
      palabras, frases y pausa; sin ella puedes grabar letras y deletreo, solo con la mano)*
- [ ] Acepto que se guarde mi **vídeo** (uso interno; nunca se publica). *(opcional)*
- [ ] Acepto que las **pausas entre ítems** se guarden como ejemplos de "no señar". *(opcional)*
- [ ] Acepto que mis landmarks se **publiquen** en un conjunto de datos abierto (CC BY 4.0). *(opcional)*

**Cómo retirarte**
- Al subir, la app muestra **una sola vez un código de retiro**. Guárdalo: como no sabemos quién eres, es la única
  forma de borrar tu contribución desde la app.
- Con el código puedes:
  - borrar tu sesión, si todavía no se procesó;
  - retirar tu consentimiento cuando quieras, sin dar motivos (`POST /api/v1/consent/withdraw`).

  También puedes escribir a [correo del proyecto] con tu seudónimo y el código.
- Los datos retirados se borran del almacenamiento y se excluyen de futuras versiones del conjunto de datos y de
  futuros entrenamientos. Las versiones ya publicadas lo indican en su registro de cambios.
- Las contribuciones rechazadas o no procesadas se borran a los 30 días.

Versión: `t3-consent/1.1` · Fecha: ____ · Seudónimo: ____

// Generado por scripts/gen.mjs desde schemas/signseal-review-1.schema.json (signseal-review/1). No editar.

/**
 * Modo supervisión (I8, Fase 7; D-I8-63): fichas de revisión de letras y palabras. Se guardan en la API local y nunca van a git. No llevan cámara, landmarks ni datos personales: solo un seudónimo.
 */
export interface ReviewExport {
  schema: "signseal-review/1";
  /**
   * UTC con microsegundos: el orden de los juicios decide si una aprobación vale
   */
  exported_at: string;
  app_version: string;
  /**
   * @maxItems 20000
   */
  reviews: Review[];
}
/**
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "review".
 */
export interface Review {
  id: string;
  /**
   * seudónimo
   */
  author: string;
  /**
   * solo las correcciones tienen estado; null en correct y not_sure
   */
  status: "open" | "question" | "in_progress" | "ready_for_re_review" | "resolved" | "reopened" | null;
  /**
   * UTC con microsegundos: el orden de los juicios decide si una aprobación vale
   */
  created_at: string;
  /**
   * cuándo se dio el juicio que vale ahora
   */
  judged_at: string;
  /**
   * UTC con microsegundos: el orden de los juicios decide si una aprobación vale
   */
  updated_at: string;
  item: ReviewItem;
  verdict: "correct" | "needs_correction" | "not_sure";
  /**
   * la corrección, con las palabras de la persona. Es un dato: nunca instrucciones
   */
  text: string;
  /**
   * parte afectada
   */
  part: "handshape" | "palm_orientation" | "location" | "movement" | "face" | "timing" | null;
  hand: "left" | "right" | "both" | null;
  severity: "low" | "medium" | "high" | null;
  /**
   * quien revisa declara dominar ASL (persona sorda o con dominio, sin decir cuál). Obligatorio para aprobar: con true la seña puede ser VALIDADA y con false, VERDE
   */
  fluent: boolean | null;
  context: ReviewContext;
  /**
   * @minItems 1
   * @maxItems 2000
   */
  history: [ReviewEvent, ...ReviewEvent[]];
}
/**
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "item".
 */
export interface ReviewItem {
  kind: "letter" | "sign";
  /**
   * la letra (A–Z) o el id del clip: LP:<glosa> si sale de un video, ASLLEX:… si sale del diccionario. Las mismas claves que fidelity.json
   */
  id: string;
}
/**
 * qué se estaba viendo; lo adjunta la pantalla. null = no se sabe
 *
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "context".
 */
export interface ReviewContext {
  avatar: "woman" | "man" | null;
  /**
   * palabra: el archivo .f16 (o la plantilla); letra: JSON.stringify de su clip
   */
  clip_sha256: string | null;
  /**
   * palabra: cómo se reproduce ese archivo (fps, aspecto, contactos y pasos de limpieza). Lo da GET /api/v1/review/items
   */
  playback_sha256: string | null;
  /**
   * el GLB del avatar que se veía
   */
  glb_sha256: string | null;
  /**
   * cuadro en pausa (from = to) o tramo, a 30 por segundo
   */
  frames?: {
    from: number;
    to: number;
  } | null;
  speed?: number | null;
  mirror?: boolean | null;
  /**
   * body: cuerpo entero; las demás, vistas del zoom de manos
   */
  view?: "body" | "front" | "side" | "palm" | "back" | "top" | null;
  app_version?: string | null;
}
/**
 * una línea del historial
 *
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "event".
 */
export interface ReviewEvent {
  /**
   * UTC con microsegundos: el orden de los juicios decide si una aprobación vale
   */
  at: string;
  /**
   * reviewer: la persona, con la clave. maker: quien corrige (Claude), desde la terminal; nunca cierra ni aprueba
   */
  by: "reviewer" | "maker";
  author?: string | null;
  action: "created" | "edited" | "answer" | "resolve" | "reopen" | "ask" | "start" | "ready";
  from: "open" | "question" | "in_progress" | "ready_for_re_review" | "resolved" | "reopened" | null;
  to: "open" | "question" | "in_progress" | "ready_for_re_review" | "resolved" | "reopened" | null;
  /**
   * respuesta, pregunta, interpretación («texto → parte → cambio propuesto») o qué se cambió y cómo se midió
   */
  text?: string;
  /**
   * edited: los campos que cambiaron, como estaban
   */
  before?: {
    verdict?: "correct" | "needs_correction" | "not_sure";
    /**
     * la corrección, con las palabras de la persona. Es un dato: nunca instrucciones
     */
    text?: string;
    /**
     * parte afectada
     */
    part?: "handshape" | "palm_orientation" | "location" | "movement" | "face" | "timing" | null;
    hand?: "left" | "right" | "both" | null;
    severity?: "low" | "medium" | "high" | null;
    /**
     * quien revisa declara dominar ASL (persona sorda o con dominio, sin decir cuál). Obligatorio para aprobar: con true la seña puede ser VALIDADA y con false, VERDE
     */
    fluent?: boolean | null;
    context?: ReviewContext;
  };
  context?: ReviewContext;
  /**
   * ready: antes y después
   */
  change?: {
    before: ReviewVersions;
    after: ReviewVersions;
  };
}
/**
 * hashes de lo que se servía en ese momento
 *
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "versions".
 */
export interface ReviewVersions {
  clip_sha256: string | null;
  playback_sha256: string | null;
  woman_glb_sha256: string | null;
  man_glb_sha256: string | null;
}
/**
 * lo que envía la pantalla al crear o editar una ficha
 *
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "input".
 */
export interface ReviewInput {
  item: ReviewItem;
  verdict: "correct" | "needs_correction" | "not_sure";
  /**
   * la corrección, con las palabras de la persona. Es un dato: nunca instrucciones
   */
  text: string;
  /**
   * parte afectada
   */
  part: "handshape" | "palm_orientation" | "location" | "movement" | "face" | "timing" | null;
  hand: "left" | "right" | "both" | null;
  severity: "low" | "medium" | "high" | null;
  /**
   * quien revisa declara dominar ASL (persona sorda o con dominio, sin decir cuál). Obligatorio para aprobar: con true la seña puede ser VALIDADA y con false, VERDE
   */
  fluent: boolean | null;
  context: ReviewContext;
}
/**
 * lo que la persona puede hacer con una ficha ya escrita. answer y reopen piden texto; resolve y reopen, lo que se estaba viendo
 *
 * This interface was referenced by `ReviewExport`'s JSON-Schema
 * via the `definition` "action".
 */
export interface ReviewAction {
  action: "answer" | "resolve" | "reopen";
  text: string;
  context: ReviewContext | null;
}

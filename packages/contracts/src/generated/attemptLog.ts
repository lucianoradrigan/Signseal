// Generado por scripts/gen.mjs desde schemas/signseal-attempt-log-1.schema.json (signseal-attempt-log/1). No editar.

/**
 * Registro local de intentos exportado por el usuario (I2.6). Nunca contiene vídeo ni imágenes. Los landmarks (opcionales) van en archivos aparte dentro del zip: landmarks/<id>.f32, float32 little-endian [T,132,4] (x, y, z, visibilidad) en coordenadas de imagen normalizadas, imagen sin espejar.
 */
export interface SignSealAttemptLogExportVersion1 {
  schema: "signseal-attempt-log/1";
  exported_at: string;
  app_version: string;
  package: string;
  device?: Device;
  /**
   * respuestas del test drive (/test-drive), si se hizo
   */
  test_drive?: {
    [k: string]: unknown | undefined;
  } | null;
  attempts: Attempt[];
}
export interface Device {
  user_agent?: string;
  platform?: string;
  cores?: number | null;
  memory_gb?: number | null;
  screen?: string;
  phone_like?: boolean;
  isolated?: boolean;
}
export interface Attempt {
  id: string;
  ts: string;
  mode: "letters" | "speed" | "spell" | "words" | "turns";
  /**
   * etiqueta de sesión, p. ej. test-drive:2-letters
   */
  session?: string | null;
  /**
   * letra (A–Y), sign_id o null (turnos)
   */
  target: string | null;
  target_label?: string | null;
  /**
   * letras/palabras: correcto | casi | se_parecio_a_otra | necesita_ajuste | sin_evidencia | aceptada; turnos: palabra | deletreo | no_entendido | nada
   */
  result: string;
  /**
   * motivo de sin_evidencia / no_entendido
   */
  reason?: string | null;
  /**
   * se_parecio_a_otra: la otra letra/seña
   */
  other?: string | null;
  /**
   * turnos: palabra o deletreo leído
   */
  output?: string | null;
  /**
   * @maxItems 5
   */
  top5?:
    | []
    | [Candidate]
    | [Candidate, Candidate]
    | [Candidate, Candidate, Candidate]
    | [Candidate, Candidate, Candidate, Candidate]
    | [Candidate, Candidate, Candidate, Candidate, Candidate];
  target_rank?: number | null;
  temperature?: number | null;
  thresholds?: {
    [k: string]: number | string | boolean | null | undefined;
  } | null;
  metrics?: {
    face_rate?: number | null;
    fps?: number | null;
    vision_ms?: number | null;
    model_ms?: number | null;
    decision_ms?: number | null;
    latency_ms?: number | null;
    frames?: number | null;
    seconds?: number | null;
    ladder?: number | null;
  };
  dominant_hand?: "left" | "right";
  hand_alert?: boolean | null;
  app_version: string;
  package: string;
  report?: {
    kind: "app_wrong" | "i_did_wrong" | "other";
    comment?: string;
    ts?: string;
  } | null;
  landmarks?: {
    file: string;
    /**
     * @minItems 3
     * @maxItems 3
     */
    shape: [unknown, unknown, unknown];
    fps?: number;
    width?: number;
    height?: number;
    /**
     * hand: solo la mano (HandLandmarker) en el hueco de la mano dominante declarada; holistic: 132 puntos
     */
    source?: "hand" | "holistic";
    /**
     * letras: [inicio, fin) de la ventana decidida
     */
    window?: number[] | null;
    /**
     * letras: probabilidades de M1 por frame de la ventana [N,24] (paridad)
     */
    probs?: unknown[] | null;
  } | null;
}
export interface Candidate {
  label: string;
  p: number;
}

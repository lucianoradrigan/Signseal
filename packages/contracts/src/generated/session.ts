// Generado por scripts/gen.mjs desde t3/session.schema.json (asl-t3-session/2). No editar.

/**
 * Una sesión = una persona × un dispositivo × una parte (se puede cortar y retomar: continuacion_de). Ver formato.md §asl-t3-session/2. /1 se migra con scripts/t3_ingest.py (migrar_v1_a_v2).
 */
export interface SesionT3ProtocoloV11 {
  format: "asl-t3-session/2";
  session_id: string;
  pseudonym: string;
  nivel: "basico" | "completo" | "celular";
  /**
   * session_id de la parte anterior (misma persona y seudónimo)
   */
  continuacion_de?: string | null;
  parte?: number;
  consentimiento: {
    version: string;
    landmarks: true;
    /**
     * obligatoria para los bloques D–G; sin ella solo A y B (solo mano)
     */
    cara: boolean;
    video: boolean;
    publicar: boolean;
    /**
     * T3 solo con adultos (≥ 18), declarado
     */
    edad_adulta: true;
    /**
     * guardar los intervalos 'get ready' como reposo natural
     */
    reposo_entre_items?: boolean;
    timestamp_utc: string;
  };
  participant: {
    dominant_hand: "right" | "left";
    level?: "nativo" | "fluido" | "aprendiz" | null;
  };
  device: {
    type: "laptop" | "phone" | "tablet" | "other";
    os?: string;
    browser?: string;
    user_agent?: string;
    orientation?: "landscape" | "portrait" | null;
  };
  camera: {
    width: number;
    height: number;
    fps_nominal?: number | null;
    fps_measured?: number | null;
    facing?: string;
  };
  models: {
    package?: string;
    app_version?: string;
    delegate?: string;
  };
  orden: {
    semilla: number;
    protocolo?: string;
  };
  /**
   * fracción de frames Holistic de la sesión con cara detectada (null si no hay ítems Holistic o sin consentimiento de cara)
   */
  tasa_cara?: number | null;
  /**
   * @minItems 1
   * @maxItems 400
   */
  items: [
    {
      item_id: string;
      bloque: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "R";
      task: "letra" | "deletreo" | "deletreo_natural" | "palabra" | "frase" | "reposo" | "turno";
      prompt: {};
      extractor: "hand" | "holistic";
      n_frames: number;
      fps_measured?: number | null;
      t_start_ms?: number | null;
      t_end_ms?: number | null;
      repeticion?: number;
      /**
       * true = intervalo entre ítems ('get ready') guardado como reposo natural (bloque R)
       */
      reposo_intervalo: boolean;
      tasa_cara?: number | null;
      landmarks: string;
      timestamps: string;
      video?: string | null;
    },
    ...{
      item_id: string;
      bloque: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "R";
      task: "letra" | "deletreo" | "deletreo_natural" | "palabra" | "frase" | "reposo" | "turno";
      prompt: {};
      extractor: "hand" | "holistic";
      n_frames: number;
      fps_measured?: number | null;
      t_start_ms?: number | null;
      t_end_ms?: number | null;
      repeticion?: number;
      /**
       * true = intervalo entre ítems ('get ready') guardado como reposo natural (bloque R)
       */
      reposo_intervalo: boolean;
      tasa_cara?: number | null;
      landmarks: string;
      timestamps: string;
      video?: string | null;
    }[]
  ];
}

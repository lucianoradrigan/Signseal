import createClient from "openapi-fetch";
import type { paths } from "./generated/api";
export type { paths, components } from "./generated/api";
export type * from "./generated/session";

/** Cliente tipado de la API (mismo origen: /api/v1/…). */
export const api = createClient<paths>({ baseUrl: typeof location !== "undefined" ? location.origin : "http://127.0.0.1:8000" });
export type ModelsOut = paths["/api/v1/models"]["get"]["responses"]["200"]["content"]["application/json"];
export type ContributionOut = paths["/api/v1/contributions"]["post"]["responses"]["202"]["content"]["application/json"];
export type * from "./generated/attemptLog";
export { default as attemptLogSchema } from "../schemas/signseal-attempt-log-1.schema.json";
export const ATTEMPT_LOG_SCHEMA = "signseal-attempt-log/1";
/** modo supervisión (I8, T19): fichas de revisión; la API valida con el mismo esquema */
export type * from "./generated/review";
export const REVIEW_SCHEMA = "signseal-review/1";

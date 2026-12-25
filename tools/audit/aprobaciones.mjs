// Lo que aprobó la persona en el modo supervisión, para los estados (T20; D-I8-64, punto 8). `docs/audit/aprobaciones.json` lo escribe `pnpm review approvals`.
import { existsSync, readFileSync } from "node:fs";

const LEVELS = ["VERDE", "VALIDADA"], same = (full, short) => typeof full === "string" && full.length === 64 && typeof short === "string" && short.length >= 12 && full.startsWith(short);

export const readApprovals = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { avatars: {}, approvals: [] });

/** `x`: una letra o palabra medida (`sha256`: los 12 caracteres que guarda el banco). `glbs`: los GLB con que se midió. VERDE o VALIDADA si se aprobó eso mismo; si no, null */
export function approvedLevel(a, kind, id, x, glbs) {
  const r = a.approvals.find((y) => y.kind === kind && y.id === id);
  if (!r || !LEVELS.includes(r.level) || !same(r.clip_sha256, x.sha256)) return null;
  return ["woman", "man"].every((q) => same(a.avatars[q], glbs[q]?.sha256)) ? r.level : null;
}

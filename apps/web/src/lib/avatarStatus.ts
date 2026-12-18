/** Estado de los avatares 3D para /status (I3.1, D-I3.1-04): último error de carga en este dispositivo. */
const KEY = "signseal.avatarError";
export interface AvatarError { id: string; message: string; at: string }
export function recordAvatarError(id: string, message: string) {
  try { localStorage.setItem(KEY, JSON.stringify({ id, message, at: new Date().toISOString() } satisfies AvatarError)); } catch { /* sin almacenamiento */ }
}
export function lastAvatarError(): AvatarError | null {
  try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as AvatarError) : null; } catch { return null; }
}
export function clearAvatarError() { try { localStorage.removeItem(KEY); } catch { /* */ } }

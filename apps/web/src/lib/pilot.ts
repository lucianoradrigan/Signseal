/** Draft (piloto de Sentences): las seis oraciones, y de dónde salen los clips que solo usa esta prueba (`avatars/private/sentences/`, fuera de git). Nada de aquí entra en Words, Numbers, Spelling ni Look up */
import { type AlphaEntry, letterClip, signClip } from "@/lib/clips";
import type { AslSentence, FindSign } from "@/lib/englishToAsl";
import { signIndex, type withLifeprint } from "@/lib/lifeprint";
import type { PlayerClip } from "@/lib/playerPoses";
import { cutOf, type Unit } from "@/lib/sentence";
import { decodeF16 } from "@/lib/signs";

export const PILOT = [
  { id: "s1_son_hungry", text: "My son is hungry." }, { id: "s2_name_sara", text: "My name is Sara." },
  { id: "s3_learning_asl", text: "Are you learning ASL?" }, { id: "s4_want_help", text: "Do you want help?" },
  { id: "s5_last_saturday", text: "Last Saturday I went to the movies." }, { id: "s6_tomorrow_movie", text: "I'm going to the movies tomorrow." },
] as const;
export interface Take { id: string; tipo: "oracion" | "sena"; glosa: string; file: string; neutro?: string; n: number; fps: number; aspect: number; video_id: string; t0: number; t1: number }
type Platform = ReturnType<typeof withLifeprint>;
/** copias de Woman y Man con más recorrido de cejas, solo para esta prueba (D-SEN-03; las escribe `tools/avatars/cejas_piloto.py`) */
export const PILOT_SIGNERS = { woman: "/avatars/private/sentences/avatar_asl_mujer_piloto.glb", man: "/avatars/private/sentences/avatar_asl_hombre_piloto.glb" } as const;
/** la prueba a ciegas: la misma oración con las cejas arriba, abajo o quietas. Solo cambian las cejas y los ojos: la cabeza daría la respuesta */
export type Brows = "up" | "down" | "still";
export const BLIND: { text: string; brows: Brows }[] = [
  { text: "I am hungry.", brows: "up" }, { text: "My son is tired.", brows: "still" }, { text: "I want water.", brows: "down" }, { text: "I like coffee.", brows: "still" }, { text: "My son is tired.", brows: "up" },
  { text: "I like coffee.", brows: "down" }, { text: "I am hungry.", brows: "still" }, { text: "I want water.", brows: "up" }, { text: "My son is tired.", brows: "down" }, { text: "I like coffee.", brows: "up" },
];
const URL_OF = (f: string) => `/avatars/private/${f}`;

export async function loadTakes(): Promise<Take[]> {
  const r = await fetch(URL_OF("sentences/index.json"), { cache: "no-cache" }).catch(() => null);
  return r?.ok && (r.headers.get("content-type") ?? "").includes("json") ? ((await r.json()) as { tomas: Take[] }).tomas : [];
}
export const loadFrames = async (file: string) => { const r = await fetch(URL_OF(file)); if (!r.ok) throw new Error(`missing ${file}`); return decodeF16(await r.arrayBuffer()); };
/** NOT roza el mentón por debajo: sin estos pasos la mano se queda en el pecho */
const STEPS: Record<string, PlayerClip["steps"]> = { not: { depth: true, face: true } };
export const takeClip = async (t: Take, label: string): Promise<PlayerClip> => ({ label, kind: "sign", frames: await loadFrames(t.file) as PlayerClip["frames"], id: `SEN:${t.id}`, aspect: t.aspect, fps: t.fps, file: t.file, steps: STEPS[t.id] });

/** qué palabras tienen seña aquí: las candidatas del piloto y, después, el diccionario que ya se ve */
export function finder(p: Platform, takes: Take[]): FindSign {
  const idx = signIndex(p), own = new Set(takes.filter((t) => t.tipo === "sena").map((t) => t.glosa));
  return (w) => { if (own.has(w)) return w; const e = idx.get(w); return e && !e.spell && p.byId.has(e.sign_id) ? w : null; };
}
/** cuadros que dura cada letra de un nombre: 0,4 s, como en el video de SARA */
const LETTER = 9;
export async function unitsOf(s: AslSentence, p: Platform, takes: Take[], alpha: AlphaEntry[]): Promise<Unit[]> {
  const idx = signIndex(p);
  return Promise.all(s.gloss.map(async (g): Promise<Unit> => {
    if (g.letters) return { clips: [...g.letters].map((L) => letterClip(L, alpha, LETTER)) };
    const own = takes.find((t) => t.tipo === "sena" && t.glosa === g.sign); if (own) { const c = await takeClip(own, g.label); return { clips: [c], cut: cutOf(c) }; }
    const e = idx.get(g.sign!)!, c = { ...await signClip(p.all.find((x) => x.sign_id === e.sign_id)!, p.byId.get(e.sign_id), ""), label: g.label }; return { clips: [c], cut: cutOf(c) };
  }));
}

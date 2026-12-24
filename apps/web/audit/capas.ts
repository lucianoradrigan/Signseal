/**
 * Dónde aparece la falla de una palabra (T10, D-I8-21 punto 5): las mismas medidas de S2 en dos etapas anteriores al avatar, contra la
 * misma referencia. `landmarks`: lo que entra al solver (en un clip con la mano ajustada, lo que entró al ajuste). `contrato`: la pose ya calculada, sin retarget ni malla.
 * Los contactos no se miden antes del avatar: necesitan la piel.
 */
import { avatarHandPoints, BONE_INDEX as BI, fk, HEAD_NOSE, type RigPose, rigMath } from "@signseal/asl-core";
import type { Cuadro } from "./avatar";
import { type Animacion, reloj } from "./catalogo";
import type { Lado, P3 } from "./geom";
import { comparar, movimiento, serieAvatar, serieRef } from "./proyeccion";
import type { Referencia } from "./referencia";

const K = 132, POSE = 42, LADOS: Lado[] = ["left", "right"];
export interface Capas { landmarks: string[]; contrato: string[] }

/** los landmarks de entrada como si fueran un avatar: puntos en altos de imagen, Y arriba y Z hacia quien mira */
export function cuadrosDeLandmarks(f: Float32Array, aspect: number, ref: Referencia): Cuadro[] {
  const T = f.length / (K * 4), p = (t: number, k: number): P3 => { const i = (t * K + k) * 4; return [f[i] * aspect, -f[i + 1], -f[i + 2] * aspect]; };
  const lleno = (g: (t: number) => P3): P3[] => { let u: P3 | null = null; const x = Array.from({ length: T }, (_, t) => { const q = g(t); if (Number.isFinite(q[0])) u = q; return u; }), s = x.find(Boolean) ?? [0, 0, 0]; return x.map((q) => (q ?? s) as P3); };   // sin dato: el último, como el solver
  const izq = lleno((t) => p(t, POSE + 11)), der = lleno((t) => p(t, POSE + 12)), nariz = lleno((t) => p(t, POSE)), mano = Object.fromEntries(LADOS.map((h) => [h, Array.from({ length: 21 }, (_, j) => lleno((t) => p(t, (h === "left" ? 0 : 21) + j)))])) as Record<Lado, P3[][]>;
  // el largo de palma de la persona no sale de un cuadro suelto (la mano puede estar de perfil): el del primero se fija al de la referencia
  return Array.from({ length: T }, (_, t) => {
    const c = [(izq[t][0] + der[t][0]) / 2, (izq[t][1] + der[t][1]) / 2], brazo = (s: number) => ({ hombro: [c[0] + (s * ref.hombros) / 2, c[1], 0] as P3, codo: [0, 0, 0] as P3 });
    return { mano: { left: mano.left.map((m) => m[t]), right: mano.right.map((m) => m[t]) }, brazo: { left: brazo(1), right: brazo(-1) }, nariz: nariz[t] };
  });
}
export function cuadroDePose(p: RigPose): Cuadro {
  const F = fk(p), h = rigMath.qrot(F.wq[BI.head], HEAD_NOSE), c = F.pos[BI.head], brazo = (l: Lado) => ({ hombro: F.pos[BI[`${l}UpperArm`]] as P3, codo: F.pos[BI[`${l}LowerArm`]] as P3 });
  return { mano: { left: avatarHandPoints(p, "left") as P3[], right: avatarHandPoints(p, "right") as P3[] }, brazo: { left: brazo("left"), right: brazo("right") }, nariz: [c[0] + h[0], c[1] + h[1], c[2] + h[2]] };
}

export function capas(a: Animacion, ref: Referencia): Capas {
  const tr = { a: a.mezcla, b: a.poses.length - a.mezcla }, serie = serieRef(ref, reloj(a, ref), a.poses.length), DIST = new Set(["yemas", "yemas_p90", "posicion", "amplitud"]);
  const fallas = (C: Cuadro[], palma?: number) => comparar(serie, serieAvatar(C, palma), C, tr).medidas.filter((m) => m.ok === false && !(ref.girada && DIST.has(m.id))).map((m) => m.id);
  // un salto que ya está en la pose es del solver; un brazo de más viene siempre de una muñeca que MediaPipe supone (D-I8-52)
  const P = a.poses.map(cuadroDePose), mov = movimiento(serie, P, tr).filter((m) => m.ok === false).map((m) => m.id);
  return { landmarks: [...fallas(cuadrosDeLandmarks(a.sinAjuste ?? a.clip.frames, a.clip.aspect!, ref), ref.palma), ...mov.filter((id) => id === "brazo_de_mas")], contrato: [...fallas(P), ...mov] };
}

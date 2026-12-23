/**
 * Reproductor Texto → Seña (I2.2, rediseñado en I3). Vistas (D-I3-04):
 * - Woman / Man: avatares GLB, si el pipeline los produjo;
 * - Simple: maniquí movido por el rig de asl-core (por defecto);
 * - Skeleton: landmarks crudos;
 * - Classic: el maniquí de I2.
 * Las vistas con rig reciben rotaciones (solver landmarks → rig), con transiciones por slerp y espejo del esqueleto para
 * zurdos. Barra de reproducción grande; en paso a paso, el panel "What to watch". three.js y el solver se cargan aquí,
 * en diferido: solo Look up y la referencia de práctica lo usan.
 */
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pause, Play, RotateCcw, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Repeat, Repeat1, FlipHorizontal2, Footprints, Eye, Hand, Smile } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BONE_INDEX, BONES as RIG_BONES, RIG_CFG, buildTimeline, decodeClip, resamplePoses, type ClipFile, rigMath, describeSign, fk, FR, keyframes, lerpFrame, mirrorPose, nFrames, type Frames, PLAYER_FPS, type RigPose, slerpPose, solveLetter,
  solveSequence, TEMPLATE_ASPECT, type WatchHints,
} from "@signseal/asl-core";
import { atPlayerSpeed } from "@/lib/clips";
import { LETTER_MOTION } from "@/lib/letters";
import { reducedMotion } from "@/lib/device";
import { cn } from "@/lib/utils";
import { type AvatarView, debugFromUrl, useSettings } from "@/store/settings";
import { clearAvatarError, recordAvatarError } from "@/lib/avatarStatus";
import { fidelityOf } from "@/lib/fidelity";
import { Button } from "./ui/button";
import { Badge } from "./ui/card";
import { zoomHandMeshes } from "@/avatar/zoomHand";
import { ARMADAS, armadaAnchor, baseAnchor, baseHandSpec, type BaseHandSpec, type DomSpec, type Phonology } from "@/avatar/baseHand";

export interface PlayerClip {
  label: string; kind: "sign" | "letter"; frames: Frames; note?: string;
  /** sign_id o letra: para la lista de señas que el avatar podría no mostrar bien (ida y vuelta, D-I3-06) */
  id?: string;
  /** letras: mano ASL-HG (21×3 de imagen) y su aspecto, para la pose de deletreo del rig */
  hand?: { pts: number[][]; aspect: number };
  /** aspecto de las coordenadas de `frames` (plantillas de asl-signs: 9/16; letras sobre el cuerpo neutro: 1) */
  aspect?: number;
  /** cuadros por segundo de `frames` (los del video de origen); sin él, 30 */
  fps?: number;
}
const SPEEDS = [0.25, 0.5, 0.75, 1];
const VIEWS: { v: AvatarView; label: string }[] = [
  { v: "woman", label: "Woman" }, { v: "man", label: "Man" },
  { v: "woman_3d", label: "Woman (likeness)" }, { v: "man_3d", label: "Man (likeness)" },
  { v: "woman_i3", label: "Woman (I3)" }, { v: "man_i3", label: "Man (I3)" }, { v: "simple", label: "Simple figure" },
  { v: "skeleton", label: "Skeleton" }, { v: "classic", label: "Classic figure (v0.1)" },
];
const TRANS = 8;
const isGlbView = (v: AvatarView) => v === "woman" || v === "man" || v === "woman_3d" || v === "man_3d" || v === "woman_i3" || v === "man_i3";
/** I5: vistas privadas (solo aparecen si su GLB está en /avatars/private/) */
const PRIVATE_VIEWS = new Set<AvatarView>(["woman_3d", "man_3d"]);
/** I7: mano base de una seña (forma, orientación y centro de la palma en el contrato) */
type BaseHandPlan = BaseHandSpec & { at: [number, number, number]; shift: [number, number, number]; dom?: DomSpec };
const fonoCache: Record<string, Phonology | null> = {};

/** I4: clips limpios (/avatars/clips.json: idle, letter_X, sign_<id>), en el espacio del contrato */
let clipLibP: Promise<ClipFile | null> | null = null;
export function loadClipLib(): Promise<ClipFile | null> {
  const get = (u: string) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok && !(r.headers.get("content-type") ?? "").includes("text/html") ? r.json() : null)).catch(() => null) as Promise<ClipFile | null>;
  // I7: letras del video de referencia del alfabeto (privadas, solo en esta máquina): reemplazan a las de la biblioteca
  clipLibP ??= Promise.all([get("/avatars/clips.json"), get("/avatars/private/letras/clips.json")])
    .then(([j, ref]) => { if (!j) { clipLibP = null; return null; } return ref?.clips ? { ...j, clips: { ...j.clips, ...ref.clips } } : j; });
  return clipLibP;
}
const clipKey = (c: PlayerClip) => (c.kind === "letter" ? `letter_${c.label.toUpperCase()}` : `sign_${c.id ?? ""}`);
/** ¿esta seña tiene clip limpio? (si no: solver en vivo de I3, también para los clips de video) */
export const hasCleanClip = (lib: ClipFile | null, c: PlayerClip) => !!lib?.clips[clipKey(c)];

/** I4: reposo vivo en los avatares 3D: respiración (pecho, ~4 s) y parpadeo natural (irregular, 0,16 s) */
const BLINKS = [3.4, 4.6, 2.9, 5.1, 3.8];
function withIdle(p: RigPose, t: number): RigPose {
  const q: RigPose = { ...p, rot: p.rot.slice(), face: { ...p.face } };
  const ci = BONE_INDEX.chest;
  if (ci !== undefined) q.rot[ci] = rigMath.qmul(p.rot[ci], rigMath.qaxis([1, 0, 0], Math.sin((t * 2 * Math.PI) / 4.2) * 0.012));
  let acc = 0, k = 0;
  while (acc + BLINKS[k % BLINKS.length] <= t) { acc += BLINKS[k % BLINKS.length]; k++; }
  const ph = t - acc, b = ph < 0.16 ? Math.sin((ph / 0.16) * Math.PI) : 0;
  // siempre se escribe (también 0): una clave ausente dejaría el párpado en el último valor
  q.face.eyeBlink_L = Math.max(p.face.eyeBlink_L ?? 0, b); q.face.eyeBlink_R = Math.max(p.face.eyeBlink_R ?? 0, b);
  return q;
}

function resampleFrames(f: Frames, n: number): Frames {
  const m = nFrames(f), out = new Float32Array(n * FR);
  for (let i = 0; i < n; i++) { const j = Math.min(m - 1, Math.round((i * (m - 1)) / Math.max(1, n - 1))); out.set(f.subarray(j * FR, (j + 1) * FR), i * FR); }
  return out as Frames;
}

/** gira el brazo en el hombro alrededor de la vertical del mundo (`ang` > 0: hacia la izquierda de quien seña) sin
 *  cambiar la orientación de la mano en el mundo */
function slideOut(p: RigPose, side: "left" | "right", ang: number): RigPose {
  const q: RigPose = { ...p, rot: p.rot.slice() };
  const ua = BONE_INDEX[`${side}UpperArm`], hd = BONE_INDEX[`${side}Hand`];
  if (ua === undefined || hd === undefined) return p;
  const F0 = fk(p), par = F0.wq[RIG_BONES[ua].parent];
  const r = rigMath.qaxis([0, 1, 0], ang);
  q.rot[ua] = rigMath.qmul(rigMath.qinv(par), rigMath.qmul(r, F0.wq[ua]));
  const F1 = fk(q);
  q.rot[hd] = rigMath.qmul(rigMath.qinv(F1.wq[RIG_BONES[hd].parent]), F0.wq[hd]);
  return q;
}

/** poses del rig alineadas con buildTimeline (mismos tramos y transiciones) */
function buildPoses(clips: PlayerClip[], lib: ClipFile | null, trans = TRANS): RigPose[] {
  const per = clips.map((c) => {
    const n = nFrames(c.frames);
    const clean = lib?.clips[clipKey(c)];
    if (clean) return resamplePoses(decodeClip(clean), n);
    if (c.kind === "letter" && c.hand) { const p = solveLetter(c.hand.pts, c.hand.aspect, "right"); return Array.from({ length: n }, () => p); }
    return solveSequence(c.frames, c.aspect ?? (c.kind === "letter" ? 1 : TEMPLATE_ASPECT));
  });
  // I4: entrada y salida desde/hacia el reposo (los clips empiezan y terminan en "idle")
  const idle = lib?.clips.idle ? decodeClip(lib.clips.idle)[0] : null;
  if (idle && per.length) {
    const cleanFirst = !!lib?.clips[clipKey(clips[0])] && (lib?.clips[clipKey(clips[0])]?.n ?? 0) > 1;
    const cleanLast = !!lib?.clips[clipKey(clips[clips.length - 1])] && (lib?.clips[clipKey(clips[clips.length - 1])]?.n ?? 0) > 1;
    const first = per[0], last = per[per.length - 1], K = Math.min(7, Math.floor(Math.min(first.length, last.length) / 4));
    if (!cleanFirst) for (let k = 0; k < Math.min(K, first.length); k++) first[k] = slerpPose(idle, first[k], (k + 1) / (K + 1));
    if (!cleanLast) for (let k = 0; k < Math.min(K, last.length); k++) { const i = last.length - 1 - k; last[i] = slerpPose(idle, last[i], (k + 1) / (K + 1)); }
  }
  // letras dobles (LL, ZZ…): la segunda se desliza un poco hacia afuera (como en el deletreo real); la transición
  // entre las dos hace el movimiento. Se gira el brazo en el hombro alrededor de la vertical y se conserva la
  // orientación de la mano.
  for (let i = 1; i < per.length; i++) {
    if (clips[i].kind !== "letter" || clips[i - 1].kind !== "letter" || clips[i].label !== clips[i - 1].label) continue;
    per[i] = per[i].map((p) => slideOut(p, "right", -7 * rigMath.DEG));
  }
  const out: RigPose[] = [];
  per.forEach((ps, i) => {
    if (i > 0 && clips.length > 1) {
      const a = per[i - 1][per[i - 1].length - 1], b = ps[0];
      for (let k = 1; k <= trans; k++) out.push(slerpPose(a, b, k / (trans + 1)));
    }
    out.push(...ps);
  });
  return out;
}

/**
 * `slow`: al cambiar a un valor > 0 reproduce desde el inicio a 0,25× (botón "slow motion" de la devolución, I2.3).
 * `compact`: sin barra de cámara ni ayuda de teclado (junto a la cámara del usuario).
 */
// I7: parámetros del visor ASL (avatar, model, manobase): la URL manda y se recuerdan en la pestaña;
// ?avatar=legacy vuelve a los avatares de I3–I5 (y olvida model/manobase) hasta que la URL diga otra cosa.
const ASL_KEYS = ["avatar", "model", "manobase"] as const;
const ASL_MODELS = { woman: "/models/avatar_asl_mujer.glb", man: "/models/avatar_asl_hombre.glb" } as const;
let aslProbe: Promise<boolean> | null = null;
/** I7: los avatares nuevos son los de siempre si sus GLB están en esta máquina; si no, los de I3–I5 */
function aslAvailable(): Promise<boolean> {
  aslProbe ??= Promise.all(Object.values(ASL_MODELS).map((u) => fetch(u, { method: "HEAD" }).then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html")).catch(() => false)))
    .then((a) => a.every(Boolean));
  return aslProbe;
}
function aslParam(k: (typeof ASL_KEYS)[number]): string | null {
  const u = new URLSearchParams(location.search);
  try {
    const av = u.get("avatar");
    if (av !== null) for (const key of ASL_KEYS) { const v = key === "avatar" ? av : av === "asl" ? u.get(key) : null; if (v === null) sessionStorage.removeItem(`signseal.asl.${key}`); else sessionStorage.setItem(`signseal.asl.${key}`, v); }
    return sessionStorage.getItem(`signseal.asl.${k}`);
  } catch { return u.get(k); }
}

/** true si se muestran los avatares nuevos (sus GLB están en esta máquina y no se pidió ?avatar=legacy) */
export function useAslAvatars(): boolean {
  const wanted = useMemo(() => aslParam("avatar") !== "legacy", []);
  const [ok, setOk] = useState(false);
  useEffect(() => { if (wanted) void aslAvailable().then(setOk); }, [wanted]);
  return wanted && ok;
}
/**
 * `handOnly` (deletreo): el recuadro muestra solo la mano, sin brazo ni cuerpo.
 * `transFrames`: cuadros de transición entre clips (deletreo a distinta velocidad); `handZoom`: recuadro al lado del
 * avatar con la cámara cerca de las manos activas (Words).
 */
export function SignPlayer({ clips, mirrored, onClip, className, slow = 0, compact = false, transFrames, handZoom = false, handOnly = false, seekClip }: { clips: PlayerClip[]; mirrored: boolean; onClip?: (i: number) => void; className?: string; slow?: number; compact?: boolean; transFrames?: number; handZoom?: boolean; handOnly?: boolean; seekClip?: { i: number; n: number } }) {
  const host = useRef<HTMLDivElement>(null);
  const handHost = useRef<HTMLDivElement>(null);
  const view = useSettings((s) => s.avatarView);
  const setView = useSettings((s) => s.setAvatarView);
  const still = reducedMotion();
  const [mirror, setMirror] = useState(mirrored);
  const [playing, setPlaying] = useState(!still);
  const [speed, setSpeed] = useState(1);
  const [step, setStep] = useState(false);
  const [loop, setLoop] = useState(!still);
  const [clipIdx, setClipIdx] = useState(0);
  const [t, setT] = useState(0);
  const [glbIds, setGlbIds] = useState<string[] | null>(null);
  const [lib, setLib] = useState<ClipFile | null>(null);
  useEffect(() => { void loadClipLib().then(setLib); }, []);
  const [status, setStatus] = useState<string>("");
  // estado del avatar 3D, expuesto en data-avatar para pruebas y diagnóstico (D-I3.1-02)
  const [avatar, setAvatar] = useState<"none" | "loading" | "ready" | "error">("none");
  const [avatarErr, setAvatarErr] = useState("");
  const dbg = useMemo(() => debugFromUrl(), []);
  // I6: ?avatar=asl → visor nuevo (src/avatar, /models/avatar_asl.glb) en lugar de los GLB de I3–I5. Opt-in hasta el
  // Control 2 de I7; sin el parámetro (o con ?avatar=legacy) todo sigue como antes.
  // El opt-in queda en la pestaña (sessionStorage): buscar otra palabra navega a /look-up?q=… sin los parámetros.
  // I7 (pedido del usuario): por defecto solo los avatares nuevos Woman / Man; ?avatar=legacy vuelve a los anteriores
  const aslWanted = useMemo(() => aslParam("avatar") !== "legacy", []);
  const [aslOk, setAslOk] = useState<boolean | null>(aslWanted ? null : false);
  useEffect(() => { if (aslWanted) void aslAvailable().then(setAslOk); }, [aslWanted]);
  const aslMode = aslOk === true;
  // I7: mano base en las señas sobre la otra mano: experimental (&manobase=1); por defecto el clip tal cual, como el likeness
  const baseMode = aslMode && aslParam("manobase") === "1";
  // I7: &model=/models/avatar_asl_mujer.glb elige otro GLB del avatar ASL (solo archivos avatar_asl*.glb de /models)
  // &model=/models/avatar_asl_hombre.glb (o _mujer) elige la vista inicial
  useEffect(() => { const m = aslParam("model"); if (m === ASL_MODELS.man) setView("man"); else if (m === ASL_MODELS.woman) setView("woman"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // I3.1 Fase 4 (D-I3.1-07): ?hand=1.2 → tamaño de la mano del avatar (0,8–1,5; por defecto 1 = anatómico)
  useMemo(() => { const h = Number(new URLSearchParams(location.search).get("hand")); RIG_CFG.handScale = h >= 0.8 && h <= 1.5 ? h : 1; }, []);
  useEffect(() => setMirror(mirrored), [mirrored]);
  useEffect(() => { void import("./player/glbAvatar").then((m) => m.availableAvatars()).then((a) => setGlbIds(a.map((x) => x.id))).catch(() => setGlbIds([])); }, []);
  // D-I3.1-01: solo Woman / Man en la interfaz; Simple, Skeleton y Classic quedan para ?debug=1
  const baseView: AvatarView = aslMode ? (view === "man" || view === "man_3d" ? "man" : "woman") : dbg ? view : view === "man" ? "man" : PRIVATE_VIEWS.has(view) && glbIds?.includes(view) ? view : "woman";
  const glbMissing = isGlbView(baseView) && glbIds !== null && !glbIds.includes(baseView);
  const effView: AvatarView = dbg && glbMissing ? "simple" : baseView;
  const views = aslMode ? VIEWS.filter((o) => o.v === "woman" || o.v === "man") : (dbg ? VIEWS : VIEWS.filter((o) => o.v === "woman" || o.v === "man" || PRIVATE_VIEWS.has(o.v)))
    .filter((o) => !PRIVATE_VIEWS.has(o.v) || !!glbIds?.includes(o.v));

  // I8 (H1): cada video tiene su fps; aquí se lleva a los 30 de la línea de tiempo para que dure lo mismo que el original
  // I4: si hay clip limpio, su duración manda (los frames de la plantilla se remuestrean a esa longitud)
  // letras con movimiento (J, Z): su clip dura ~1 s; al deletrear más rápido se acorta con el ritmo (≥ 8 cuadros)
  const eff = useMemo(() => clips.map((c) => {
    const k = lib?.clips[clipKey(c)];
    if (!k || k.n <= 1) return atPlayerSpeed(c);
    const n = c.kind === "letter" ? Math.min(k.n, Math.max(8, Math.round(nFrames(c.frames) * 1.6))) : k.n;
    return { ...c, frames: resampleFrames(c.frames, n), fps: PLAYER_FPS };
  }), [clips, lib]);
  const tl = useMemo(() => buildTimeline(eff.map((c) => c.frames), eff.length > 1 ? transFrames ?? TRANS : 0), [eff, transFrames]);
  const poses = useMemo(() => buildPoses(eff, lib, transFrames ?? TRANS), [eff, lib, transFrames]);
  const T = nFrames(tl.frames);
  const signSegs = tl.segments.filter((s) => !s.transition);
  // I7: mano base de las señas sobre la otra mano (solo visor ASL): fonología de la seña + punto bajo el recorrido dominante
  const [fono, setFono] = useState<Record<string, Phonology | null>>({});
  useEffect(() => {
    if (!baseMode) return;
    const ids = [...new Set(eff.filter((c) => c.kind === "sign" && c.id).map((c) => c.id!))].filter((id) => !(id in fonoCache));
    if (!ids.length) { setFono({ ...fonoCache }); return; }
    let live = true;
    void Promise.all(ids.map((id) => fetch(`/api/v1/signs/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j: { fonologia?: Phonology } | null) => { fonoCache[id] = j?.fonologia ?? null; }))).then(() => { if (live) setFono({ ...fonoCache }); });
    return () => { live = false; };
  }, [eff, baseMode]);
  const baseRef = useRef<(BaseHandPlan | null)[]>([]);
  baseRef.current = useMemo(() => eff.map((c, i) => {
    const seg = tl.segments.find((g) => !g.transition && g.clip === i);
    // señas armadas (TOUCH…): siempre en el visor ASL, desde su descripción
    const arm = aslMode && c.kind === "sign" ? ARMADAS[c.label.toLowerCase()] : undefined;
    if (arm && seg && poses.length >= seg.end) {
      const at = armadaAnchor(poses.slice(seg.start, seg.end), "right");
      return at ? { ...arm.base, at, shift: [0, 0, 0] as [number, number, number], dom: arm.dom } : null;
    }
    const sp = c.kind === "sign" && c.id ? baseHandSpec(fono[c.id]) : null;
    if (!sp || !seg || poses.length < seg.end) return null;
    const r = baseAnchor(poses.slice(seg.start, seg.end), "right", sp.palm);
    return r ? { ...sp, ...r } : null;
  }), [eff, fono, tl, poses, aslMode]);
  const keys = useMemo(() => signSegs.flatMap((s) => keyframes(tl.frames.subarray(s.start * FR, s.end * FR)).map((k) => s.start + k)), [tl]); // eslint-disable-line react-hooks/exhaustive-deps
  const hints = useMemo<(WatchHints | null)[]>(() => clips.map((c) => (c.kind === "letter"
    ? { hand: mirror ? "left" : "right", palm: LETTER_MOTION[c.label]?.palm ?? "Toward the viewer (fingerspelling position)", movement: LETTER_MOTION[c.label]?.movement ?? "Holds still", handshape: `The letter ${c.label}` }
    : describeSign(c.frames, c.aspect ?? TEMPLATE_ASPECT, mirror))), [clips, mirror]);

  // estado compartido con el bucle de render (sin re-render por frame)
  const st = useRef({ t: 0, playing, speed, step, loop, view: effView, mirror, seek: null as number | null, focus: "body" as "body" | "hands" | "face", orbit: null as null | ((d: string) => void), setView: null as null | ((v: AvatarView) => void) });
  Object.assign(st.current, { playing, speed, step, loop, mirror });
  const seek = (f: number) => { st.current.seek = Math.max(0, Math.min(T - 1, f)); };
  useEffect(() => { st.current.t = 0; setT(0); setClipIdx(0); }, [tl]);
  useEffect(() => { if (slow > 0) { setSpeed(0.25); st.current.seek = 0; setPlaying(true); } }, [slow]);
  // `seekClip` (n cambia en cada pedido): ir a ese clip y quedarse quieto en la mitad de la seña o letra
  useEffect(() => {
    const g = seekClip && signSegs[seekClip.i];
    if (g) { st.current.seek = Math.round((g.start + g.end - 1) / 2); setPlaying(false); }
  }, [seekClip?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { st.current.view = effView; st.current.setView?.(effView); }, [effView]);

  useEffect(() => {
    let disposed = false, cleanup = () => {};
    if (aslOk === null) return;   // esperar a saber si están los avatares nuevos
    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { createRigFigure } = await import("./player/rigFigure");
      const { createClassic } = await import("./player/classicFigure");
      if (disposed || !host.current) return;
      const el = host.current;
      const w = el.clientWidth, h = Math.max(compact ? 260 : 320, Math.round(w * (compact ? 0.8 : 0.72)));
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h);
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);
      // recuadro de manos: segundo lienzo con la misma escena y una cámara corta que sigue las manos activas
      let handR: InstanceType<typeof THREE.WebGLRenderer> | null = null, handCam: InstanceType<typeof THREE.PerspectiveCamera> | null = null;
      const handTgt = new THREE.Vector3(), handDist = { v: 0.5 };
      let handFirst = true;
      if (handZoom && handHost.current) {
        const hw = handHost.current.clientWidth || 240;
        handR = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        handR.setPixelRatio(Math.min(2, devicePixelRatio)); handR.setSize(hw, h);
        handR.toneMapping = THREE.ACESFilmicToneMapping; handR.toneMappingExposure = 1.05;
        handR.domElement.setAttribute("aria-hidden", "true");
        handHost.current.appendChild(handR.domElement);
        handCam = new THREE.PerspectiveCamera(30, hw / h, 0.01, 20);
        handR.setPixelRatio(Math.min(2.5, devicePixelRatio * 1.25));
      }
      const scene = new THREE.Scene();
      // luz suave de tres puntos + cielo neutro
      scene.add(new THREE.HemisphereLight(0xffffff, 0xe7e1f4, 1.5));
      const key = new THREE.DirectionalLight(0xfff3e8, 2.3); key.position.set(0.7, 2.1, 1.6); scene.add(key);
      const fill = new THREE.DirectionalLight(0xeef0ff, 0.9); fill.position.set(-1.2, 1.4, 1.0); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(0, 2.0, -1.6); scene.add(rim);
      const aslScene = aslMode ? await import("@/avatar/scene") : null;
      if (aslScene) { scene.clear(); aslScene.setupRenderer(renderer); if (handR) aslScene.setupRenderer(handR); aslScene.addAslLights(scene); }
      // luces propias del recuadro de la mano (siguen a su cámara; apagadas para la vista principal) y contorno fino en
      // cada dedo (casco invertido, sirve con mallas con esqueleto): los dedos se separan y M / N / E se leen mejor
      let handLights: InstanceType<typeof THREE.Group> | null = null;
      let outline: { render: (s: InstanceType<typeof THREE.Scene>, c: InstanceType<typeof THREE.PerspectiveCamera>) => void } | null = null;
      if (handR && handCam && handOnly) {
        handLights = new THREE.Group();
        const k1 = new THREE.DirectionalLight(0xfff1e6, 0.9); k1.position.set(-0.35, 0.45, 0.6);
        const k2 = new THREE.DirectionalLight(0xe8eeff, 0.25); k2.position.set(0.5, -0.1, 0.4);
        const k3 = new THREE.DirectionalLight(0xffffff, 0.7); k3.position.set(0.1, 0.5, -0.8);
        for (const l of [k1, k2, k3]) { l.target.position.set(0, 0, -1); handLights.add(l, l.target); }
        handCam.add(handLights); scene.add(handCam); handLights.visible = false;
        const { OutlineEffect } = await import("three/examples/jsm/effects/OutlineEffect.js");
        outline = new OutlineEffect(handR, { defaultThickness: 0.007, defaultColor: [0.24, 0.12, 0.08], defaultAlpha: 1 });
      }
      const camera = new THREE.PerspectiveCamera(compact ? 34 : 30, w / h, 0.01, 20);
      const presets = { rig: { pos: new THREE.Vector3(0, 1.4, 1.75), target: new THREE.Vector3(0, 1.36, 0.08) }, img: { pos: new THREE.Vector3(0, 0.05, 2.1), target: new THREE.Vector3(0, 0.05, 0) } };
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false; controls.minDistance = 0.6; controls.maxDistance = 4;
      const rigRoot = new THREE.Group(), imgRoot = new THREE.Group(), glbRoot = new THREE.Group();
      scene.add(rigRoot, imgRoot, glbRoot);
      const rig = createRigFigure(rigRoot), classic = createClassic(imgRoot);
      let glb: { apply: (p: RigPose) => void; id: string; tick?: (dt: number) => void; idle?: (on: boolean) => void; base?: (b: BaseHandPlan | null, mirror: boolean) => void; baseU?: (u: number) => void } | null = null;
      let lastBase: BaseHandPlan | null | undefined, lastMirror = false;
      const preset = (k: "rig" | "img") => { camera.position.copy(presets[k].pos); controls.target.copy(presets[k].target); };
      const kind = (v: AvatarView) => (v === "skeleton" || v === "classic" ? "img" : "rig");
      preset(kind(st.current.view));
      st.current.setView = async (v) => {
        preset(kind(v));
        if (isGlbView(v) && glb?.id !== v) {
          setStatus(aslMode ? "Loading signer…" : "Loading the 3D signer…"); setAvatar("loading"); setAvatarErr("");
          try {
            if (aslScene) {
              const { loadAslModel } = await import("@/avatar/load");
              const { createAvatarController } = await import("@/avatar/controller");
              const model = await loadAslModel(renderer, v === "man" ? ASL_MODELS.man : ASL_MODELS.woman, (f) => setStatus(`Loading signer… ${Math.round(f * 100)}%`));
              if (disposed) return;
              const ctl = createAvatarController(model);
              if (dbg) (window as unknown as { __aslCtl?: unknown }).__aslCtl = ctl;   // diagnóstico (?debug=1)
              glbRoot.clear(); glbRoot.add(model.root);
              const f = aslScene.computeFraming(model, w / h, 0, aslScene.highestHand(model, ctl, poses));
              camera.fov = f.fov; camera.updateProjectionMatrix(); camera.position.copy(f.position); controls.target.copy(f.target);
              presets.rig = { pos: f.position.clone(), target: f.target.clone() };
              glb = { apply: (p) => ctl.setSignPose(p), tick: (d) => ctl.update(d), idle: (on) => ctl.setIdle(on), id: v,
                base: (b, m) => ctl.setBaseHand(b && { side: m ? "right" : "left", at: [m ? -b.at[0] : b.at[0], b.at[1], b.at[2]], shift: [m ? -b.shift[0] : b.shift[0], b.shift[1], b.shift[2]], palm: b.palm, shape: b.shape, dom: b.dom }),
                baseU: (u) => ctl.setBaseProgress(u) }; setStatus(""); setAvatar("ready"); clearAvatarError();
              return;
            }
            const m = await import("./player/glbAvatar");
            const entry = (await m.availableAvatars()).find((a) => a.id === v);
            if (!entry) throw new Error(`${v}.glb is not listed in /avatars/index.json`);
            const g = await m.loadGlb(entry, renderer, (f) => setStatus(`Loading the 3D signer… ${Math.round(f * 100)}%`));
            if (disposed) return;
            glbRoot.clear(); glbRoot.add(g.root); glb = { apply: g.apply, id: v }; setStatus(""); setAvatar("ready"); clearAvatarError();
          } catch (e) {
            // D-I3.1-03: nunca cambiar en silencio a otra figura; con ?debug=1 se sigue viendo la figura simple
            glb = null; setStatus(""); setAvatar("error");
            const msg = e instanceof Error ? e.message : String(e);
            setAvatarErr(msg); recordAvatarError(v, msg);
            console.error(`[signseal] 3D signer "${v}" failed to load:`, e);
          }
        } else if (!isGlbView(v)) setAvatar("none");
      };
      void st.current.setView(st.current.view);

      st.current.orbit = (d: string) => {
        if (d === "hands" || d === "face") { st.current.focus = d; return; }
        st.current.focus = "body";
        if (d === "reset") { preset(kind(st.current.view)); return; }
        const off = camera.position.clone().sub(controls.target);
        const s = new THREE.Spherical().setFromVector3(off);
        if (d === "left") s.theta -= Math.PI / 9; if (d === "right") s.theta += Math.PI / 9;
        if (d === "up") s.phi = Math.max(0.3, s.phi - Math.PI / 12); if (d === "down") s.phi = Math.min(Math.PI - 0.3, s.phi + Math.PI / 12);
        camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));
      };

      let raf = 0, last = performance.now(), lastUi = 0, idleT = 0;
      const t0 = performance.now();
      const loop = (now: number) => {
        // el primer `now` de rAF puede ser ANTERIOR al performance.now() guardado: dt negativo → t < 0 → poses[-1]
        // indefinida → excepción → el bucle moría y el lienzo quedaba en blanco (D-I3.1-01, diagnóstico I3.1)
        const s = st.current, dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
        raf = requestAnimationFrame(loop);
        try {
        if (s.playing) idleT += dt;     // respiración y parpadeo solo al reproducir: en pausa la imagen queda quieta (estudio)
        if (s.seek !== null) { s.t = s.seek; s.seek = null; }
        else if (s.playing && T > 1) {
          const prev = s.t;
          s.t += dt * PLAYER_FPS * s.speed;
          if (s.step) {                                   // paso a paso: pausa al final de cada seña
            const seg = signSegs.find((g) => prev >= g.start && prev < g.end - 1);
            if (seg && s.t >= seg.end - 1) { s.t = seg.end - 1; s.playing = false; setPlaying(false); }
          }
          if (s.t >= T - 1) { if (s.step || !s.loop) { s.t = T - 1; s.playing = false; setPlaying(false); } else s.t = 0; }
        }
        if (!(s.t >= 0)) s.t = 0; if (s.t > T - 1) s.t = Math.max(0, T - 1);
        const i0 = Math.min(Math.max(0, T - 1), Math.floor(s.t)), i1 = Math.min(T - 1, i0 + 1), wgt = Math.max(0, s.t - i0);
        const v = s.view, isImg = v === "skeleton" || v === "classic", useGlb = isGlbView(v) && glb?.id === v;
        imgRoot.visible = isImg; rigRoot.visible = !isImg && !useGlb && (dbg || !isGlbView(v)); glbRoot.visible = useGlb;
        if (T > 0 && poses.length >= T) {
          if (isImg) classic.draw(wgt > 0.01 ? lerpFrame(tl.frames.subarray(i0 * FR, (i0 + 1) * FR), tl.frames.subarray(i1 * FR, (i1 + 1) * FR), wgt) : tl.frames.subarray(i0 * FR, (i0 + 1) * FR), s.mirror, v as "skeleton" | "classic");
          else {
            let p = wgt > 0.01 ? slerpPose(poses[i0], poses[i1], wgt) : poses[i0];
            if (s.mirror) p = mirrorPose(p);
            if (useGlb && glb!.base) {
              const seg = tl.segments.find((g) => s.t >= g.start && s.t < g.end);
              const b = seg && !seg.transition ? baseRef.current[seg.clip] ?? null : null;
              if (b !== lastBase || s.mirror !== lastMirror) { glb!.base(b, s.mirror); lastBase = b; lastMirror = s.mirror; }
              if (b?.dom && seg) glb!.baseU?.((s.t - seg.start) / Math.max(1, seg.end - seg.start - 1));
            }
            if (useGlb) { glb!.idle?.(s.playing); glb!.apply(glb!.tick ? p : withIdle(p, idleT)); glb!.tick?.(dt); } else rig.update(p, (now - t0) / 1000, still);
            // acercar a manos o cara: la cámara sigue el punto (manos activas o nariz) a distancia corta
            if (s.focus !== "body") {
              const tgt = new THREE.Vector3();
              if (useGlb) {
                glbRoot.updateMatrixWorld(true);
                const names = s.focus === "face" ? ["head"] : ["leftHand", "rightHand"];
                const ps = names.map((n) => glbRoot.getObjectByName(n)?.getWorldPosition(new THREE.Vector3())).filter(Boolean) as InstanceType<typeof THREE.Vector3>[];
                if (s.focus === "face") ps.forEach((q) => q.y += 0.07);
                // manos: la más alta (la activa); si están a la par, el punto medio
                const pick = s.focus === "hands" && ps.length === 2 && Math.abs(ps[0].y - ps[1].y) > 0.08 ? [ps[0].y > ps[1].y ? ps[0] : ps[1]] : ps;
                pick.forEach((q) => tgt.add(q)); if (pick.length) tgt.divideScalar(pick.length);
              } else {
                const w = fk(p).pos;
                const ids = s.focus === "face" ? [BONE_INDEX.head] : [BONE_INDEX.leftHand, BONE_INDEX.rightHand];
                const vs = ids.map((i) => new THREE.Vector3(...w[i]));
                const pick = vs.length === 2 && Math.abs(vs[0].y - vs[1].y) > 0.08 ? [vs[0].y > vs[1].y ? vs[0] : vs[1]] : vs;
                pick.forEach((q) => tgt.add(q)); tgt.divideScalar(pick.length);
                if (s.focus === "face") tgt.y += 0.07;
                tgt.applyMatrix4(rigRoot.matrixWorld);
              }
              const d0 = s.focus === "face" ? 0.5 : 0.6;
              controls.target.lerp(tgt, s.seek === null && s.playing ? 0.15 : 1);
              const dir = camera.position.clone().sub(controls.target).normalize();
              camera.position.copy(controls.target).addScaledVector(dir, d0);
            }
          }
        }
        controls.update(); renderer.render(scene, camera);
        if (handR && handCam && T > 0 && poses.length >= T) {
          // manos levantadas (las que están cerca de la más alta); la de reposo, abajo, queda fuera del cuadro
          const useGlb = isGlbView(s.view) && glb?.id === s.view;
          let ps: InstanceType<typeof THREE.Vector3>[] = [];
          if (useGlb) {
            glbRoot.updateMatrixWorld(true);
            ps = ["leftHand", "rightHand"].map((n) => glbRoot.getObjectByName(n)?.getWorldPosition(new THREE.Vector3())).filter(Boolean) as InstanceType<typeof THREE.Vector3>[];
          } else if (s.view !== "skeleton" && s.view !== "classic") {
            const i0 = Math.min(T - 1, Math.max(0, Math.floor(s.t)));
            const p = s.mirror ? mirrorPose(poses[i0]) : poses[i0], w_ = fk(p).pos;
            ps = [BONE_INDEX.leftHand, BONE_INDEX.rightHand].map((i) => new THREE.Vector3(...w_[i]).applyMatrix4(rigRoot.matrixWorld));
          }
          if (ps.length) {
            const top = Math.max(...ps.map((q) => q.y)), up = handOnly ? [ps.reduce((a, q) => (q.y > a.y ? q : a))] : ps.filter((q) => q.y > top - 0.12);
            const tgt = up.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(up.length);
            const spread = up.length > 1 ? up[0].distanceTo(up[1]) : 0;
            // hacia los dedos: el hueso de la mano está en la muñeca. Solo la mano: el centro real (muñeca → base del dedo
            // medio, casi en los nudillos), apunte donde apunte la mano
            const hs = handOnly && useGlb ? (ps.indexOf(up[0]) === 0 ? "left" : "right") : null;
            const mp = hs ? glbRoot.getObjectByName(`${hs}MiddleProximal`)?.getWorldPosition(new THREE.Vector3()) : null;
            if (mp) tgt.lerp(mp, 0.95); else tgt.y += 0.06;
            // seguimiento lento: la cámara no anula el trazo de J y Z (ni el deslizamiento de las letras dobles)
            // pero si la mano se aleja mucho (sube desde el reposo al empezar una palabra) la alcanza: si no, el recuadro
            // quedaba vacío un instante. Los trazos de J/Z y los deslizamientos son de pocos cm y siguen con el paso lento
            const lejos = handTgt.distanceTo(tgt);
            const k = handFirst || !s.playing ? 1 : Math.min(1, Math.max(0.05, (lejos - 0.05) / 0.1)); handFirst = false;
            handTgt.lerp(tgt, k); handDist.v += ((handOnly ? 0.44 : 0.62) + spread * 1.2 - handDist.v) * k;
            // de frente y a la altura de la mano (como una cámara frente a quien seña): desde arriba se ve el puño por
            // encima y las letras cerradas (A, S, E…) parecen abiertas
            const dir = camera.position.clone().sub(controls.target); dir.y = 0; dir.normalize();
            handCam.position.copy(handTgt).addScaledVector(dir, handDist.v); handCam.lookAt(handTgt);
            // solo la mano: el avatar trae cada mano como malla propia (hand_left / hand_right); el resto se oculta solo
            // mientras se dibuja el recuadro (sin planos de recorte: cortaban dedos según la pose)
            // Se dibuja una copia de esa mano con la muñeca rígida y el borde tapado (zoomHand.ts): la original, sin la
            // manga, mostraba el hueco de la muñeca y en I / J / P el borde estirado en punta
            const hidden: { visible: boolean }[] = [];
            const handNode = handOnly && hs ? glbRoot.getObjectByName(`hand_${hs}`) : undefined;
            const zoom = handNode ? zoomHandMeshes(THREE, handNode, hs!) : [];
            if (zoom.length) {
              glbRoot.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh && o.visible) { o.visible = false; hidden.push(o); } });
              for (const z of zoom) z.visible = true;
            }
            if (outline && handLights) { handLights.visible = true; outline.render(scene, handCam); handLights.visible = false; }
            else handR.render(scene, handCam);
            for (const z of zoom) z.visible = false;
            for (const o of hidden) o.visible = true;
          }
        }
        if (now - lastUi > 100) { lastUi = now; setT(s.t); const seg = tl.segments.find((g) => s.t >= g.start && s.t < g.end); if (seg) setClipIdx(seg.clip); }
        } catch (e) {
          // un frame malo no debe parar la animación: se informa una vez y el bucle sigue
          if (!loopErr) { loopErr = true; console.error("[signseal] player frame error:", e); }
        }
      };
      let loopErr = false;
      raf = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(raf); controls.dispose(); rig.dispose(); classic.dispose(); renderer.dispose();
        el.removeChild(renderer.domElement);
        if (handR) { handR.dispose(); handR.domElement.remove(); } st.current.orbit = null; st.current.setView = null;
      };
    })();
    return () => { disposed = true; cleanup(); };
  }, [tl, poses, aslOk]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onClip?.(clipIdx); }, [clipIdx]); // eslint-disable-line react-hooks/exhaustive-deps
  const goSign = (d: number) => { const i = Math.max(0, Math.min(signSegs.length - 1, clipIdx + d)); seek(signSegs[i].start); setPlaying(false); };
  const goKey = (d: number) => {
    const cur = st.current.t;
    const k = d > 0 ? keys.find((x) => x > cur + 0.5) : [...keys].reverse().find((x) => x < cur - 0.5);
    if (k !== undefined) seek(k); setPlaying(false);
  };
  const repeatSign = () => { const s = signSegs[clipIdx]; if (s) { seek(s.start); setPlaying(true); } };
  const onKey = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "SELECT" || (tag === "INPUT" && (e.target as HTMLInputElement).type !== "checkbox")) return;
    if ((tag === "BUTTON" || tag === "INPUT") && (e.key === " " || e.key === "Enter")) return;
    if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    else if (e.key === "ArrowRight") { e.preventDefault(); e.shiftKey ? goSign(1) : goKey(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); e.shiftKey ? goSign(-1) : goKey(-1); }
    else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); repeatSign(); }
  };
  const cur = clips[clipIdx];
  // I8 (H5): "sin revisar" y "baja fidelidad" son avisos distintos; en una secuencia, las de baja fidelidad se nombran
  // también debajo, porque al deletrear rápido el aviso de cada letra dura un instante
  const fidelity = cur && lib !== null ? fidelityOf(cur, hasCleanClip(lib, cur)) : null;
  const lowList = lib !== null && clips.length > 1 ? [...new Set(clips.filter((c) => fidelityOf(c, hasCleanClip(lib, c)) === "low").map((c) => (c.kind === "letter" ? c.label.toUpperCase() : c.label)))] : [];
  const hint = hints[clipIdx];
  const ib = "h-12 w-12";
  const tog = (on: boolean) => cn("min-h-12 gap-2 px-3", on ? "bg-brand-100 text-brand-950 ring-2 ring-brand-700" : "");
  const viewLabel = VIEWS.find((x) => x.v === effView)?.label ?? "";
  return (
    <section className={cn("space-y-3", className)} aria-label="Sign player" onKeyDown={onKey} data-testid="sign-player" data-view={effView} data-avatar={avatar} data-playing={playing ? "1" : "0"}
      data-clip={cur ? (lib && hasCleanClip(lib, cur) ? "clean" : "draft") : "none"} data-clip-key={cur ? clipKey(cur) : ""} data-fidelity={fidelity ?? "none"}>
      <div className={cn(handZoom && "grid gap-3", handZoom && (compact ? "grid-cols-2" : "sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"))}>
      <div className="relative">
        <div ref={host} className="w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#f7f6fb_60%,#eee8fb_100%)] ring-1 ring-line" role="img"
          aria-label={cur ? `${viewLabel} signing ${cur.kind === "letter" ? `the letter ${cur.label}` : cur.label}, ${clipIdx + 1} of ${clips.length}, ${playing ? "playing" : "paused"}` : "Reference figure"} />
        <div className="pointer-events-none absolute left-3 top-3 flex max-w-[65%] flex-col items-start gap-1">
          <p className="rounded-xl bg-white/95 px-3 py-1 text-lg font-semibold text-brand-950 shadow-sm" aria-live="polite" data-testid="player-label">
            {cur ? (cur.kind === "letter" ? `Letter ${cur.label}` : cur.label) : ""} <span className="text-sm font-normal text-muted">{clipIdx + 1}/{clips.length}</span>
          </p>
          {cur?.note && <Badge tone="amber">{cur.note}</Badge>}
          {fidelity === "unreviewed" && <Badge tone="amber" data-testid="fidelity-unreviewed">Not reviewed yet</Badge>}
          {fidelity === "low" && <Badge tone="rose" className="rounded-xl font-semibold" data-testid="fidelity-low">Low accuracy: may look wrong</Badge>}
          {status && <p className="rounded-lg bg-white/95 px-2 py-1 text-sm text-ink" role="status">{status}</p>}
        </div>
        {avatar === "error" && (
          <div className="absolute inset-x-6 top-1/3 mx-auto max-w-sm space-y-3 rounded-2xl bg-white p-5 text-center shadow-lg ring-1 ring-bad-700" role="alert" data-testid="avatar-error">
            <p className="text-lg font-semibold text-ink">The 3D signer couldn't load.</p>
            {avatarErr && <p className="break-words text-sm text-muted">{avatarErr}</p>}
            <div className="flex items-center justify-center gap-3">
              <Button onClick={() => void st.current.setView?.(effView)} data-testid="avatar-retry">Retry</Button>
              <a href="/status" className="font-medium text-brand-900 underline">Check status</a>
            </div>
            {dbg && <p className="text-xs text-muted">Debug: showing the simple figure behind this message.</p>}
          </div>
        )}
        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-xl bg-white/95 pl-2 text-sm text-ink shadow-sm">
          <Eye aria-hidden className="h-4 w-4 text-brand-700" />
          <select value={effView} onChange={(e) => setView(e.target.value as AvatarView)} className="min-h-11 rounded-xl bg-transparent pr-1 font-medium" data-testid="view-select" aria-label="Signer">
            {views.map((o) => { const off = dbg && isGlbView(o.v) && glbIds !== null && !glbIds.includes(o.v);
              return <option key={o.v} value={o.v} disabled={off}>{o.label}{off ? " (not built yet)" : ""}</option>; })}
          </select>
        </div>
      </div>
      {handZoom && (
        <div className="relative">
          <div ref={handHost} className="w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_40%,#ffffff_0%,#f3f1f8_70%,#e9e3f7_100%)] ring-1 ring-line" role="img"
            aria-label="Close-up of the hands" data-testid="hand-zoom" />
          <p className="pointer-events-none absolute left-3 top-3 rounded-xl bg-white/95 px-3 py-1 text-sm font-semibold text-brand-950 shadow-sm"><Hand aria-hidden className="mr-1 inline h-4 w-4" />{handOnly ? "Hand close-up" : "Hands close-up"}</p>
        </div>
      )}
      </div>
      {lowList.length > 0 && <p className="rounded-xl bg-rose-100 px-4 py-2 text-sm text-rose-700" data-testid="fidelity-low-list"><strong>Low accuracy:</strong> {lowList.join(", ")}. The 3D signer may show {lowList.length > 1 ? "these" : "this one"} wrong.</p>}
      <div className="relative pb-1">
        <input type="range" min={0} max={Math.max(0, T - 1)} step={1} value={Math.round(t)} aria-label="Position"
          aria-valuetext={cur ? `${cur.kind === "letter" ? `Letter ${cur.label}` : cur.label}, sign ${clipIdx + 1} of ${clips.length}` : undefined}
          onChange={(e) => { seek(Number(e.target.value)); setPlaying(false); }} className="w-full accent-brand-700" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1">
          {signSegs.map((s, i) => <span key={i} className={cn("absolute h-1 rounded-full", i === clipIdx ? "bg-brand-700" : "bg-brand-200")}
            style={{ left: `${(s.start / Math.max(1, T - 1)) * 100}%`, width: `${((Math.min(s.end, T - 1) - s.start) / Math.max(1, T - 1)) * 100}%` }} />)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface p-2" role="toolbar" aria-label="Playback">
        <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(-1)} aria-label="Previous sign"><ChevronsLeft aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goKey(-1)} aria-label="Previous keyframe"><ChevronLeft aria-hidden /></Button>
        <Button size="icon" className="h-14 w-14 rounded-full" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"} data-testid="play">
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}</Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goKey(1)} aria-label="Next keyframe" data-testid="next-key"><ChevronRight aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(1)} aria-label="Next sign" data-testid="next-sign"><ChevronsRight aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={repeatSign} aria-label="Repeat this sign" data-testid="repeat-sign"><Repeat1 aria-hidden /></Button>
        <Button variant="ghost" className={tog(loop)} onClick={() => setLoop((l) => !l)} aria-pressed={loop} data-testid="loop"><Repeat aria-hidden className="h-5 w-5" />Loop</Button>
        <div role="radiogroup" aria-label="Speed" className="flex items-center rounded-xl bg-white p-1 ring-1 ring-line" data-testid="speed">
          {SPEEDS.map((s) => <button key={s} type="button" role="radio" aria-checked={speed === s} onClick={() => setSpeed(s)} data-testid={`speed-${s}`}
            className={cn("min-h-10 min-w-12 rounded-lg px-2 text-sm font-medium", speed === s ? "bg-brand-900 text-white" : "text-brand-900 hover:bg-brand-100")}>{s}×</button>)}
        </div>
        <label className={cn("flex cursor-pointer items-center rounded-xl text-sm font-medium text-brand-900", tog(step))}>
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={step} onChange={(e) => setStep(e.target.checked)} data-testid="step-mode" /><Footprints aria-hidden className="h-5 w-5" />Step by step</label>
        <label className={cn("flex cursor-pointer items-center rounded-xl text-sm font-medium text-brand-900", tog(mirror))}>
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={mirror} onChange={(e) => setMirror(e.target.checked)} data-testid="mirror" /><FlipHorizontal2 aria-hidden className="h-5 w-5" />Mirror</label>
      </div>
      {step && hint && (
        <aside className="hl space-y-1 rounded-xl px-4 py-3" aria-label="What to watch" data-testid="watch-panel">
          <p className="font-semibold">What to watch{cur ? ` — ${cur.kind === "letter" ? `letter ${cur.label}` : cur.label}` : ""}</p>
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <li><strong>Active hand:</strong> {hint.hand === "both" ? "both hands" : `the ${hint.hand} hand on screen`}</li>
            <li><strong>Handshape:</strong> {hint.handshape}</li>
            <li><strong>Palm:</strong> {hint.palm}</li>
            <li><strong>Movement:</strong> {hint.movement}</li>
          </ul>
          <p className="text-xs">A guide computed from the reference, not a linguistic description.</p>
        </aside>
      )}
      {!compact && <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Camera">
        <span className="mr-1 text-sm text-muted">Camera</span>
        {!(effView === "skeleton" || effView === "classic") && <>
          <Button variant="ghost" size="md" onClick={() => st.current.orbit?.("hands")} data-testid="cam-hands"><Hand aria-hidden className="h-5 w-5" />Hands</Button>
          <Button variant="ghost" size="md" onClick={() => st.current.orbit?.("face")} data-testid="cam-face"><Smile aria-hidden className="h-5 w-5" />Face</Button>
        </>}
        {([["left", ArrowLeft, "Rotate left"], ["right", ArrowRight, "Rotate right"], ["up", ArrowUp, "Look from above"], ["down", ArrowDown, "Look from below"], ["reset", RotateCcw, "Whole body"]] as const).map(([d, I, l]) => (
          <Button key={d} variant="ghost" size="icon" className={ib} onClick={() => st.current.orbit?.(d)} aria-label={l}><I aria-hidden /></Button>
        ))}
        <span className="ml-auto text-xs text-muted">Space: play/pause · ←/→: keyframe · Shift+←/→: sign · R: repeat sign · drag to rotate</span>
      </div>}
    </section>
  );
}

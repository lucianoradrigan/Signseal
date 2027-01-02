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
import { ChevronDown, Film, StepBack, StepForward, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pause, Play, RotateCcw, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Repeat, Repeat1, FlipHorizontal2, Footprints, Eye, Hand, Rotate3d, Smile } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BONE_INDEX, BONES, decodeClip, RIG_CFG, rigMath, describeSign, fk, FR, keyframes, lerpFrame, mirrorPose, nFrames, PLAYER_FPS, type RigPose, slerpPose,
  TEMPLATE_ASPECT, type WatchHints,
} from "@signseal/asl-core";
import { aslAvailable, aslParam, type AslModels, chooseModels, type Preview } from "@/lib/aslModels";
import { breathe, inSteps } from "@/lib/inSteps";
import { ASL_ARMS, ASL_MODELS, ASL_REALISM, ASL_SLEEVES, ASL_SLEEVES_B, buildSequence, clipKey, type ClipLib, handFollow, hasCleanClip, isI8, isStillLetter, loadClipLib, type PlayerClip, type Sequence, signRest, TRANS } from "@/lib/playerPoses";
import { LETTER_MOTION, SIDEWAYS } from "@/lib/letters";
import { onScreen, reducedMotion } from "@/lib/device";
import { fade } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { type AvatarView, debugFromUrl, useSettings } from "@/store/settings";
import { clearAvatarError, recordAvatarError } from "@/lib/avatarStatus";
import { fidelityOf } from "@/lib/fidelity";
import { Button, CHOSEN, GROUP, segment } from "./ui/button";
import { Badge } from "./ui/card";
import { zoomHandMeshes } from "@/avatar/zoomHand";
import { autoView, HAND_VIEWS, handsAlone, handsInUse, type HandView, type HandViewName, leadHand, NEAR, type Side } from "@/lib/handView";
import { handKey, HandZoomControls, useHandGestures } from "./HandZoomControls";
import { findReference, type Reference } from "@/lib/referenceVideo";
import { type DrawVideo, ReferenceVideo } from "./ReferenceVideo";
import { ARMADAS, armadaPlan, baseAnchor, type BaseHandPlan, baseHandSpec, type Phonology } from "@/avatar/baseHand";

export type { PlayerClip };
/** qué se está viendo, para quien revisa (T20): lo adjunta a su ficha. `glb`: de dónde se cargó el avatar, o null mientras no está en pantalla */
export interface PlayerSeen { avatar: AvatarView; glb: string | null; speed: number; mirror: boolean; view: HandViewName; playing: boolean; /** cuadro de la seña, a 30 por segundo, en el momento de preguntar */ frame: () => number }
/** en la práctica: segundos quieto antes de dejar de dibujar (el reposo del avatar tarda 0,4 s en apagarse), y cuántos cuadros seguidos de más de 25 ms hacen que los dos lienzos se turnen */
const CALM = 0.8, LATE = { ms: 25, frames: 12 };
/** sentido de giro de la cámara que lleva el índice de la P hacia el centro del cuerpo */
const SIGN = -1;
/** lo mínimo que dura cada ángulo de la mano cuando cambian solos */
const ANGLE_MS = 2500;
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5];
/** los 21 puntos de cada mano en el rig de asl-core, para las figuras sin GLB */
const RIG_HAND = Object.fromEntries((["left", "right"] as const).map((s) => [s, BONES.flatMap((b, i) => (b.name.startsWith(s) && b.landmark !== undefined ? [{ i, lm: b.landmark }] : [])).sort((a, b) => a.lm - b.lm).map((x) => x.i)])) as Record<Side, number[]>;
const VIEWS: { v: AvatarView; label: string }[] = [
  { v: "woman", label: "Woman" }, { v: "man", label: "Man" },
  { v: "woman_3d", label: "Woman (likeness)" }, { v: "man_3d", label: "Man (likeness)" },
  { v: "woman_i3", label: "Woman (I3)" }, { v: "man_i3", label: "Man (I3)" }, { v: "simple", label: "Simple figure" },
  { v: "skeleton", label: "Skeleton" }, { v: "classic", label: "Classic figure (v0.1)" },
];
const isGlbView = (v: AvatarView) => v === "woman" || v === "man" || v === "woman_3d" || v === "man_3d" || v === "woman_i3" || v === "man_i3";
/** I5: vistas privadas (solo aparecen si su GLB está en /avatars/private/) */
const PRIVATE_VIEWS = new Set<AvatarView>(["woman_3d", "man_3d"]);
const fonoCache: Record<string, Phonology | null> = {};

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

/** true si se muestran los avatares nuevos (sus GLB están en esta máquina y no se pidió ?avatar=legacy) */
export function useAslAvatars(): boolean {
  const wanted = useMemo(() => aslParam("avatar") !== "legacy", []);
  const [ok, setOk] = useState(false);
  useEffect(() => { if (wanted) void aslAvailable().then(setOk); }, [wanted]);
  return wanted && ok;
}
/**
 * `slow`: al cambiar a un valor > 0 reproduce desde el inicio a 0,25× (botón "slow motion" de la devolución, I2.3).
 * `compact`: sin barra de cámara ni ayuda de teclado (junto a la cámara del usuario).
 * `handOnly` (deletreo): el recuadro muestra solo la mano, sin brazo ni cuerpo.
 * `transFrames`: cuadros de transición entre clips (deletreo a distinta velocidad); `handZoom`: recuadro al lado del
 * avatar con la cámara cerca de las manos activas (Words); `rest`: en un deletreo, el brazo sube y baja (false: la letra
 * queda en su sitio, para mostrar una sola sin que el brazo vaya y venga).
 * `practice` (junto a la cámara): a la vista quedan reproducir, la velocidad y las vistas de la mano; lo demás, en "More controls". El lienzo se
 * ajusta al alto de la ventana.
 * `quiet`: con la imagen quieta deja de dibujar, como en la práctica, y sin cambiar nada más (`/review`, D-I8-92).
 * `hold` (Numbers): segundos que sostiene cada seña al terminarla, con el mismo reloj, antes de pasar a la siguiente o de bajar el brazo. `rate`: la velocidad la
 * elige la página, y aquí no sale su selector. `noVideo`: sin "Reference video" (en un juego, el video dice la respuesta).
 * `palmTurn` (en la práctica): cuánto se gira la vista "Front" de la mano, en radianes, para enseñarla como tiene que verla la cámara de la persona.
 * `sequence` (piloto de Sentences): poses ya armadas, con su cara; `clips` son los suyos. Añade repetir, lento y acercar la cara.
 * `onSeen`: avisa cada vez que cambia lo que se ve (modo supervisión). `flags`: false quita los avisos de fidelidad, que ahí condicionarían el juicio.
 */
export function SignPlayer({ clips, mirrored, onClip, onSeen, className, slow = 0, compact = false, practice = false, quiet = false, transFrames, rest = true, handZoom = false, handOnly = false, seekClip, flags = true, hold = 0, rate, noVideo = false, palmTurn = 0, onBusy, sequence, signers }: { sequence?: Sequence; /** otros GLB, solo para el piloto de Text to ASL */ signers?: AslModels; clips: PlayerClip[]; mirrored: boolean; onClip?: (i: number) => void; onSeen?: (s: PlayerSeen) => void; className?: string; slow?: number; compact?: boolean; practice?: boolean; quiet?: boolean; transFrames?: number; rest?: boolean; handZoom?: boolean; handOnly?: boolean; seekClip?: { i: number; n: number }; flags?: boolean; hold?: number; rate?: number; noVideo?: boolean; palmTurn?: number; /** true mientras carga el avatar: la página se traba y no conviene empezar a contar */ onBusy?: (b: boolean) => void }) {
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
  // cámara del zoom de manos: fuera del bucle de dibujo, así que cambiar de Woman a Man la conserva (I8, T17)
  const [handView, setHandView] = useState<HandView>(() => autoView());
  const [handMove, setHandMove] = useState(false);
  
  // en las prácticas, cada repetición se ve desde otro ángulo; una letra quieta no se repite, así que cambia con el reloj. Elegir una vista lo apaga
  const angles = useSettings((s) => s.angles), setAngles = useSettings((s) => s.setAngles), turning = practice && handZoom && angles && !still;
  // P y O, desde donde la cámara de la persona sí las ve (D-ML-16): "Front" las muestra ya giradas
  const only = practice && clips.length === 1 && clips[0].kind === "letter" ? clips[0].label.toUpperCase() : "", aside = (SIDEWAYS[only] ?? palmTurn) * (mirror ? -1 : 1);
  const viewOf = useCallback((n: HandViewName): HandView => (n === "front" ? { ...autoView(), yaw: SIGN * aside } : autoView(n)), [aside]);
  useEffect(() => { if (practice) setHandView((v) => (turning || v.view === "front" ? viewOf("front") : v)); }, [only, viewOf]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextAngle = useCallback(() => onScreen(handHost.current) && setHandView((v) => viewOf(HAND_VIEWS[(HAND_VIEWS.indexOf(v.view) + 1) % HAND_VIEWS.length])), [viewOf]);
  const chooseHand = useCallback((f: (v: HandView) => HandView) => { if (practice) setAngles(false); setHandView(f); }, [practice, setAngles]);
  useHandGestures(handHost, chooseHand, handMove, handZoom);
  const handHelp = useId(), moreId = useId();
  const [more, setMore] = useState(false), [nearFace, setNearFace] = useState(false);
  // fuera de la práctica, a la vista queda lo de siempre; lo demás, en "More controls", que se recuerda. Quien revisa (`flags` en false) lo ve todo
  const all = useSettings((x) => x.controls) || !flags, setAll = useSettings((x) => x.setControls);
  const [t, setT] = useState(0);
  const [glbIds, setGlbIds] = useState<string[] | null>(null);
  const [lib, setLib] = useState<ClipLib | null>(null);
  useEffect(() => { void loadClipLib().then(setLib); }, []);
  const [status, setStatus] = useState<string>("");
  // estado del avatar 3D, expuesto en data-avatar para pruebas y diagnóstico (D-I3.1-02)
  const [avatar, setAvatar] = useState<"none" | "loading" | "ready" | "error">("none");
  const [avatarErr, setAvatarErr] = useState(""), [broken, setBroken] = useState(false), [painted, setPainted] = useState(false);
  const [glbUrl, setGlbUrl] = useState<{ view: AvatarView; url: string } | null>(null);
  const dbg = useMemo(() => debugFromUrl(), []);
  // I6: ?avatar=asl → visor nuevo (src/avatar, /models/avatar_asl.glb) en lugar de los GLB de I3–I5. Opt-in hasta el
  // Control 2 de I7; sin el parámetro (o con ?avatar=legacy) todo sigue como antes.
  // El opt-in queda en la pestaña (sessionStorage): buscar otra palabra navega a /look-up?q=… sin los parámetros.
  // I7 (pedido del usuario): por defecto solo los avatares nuevos Woman / Man; ?avatar=legacy vuelve a los anteriores
  const aslWanted = useMemo(() => aslParam("avatar") !== "legacy", []);
  const [aslOk, setAslOk] = useState<boolean | null>(aslWanted ? null : false);
  // `?activos=antes`, `?realismo=0` y `?realismo=2` enseñan avatares anteriores; sin ellos, los activos (D-I8-83)
  const [asl, setAsl] = useState<{ models: AslModels; preview: Preview }>({ models: signers ?? ASL_MODELS, preview: null });
  useEffect(() => { if (aslWanted) void aslAvailable().then(async (ok) => { if (ok && !signers) setAsl(await chooseModels()); setAslOk(ok); }); }, [aslWanted, signers]);
  const aslMode = aslOk === true;
  // I7: mano base en las señas sobre la otra mano: experimental (&manobase=1); por defecto el clip tal cual, como el likeness
  const baseMode = aslMode && aslParam("manobase") === "1";
  // I7: &model=/models/avatar_asl_mujer.glb elige otro GLB del avatar ASL (solo archivos avatar_asl*.glb de /models)
  // &model=/models/avatar_asl_hombre_i8.glb (o _mujer_i8) elige la vista inicial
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

  // velocidad de cada video y duración de los clips limpios: ver lib/playerPoses.ts
  const soft = asl.models === ASL_REALISM || asl.models === ASL_ARMS || asl.models === ASL_SLEEVES || asl.models === ASL_SLEEVES_B;
  const tl = useMemo(() => sequence ?? buildSequence(clips, lib, transFrames ?? TRANS, rest, soft), [sequence, clips, lib, transFrames, rest, soft]);
  const { clips: eff, poses } = tl;
  const T = nFrames(tl.frames);
  const signSegs = tl.segments.filter((s) => !s.transition);
  // dónde se sostiene cada seña (`hold`): al terminar; la última, y la que va sola, antes de que el brazo vuelva al reposo
  const holdAt = signSegs.map((g, i) => (i === signSegs.length - 1 && eff[g.clip].kind === "sign" && !(lib && hasCleanClip(lib, eff[g.clip])) ? g.end - 1 - signRest(eff) : g.end - 1));
  // comparador (I8, T18): solo con el recuadro de las manos y si el video está en esta máquina. Empieza cerrado: primero se mira el avatar
  const [reference, setReference] = useState<Reference | null>(null), [compare, setCompare] = useState(false), drawVideo = useRef<DrawVideo | null>(null);
  useEffect(() => {
    let live = true; setReference(null);
    if (handZoom && lib && !noVideo) void findReference(tl, clips, lib).then((r) => { if (live) setReference(r); });
    return () => { live = false; };
  }, [tl, clips, lib, handZoom, noVideo]);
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
    if (aslMode && c.kind === "sign" && ARMADAS[c.label.toLowerCase()] && seg && poses.length >= seg.end) return armadaPlan(c.label, poses.slice(seg.start, seg.end));
    const sp = c.kind === "sign" && c.id ? baseHandSpec(fono[c.id]) : null;
    if (!sp || !seg || poses.length < seg.end) return null;
    const r = baseAnchor(poses.slice(seg.start, seg.end), "right", sp.palm);
    return r ? { ...sp, ...r } : null;
  }), [eff, fono, tl, poses, aslMode]);
  const keys = useMemo(() => signSegs.flatMap((s) => keyframes(tl.frames.subarray(s.start * FR, s.end * FR)).map((k) => s.start + k)), [tl]); // eslint-disable-line react-hooks/exhaustive-deps
  const hints = useMemo<(WatchHints | null)[]>(() => clips.map((c) => (c.kind === "letter"
    ? { hand: mirror ? "left" : "right", palm: LETTER_MOTION[c.label]?.palm ?? "Toward the viewer (fingerspelling position)", movement: LETTER_MOTION[c.label]?.movement ?? "Holds still", handshape: `The letter ${c.label}` }
    : describeSign(c.frames, c.aspect ?? TEMPLATE_ASPECT, mirror))), [clips, mirror]);

  // qué manos entran en el zoom, por clip y sin espejo: en un deletreo la que seña; en una seña, las que usa, primero la que guía
  const handsOf = useMemo<Side[][]>(() => {
    if (!handZoom) return [];
    const idle = lib?.clips.idle ? decodeClip(lib.clips.idle)[0] : null;
    return eff.map((c, i) => {
      const seg = tl.segments.find((g) => !g.transition && g.clip === i);
      if (handOnly || c.kind === "letter" || !seg) return ["right"];
      const ps = poses.slice(seg.start, seg.end), used: Side[] = baseRef.current[i] ? ["left", "right"] : handsInUse(ps, idle, c.id), lead = leadHand(ps, used);
      return [lead, ...used.filter((s) => s !== lead)];
    });
  }, [tl, lib, handZoom, handOnly, fono, aslMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const handsRef = useRef(handsOf); handsRef.current = handsOf;
  // estado compartido con el bucle de render (sin re-render por frame)
  const st = useRef({ t: 0, playing, speed, step, loop, view: effView, mirror, seek: null as number | null, rest: hold, wait: 0, hand: handView, focus: "body" as "body" | "hands" | "face", lap: null as null | (() => void), orbit: null as null | ((d: string) => void), setView: null as null | ((v: AvatarView) => void) });
  Object.assign(st.current, { playing, speed: rate ?? speed, rest: hold, step, loop, mirror, hand: handView });
  // en una repetición muy corta la vista dura al menos ANGLE_MS, para que dé tiempo a mirarla
  const turned = useRef(0);
  st.current.lap = turning ? () => { const now = performance.now(); if (now - turned.current >= ANGLE_MS) { turned.current = now; nextAngle(); } } : null;
  const seek = (f: number) => { st.current.seek = Math.max(0, Math.min(T - 1, f)); };
  // sin bucle, la seña se queda en el último cuadro: reproducir otra vez empieza de nuevo, en lugar de no hacer nada
  const toggle = () => { if (!playing && !loop && !step && T > 1 && (st.current.seek ?? st.current.t) >= T - 1) seek(0); setPlaying((p) => !p); };
  useEffect(() => { st.current.t = 0; st.current.wait = 0; setT(0); setClipIdx(0); }, [tl]);
  useEffect(() => { if (slow > 0) { setSpeed(0.25); st.current.seek = 0; setPlaying(true); } }, [slow]);
  // `seekClip` (n cambia en cada pedido): ir a ese clip y quedarse quieto en la mitad de la seña o letra
  useEffect(() => {
    const g = seekClip && signSegs[seekClip.i];
    if (g) { st.current.seek = Math.round((g.start + g.end - 1) / 2); setPlaying(false); }
  }, [seekClip?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { st.current.view = effView; st.current.setView?.(effView); }, [effView]);

  useEffect(() => {
    let disposed = false, cleanup = () => {};
    // el alto del lienzo, desde antes de que exista: al cargar, y en la práctica con cada letra, que lo rehace, la página no salta
    const size = (el: HTMLElement) => { const w = el.clientWidth; return { w, h: practice ? Math.round(Math.max(220, Math.min(innerHeight * 0.36, w * 1.3, 340))) : Math.max(compact ? 260 : 320, Math.round(w * (compact ? 0.8 : 0.72))) }; };
    const reserve = (h: number) => { for (const x of [host.current, handHost.current]) if (x) x.style.minHeight = `${h}px`; };
    if (host.current) reserve(size(host.current).h);
    if (aslOk === null) return;   // esperar a saber si están los avatares nuevos
    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { createRigFigure } = await import("./player/rigFigure");
      const { createClassic } = await import("./player/classicFigure");
      const { releaseModel, releaseRenderer } = await import("@/avatar/release");
      const aslScene = aslMode ? await import("@/avatar/scene") : null;
      const contorno = handZoom ? await import("three/examples/jsm/effects/OutlineEffect.js") : null;
      const zoomCam = handZoom ? await import("@/avatar/handCamera") : null;
      // todo lo que se descarga va antes de esta comprobación: si la palabra cambiaba a mitad de la carga, quedaba vivo un segundo bucle con
      // sus lienzos y el deletreo iba al doble de la velocidad elegida (I8, T09)
      if (disposed || !host.current) return;
      const el = host.current;
      const { w, h } = size(el); reserve(h);
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h);
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);
      // junto a la cámara (`practice`), el avatar le deja la máquina al motor (D-ML-11). Quieto no se redibuja: `calm`, segundos desde el último
      // cambio. Y si presentar los dos lienzos a la vez toma demasiado (`late`, cuadros seguidos), se turnan: la página se bloquea la mitad cada vez
      let calm = 0, viewOnly = false, late = 0, turn = false, before: unknown[] = [];
      // zoom de manos: segundo lienzo con la misma escena y su propia cámara (avatar/handCamera.ts)
      let handR: InstanceType<typeof THREE.WebGLRenderer> | null = null, handSize: ResizeObserver | null = null, handAspect = 1;
      const zoomer = zoomCam?.createHandCamera() ?? null, handCam = zoomer?.camera ?? null;
      if (zoomer && handHost.current) {
        const hh = handHost.current, hr = handR = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        hr.setPixelRatio(Math.min(2.5, devicePixelRatio * 1.25));
        // el lienzo sigue el ancho del recuadro: al girar un teléfono, uno fijo quedaba cortado y con él los dedos
        const fit = () => { const hw = hh.clientWidth || 240; handAspect = hw / h; hr.setSize(hw, h); calm = 0; };
        fit(); handSize = new ResizeObserver(fit); handSize.observe(hh);
        hr.toneMapping = THREE.ACESFilmicToneMapping; hr.toneMappingExposure = 1.05;
        hr.domElement.setAttribute("aria-hidden", "true");
        hh.appendChild(hr.domElement);
      }
      const scene = new THREE.Scene();
      // luz suave de tres puntos + cielo neutro
      scene.add(new THREE.HemisphereLight(0xffffff, 0xe7e1f4, 1.5));
      const key = new THREE.DirectionalLight(0xfff3e8, 2.3); key.position.set(0.7, 2.1, 1.6); scene.add(key);
      const fill = new THREE.DirectionalLight(0xeef0ff, 0.9); fill.position.set(-1.2, 1.4, 1.0); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(0, 2.0, -1.6); scene.add(rim);
      let lights: InstanceType<typeof THREE.Group> | null = null;
      if (aslScene) { scene.clear(); aslScene.setupRenderer(renderer); if (handR) aslScene.setupRenderer(handR); lights = aslScene.addAslLights(scene); }
      // luces propias del recuadro de la mano (siguen a su cámara; apagadas para la vista principal) y contorno fino en
      // cada dedo (casco invertido, sirve con mallas con esqueleto): los dedos se separan y M / N / E se leen mejor
      let handLights: InstanceType<typeof THREE.Group> | null = null;
      let outline: { render: (s: InstanceType<typeof THREE.Scene>, c: InstanceType<typeof THREE.PerspectiveCamera>) => void } | null = null;
      if (handR && handCam && contorno) {
        handLights = new THREE.Group();
        const k1 = new THREE.DirectionalLight(0xfff1e6, 0.9); k1.position.set(-0.35, 0.45, 0.6);
        const k2 = new THREE.DirectionalLight(0xe8eeff, 0.25); k2.position.set(0.5, -0.1, 0.4);
        const k3 = new THREE.DirectionalLight(0xffffff, 0.7); k3.position.set(0.1, 0.5, -0.8);
        for (const l of [k1, k2, k3]) { l.target.position.set(0, 0, -1); handLights.add(l, l.target); }
        handCam.add(handLights); scene.add(handCam); handLights.visible = false;
        outline = new contorno.OutlineEffect(handR, { defaultThickness: 0.007, defaultColor: [0.24, 0.12, 0.08], defaultAlpha: 1 });
      }
      const camera = new THREE.PerspectiveCamera(compact ? 34 : 30, w / h, 0.01, 20);
      const presets = { rig: { pos: new THREE.Vector3(0, 1.4, 1.75), target: new THREE.Vector3(0, 1.36, 0.08) }, img: { pos: new THREE.Vector3(0, 0.05, 2.1), target: new THREE.Vector3(0, 0.05, 0) } };
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false; controls.minDistance = 0.6; controls.maxDistance = 4;
      const rigRoot = new THREE.Group(), imgRoot = new THREE.Group(), glbRoot = new THREE.Group();
      scene.add(rigRoot, imgRoot, glbRoot);
      const rig = createRigFigure(rigRoot), classic = createClassic(imgRoot);
      let glb: { apply: (p: RigPose) => void; id: string; tick?: (dt: number) => void; idle?: (on: boolean) => void; base?: (b: BaseHandPlan | null, mirror: boolean) => void; hands?: ReturnType<typeof import("@/avatar/handCamera").handReader>; baseU?: (u: number) => void; /** metros del avatar por metro del contrato */ scale?: number } | null = null;
      let lastBase: BaseHandPlan | null | undefined, lastMirror = false;
      // `asked`: la última vista pedida gana, aunque su GLB llegue antes que otro pedido previo; `loading`: el reloj espera al avatar
      let asked = 0, loading = false;
      /** cuánto giró y acercó la persona la cámara del cuerpo, respecto a la posición de partida */
      const spin = () => { const s = (p: InstanceType<typeof THREE.Vector3>, t: InstanceType<typeof THREE.Vector3>) => new THREE.Spherical().setFromVector3(p.clone().sub(t)), a = s(camera.position, controls.target), b = s(presets.rig.pos, presets.rig.target); return { theta: a.theta - b.theta, phi: a.phi - b.phi, k: st.current.focus === "body" ? a.radius / b.radius : 1 }; };
      const respin = ({ theta, phi, k }: ReturnType<typeof spin>) => { const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); s.theta += theta; s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + phi)); s.radius *= k; camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s)); };
      const preset = (k: "rig" | "img") => { camera.position.copy(presets[k].pos); controls.target.copy(presets[k].target); };
      const kind = (v: AvatarView) => (v === "skeleton" || v === "classic" ? "img" : "rig");
      preset(kind(st.current.view));
      let shownKind: AvatarView = st.current.view;
      st.current.setView = async (v) => {
        const mine = ++asked, turned = kind(shownKind) === "rig" && kind(v) === "rig" ? spin() : null;
        preset(kind(v)); if (turned) respin(turned); shownKind = v; loading = false;
        if (isGlbView(v) && glb?.id !== v) {
          loading = true;
          setStatus(aslMode ? "Loading signer…" : "Loading the 3D signer…"); setAvatar("loading"); setAvatarErr(""); setGlbUrl(null);
          try {
            if (aslScene) {
              const { loadAslModel } = await import("@/avatar/load");
              const { createAvatarController, forearmsOf } = await import("@/avatar/controller");
              const model = await loadAslModel(renderer, asl.models[v === "man" ? "man" : "woman"], (f) => setStatus(`Loading signer… ${Math.round(f * 100)}%`));
              if (disposed || mine !== asked) { releaseModel(model.root); return; }
              const wanted = () => !disposed && mine === asked;
              // junto a la cámara no se reparte: la carga se alargaba hasta pisar la cuenta atrás y el reconocimiento. Solo el plan de brazos, que en las letras no hay
              const rest = practice ? async () => {} : breathe; await rest(); const armR = forearmsOf(model); await rest(); if (!wanted()) { releaseModel(model.root); return; }
              const ctl = createAvatarController(model, { armR, later: true });
              // antes de ponerlo en la escena y por trozos: con un cruce de brazos la página se paraba hasta 2 s (D-I8-88)
              await rest(); if (!(await inSteps(ctl.fitSteps(poses), wanted))) { releaseModel(model.root); return; }
              const top = aslScene.highestHand(model, ctl, poses); await rest(); const low = aslScene.lowestHand(model, ctl, poses); await rest(); if (!wanted()) { releaseModel(model.root); return; }
              if (dbg) (window as unknown as { __aslCtl?: unknown }).__aslCtl = ctl;   // diagnóstico (?debug=1)
              releaseModel(glbRoot.children[0]); glbRoot.add(model.root); if (lights) { aslScene.tuneAslLights(lights, model.root); aslScene.applyRealism([renderer, handR], lights, model.root); }
              if (!practice) glbRoot.visible = false; if (!practice && !(await aslScene.warmUp([renderer, handR], model.root, scene, camera, async () => { await breathe(); return wanted(); }))) return;
              const f = aslScene.computeFraming(model, w / h, 0, top, aslScene.HAIR_AIR[v === "man" ? "man" : "woman"], low);
              camera.fov = f.fov; camera.updateProjectionMatrix(); camera.position.copy(f.position); controls.target.copy(f.target);
              presets.rig = { pos: f.position.clone(), target: f.target.clone() }; if (turned) respin(turned);
              glb = { apply: (p) => ctl.setSignPose(p), tick: (d) => ctl.update(d), idle: (on) => ctl.setIdle(on), id: v,
                base: (b, m) => ctl.setBaseHand(b && { side: m ? "right" : "left", at: [m ? -b.at[0] : b.at[0], b.at[1], b.at[2]], shift: [m ? -b.shift[0] : b.shift[0], b.shift[1], b.shift[2]], palm: b.palm, shape: b.shape, dom: b.dom }),
                baseU: (u) => ctl.setBaseProgress(u), scale: ctl.reach.scale.body, hands: zoomCam?.handReader(model.root) }; lastBase = undefined; zoomer?.cut(); loading = false; setStatus(""); setAvatar("ready"); setGlbUrl({ view: v, url: asl.models[v === "man" ? "man" : "woman"] }); clearAvatarError();
              return;
            }
            const m = await import("./player/glbAvatar");
            const entry = (await m.availableAvatars()).find((a) => a.id === v);
            if (!entry) throw new Error(`${v}.glb is not listed in /avatars/index.json`);
            const g = await m.loadGlb(entry, renderer, (f) => setStatus(`Loading the 3D signer… ${Math.round(f * 100)}%`));
            if (disposed || mine !== asked) { releaseModel(g.root); return; }
            releaseModel(glbRoot.children[0]); glbRoot.add(g.root); glb = { apply: g.apply, id: v, hands: zoomCam?.handReader(g.root) }; zoomer?.cut(); loading = false; setStatus(""); setAvatar("ready"); setGlbUrl({ view: v, url: `/avatars/${entry.file}` }); clearAvatarError();
          } catch (e) {
            // D-I3.1-03: nunca cambiar en silencio a otra figura; con ?debug=1 se sigue viendo la figura simple
            if (disposed || mine !== asked) return;
            glb = null; loading = false; setStatus(""); setAvatar("error");
            const msg = e instanceof Error ? e.message : String(e);
            setAvatarErr(msg); recordAvatarError(v, msg);
            console.error(`[signseal] 3D signer "${v}" failed to load:`, e);
          }
        } else { setStatus(""); setAvatar(isGlbView(v) ? "ready" : "none"); }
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

      let raf = 0, last = performance.now(), lastUi = 0, shownClip = -1, idleT = 0, drawnOnce = false;
      for (const c of [renderer, handR]) c?.domElement.addEventListener("webglcontextrestored", () => { calm = 0; });
      const t0 = performance.now();
      const loop = (now: number) => {
        // el primer `now` de rAF puede ser ANTERIOR al performance.now() guardado: dt negativo → t < 0 → poses[-1]
        // indefinida → excepción → el bucle moría y el lienzo quedaba en blanco (D-I3.1-01, diagnóstico I3.1)
        const s = st.current, wait = now - last, dt = Math.max(0, Math.min(0.1, wait / 1000)); last = now;
        raf = requestAnimationFrame(loop);
        try {
        if (s.playing) idleT += dt;     // respiración y parpadeo solo al reproducir: en pausa la imagen queda quieta (estudio)
        if (s.seek !== null) { s.t = s.seek; s.seek = null; s.wait = 0; }
        else if (s.wait > 0) { if (s.playing) s.wait -= dt; }      // sostiene la seña que terminó (`hold`)
        else if (s.playing && T > 1 && !loading) {
          const prev = s.t;
          s.t += dt * PLAYER_FPS * s.speed;
          if (s.step) {                                   // paso a paso: pausa al final de cada seña
            const seg = signSegs.find((g) => prev >= g.start && prev < g.end - 1);
            if (seg && s.t >= seg.end - 1) { s.t = seg.end - 1; s.playing = false; setPlaying(false); }
          } else if (s.rest > 0) {
            const end = holdAt.find((f) => prev < f && s.t >= f);
            if (end !== undefined) { s.t = end; s.wait = s.rest; }
          }
          if (s.t >= T - 1 && !(s.wait > 0)) { if (s.step || !s.loop) { s.t = T - 1; s.playing = false; setPlaying(false); } else { s.t = 0; s.lap?.(); } }
        }
        if (!(s.t >= 0)) s.t = 0; if (s.t > T - 1) s.t = Math.max(0, T - 1);
        let body = true, close = true, lived = dt;
        if (practice || quiet) {
          const seen = [s.t, s.view, s.mirror, s.hand, s.focus, glb, drawVideo.current];
          const moved = controls.update() || seen.some((x, i) => i !== 3 && x !== before[i]), angle = seen[3] !== before[3];
          // si solo cambió la vista de la mano, bastan un par de cuadros de su recuadro
          if (!moved && angle && calm > CALM) { calm = CALM - 0.15; body = false; viewOnly = true; } else if (moved || angle) { calm = 0; viewOnly = false; }
          // con la imagen quieta cuenta el tiempo real, no 0,1 s por dibujo: en un equipo lento hacían falta 9 dibujos lentos para parar (D-I8-88)
          else calm += lived = viewOnly ? dt : Math.max(dt, Math.min(CALM / 2, wait / 1000));
          before = seen;
          if (calm > CALM) return;
          if (practice && late < LATE.frames) late = wait > LATE.ms ? late + 1 : 0;
          else if (practice && handR && moved) { turn = !turn; body = turn; close = !turn; }
        }
        const i0 = Math.min(Math.max(0, T - 1), Math.floor(s.t)), i1 = Math.min(T - 1, i0 + 1), wgt = Math.max(0, s.t - i0);
        const v = s.view, isImg = v === "skeleton" || v === "classic", useGlb = isGlbView(v) && glb?.id === v;
        imgRoot.visible = isImg; rigRoot.visible = !isImg && !useGlb && (dbg || !isGlbView(v)); glbRoot.visible = useGlb;
        let posed: RigPose | null = null;
        if (T > 0 && poses.length >= T) {
          if (isImg) classic.draw(wgt > 0.01 ? lerpFrame(tl.frames.subarray(i0 * FR, (i0 + 1) * FR), tl.frames.subarray(i1 * FR, (i1 + 1) * FR), wgt) : tl.frames.subarray(i0 * FR, (i0 + 1) * FR), s.mirror, v as "skeleton" | "classic");
          else {
            let p = wgt > 0.01 ? slerpPose(poses[i0], poses[i1], wgt) : poses[i0];
            if (s.mirror) p = mirrorPose(p);
            posed = p;
            if (useGlb && glb!.base) {
              const seg = tl.segments.find((g) => s.t >= g.start && s.t < g.end);
              const b = seg && !seg.transition ? baseRef.current[seg.clip] ?? null : null;
              if (b !== lastBase || s.mirror !== lastMirror) { glb!.base(b, s.mirror); lastBase = b; lastMirror = s.mirror; }
              if (b?.dom && seg) glb!.baseU?.((s.t - seg.start) / Math.max(1, seg.end - seg.start - 1));
            }
            if (useGlb) { glb!.idle?.(s.playing); glb!.apply(glb!.tick ? p : withIdle(p, idleT)); for (let left = lived; left > 0 || left === lived; left -= 0.1) glb!.tick?.(Math.min(0.1, left)); } else rig.update(p, (now - t0) / 1000, still);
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
        controls.update(); if (body) renderer.render(scene, camera);
        if (import.meta.env.DEV && dbg && body) (window as unknown as { __signsealView?: unknown }).__signsealView = { camera, root: glbRoot };   // ?debug=1: `avatar_visible.spec.ts` mide el encuadre con esta cámara
        drawVideo.current?.(s.t, s.mirror);             // el mismo instante, en el mismo dibujo
        if (handR && zoomer && handCam && posed && close) {
          const seg = tl.segments.find((g) => s.t >= g.start && s.t < g.end), clip = seg?.clip ?? eff.length - 1, swap = (x: Side): Side => (s.mirror ? (x === "left" ? "right" : "left") : x);
          const sides = (handsRef.current[clip] ?? ["right"]).map(swap), root = useGlb ? glbRoot.children[0] : null; let world: number[][] | null = null;
          if (root) glbRoot.updateMatrixWorld(true);
          const hands = useGlb ? sides.flatMap((x) => glb!.hands?.(x) ?? []) : isGlbView(v) && !dbg ? [] : sides.map((side) => ({ side, pts: RIG_HAND[side].map((i) => new THREE.Vector3(...(world ??= fk(posed!).pos)[i]).applyMatrix4(rigRoot.matrixWorld)) }));
          if (hands.length) {
            // letras dobles: la cámara mira donde estaría la mano sin correrse; si la siguiera, a velocidad lenta las dos letras
            // se verían iguales y en el mismo sitio (I8, T09)
            const alone = handOnly || handsAlone(s.hand), k = useGlb ? glb!.scale ?? 1 : 1, sl = tl.slide[i0].map((x, n) => x + (tl.slide[i1][n] - x) * wgt), aside = (q: number[], n: number) => new THREE.Vector3(s.mirror ? -q[0] : q[0], q[1], q[2]).multiplyScalar(n);
            zoomer.update({ hands, view: s.hand, aspect: handAspect, near: alone ? NEAR.alone : NEAR.body, slide: aside(sl, k), room: aside(tl.room[clip] ?? [0, 0, 0], k), follow: (d) => (s.playing ? handFollow(d, isStillLetter(eff[clip])) : 1) });
            // solo las manos: se dibuja una copia con la muñeca rígida y el borde tapado (zoomHand.ts) y el resto se oculta mientras se dibuja el
            // recuadro. Sin planos de recorte: cortaban dedos según la pose
            const hidden: { visible: boolean }[] = [], zoom = root && alone ? sides.flatMap((x) => zoomHandMeshes(THREE, root, x)) : [];
            if (zoom.length) {
              glbRoot.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh && o.visible) { o.visible = false; hidden.push(o); } });
              for (const z of zoom) z.visible = true;
            }
            if (outline && handLights && (zoom.length || handOnly)) { handLights.visible = true; outline.render(scene, handCam); handLights.visible = false; }
            else handR.render(scene, handCam);
            for (const z of zoom) z.visible = false;
            for (const o of hidden) o.visible = true;
            // ?debug=1: la prueba de encuadre proyecta los huesos por su cuenta en cada cuadro dibujado
            if (dbg) { const w = window as unknown as { __signsealZoom?: { onFrame?: (f: unknown) => void } }; (w.__signsealZoom ??= {}).onFrame?.({ t: s.t, camera: handCam, root: glbRoot, sides, alone: zoom.length > 0 }); }
          }
        }
        if (useGlb && !drawnOnce) { drawnOnce = true; setPainted(true); }
        // el número va a 10 por segundo; la seña, en cuanto cambia, para que la palabra destacada no llegue tarde (D-I8-90)
        const seg = tl.segments.find((g) => s.t >= g.start && s.t < g.end); if (seg && seg.clip !== shownClip) setClipIdx((shownClip = seg.clip));
        if (now - lastUi > 100) { lastUi = now; setT(s.t); }
        } catch (e) {
          // un frame malo no debe parar la animación: se informa una vez y el bucle sigue
          if (!loopErr) { loopErr = true; console.error("[signseal] player frame error:", e); }
        }
      };
      let loopErr = false;
      raf = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(raf); controls.dispose(); rig.dispose(); classic.dispose(); releaseModel(glbRoot.children[0]); glb = null;
        releaseRenderer(renderer); handSize?.disconnect(); if (handR) releaseRenderer(handR); st.current.orbit = null; st.current.setView = null;
      };
    })().catch((e) => { if (!disposed) setBroken(true); throw e; });       // sin WebGL no hay avatar, y nadie tiene que esperarlo
    return () => { disposed = true; cleanup(); };
  }, [tl, poses, aslOk]); // eslint-disable-line react-hooks/exhaustive-deps

  // antes de pintar: lo que la página muestra con esto (el número de Count) cambia en el mismo dibujo que el reproductor
  useLayoutEffect(() => { onClip?.(clipIdx); }, [clipIdx]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownGlb = avatar === "ready" && glbUrl?.view === effView ? glbUrl.url : null;
  useEffect(() => {
    const g = signSegs[clipIdx], frame = () => Math.max(0, Math.min((g?.end ?? 1) - (g?.start ?? 0) - 1, Math.round(st.current.seek ?? st.current.t) - (g?.start ?? 0)));
    onSeen?.({ avatar: effView, glb: shownGlb, speed, mirror, view: handView.view, playing, frame });
  }, [effView, shownGlb, speed, mirror, handView.view, playing, clipIdx, tl]); // eslint-disable-line react-hooks/exhaustive-deps
  const goSign = (d: number) => { const i = Math.max(0, Math.min(signSegs.length - 1, clipIdx + d)); seek(signSegs[i].start); setPlaying(false); };
  const goKey = (d: number) => {
    const cur = st.current.t;
    const k = d > 0 ? keys.find((x) => x > cur + 0.5) : [...keys].reverse().find((x) => x < cur - 0.5);
    if (k !== undefined) seek(k); setPlaying(false);
  };
  /** un cuadro de la línea de tiempo (1/30 s); varios toques seguidos se suman aunque la pantalla no haya llegado a dibujar */
  const goFrame = (d: number) => { const c = st.current.seek ?? st.current.t; seek(d > 0 ? Math.floor(c + 1e-6) + 1 : Math.ceil(c - 1e-6) - 1); setPlaying(false); };
  const repeatSign = () => { const s = signSegs[clipIdx]; if (s) { seek(s.start); setPlaying(true); } };
  const onKey = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "SELECT" || (tag === "INPUT" && (e.target as HTMLInputElement).type !== "checkbox")) return;
    if ((tag === "BUTTON" || tag === "INPUT") && (e.key === " " || e.key === "Enter")) return;
    if (e.key === " ") { e.preventDefault(); toggle(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); e.shiftKey ? goSign(1) : goKey(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); e.shiftKey ? goSign(-1) : goKey(-1); }
    else if (e.key === "." || e.key === ",") { e.preventDefault(); goFrame(e.key === "." ? 1 : -1); }
    else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); repeatSign(); }
  };
  // el lienzo cambia de golpe y se funde: la cámara no se interpola, porque a mitad de camino las yemas se saldrían del cuadro (§6.5)
  const drawn = (h: HTMLDivElement | null) => fade(h?.querySelector("canvas"));
  const angle = useRef(handView.view);
  useEffect(() => { if (angle.current !== handView.view) { angle.current = handView.view; drawn(handHost.current); } }, [handView.view]);
  useEffect(() => { if (avatar === "ready") { drawn(host.current); drawn(handHost.current); } }, [avatar]);
  const waiting = avatar === "loading" || (avatar === "none" && isGlbView(effView) && !dbg);
  const cur = clips[clipIdx];
  const busy = (waiting || (avatar === "ready" && !painted)) && !broken;      // el primer dibujo compila los materiales y también traba la página
  useEffect(() => { onBusy?.(busy); return () => onBusy?.(false); }, [busy, onBusy]);
  const posing = turning && !playing && avatar === "ready" && clips.length === 1 && cur?.kind === "letter";
  useEffect(() => { if (!posing) return; const id = setInterval(nextAngle, ANGLE_MS); return () => clearInterval(id); }, [posing, nextAngle]);
  // I8 (H5): "sin revisar" y "baja fidelidad" son avisos distintos. Las de baja fidelidad se nombran también debajo: al
  // deletrear rápido el aviso de cada letra dura un instante, y sobre el lienzo un texto largo taparía la cara
  const fidelity = cur && lib !== null ? fidelityOf(cur, hasCleanClip(lib, cur), isI8(lib, cur)) : null;
  const lowList = lib !== null ? [...new Set(clips.filter((c) => fidelityOf(c, hasCleanClip(lib, c), isI8(lib, c)) === "low").map((c) => (c.kind === "letter" ? c.label.toUpperCase() : c.label)))] : [];
  const hint = hints[clipIdx];
  const ib = "h-12 w-12";
  const tog = (on: boolean) => cn("min-h-12 gap-2 px-3", on ? CHOSEN : "");
  const viewLabel = VIEWS.find((x) => x.v === effView)?.label ?? "";
  // H16: el nombre y el selector van en la misma fila, y así nunca se tapan. En el reproductor angosto la fila va encima del lienzo:
  // dentro cubriría la cara
  const loading = status && <p className={cn("rounded-lg bg-white/95 px-2 py-1 text-sm tabular-nums text-ink", compact && "absolute left-3 top-3")} role="status">{status}</p>;
  const play = (
    <Button size="icon" className="h-14 w-14" onClick={toggle} aria-label={playing ? "Pause" : "Play"} data-testid="play">
      {playing ? <Pause aria-hidden /> : <Play aria-hidden />}</Button>
  );
  const speeds = rate === undefined && (
    <div role="radiogroup" aria-label="Speed" className={cn(GROUP, practice && "min-w-0 flex-1 flex-nowrap")} data-testid="speed">
      {SPEEDS.map((s) => <button key={s} type="button" role="radio" aria-checked={speed === s} onClick={() => setSpeed(s)} data-testid={`speed-${s}`}
        className={cn(segment(speed === s), "min-h-10 tabular-nums", practice && "min-h-11 min-w-0 flex-1 px-0")}>{s}×</button>)}
    </div>
  );
  const signer = (
    <div className={cn("pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl bg-white pl-2 text-label text-ink", compact ? "border border-field" : "shadow-float")}>
      <Eye aria-hidden className="h-4 w-4 text-brand-700" />
      <select value={effView} onChange={(e) => setView(e.target.value as AvatarView)} className="min-h-11 rounded-xl bg-transparent pr-1 font-medium" data-testid="view-select" aria-label="Signer">
        {views.map((o) => { const off = dbg && isGlbView(o.v) && glbIds !== null && !glbIds.includes(o.v);
          return <option key={o.v} value={o.v} disabled={off}>{o.label}{off ? " (not built yet)" : ""}</option>; })}
      </select>
    </div>
  );
  const header = (
    <div className={cn("flex items-start justify-between gap-2", compact ? "flex-wrap" : "pointer-events-none absolute inset-x-3 top-3")} data-testid="player-header">
      <div className={cn("flex min-w-0 gap-1", practice ? "flex-wrap items-center gap-x-3" : "flex-col items-start")}>
        <p className={cn("rounded-xl text-lg font-semibold text-brand-950", !compact && "bg-white/95 px-3 py-1 shadow-float")} aria-live="polite" data-testid="player-label">
          {cur ? (cur.kind === "letter" ? `Letter ${cur.label}` : cur.label) : ""} <span className="whitespace-nowrap text-sm font-normal tabular-nums text-muted">{clipIdx + 1}/{clips.length}</span>
        </p>
        {cur?.note && <Badge tone="amber">{cur.note}</Badge>}
        {flags && fidelity === "unreviewed" && <Badge tone="amber" data-testid="fidelity-unreviewed">Not reviewed yet</Badge>}
        {flags && fidelity === "low" && <Badge tone="coral" className="font-semibold" data-testid="fidelity-low">Low accuracy</Badge>}
        {asl.preview && <Badge tone="amber" data-testid="avatar-preview">{asl.preview === "shown" ? "Previous signer" : "Previous signer not found"}</Badge>}
        {!compact && loading}
      </div>
      {!practice && signer}
    </div>
  );
  const timeline = (
    <>
      <div className="relative pb-1">
        <input type="range" min={0} max={Math.max(0, T - 1)} step={1} value={Math.round(t)} aria-label="Position"
          aria-valuetext={cur ? `${cur.kind === "letter" ? `Letter ${cur.label}` : cur.label}, sign ${clipIdx + 1} of ${clips.length}` : undefined}
          onChange={(e) => { seek(Number(e.target.value)); setPlaying(false); }} className="w-full accent-brand-700" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1">
          {signSegs.map((s, i) => <span key={i} className={cn("absolute h-1 rounded-full", i === clipIdx ? "bg-brand-700" : "bg-brand-200")}
            style={{ left: `${(s.start / Math.max(1, T - 1)) * 100}%`, width: `${((Math.min(s.end, T - 1) - s.start) / Math.max(1, T - 1)) * 100}%` }} />)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-2" role="toolbar" aria-label={practice ? "More playback controls" : "Playback"}>
        {!practice && !all ? <>
          {clips.length > 1 && <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(-1)} aria-label="Previous sign"><ChevronsLeft aria-hidden /></Button>}
          {play}
          {clips.length > 1 && <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(1)} aria-label="Next sign" data-testid="next-sign"><ChevronsRight aria-hidden /></Button>}
          <Button variant="ghost" size="icon" className={ib} onClick={repeatSign} aria-label="Repeat this sign" data-testid="repeat-sign"><Repeat1 aria-hidden /></Button>
          {speeds}
          <Button variant="ghost" className={tog(loop)} onClick={() => setLoop((l) => !l)} aria-pressed={loop} data-testid="loop"><Repeat aria-hidden className="h-5 w-5" /><span className={clips.length > 1 ? "sr-only" : undefined}>Loop</span></Button>
        </> : <>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(-1)} aria-label="Previous sign"><ChevronsLeft aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goKey(-1)} aria-label="Previous keyframe"><ChevronLeft aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goFrame(-1)} aria-label="Previous frame" data-testid="prev-frame"><StepBack aria-hidden /></Button>
        {!practice && play}
        <Button variant="ghost" size="icon" className={ib} onClick={() => goFrame(1)} aria-label="Next frame" data-testid="next-frame"><StepForward aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goKey(1)} aria-label="Next keyframe" data-testid="next-key"><ChevronRight aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(1)} aria-label="Next sign" data-testid="next-sign"><ChevronsRight aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={repeatSign} aria-label="Repeat this sign" data-testid="repeat-sign"><Repeat1 aria-hidden /></Button>
        <Button variant="ghost" className={tog(loop)} onClick={() => setLoop((l) => !l)} aria-pressed={loop} data-testid="loop"><Repeat aria-hidden className="h-5 w-5" />Loop</Button>
        {!practice && speeds}
        <label className={cn("flex cursor-pointer items-center rounded-xl text-sm font-medium text-brand-900", tog(step))}>
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={step} onChange={(e) => setStep(e.target.checked)} data-testid="step-mode" /><Footprints aria-hidden className="h-5 w-5" />Step by step</label>
        <label className={cn("flex cursor-pointer items-center rounded-xl text-sm font-medium text-brand-900", tog(mirror))}>
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={mirror} onChange={(e) => setMirror(e.target.checked)} data-testid="mirror" /><FlipHorizontal2 aria-hidden className="h-5 w-5" />Mirror</label>
        {reference && <Button variant="ghost" className={tog(compare)} onClick={() => setCompare((c) => !c)} aria-pressed={compare} data-testid="compare"><Film aria-hidden className="h-5 w-5" />Reference video</Button>}
        </>}
      </div>
    </>
  );
  const whole = sequence && (
    <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Sentence">
      <Button variant="secondary" onClick={() => { seek(0); setPlaying(true); }} data-testid="sentence-replay"><RotateCcw aria-hidden className="h-5 w-5" />Repeat</Button>
      <Button variant="ghost" className={tog(speed === 0.5)} aria-pressed={speed === 0.5} onClick={() => setSpeed(speed === 0.5 ? 1 : 0.5)} data-testid="sentence-slow">Slow</Button>
      <Button variant="ghost" className={tog(nearFace)} aria-pressed={nearFace} onClick={() => { st.current.orbit?.(nearFace ? "reset" : "face"); setNearFace(!nearFace); }} data-testid="sentence-face"><Smile aria-hidden className="h-5 w-5" />Face</Button>
    </div>
  );
  return (
    <section className={cn("space-y-3", className)} aria-label="Sign player" onKeyDown={onKey} data-testid="sign-player" data-view={effView} data-avatar={avatar} data-playing={playing ? "1" : "0"}
      data-clip={cur ? (lib && hasCleanClip(lib, cur) ? "clean" : "draft") : "none"} data-clip-key={cur ? clipKey(cur) : ""} data-fidelity={fidelity ?? "none"}>
      {compact && header}
      <div className={cn(handZoom && "grid gap-3", handZoom && (compact ? "grid-cols-2" : "sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"))}>
      <div className="relative">
        <div ref={host} className="w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#f7f6fb_60%,#eee8fb_100%)] ring-1 ring-line" role="img"
          aria-label={cur ? `${viewLabel} signing ${cur.kind === "letter" ? `the letter ${cur.label}` : cur.label}, ${clipIdx + 1} of ${clips.length}, ${playing ? "playing" : "paused"}` : "Reference figure"} />
        {waiting && <LoadingShape />}
        {/* angosto: sobre el lienzo, para que al terminar de cargar no se mueva nada */}
        {compact ? loading : header}
        {avatar === "error" && (
          <div className="absolute inset-x-6 top-1/3 mx-auto max-w-sm space-y-3 rounded-2xl bg-white p-5 text-center shadow-float ring-1 ring-bad-700" role="alert" data-testid="avatar-error">
            <p className="text-lg font-semibold text-ink">The 3D signer couldn't load.</p>
            {avatarErr && <p className="break-words text-sm text-muted">{avatarErr}</p>}
            <div className="flex items-center justify-center gap-3">
              <Button onClick={() => void st.current.setView?.(effView)} data-testid="avatar-retry">Retry</Button>
              <a href="/status" className="font-medium text-brand-900 underline">Check status</a>
            </div>
            {dbg && <p className="text-sm text-muted">Debug: showing the simple figure behind this message.</p>}
          </div>
        )}
      </div>
      {handZoom && (
        <div className="relative">
          <div ref={handHost} className="w-full cursor-grab touch-none overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_40%,#ffffff_0%,#f3f1f8_70%,#e9e3f7_100%)] ring-1 ring-line active:cursor-grabbing" role="group" tabIndex={0}
            aria-label="Close-up of the hands" aria-describedby={handHelp} data-testid="hand-zoom" onKeyDown={(e) => { handKey(e, chooseHand, handMove); }} />
          {/* debajo y no encima: una etiqueta sobre el recuadro taparía los dedos */}
          <p className="mt-1 text-sm font-semibold text-brand-950"><Hand aria-hidden className="mr-1 inline h-4 w-4" />{handOnly ? "Hand close-up" : "Hands close-up"}</p>
          <p id={handHelp} className="sr-only">Arrow keys rotate the camera, Shift and arrow keys move it, plus and minus zoom, 1 to 5 choose the view: front, side, palm, back, top. 0 follows the hand again.</p>
        </div>
      )}
      {handZoom && compare && reference && <ReferenceVideo reference={reference} draw={drawVideo} />}
      </div>
      {practice ? (
        <div className="flex flex-wrap items-center gap-2">
          {handZoom && <HandZoomControls part="views" view={handView} onChange={chooseHand} move={handMove} onMove={setHandMove} compact />}
          {handZoom && !still && <Button variant="ghost" size="icon" className={cn("h-11 w-11", angles && CHOSEN)} aria-pressed={angles} aria-label="Change angles" title="Change angles on each repeat" onClick={() => setAngles(!angles)} data-testid="auto-angles"><Rotate3d aria-hidden /></Button>}
          <Button variant="ghost" className="px-3 text-label" aria-expanded={more} aria-controls={moreId} onClick={() => setMore((m) => !m)} data-testid="more-controls">
            More controls <ChevronDown aria-hidden className={cn("h-4 w-4 transition-[transform] duration-(--dur-base) ease-out", more && "[transform:rotate(180deg)]")} />
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {handZoom && (all ? <HandZoomControls view={handView} onChange={chooseHand} move={handMove} onMove={setHandMove} compact={compact} /> : <HandZoomControls part="views" view={handView} onChange={chooseHand} move={handMove} onMove={setHandMove} compact />)}
          {flags && <Button variant="ghost" className="ml-auto px-3 text-label" aria-expanded={all} onClick={() => setAll(!all)} data-testid="all-controls">
            {all ? "Fewer controls" : "More controls"} <ChevronDown aria-hidden className={cn("h-4 w-4 transition-[transform] duration-(--dur-base) ease-out", all && "[transform:rotate(180deg)]")} />
          </Button>}
        </div>
      )}
      {practice && <div className="flex items-center gap-2 rounded-2xl border border-line bg-card p-2" role="toolbar" aria-label="Playback">{play}{speeds}</div>}
      {flags && lowList.length > 0 && <p className="rounded-xl bg-retry-bg px-4 py-2 text-sm text-retry-ink" data-testid="fidelity-low-list"><strong>Low accuracy:</strong> {lowList.join(", ")}. The 3D signer may show {lowList.length > 1 ? "these" : "this one"} wrong.</p>}
      {practice ? (
        <div id={moreId} hidden={!more} className="animate-panel space-y-3" data-testid="player-more">
          <div className="flex flex-wrap items-center gap-2">
            {signer}
            {handZoom && <HandZoomControls part="rest" view={handView} onChange={chooseHand} move={handMove} onMove={setHandMove} compact />}
          </div>
          {timeline}
        </div>
      ) : timeline}
      {whole}
      {step && hint && (
        <aside className="hl animate-panel space-y-1 rounded-xl px-4 py-3" aria-label="What to watch" data-testid="watch-panel">
          <p className="font-semibold">What to watch{cur ? ` — ${cur.kind === "letter" ? `letter ${cur.label}` : cur.label}` : ""}</p>
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <li><strong>Active hand:</strong> {hint.hand === "both" ? "both hands" : `the ${hint.hand} hand on screen`}</li>
            <li><strong>Handshape:</strong> {hint.handshape}</li>
            <li><strong>Palm:</strong> {hint.palm}</li>
            <li><strong>Movement:</strong> {hint.movement}</li>
          </ul>
          <p className="text-sm">A guide computed from the reference, not a linguistic description.</p>
        </aside>
      )}
      {!compact && all && <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Camera">
        <span className="mr-1 text-sm text-muted">Camera</span>
        {!(effView === "skeleton" || effView === "classic") && <>
          <Button variant="ghost" size="md" onClick={() => st.current.orbit?.("hands")} data-testid="cam-hands"><Hand aria-hidden className="h-5 w-5" />Hands</Button>
          <Button variant="ghost" size="md" onClick={() => st.current.orbit?.("face")} data-testid="cam-face"><Smile aria-hidden className="h-5 w-5" />Face</Button>
        </>}
        {([["left", ArrowLeft, "Rotate left"], ["right", ArrowRight, "Rotate right"], ["up", ArrowUp, "Look from above"], ["down", ArrowDown, "Look from below"], ["reset", RotateCcw, "Whole body"]] as const).map(([d, I, l]) => (
          <Button key={d} variant="ghost" size="icon" className={ib} onClick={() => st.current.orbit?.(d)} aria-label={l}><I aria-hidden /></Button>
        ))}
        <span className="ml-auto text-sm text-muted pointer-coarse:hidden">Space: play/pause · ←/→: keyframe · , / . : one frame · Shift+←/→: sign · R: repeat sign · drag to rotate</span>
      </div>}
    </section>
  );
}

/** mientras carga el avatar: su silueta en gris, con un brillo que la cruza */
const LoadingShape = () => (
  <div aria-hidden data-testid="loading-shape" className="loading-shape pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
    <svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 h-full w-full fill-line"><circle cx="50" cy="27" r="11" /><path d="M26 80V60c0-12 9-19 24-19s24 7 24 19v20z" /></svg>
    <div className="loading-shine absolute inset-0" />
  </div>
);

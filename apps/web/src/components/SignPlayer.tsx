/**
 * Reproductor Texto → Seña (I2.2). Dibuja una secuencia [T,132,4] (plantillas de referencia y letras del alfabeto) como
 * un maniquí estilizado (cápsulas y esferas: torso, brazos, manos con dedos, cabeza con cejas y boca) o como esqueleto.
 * Reproducción normal con transiciones interpoladas, paso a paso (pausa al final de cada seña, 0,25×–1×), avance y
 * retroceso por seña y por keyframe, espejo, cámara orbitable con botones equivalentes. three.js se carga aquí.
 */
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pause, Play, RotateCcw, ArrowLeft, ArrowRight, ArrowUp, ArrowDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildTimeline, FR, HAND_BONES, keyframes, lerpFrame, nFrames, type Frames } from "@signseal/asl-core";
import { reducedMotion } from "@/lib/device";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Badge } from "./ui/card";

export interface PlayerClip { label: string; kind: "sign" | "letter"; frames: Frames; note?: string }
type View = "figure" | "skeleton";
const SPEEDS = [0.25, 0.5, 0.75, 1];
const ARMS: [number, number][] = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [23, 24], [11, 23], [12, 24]];
const LIP_UP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], LIP_LO = [0, 11, 12, 13, 14, 15, 16, 17, 18, 19, 10];

/** posición 3D de un punto (null si falta). x,y de imagen; profundidad acotada por parte (ver arquitectura.md). */
function makePos(f: Float32Array, mirror: boolean) {
  const ok = (k: number) => f[k * 4] === f[k * 4];
  const zref = ok(53) && ok(54) ? (f[53 * 4 + 2] + f[54 * 4 + 2]) / 2 : 0;
  const poseZ = (k: number) => -(f[k * 4 + 2] - zref) * 0.25;
  return (k: number): [number, number, number] | null => {
    if (!ok(k)) return null;
    const x = (f[k * 4] - 0.5) * (mirror ? -1 : 1), y = -(f[k * 4 + 1] - 0.5);
    let z: number;
    if (k < 42) {                                   // mano: z relativa a la muñeca, sobre la profundidad de la muñeca de la pose
      const wristPose = k < 21 ? 42 + 15 : 42 + 16, w0 = k < 21 ? 0 : 21;
      z = (ok(wristPose) ? poseZ(wristPose) : 0.05) - (f[k * 4 + 2] - f[w0 * 4 + 2]);
    } else if (k < 67) z = poseZ(k);
    else z = 0;                                     // cara: se dibuja sobre el frente de la cabeza (abajo)
    return [x, y, z];
  };
}

/**
 * `slow`: al cambiar a un valor > 0 reproduce desde el inicio a 0,25× (botón "slow motion" de la devolución, I2.3).
 * `compact`: sin barra de cámara ni ayuda de teclado (junto a la cámara del usuario).
 */
export function SignPlayer({ clips, mirrored, onClip, className, slow = 0, compact = false }: { clips: PlayerClip[]; mirrored: boolean; onClip?: (i: number) => void; className?: string; slow?: number; compact?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>("figure");
  const [mirror, setMirror] = useState(mirrored);
  const [playing, setPlaying] = useState(!reducedMotion());
  const [speed, setSpeed] = useState(1);
  const [step, setStep] = useState(false);
  const [clipIdx, setClipIdx] = useState(0);
  const [t, setT] = useState(0);
  useEffect(() => setMirror(mirrored), [mirrored]);

  const tl = useMemo(() => buildTimeline(clips.map((c) => c.frames), clips.length > 1 ? 8 : 0), [clips]);
  const T = nFrames(tl.frames);
  const signSegs = tl.segments.filter((s) => !s.transition);
  const keys = useMemo(() => signSegs.flatMap((s) => keyframes(tl.frames.subarray(s.start * FR, s.end * FR)).map((k) => s.start + k)), [tl]); // eslint-disable-line react-hooks/exhaustive-deps

  // estado compartido con el bucle de render (sin re-render por frame)
  const st = useRef({ t: 0, playing, speed, step, view, mirror, seek: null as number | null, orbit: null as null | ((d: string) => void) });
  st.current.playing = playing; st.current.speed = speed; st.current.step = step; st.current.view = view; st.current.mirror = mirror;
  const seek = (f: number) => { st.current.seek = Math.max(0, Math.min(T - 1, f)); };
  useEffect(() => { st.current.t = 0; setT(0); setClipIdx(0); }, [tl]);
  useEffect(() => { if (slow > 0) { setSpeed(0.25); st.current.seek = 0; setPlaying(true); } }, [slow]);

  useEffect(() => {
    let disposed = false, cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      if (disposed || !host.current) return;
      const el = host.current;
      const w = el.clientWidth, h = Math.max(compact ? 240 : 300, Math.round(w * 0.75));
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h);
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
      const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(0.5, 1, 1.5); scene.add(dl);
      const camera = new THREE.PerspectiveCamera(35, w / h, 0.01, 20);
      const home = new THREE.Vector3(0, 0.05, 2.1);
      camera.position.copy(home);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.05, 0); controls.enablePan = false; controls.minDistance = 0.8; controls.maxDistance = 4;

      const M = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
      const mats = { skin: M(0xd9b48f), body: M(0x2f7d7e), left: M(0xc2771f), right: M(0x1d6a6b), head: M(0xe5c4a1), brow: M(0x3a2a20), lip: M(0xa8434f) };
      const cyl = new THREE.CylinderGeometry(1, 1, 1, 12), sph = new THREE.SphereGeometry(1, 16, 12);
      const torsoGeo = new THREE.CylinderGeometry(1, 0.85, 1, 20);
      const group = new THREE.Group(); scene.add(group);
      const pool: Record<string, InstanceType<typeof THREE.Mesh>[]> = {};
      const take = (key: string, i: number, geo: InstanceType<typeof THREE.CylinderGeometry> | InstanceType<typeof THREE.SphereGeometry>, mat: InstanceType<typeof THREE.Material>) => {
        const arr = (pool[key] ??= []);
        if (!arr[i]) { arr[i] = new THREE.Mesh(geo, mat); group.add(arr[i]); }
        arr[i].visible = true; return arr[i];
      };
      const up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3(), dir = new THREE.Vector3();
      const bone = (key: string, i: number, a: number[] | null, b: number[] | null, r: number, mat: InstanceType<typeof THREE.Material>) => {
        if (!a || !b) return;
        va.set(a[0], a[1], a[2]); vb.set(b[0], b[1], b[2]); dir.subVectors(vb, va);
        const len = dir.length(); if (len < 1e-5) return;
        const m = take(key, i, cyl, mat);
        m.position.addVectors(va, vb).multiplyScalar(0.5); m.scale.set(r, len, r);
        m.quaternion.setFromUnitVectors(up, dir.normalize());
      };
      const ball = (key: string, i: number, p: number[] | null, r: number, mat: InstanceType<typeof THREE.Material>) => {
        if (!p) return; const m = take(key, i, sph, mat); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(r);
      };
      // esqueleto (vista "skeleton"): segmentos de línea
      const skelGeo = new THREE.BufferGeometry(); const skel = new THREE.LineSegments(skelGeo, new THREE.LineBasicMaterial({ color: 0x0f3d3e }));
      scene.add(skel);

      const draw = (f: Float32Array) => {
        for (const k in pool) for (const m of pool[k]) if (m) m.visible = false;
        const P = makePos(f, st.current.mirror);
        const figure = st.current.view === "figure";
        group.visible = figure; skel.visible = !figure;
        if (!figure) {
          const seg: number[] = [];
          const push = (a: number[] | null, b: number[] | null) => { if (a && b) seg.push(...a, ...b); };
          for (const [a, b] of ARMS) push(P(42 + a), P(42 + b));
          for (const h0 of [0, 21]) for (const [a, b] of HAND_BONES) push(P(h0 + a), P(h0 + b));
          skelGeo.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
          return;
        }
        const ls = P(42 + 11), rs = P(42 + 12), lh = P(42 + 23), rh = P(42 + 24);
        const sw = ls && rs ? Math.hypot(ls[0] - rs[0], ls[1] - rs[1]) : 0.3;
        // torso: tronco de cono aplanado entre hombros y caderas
        if (ls && rs) {
          const top = [(ls[0] + rs[0]) / 2, (ls[1] + rs[1]) / 2, (ls[2] + rs[2]) / 2];
          const bot = lh && rh ? [(lh[0] + rh[0]) / 2, (lh[1] + rh[1]) / 2, (lh[2] + rh[2]) / 2] : [top[0], top[1] - 0.55, top[2]];
          const m = take("torso", 0, torsoGeo, mats.body);
          va.set(top[0], top[1], top[2]); vb.set(bot[0], bot[1], bot[2]); dir.subVectors(va, vb);
          m.position.addVectors(va, vb).multiplyScalar(0.5); m.scale.set(sw / 2, dir.length(), sw / 4.5);
          m.quaternion.setFromUnitVectors(up, dir.normalize());
          bone("neck", 0, top, [top[0], top[1] + sw * 0.25, top[2]], sw * 0.1, mats.skin);
        }
        // brazos
        ARMS.slice(0, 4).forEach(([a, b], i) => bone("arm", i, P(42 + a), P(42 + b), 0.028, mats.body));
        [11, 12, 13, 14].forEach((k, i) => ball("joint", i, P(42 + k), 0.032, mats.body));
        // antebrazo hasta la muñeca de la mano (si la mano está, enlaza con su muñeca)
        bone("fore", 0, P(42 + 15), P(0), 0.022, mats.skin); bone("fore", 1, P(42 + 16), P(21), 0.022, mats.skin);
        // manos: falanges (cilindros) y articulaciones (esferas); color por mano
        for (const [h0, mat, key] of [[0, mats.left, "L"], [21, mats.right, "R"]] as const) {
          HAND_BONES.forEach(([a, b], i) => bone(`hb${key}`, i, P(h0 + a), P(h0 + b), 0.0075, mats.skin));
          for (let j = 0; j < 21; j++) ball(`hj${key}`, j, P(h0 + j), [4, 8, 12, 16, 20].includes(j) ? 0.0105 : 0.0085, j === 0 ? mat : mats.skin);
        }
        // cabeza: elipsoide entre las orejas (o sobre la nariz); cejas y boca dibujadas en su frente
        const e1 = P(42 + 7), e2 = P(42 + 8), nose = P(42 + 0);
        const c = e1 && e2 ? [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2, (e1[2] + e2[2]) / 2] : nose;
        if (c) {
          const r = e1 && e2 ? Math.max(0.05, Math.hypot(e1[0] - e2[0], e1[1] - e2[1]) * 0.62) : sw * 0.28;
          const hm = take("head", 0, sph, mats.head); hm.position.set(c[0], c[1], c[2]); hm.scale.set(r, r * 1.22, r * 0.95);
          const front = (k: number): number[] | null => {
            const p = P(k); if (!p) return null;
            const dx = (p[0] - c[0]) / r, dy = (p[1] - c[1]) / (r * 1.22);
            return [p[0], p[1], c[2] + r * 0.95 * Math.sqrt(Math.max(0.05, 1 - dx * dx - dy * dy)) + 0.004];
          };
          for (let i = 0; i < 20; i++) ball("brow", i, front(67 + 40 + i), 0.0065, mats.brow);
          LIP_UP.slice(1).forEach((j, i) => bone("lipU", i, front(67 + LIP_UP[i]), front(67 + j), 0.0045, mats.lip));
          LIP_LO.slice(1).forEach((j, i) => bone("lipL", i, front(67 + LIP_LO[i]), front(67 + j), 0.0045, mats.lip));
        }
      };

      st.current.orbit = (d: string) => {
        if (d === "reset") { camera.position.copy(home); controls.target.set(0, 0.05, 0); return; }
        const off = camera.position.clone().sub(controls.target);
        const s = new THREE.Spherical().setFromVector3(off);
        if (d === "left") s.theta -= Math.PI / 9; if (d === "right") s.theta += Math.PI / 9;
        if (d === "up") s.phi = Math.max(0.3, s.phi - Math.PI / 12); if (d === "down") s.phi = Math.min(Math.PI - 0.3, s.phi + Math.PI / 12);
        camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));
      };

      let raf = 0, last = performance.now(), lastUi = 0;
      const loop = (now: number) => {
        const s = st.current, dt = Math.min(0.1, (now - last) / 1000); last = now;
        if (s.seek !== null) { s.t = s.seek; s.seek = null; }
        else if (s.playing && T > 1) {
          const prev = s.t;
          s.t += dt * 30 * s.speed;
          if (s.step) {                                   // paso a paso: pausa al final de cada seña
            const seg = signSegs.find((g) => prev >= g.start && prev < g.end - 1);
            if (seg && s.t >= seg.end - 1) { s.t = seg.end - 1; s.playing = false; setPlaying(false); }
          }
          if (s.t >= T - 1) { if (s.step) { s.t = T - 1; s.playing = false; setPlaying(false); } else s.t = 0; }
        }
        const i0 = Math.floor(s.t), i1 = Math.min(T - 1, i0 + 1), wgt = s.t - i0;
        if (T > 0) draw(wgt > 0.01 ? lerpFrame(tl.frames.subarray(i0 * FR, (i0 + 1) * FR), tl.frames.subarray(i1 * FR, (i1 + 1) * FR), wgt) : tl.frames.subarray(i0 * FR, (i0 + 1) * FR));
        controls.update(); renderer.render(scene, camera);
        if (now - lastUi > 100) { lastUi = now; setT(s.t); const seg = tl.segments.find((g) => s.t >= g.start && s.t < g.end); if (seg) setClipIdx(seg.clip); }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(raf); controls.dispose(); renderer.dispose(); cyl.dispose(); sph.dispose(); torsoGeo.dispose(); skelGeo.dispose();
        Object.values(mats).forEach((m) => m.dispose()); el.removeChild(renderer.domElement); st.current.orbit = null;
      };
    })();
    return () => { disposed = true; cleanup(); };
  }, [tl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onClip?.(clipIdx); }, [clipIdx]); // eslint-disable-line react-hooks/exhaustive-deps
  const goSign = (d: number) => { const i = Math.max(0, Math.min(signSegs.length - 1, clipIdx + d)); seek(signSegs[i].start); setPlaying(false); };
  const goKey = (d: number) => {
    const cur = st.current.t;
    const k = d > 0 ? keys.find((x) => x > cur + 0.5) : [...keys].reverse().find((x) => x < cur - 0.5);
    if (k !== undefined) seek(k); setPlaying(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
    if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    else if (e.key === "ArrowRight") { e.preventDefault(); e.shiftKey ? goSign(1) : goKey(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); e.shiftKey ? goSign(-1) : goKey(-1); }
  };
  const cur = clips[clipIdx];
  const ib = "h-12 w-12";
  return (
    <section className={cn("space-y-3", className)} aria-label="Sign player" onKeyDown={onKey} data-testid="sign-player">
      <div className="relative">
        <div ref={host} className="w-full overflow-hidden rounded-2xl bg-gradient-to-b from-white to-teal-100 ring-1 ring-black/5" role="img"
          aria-label={cur ? `Reference figure signing ${cur.label}` : "Reference figure"} />
        <div className="absolute left-3 top-3 flex flex-col gap-1">
          <p className="rounded-full bg-white/90 px-3 py-1 text-lg font-semibold text-teal-950" aria-live="polite" data-testid="player-label">
            {cur ? (cur.kind === "letter" ? `Letter ${cur.label}` : cur.label) : ""} <span className="text-sm font-normal text-muted">{clipIdx + 1}/{clips.length}</span>
          </p>
          {cur?.note && <Badge tone="amber">{cur.note}</Badge>}
        </div>
      </div>
      <input type="range" min={0} max={Math.max(0, T - 1)} step={1} value={Math.round(t)} aria-label="Position"
        onChange={(e) => { seek(Number(e.target.value)); setPlaying(false); }} className="w-full accent-teal-800" />
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Playback">
        <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(-1)} aria-label="Previous sign"><ChevronsLeft aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goKey(-1)} aria-label="Previous keyframe"><ChevronLeft aria-hidden /></Button>
        <Button size="icon" className={ib} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"} data-testid="play">
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}</Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goKey(1)} aria-label="Next keyframe" data-testid="next-key"><ChevronRight aria-hidden /></Button>
        <Button variant="ghost" size="icon" className={ib} onClick={() => goSign(1)} aria-label="Next sign" data-testid="next-sign"><ChevronsRight aria-hidden /></Button>
        <label className="ml-2 flex items-center gap-2 text-sm">Speed
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="min-h-12 rounded-lg border border-black/15 bg-white px-2" data-testid="speed">
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select></label>
        <label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={step} onChange={(e) => setStep(e.target.checked)} data-testid="step-mode" />Step by step</label>
        <label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={mirror} onChange={(e) => setMirror(e.target.checked)} />Mirror</label>
        <label className="flex items-center gap-2 text-sm">View
          <select value={view} onChange={(e) => setView(e.target.value as View)} className="min-h-12 rounded-lg border border-black/15 bg-white px-2">
            <option value="figure">Figure</option><option value="skeleton">Skeleton</option></select></label>
      </div>
      {!compact && <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Camera">
        <span className="mr-1 text-sm text-muted">Camera</span>
        {([["left", ArrowLeft, "Rotate left"], ["right", ArrowRight, "Rotate right"], ["up", ArrowUp, "Look from above"], ["down", ArrowDown, "Look from below"], ["reset", RotateCcw, "Reset view"]] as const).map(([d, I, l]) => (
          <Button key={d} variant="ghost" size="icon" className={ib} onClick={() => st.current.orbit?.(d)} aria-label={l}><I aria-hidden /></Button>
        ))}
        <span className="ml-auto text-xs text-muted">Space: play/pause · ←/→: keyframe · Shift+←/→: sign · drag to rotate</span>
      </div>}
    </section>
  );
}

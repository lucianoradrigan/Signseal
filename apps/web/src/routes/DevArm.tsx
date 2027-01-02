/**
 * /dev/brazo (solo en desarrollo y fuera del menú; rutina R3): una seña cuadro a cuadro junto al video, con el esqueleto, los pesos, una parte por color, el revés de la tela en magenta y lo que se
 * mete en el otro brazo en rojo. «Mark defect» añade una línea a un archivo local.
 */
import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { type Vista } from "../../audit/cruces_dibujo";
import { type DrawVideo, ReferenceVideo } from "@/components/ReferenceVideo";
import { Button, GROUP, segment } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { signClip } from "@/lib/clips";
import { usePlatformSigns } from "@/lib/lifeprint";
import { ASL_ARMS, ASL_MODELS, ASL_REALISM, ASL_SLEEVES, ASL_SLEEVES_B, buildSequence, loadClipLib } from "@/lib/playerPoses";
import { findReference } from "@/lib/referenceVideo";
import type { RigPose } from "@signseal/asl-core";

type Who = "woman" | "man"; const SETS = { T16: ASL_MODELS, R2: ASL_REALISM, R3: ASL_ARMS, R4: ASL_SLEEVES, R4b: ASL_SLEEVES_B } as const; type Version = keyof typeof SETS;
const VIEWS: [Vista, string][] = [["normal", "Normal"], ["bones", "Bones"], ["weights", "Weights"], ["parts", "Parts"], ["inside", "Inside out"], ["through", "Going through"]], ANGLES = [-90, -45, 0, 45, 90];
interface Shared { t: number; playing: boolean; angle: number; view: Vista; poses: RigPose[] | null }

function Arm({ url, who, clock }: { url: string; who: Who; clock: React.RefObject<Shared> }) {
  const host = useRef<HTMLDivElement>(null), [state, setState] = useState("loading");
  useEffect(() => {
    let off = false, clean = () => {}; setState("loading");
    (async () => {
      const THREE = await import("three"), A = await import("@/avatar/scene"), { loadAslModel } = await import("@/avatar/load"), { createAvatarController } = await import("@/avatar/controller"), { releaseModel, releaseRenderer } = await import("@/avatar/release"), { vistas } = await import("../../audit/cruces_dibujo"); if (off || !host.current) return;
      const el = host.current, r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), w = el.clientWidth, h = Math.round(w * 0.95); A.setupRenderer(r); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h); r.domElement.setAttribute("aria-hidden", "true"); el.appendChild(r.domElement); clean = () => releaseRenderer(r);
      const model = await loadAslModel(r, url); if (off) { releaseModel(model.root); return; }
      const scene = new THREE.Scene(), lights = A.addAslLights(scene), ctl = createAvatarController(model), V = vistas(model); A.tuneAslLights(lights, model.root); A.applyRealism([r], lights, model.root); scene.add(model.root, V.group, V.bones); ctl.setIdle(false);
      let src: RigPose[] | null = null, mine: RigPose[] = [], f: ReturnType<typeof A.computeFraming> | null = null, raf = 0, was = "", at = -1, seen = ""; const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 20);
      const loop = () => {
        raf = requestAnimationFrame(loop); const s = clock.current; if (!s.poses?.length) return;
        if (s.poses !== src) { src = s.poses; mine = [...src]; ctl.fitTravel(mine); at = -1; } const key = `${s.angle}`; if (key !== was || at < 0) { f = A.computeFraming(model, w / h, s.angle, A.highestHand(model, ctl, mine), A.HAIR_AIR[who], A.lowestHand(model, ctl, mine)); cam.fov = f.fov; cam.position.copy(f.position); cam.lookAt(f.target); cam.updateProjectionMatrix(); was = key; }
        // cuadro a cuadro: al saltar se recorren los anteriores, para que lo que lleva memoria quede como al reproducir
        const i = Math.min(mine.length - 1, Math.floor(s.t)), de = i === at ? i : i > at && i - at < 9 ? at + 1 : Math.max(0, i - 8); if (i !== at) for (let k = de; k <= i; k++) { ctl.setSignPose(mine[k]); ctl.update(1 / 30); } const moved = i !== at; at = i;
        model.root.updateMatrixWorld(true); V.set(s.view); V.refresh(!s.playing && (moved || s.view !== seen)); seen = s.view; r.render(scene, cam);
      };
      raf = requestAnimationFrame(loop); setState("ready"); clean = () => { cancelAnimationFrame(raf); releaseModel(model.root); releaseRenderer(r); };
    })().catch((e) => { if (!off) setState(`error: ${e instanceof Error ? e.message : String(e)}`); });
    return () => { off = true; clean(); };
  }, [url, who, clock]);
  return <div ref={host} role="img" aria-label="3D signer" data-testid="arm-signer" data-state={state} className="aspect-[1/0.95] w-full overflow-hidden rounded-2xl border border-line bg-white">{state !== "ready" && <p className="p-3 text-sm text-muted">{state}</p>}</div>;
}

export default function DevArm() {
  const start = (useSearch({ strict: false }) as { w?: string }).w ?? "rest", plat = usePlatformSigns(), lib = useQuery({ queryKey: ["clip-lib"], queryFn: loadClipLib, staleTime: Infinity }).data;
  const [typed, setTyped] = useState(start), [word, setWord] = useState(start), [who, setWho] = useState<Who>("woman"), [version, setVersion] = useState<Version>("R3"), [angle, setAngle] = useState(0), [view, setView] = useState<Vista>("normal"), [playing, setPlaying] = useState(false), [note, setNote] = useState(""), [saved, setSaved] = useState("");
  const clock = useRef<Shared>({ t: 0, playing: false, angle: 0, view: "normal", poses: null }), draw = useRef<DrawVideo | null>(null), bar = useRef<HTMLInputElement>(null), shown = useRef<HTMLOutputElement>(null);
  const data = useQuery({ queryKey: ["dev-brazo", word], enabled: !!plat && !!lib && !!word, staleTime: Infinity, retry: false, queryFn: async () => { const sign = plat!.all.find((s) => s.glosa.toLowerCase() === word.toLowerCase()); if (!sign) throw new Error(`"${word}" is not in the dictionary`); const clips = [await signClip(sign, plat!.byId.get(sign.sign_id), "")], seq = buildSequence(clips, lib!, undefined, undefined, true); return { seq, reference: await findReference(seq, clips, lib!) }; } });
  Object.assign(clock.current, { playing, angle, view }); useEffect(() => { clock.current.poses = data.data?.seq.poses ?? null; clock.current.t = 0; }, [data.data]);
  useEffect(() => { let raf = 0, last = performance.now(); const tick = (now: number) => { raf = requestAnimationFrame(tick); const s = clock.current, dt = Math.min(0.1, (now - last) / 1000), n = s.poses?.length ?? 0; last = now; if (!n) return; if (s.playing) s.t = (s.t + dt * 30) % Math.max(1, n - 1); draw.current?.(s.t, false); if (bar.current) { bar.current.max = String(n - 1); bar.current.value = String(Math.floor(s.t)); } if (shown.current) shown.current.textContent = `${Math.floor(s.t)} / ${n - 1}`; }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const go = (d: number) => { setPlaying(false); const c = clock.current; c.t = Math.max(0, Math.min((c.poses?.length ?? 1) - 1, Math.floor(c.t) + d)); };
  const mark = async () => { const r = await fetch("/dev-brazo/marks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word, avatar: who, version, frame: Math.floor(clock.current.t), angle, view, note }) }).catch(() => null); if (!r?.ok) { setSaved("The defect could not be saved. Try again."); return; } setNote(""); setSaved(`Saved in ${((await r.json()) as { file: string }).file}`); };
  const pick = <T,>(name: string, all: readonly (readonly [T, string])[], now: T, set: (x: T) => void) => <div className={GROUP} role="group" aria-label={name}>{all.map(([x, t]) => <button key={t} type="button" className={segment(x === now)} aria-pressed={x === now} onClick={() => set(x)}>{t}</button>)}</div>;
  return (
    <div className="space-y-4" data-testid="dev-arm">
      <h1 className="text-2xl font-bold text-brand-950">Arm check</h1>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setWord(typed.trim()); }}><label className="text-sm font-semibold text-ink">Word<input value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1 block rounded-xl border border-line bg-white px-3 py-2 font-normal" /></label><Button type="submit">Show</Button>{pick("Signer", [["woman", "Woman"], ["man", "Man"]] as const, who, setWho)}{pick("Version", (Object.keys(SETS) as Version[]).map((v) => [v, v] as const), version, setVersion)}</form>
      {data.error && <Notice tone="amber">{data.error instanceof Error ? data.error.message : "This sign could not load."}</Notice>}
      <div className="grid gap-4 md:grid-cols-2"><Arm key={`${who}${version}`} url={SETS[version][who]} who={who} clock={clock} /><div className="flex flex-col gap-2">{data.data?.reference ? <ReferenceVideo reference={data.data.reference} draw={draw} /> : data.data && <Notice tone="amber">There is no reference video for this sign on this computer.</Notice>}</div></div>
      <Card className="flex flex-wrap items-center gap-3"><Button variant="ghost" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</Button><Button variant="ghost" onClick={() => go(-1)}>Previous frame</Button><Button variant="ghost" onClick={() => go(1)}>Next frame</Button><input ref={bar} type="range" min={0} step={1} defaultValue={0} aria-label="Frame" className="min-w-40 flex-1" onInput={(e) => { setPlaying(false); clock.current.t = +e.currentTarget.value; }} /><output ref={shown} className="tabular-nums text-muted" /></Card>
      <Card className="flex flex-wrap items-center gap-3">{pick("View", VIEWS, view, setView)}{pick("Angle", ANGLES.map((a) => [a, a ? `${a}°` : "Front"] as const), angle, setAngle)}</Card>
      <Card className="space-y-3"><label className="block text-sm font-semibold text-ink">What is wrong in this frame? (optional)<input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-normal" /></label><Button onClick={() => void mark()}>Mark defect</Button><p role="status" className="text-sm text-muted">{saved}</p></Card>
    </div>
  );
}

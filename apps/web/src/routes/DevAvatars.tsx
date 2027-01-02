/**
 * /dev/avatares (solo en desarrollo y fuera del menú; D-I8-72): los avatares de hoy y los de realismo, lado a lado, al azar y sin decir cuál es cuál, con el video de la
 * seña. La tanda es la de la rutina R3 (los `_r2` contra los `_r3`); con `?tanda=1`, la primera (los de T16 contra los `_r2`). Con `?comparar=r4&word=…&avatar=woman|man`, los `_r3` y los `_r4` (D-I8-86) rotulados y sin votar. Un solo reloj para los tres. El voto se añade a un archivo local; ahí sí queda escrito qué lado era cada uno.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type * as THREE_T from "three";
import first20 from "../../../../tools/audit/voto_avatares.json";
import arms20 from "../../../../tools/audit/voto_avatares_r3.json";
import { type DrawVideo, ReferenceVideo } from "@/components/ReferenceVideo";
import { Button, CHOSEN, GROUP, segment } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { signClip } from "@/lib/clips";
import { usePlatformSigns } from "@/lib/lifeprint";
import { ASL_ARMS, ASL_MODELS, ASL_REALISM, ASL_SLEEVES, ASL_SLEEVES_B, buildSequence, loadClipLib, type Sequence } from "@/lib/playerPoses";
import { findReference } from "@/lib/referenceVideo";

type Who = "woman" | "man"; type Version = "before" | "after"; type Look = "body" | "hands" | "face";
const FIRST = typeof location !== "undefined" && new URLSearchParams(location.search).get("tanda") === "1", ROUND = FIRST ? first20 : arms20, MODELS = FIRST ? { before: ASL_MODELS, after: ASL_REALISM } : { before: ASL_REALISM, after: ASL_ARMS }, API = `/dev-avatares/votes?round=${ROUND.id}`;
const PAIRS = ROUND.pares as { word: string; avatar: Who }[], keyOf = (p: { word: string; avatar: string }) => `${p.avatar} ${p.word}`, FPS = 30, SPEEDS = [0.25, 0.5, 1], ANGLES = [-45, 0, 45];
const coin = () => crypto.getRandomValues(new Uint8Array(1))[0] < 128;
interface Tally { done: string[]; result?: { after: number; before: number; same: number }; propose?: boolean }
interface Shared { t: number; playing: boolean; speed: number; look: Look; angle: number; seq: Sequence | null; soft: Sequence | null }

/** un avatar en su lienzo. Solo dibuja: el reloj es de la página */
function Signer({ after, url, who, clock, label }: { after: boolean; url: string; who: Who; clock: React.RefObject<Shared>; label: string }) {
  const host = useRef<HTMLDivElement>(null), [state, setState] = useState("loading");
  useEffect(() => {
    let off = false, clean = () => {};
    setState("loading");
    (async () => {
      const THREE = await import("three"), A = await import("@/avatar/scene"), { loadAslModel } = await import("@/avatar/load"), { createAvatarController } = await import("@/avatar/controller"), { releaseModel, releaseRenderer } = await import("@/avatar/release"), { slerpPose } = await import("@signseal/asl-core");
      if (off || !host.current) return;
      const el = host.current, r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), w = el.clientWidth, h = Math.round(w * 0.95);
      A.setupRenderer(r); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h); r.domElement.setAttribute("aria-hidden", "true"); el.appendChild(r.domElement);
      clean = () => { releaseRenderer(r); };
      const model = await loadAslModel(r, url); if (off) { releaseModel(model.root); return; }
      const scene = new THREE.Scene(), lights = A.addAslLights(scene), ctl = createAvatarController(model); A.tuneAslLights(lights, model.root); A.applyRealism([r], lights, model.root); scene.add(model.root); ctl.setIdle(false);
      const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 20), P = (n: string) => model.bones.get(n)!.getWorldPosition(new THREE.Vector3()), aim = new THREE.Vector3(), eye = new THREE.Vector3(); let src: Sequence | null = null, seq: Sequence = { clips: [], poses: [] } as unknown as Sequence, frame: ReturnType<typeof A.computeFraming> | null = null, raf = 0, last = performance.now(), was: Look | "" = "";
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop); const s = clock.current, dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; const mine = after || !FIRST ? s.soft : s.seq; if (!mine?.poses.length) return;
        if (mine !== src) { src = mine; seq = { ...mine, poses: [...mine.poses] };   // `fitTravel` numera las poses: cada avatar, las suyas
          ctl.fitTravel(seq.poses); frame = A.computeFraming(model, w / h, 0, A.highestHand(model, ctl, seq.poses), A.HAIR_AIR[who], A.lowestHand(model, ctl, seq.poses)); was = ""; }
        const i = Math.min(seq.poses.length - 1, Math.floor(s.t)), j = Math.min(seq.poses.length - 1, i + 1); ctl.setSignPose(slerpPose(seq.poses[i], seq.poses[j], s.t - i)); ctl.update(dt); model.root.updateMatrixWorld(true);
        const to = new THREE.Vector3(); let d: number;
        if (s.look === "body") { to.copy(frame!.target); d = frame!.position.distanceTo(frame!.target); cam.fov = frame!.fov; }
        else { cam.fov = 30; if (s.look === "face") { to.copy(P("head")); to.y += 0.02; d = 0.9; } else { const L = P("leftMiddleProximal"), R = P("rightMiddleProximal"), up = [L, R].filter((p) => p.y > P("hips").y + 0.08); (up.length ? up : [L, R]).forEach((p) => to.add(p)); to.divideScalar(up.length || 2); d = up.length === 2 ? Math.max(0.75, L.distanceTo(R) * 2.6) : 0.7; } }
        const k = was === s.look ? 1 - Math.exp(-dt * 6) : 1; was = s.look; aim.lerp(to, k); const g = (s.angle * Math.PI) / 180, dir: THREE_T.Vector3 = new THREE.Vector3(Math.sin(g), 0, Math.cos(g)); eye.copy(aim).addScaledVector(dir, d); cam.position.copy(eye); cam.lookAt(aim); cam.updateProjectionMatrix(); r.render(scene, cam);
      };
      raf = requestAnimationFrame(loop); setState("ready");
      clean = () => { cancelAnimationFrame(raf); releaseModel(model.root); releaseRenderer(r); };
    })().catch((e) => { if (!off) setState(`error: ${e instanceof Error ? e.message : String(e)}`); });
    return () => { off = true; clean(); };
  }, [after, url, who, clock]);
  return <figure><div ref={host} role="img" aria-label={`3D signer, version ${label}`} data-testid={`signer-${label}`} data-state={state} className="aspect-[1/0.95] w-full overflow-hidden rounded-2xl border border-line bg-white" /><figcaption className="mt-1 text-center font-semibold text-brand-950">{label}{state !== "ready" && <span className="font-normal text-muted"> · {state}</span>}</figcaption></figure>;
}

/** las palabras de D-I8-86: lo que pidió la persona, y alguna que no debía cambiar */
const ASKED = ["grapes", "laundry room", "penalty", "hug", "bat", "stage", "rock", "sky", "money", "crocodile", "motivated", "earn", "table", "hello", "school"];
const pick = <T,>(name: string, all: readonly T[], now: T, set: (x: T) => void, text: (x: T) => string) => <div className={GROUP} role="group" aria-label={name}>{all.map((x) => <button key={String(x)} type="button" className={segment(x === now)} aria-pressed={x === now} onClick={() => set(x)}>{text(x)}</button>)}</div>;
/** `_r3` y los nuevos (`?comparar=r4` o `r4b`; `todos`, los tres), rotulados, con el video al lado */
function Compare({ which }: { which: string }) {
  const shown = [["r3 (previous)", ASL_ARMS], ...(which !== "r4b" ? [["r4 (draft)", ASL_SLEEVES]] : []), ...(which !== "r4" ? [["r4b (current)", ASL_SLEEVES_B]] : [])] as [string, Record<Who, string>][];
  const q = new URLSearchParams(location.search), plat = usePlatformSigns(), lib = useQuery({ queryKey: ["clip-lib"], queryFn: loadClipLib, staleTime: Infinity }).data;
  const [word, setWord] = useState((q.get("word") ?? ASKED[0]).toLowerCase()), [who, setWho] = useState<Who>(q.get("avatar") === "man" ? "man" : "woman"), [speed, setSpeed] = useState(0.5), [playing, setPlaying] = useState(true), [look, setLook] = useState<Look>("body"), [angle, setAngle] = useState(0), clock = useRef<Shared>({ t: 0, playing: true, speed: 0.5, look: "body", angle: 0, seq: null, soft: null }), draw = useRef<DrawVideo | null>(null), bar = useRef<HTMLInputElement>(null);
  const data = useQuery({ queryKey: ["dev-compare", word], enabled: !!plat && !!lib, staleTime: Infinity, retry: false, queryFn: async () => { const sign = plat!.all.find((s) => s.glosa.toLowerCase() === word); if (!sign) throw new Error(`"${word}" is not in the dictionary`); const clips = [await signClip(sign, plat!.byId.get(sign.sign_id), "")], soft = buildSequence(clips, lib!, undefined, undefined, true); return { soft, reference: await findReference(soft, clips, lib!) }; } });
  Object.assign(clock.current, { playing, speed, look, angle }); useEffect(() => { clock.current.seq = clock.current.soft = data.data?.soft ?? null; clock.current.t = 0; }, [data.data]);
  useEffect(() => { const u = new URL(location.href); u.searchParams.set("word", word); u.searchParams.set("avatar", who); history.replaceState(history.state, "", u); }, [word, who]);
  useEffect(() => { let raf = 0, last = performance.now(); const tick = (now: number) => { raf = requestAnimationFrame(tick); const s = clock.current, dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), n = s.soft?.poses.length ?? 0; last = now; if (!n) return; if (s.playing) s.t = (s.t + dt * FPS * s.speed) % Math.max(1, n - 1); draw.current?.(s.t, false); if (bar.current) bar.current.value = String(s.t / Math.max(1, n - 1)); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  return <div className="space-y-4" data-testid="dev-compare" data-word={word} data-frames={data.data?.soft.poses.length ?? 0}>
    <h1 className="text-2xl font-bold text-brand-950">Previous signer and the current one: {word}</h1>
    <label className="block text-sm font-semibold text-ink">Sign <select value={word} onChange={(e) => setWord(e.target.value)} className="ml-2 rounded-xl border border-line bg-white px-3 py-2 font-normal">{[...new Set([word, ...ASKED])].map((w) => <option key={w}>{w}</option>)}</select></label>
    {data.error && <Notice tone="amber">{data.error instanceof Error ? data.error.message : "This sign could not load."}</Notice>}
    <div className={`grid gap-4 md:grid-cols-2 2xl:-mx-40 ${shown.length > 2 ? "2xl:grid-cols-4" : "2xl:grid-cols-3"}`}>{shown.map(([label, set]) => <Signer key={label + who} after url={set[who]} who={who} clock={clock} label={label} />)}<div>{data.data?.reference ? <ReferenceVideo reference={data.data.reference} draw={draw} /> : data.data && <Notice tone="amber">There is no reference video for this sign on this computer.</Notice>}</div></div>
    <Card className="flex flex-wrap items-center gap-3"><Button variant="ghost" className={playing ? "" : CHOSEN} onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</Button>{pick("Signer", ["woman", "man"] as const, who, setWho, (x) => x[0].toUpperCase() + x.slice(1))}{pick("Speed", SPEEDS, speed, setSpeed, (x) => `${x}×`)}{pick("Zoom", ["body", "hands", "face"] as const, look, setLook, (x) => x[0].toUpperCase() + x.slice(1))}{pick("Angle", ANGLES, angle, setAngle, (x) => (x ? `${x}°` : "Front"))}
      <input ref={bar} type="range" min={0} max={1} step={0.001} defaultValue={0} aria-label="Moment of the sign" className="min-w-40 flex-1" onInput={(e) => { setPlaying(false); clock.current.t = +e.currentTarget.value * Math.max(1, (clock.current.soft?.poses.length ?? 1) - 1); }} /></Card>
  </div>;
}

export default function DevAvatars() { const which = new URLSearchParams(location.search).get("comparar"); return which && ["r4", "r4b", "todos"].includes(which) ? <Compare which={which} /> : <Vote />; }
function Vote() {
  const plat = usePlatformSigns(), lib = useQuery({ queryKey: ["clip-lib"], queryFn: loadClipLib, staleTime: Infinity }).data;
  // las 20 comparaciones de la tanda, en orden al azar; cada vez se sortea qué versión va a la izquierda. Las ya votadas no vuelven a salir; las saltadas, al final
  const deal = (n: number) => ({ n, left: (coin() ? "before" : "after") as Version });
  const past = useQuery({ queryKey: ["dev-avatares-votes"], staleTime: Infinity, retry: false, queryFn: async () => { const r = await fetch(API); if (!r.ok) throw new Error("The saved votes could not be read."); return (await r.json()) as Tally; } });
  const [order, setOrder] = useState(() => PAIRS.map((p) => ({ p, k: crypto.getRandomValues(new Uint32Array(1))[0] })).sort((a, b) => a.k - b.k).map((x) => x.p));
  const qc = useQueryClient(), [round, setRound] = useState(() => deal(0)), [speed, setSpeed] = useState(1), [playing, setPlaying] = useState(true), [look, setLook] = useState<Look>("body"), [angle, setAngle] = useState(0), [note, setNote] = useState(""), [saved, setSaved] = useState(""), busy = useRef(false);
  const done = past.data?.done ?? [], now = past.data ? order.find((p) => !done.includes(keyOf(p))) : undefined, word = now?.word ?? "", who = now?.avatar ?? "woman", clock = useRef<Shared>({ t: 0, playing: true, speed: 1, look: "body", angle: 0, seq: null, soft: null }), draw = useRef<DrawVideo | null>(null), bar = useRef<HTMLInputElement>(null);
  const data = useQuery({ queryKey: ["dev-avatares", word], enabled: !!plat && !!lib && !!word, staleTime: Infinity, retry: false, queryFn: async () => {
    const sign = plat!.all.find((s) => s.glosa.toLowerCase() === word); if (!sign) throw new Error(`"${word}" is not in the dictionary`);
    const clips = [await signClip(sign, plat!.byId.get(sign.sign_id), "")], seq = buildSequence(clips, lib!); return { seq, soft: buildSequence(clips, lib!, undefined, undefined, true), reference: await findReference(seq, clips, lib!) };
  } });
  Object.assign(clock.current, { playing, speed, look, angle });
  useEffect(() => { clock.current.seq = data.data?.seq ?? null; clock.current.soft = data.data?.soft ?? null; clock.current.t = 0; }, [data.data]);
  useEffect(() => {
    let raf = 0, last = performance.now();
    const tick = (now: number) => { raf = requestAnimationFrame(tick); const s = clock.current, dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), n = s.seq?.poses.length ?? 0; last = now; if (!n) return; if (s.playing) s.t = (s.t + dt * FPS * s.speed) % Math.max(1, n - 1); draw.current?.(s.t, false); if (bar.current) bar.current.value = String(s.t / Math.max(1, n - 1)); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, []);
  const vote = async (choice: "left" | "right" | "same") => {
    if (!now || busy.current) return; busy.current = true; setSaved("");
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word, avatar: who, left: round.left, choice, note }) }).catch(() => null);
    busy.current = false; if (!r?.ok) { setSaved("The vote could not be saved. Try again."); return; }
    setNote(""); setSaved(`Saved in ${((await r.json()) as { file: string }).file}`); await qc.invalidateQueries({ queryKey: ["dev-avatares-votes"] }); setRound((x) => deal(x.n + 1));
  };
  const url = (v: Version) => MODELS[v][who], right: Version = round.left === "after" ? "before" : "after";
  if (past.error) return <Notice tone="amber">{past.error.message}</Notice>;
  if (past.data && !now) { const r = past.data.result!; return <Card className="space-y-2" data-testid="vote-result"><h1 className="text-2xl font-bold text-brand-950">All {PAIRS.length} comparisons are done. Thank you!</h1><p>New signer preferred: <strong>{r.after}</strong>. Current signer preferred: <strong>{r.before}</strong>. Same: <strong>{r.same}</strong>.</p><p>{past.data.propose ? "The rule is met: the new signers can be proposed. Nothing changes until you decide." : "The rule is not met: the current signers stay."} Rule: new preferred in at least {ROUND.regla.nueva_al_menos}, and current preferred in at most {ROUND.regla.anterior_como_mucho}.</p></Card>; }
  return (
    <div className="space-y-4" data-testid="dev-avatars" data-word={word} data-pair={now ? keyOf(now) : ""}>
      <h1 className="text-2xl font-bold text-brand-950">Which signer looks better?</h1>
      <p className="text-muted">Same sign, same moment, two versions in random order. Vote for the one that is clearer and closer to the video, or Same if you see no difference. Sign: <strong className="text-ink">{word}</strong></p>
      {data.error && <Notice tone="amber">{data.error instanceof Error ? data.error.message : "This sign could not load."}</Notice>}
      <div className="grid gap-4 md:grid-cols-2 2xl:-mx-40 2xl:grid-cols-3">
        <Signer key={`A${round.n}`} after={round.left === "after"} url={url(round.left)} who={who} clock={clock} label="A" />
        <Signer key={`B${round.n}`} after={right === "after"} url={url(right)} who={who} clock={clock} label="B" />
        <div className="flex flex-col gap-2">{data.data?.reference ? <ReferenceVideo reference={data.data.reference} draw={draw} /> : data.data && <Notice tone="amber">There is no reference video for this sign on this computer.</Notice>}</div>
      </div>
      <Card className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" className={playing ? "" : CHOSEN} onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</Button>
        {pick("Speed", SPEEDS, speed, setSpeed, (x) => `${x}×`)}{pick("Zoom", ["body", "hands", "face"] as const, look, setLook, (x) => x[0].toUpperCase() + x.slice(1))}{pick("Angle", ANGLES, angle, setAngle, (x) => (x ? `${x}°` : "Front"))}
        <input ref={bar} type="range" min={0} max={1} step={0.001} defaultValue={0} aria-label="Moment of the sign" className="min-w-40 flex-1" onInput={(e) => { setPlaying(false); clock.current.t = +e.currentTarget.value * Math.max(1, (clock.current.seq?.poses.length ?? 1) - 1); }} />
      </Card>
      <Card className="space-y-3">
        <label className="block text-sm font-semibold text-ink">What did you notice? (optional)<input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-normal" /></label>
        <div className="flex flex-wrap gap-3"><Button onClick={() => void vote("left")}>A is better</Button><Button onClick={() => void vote("same")} variant="ghost">Same</Button><Button onClick={() => void vote("right")}>B is better</Button><Button variant="ghost" onClick={() => { if (now) setOrder((o) => [...o.filter((p) => p !== now), now]); setRound((x) => deal(x.n + 1)); }}>Skip</Button></div>
        <p role="status" className="text-sm text-muted">{done.length} of {PAIRS.length} voted. {saved}</p>
      </Card>
    </div>
  );
}

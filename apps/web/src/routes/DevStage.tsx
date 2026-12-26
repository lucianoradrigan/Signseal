/**
 * /dev/stage (M04, solo en desarrollo): todos los estados de la cámara a la vez, con una imagen dibujada en lugar de la cámara.
 * ?bg=white|black|detail · ?only=holding · ?hold=0.6 · ?frame=640x480 · ?box=0 (sin recuadro) · ?hand=left
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { CameraStage } from "@/components/CameraStage";
import { presetRoi, type Size, toScreen } from "@/lib/roi";
import { setHold, type StageState } from "@/lib/stage";
import type { HandBox } from "@/lib/useHandBox";
import { useSettings } from "@/store/settings";

const STATES: StageState[] = [{ kind: "nohand" }, { kind: "nohand", outside: true }, { kind: "framed" }, { kind: "ready" }, { kind: "ready", again: true }, { kind: "count" },
  { kind: "looking", item: "F" }, { kind: "looking", item: "F", release: true }, { kind: "holding" }, { kind: "success" },
  { kind: "miss", next: true }, { kind: "miss" }, { kind: "paused" },
  { kind: "nohand", framing: "face" }, { kind: "nohand", framing: "torso" }, { kind: "nohand", framing: "far" }, { kind: "looking", item: "grandmother", lower: true }, { kind: "looking", item: "grandmother", signing: true }, { kind: "looking", item: "grandmother" }];
const NOTHING = () => {};

/** Peor caso para leer encima: franjas finas, bloques con los mismos colores de los estados, piel, blanco y negro. */
function paint(c: HTMLCanvasElement, bg: string) {
  const g = c.getContext("2d")!, { width: W, height: H } = c;
  g.fillStyle = bg === "black" ? "#000" : "#fff"; g.fillRect(0, 0, W, H);
  if (bg !== "detail") return;
  const colors = ["#ffffff", "#c9b6ff", "#ffc93d", "#5ee08f", "#ffab95", "#cdc8db", "#24124f", "#000000", "#8d5a3a", "#e0ac86", "#3b6ea5", "#7f7f7f"], n = 20;
  let s = 7;
  for (let y = 0; y < H; y += H / 12) for (let x = 0; x < W; x += W / n) {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    g.fillStyle = colors[s % colors.length]; g.fillRect(x, y, W / n + 1, H / 12 + 1);
    if (s % 3 === 0) { g.fillStyle = colors[(s >> 8) % colors.length]; for (let k = 0; k < W / n; k += 6) g.fillRect(x + k, y, 3, H / 12); }
  }
}

function Sample({ state, bg, frame, hold, withBox }: { state: StageState; bg: string; frame: Size; hold: number; withBox: boolean }) {
  const video = useRef<HTMLVideoElement>(null), root = useRef<HTMLDivElement>(null);
  const { mirrorView, dominantHand } = useSettings();
  const [stage, setStage] = useState<Size | null>(null);
  useEffect(() => {
    const c = document.createElement("canvas"), v = video.current!;
    c.width = frame.w; c.height = frame.h; paint(c, bg);
    v.srcObject = c.captureStream(5); void v.play().catch(NOTHING);
    const id = setInterval(() => paint(c, bg), 200);                         // un lienzo quieto no emite cuadros
    const o = new ResizeObserver(() => setStage({ w: v.clientWidth, h: v.clientHeight })); o.observe(v);
    setHold(root.current, hold);
    return () => { clearInterval(id); o.disconnect(); v.srcObject = null; };
  }, [bg, frame, hold]);
  const box: HandBox | null = stage && withBox ? { rect: toScreen(presetRoi("laptop", frame, dominantHand), frame, stage, mirrorView), stage, preset: "laptop", choose: NOTHING, reset: NOTHING, adjusting: false, ask: false, confirm: NOTHING,
    open: NOTHING, close: NOTHING, move: NOTHING, resize: NOTHING } : null;
  return <CameraStage video={video} state={state} item={"item" in state ? state.item : "F"} count={state.kind === "count" ? 3 : null} box={box} stageRef={root} />;
}

export default function DevStage() {
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const frame = useMemo(() => { const [w, h] = (q.get("frame") ?? "1280x720").split("x").map(Number); return { w, h }; }, [q]);
  const only = q.get("only"), hand = q.get("hand");
  useEffect(() => { if (hand === "left" || hand === "right") useSettings.getState().setHand(hand); }, [hand]);
  return (
    <div data-testid="dev-stage">
      <h1 className="sr-only">Camera states</h1>
      <div className="grid gap-4 xl:grid-cols-2">
        {STATES.filter((s) => !only || s.kind === only).map((s, i) => <Sample key={i} state={s} bg={q.get("bg") ?? "white"} frame={frame} hold={Number(q.get("hold") ?? 0.6)} withBox={q.get("box") !== "0"} />)}
      </div>
    </div>
  );
}
